// Physio-Board: measures how a patient stands and shows it on a phone over Wi-Fi.
// The board makes its OWN Wi-Fi network. No internet and no cloud needed.
//
// Phone: connect to the Wi-Fi "Physio-Board", then open http://192.168.4.1
//
// Core 1 = loop():    reads the 4 cells ~10x per second, calculates, runs the 30 s test.
// Core 0 = webTask(): only answers the phone, so the phone never disturbs a measurement.

#include <WiFi.h>
#include <WebServer.h>
#include <Preferences.h>
// Uncomment only when running the old technical tools on a bench.
// #define BOARD_BENCH
#ifdef BOARD_BENCH
#include "pages.h"
#else
#include "practice.h"
#endif

// ---------- settings ----------
const int PIN_SCK = 19;                          // shared clock of the 4 HX711
const int PIN_DT[4] = {26, 27, 18, 25};          // order is always FL, FR, BL, BR
const char* NAMES[4] = {"1 FL", "2 FR", "3 BL", "4 BR"};
const float W_MM = 640, L_MM = 230;              // distance between cell centres
const float ON_BOARD = 30000;                    // total counts above this = someone stands on it
const float ZERO_FOLLOW = 0.025;                 // how fast zero follows drift (empty board only)
const float FILTER = 0.5;                        // live numbers only: 1 = no filter, smaller = smoother
const unsigned long READY_MS = 3000, TEST_MS = 30000;   // get ready, then record
const char* WIFI_NAME = "Physio-Board";          // the Wi-Fi network that the board makes
const int MAX_RESULTS = 50, MAX_TRAIL = 400;     // saved tests / points in the drawing

// ---------- data shared by the 2 cores (always use the lock) ----------
struct Live {
  long raw[4]; bool ok[4];
  float total, leftPct, frontPct, x, y;          // x: + = right, y: + = front (mm)
  bool onBoard, allOk;
  unsigned long sample, at, breaks; // a missed step-off must survive until the next poll
};
struct Result { char time[17]; float leftPct, frontPct, pathMm, speed, area, rateHz; };
struct Point { int16_t x, y; };                  // weight centre in 0.1 mm
enum TestState { IDLE, READY, RUNNING, DONE, STOPPED };
const char* STATE_NAMES[] = {"idle", "ready", "running", "done", "stopped"};

SemaphoreHandle_t lock_;
Live live = {};
Result results[MAX_RESULTS]; int resultCount = 0;   // also saved in flash
Point trail[MAX_TRAIL]; int trailCount = 0;      // drawing of the newest test
char testTime[17] = "";                          // date from the phone (the board has no clock)
Preferences flash;                               // memory that survives power-off
volatile TestState testState = IDLE;
const char* volatile stopReason = "";
volatile float secondsLeft = 0;
enum Command { NONE, TARE, START, STOP };
volatile Command command = NONE;                 // set by core 0, done by core 1
String wifiPassword;
void stopTest(const char* why);

// ---------- reading the cells ----------
float zero[4] = {0, 0, 0, 0};

// Reads all 4 HX711 on the same clock pulses, so the 4 numbers belong to the same moment.
void readAll(long value[], bool ok[]) {
  unsigned long start = millis();
  while (millis() - start < 200) {               // wait until every cell has a new number
    int ready = 0;
    for (int i = 0; i < 4; i++) ready += digitalRead(PIN_DT[i]) == LOW;
    if (ready == 4) break;
    delay(1);
  }
  unsigned long raw[4] = {0, 0, 0, 0};
  for (int i = 0; i < 4; i++) ok[i] = digitalRead(PIN_DT[i]) == LOW;
  noInterrupts();
  for (int b = 0; b < 25; b++) {                 // 24 data bits + 1 pulse (gain 128)
    digitalWrite(PIN_SCK, HIGH);
    delayMicroseconds(20);
    if (b < 24) for (int i = 0; i < 4; i++) raw[i] = (raw[i] << 1) | digitalRead(PIN_DT[i]);
    digitalWrite(PIN_SCK, LOW);
    delayMicroseconds(20);
  }
  interrupts();
  for (int i = 0; i < 4; i++) {
    if (raw[i] & 0x800000) raw[i] |= 0xFF000000; // sign extend 24 -> 32 bit
    value[i] = (long)raw[i];
    if (value[i] >= 8388607 || value[i] <= -8388608) ok[i] = false;   // wiring error
  }
}

// Zero = average of 10 readings (~1 s). The board must be empty.
void tare() {
  double sum[4] = {0, 0, 0, 0}; int n[4] = {0, 0, 0, 0};
  long v[4]; bool ok[4];
  for (int k = 0; k < 10; k++) {
    readAll(v, ok);
    for (int i = 0; i < 4; i++) if (ok[i]) { sum[i] += v[i]; n[i]++; }
  }
  for (int i = 0; i < 4; i++) if (n[i]) zero[i] = sum[i] / n[i];
  Serial.println("Zero set.");
}

// ---------- the math ----------
void calculate(const float load[4], Live &d) {
  float fl = load[0], fr = load[1], bl = load[2], br = load[3];
  d.total = fl + fr + bl + br;
  d.onBoard = d.allOk && d.total > ON_BOARD;
  if (!d.onBoard) { d.leftPct = d.frontPct = d.x = d.y = 0; return; }
  d.leftPct  = 100 * (fl + bl) / d.total;
  d.frontPct = 100 * (fl + fr) / d.total;
  d.x = (W_MM / 2) * ((fr + br) - (fl + bl)) / d.total;
  d.y = (L_MM / 2) * ((fl + fr) - (bl + br)) / d.total;
}

// ---------- 30 second balance test ----------
unsigned long testStart, firstT, lastT;
int n;                                           // number of measurements
Point rec[MAX_TRAIL];                            // points of the running test
double sumL, sumF, sumX, sumY, sumXX, sumYY, sumXY, path, lastX, lastY;

void startTest(const Live &d) {
  if (testState == READY || testState == RUNNING) return;
  if (!d.allOk) return stopTest("A load cell is not working.");
  if (!d.onBoard) return stopTest("You are not on the board.");
  n = 0; sumL = sumF = sumX = sumY = sumXX = sumYY = sumXY = path = 0;
  testStart = millis(); stopReason = ""; testState = READY;
}

void stopTest(const char* why) { stopReason = why; secondsLeft = 0; testState = STOPPED; }

void finishTest() {
  if (n < 5) return stopTest("Not enough measurements.");
  double mx = sumX / n, my = sumY / n;
  double sxx = sumXX / n - mx * mx, syy = sumYY / n - my * my, sxy = sumXY / n - mx * my;
  float sec = (lastT - firstT) / 1000.0;
  Result r = {};
  strlcpy(r.time, testTime, sizeof(r.time));
  r.leftPct = sumL / n; r.frontPct = sumF / n;
  r.pathMm = path; r.speed = path / sec;         // how far / how fast the weight centre moved
  r.area = PI * 5.991 * sqrt(max(sxx * syy - sxy * sxy, 0.0));   // 95% ellipse, mm2
  r.rateHz = (n - 1) / sec;
  xSemaphoreTake(lock_, portMAX_DELAY);
  if (resultCount == MAX_RESULTS) {              // full: forget the oldest test
    memmove(results, results + 1, sizeof(Result) * (MAX_RESULTS - 1));
    resultCount--;
  }
  results[resultCount++] = r;
  trailCount = min(n, MAX_TRAIL);
  memcpy(trail, rec, sizeof(Point) * trailCount);
  xSemaphoreGive(lock_);
  flash.putBytes("results", results, sizeof(Result) * resultCount);
  secondsLeft = 0; testState = DONE;
}

void testStep(const Live &d) {                   // called for every measurement (not filtered)
  if (testState != READY && testState != RUNNING) return;
  if (!d.allOk) return stopTest("A load cell lost its signal.");
  if (!d.onBoard) return stopTest("You stepped off the board.");
  unsigned long now = millis(), t = now - testStart;
  if (t < READY_MS) { secondsLeft = (READY_MS - t) / 1000.0; return; }
  if (t >= READY_MS + TEST_MS) return finishTest();
  testState = RUNNING; secondsLeft = (READY_MS + TEST_MS - t) / 1000.0;
  if (n == 0) firstT = now; else path += hypot(d.x - lastX, d.y - lastY);
  if (n < MAX_TRAIL) rec[n] = {(int16_t)(d.x * 10), (int16_t)(d.y * 10)};
  lastT = now; lastX = d.x; lastY = d.y; n++;
  sumL += d.leftPct; sumF += d.frontPct; sumX += d.x; sumY += d.y;
  sumXX += d.x * d.x; sumYY += d.y * d.y; sumXY += d.x * d.y;
}

// ---------- core 0: web pages for the phone ----------
WebServer web(80);

// Number as text, or "null" when nobody is on the board
String num(float v, bool known = true) { return known ? String(v, 1) : String("null"); }
const String BOARD_SIZE = "\"cfg\":{\"width_mm\":" + String(W_MM, 0) + ",\"length_mm\":" + String(L_MM, 0) + "},\"fake\":false,\"age\":0";

Live getLive() {
  xSemaphoreTake(lock_, portMAX_DELAY); Live d = live; xSemaphoreGive(lock_);
  return d;
}

// The practice page never needs corner values or test history.
String practiceJson() {
  Live d = getLive();
  String s = "{\"sample\":" + String(d.sample) + ",\"at\":" + String(d.at) +
    ",\"age\":" + String(millis() - d.at) + ",\"breaks\":" + String(d.breaks);
  s += String(",\"ok\":") + (d.allOk ? "true" : "false") +
    ",\"on\":" + (d.onBoard ? "true" : "false") + ",\"point\":";
  return s + (d.onBoard ? "[" + num(d.x) + "," + num(d.y) + "]" : String("null")) + "}";
}

// Live numbers (home page and game)
String dataJson() {
  Live d = getLive();
  String s = "{\"on_board\":" + String(d.onBoard ? "true" : "false") +
    ",\"left_pct\":" + num(d.leftPct, d.onBoard) + ",\"front_pct\":" + num(d.frontPct, d.onBoard) +
    ",\"cop\":" + (d.onBoard ? "[" + num(d.x) + "," + num(d.y) + "]" : String("null")) + ",\"cells\":[";
  for (int i = 0; i < 4; i++)
    s += String(i ? "," : "") + "{\"raw\":" + d.raw[i] + ",\"status\":\"" +
      (d.ok[i] ? "ok" : labs(d.raw[i]) >= 8388607 ? "FULL SCALE" : "NO SIGNAL") + "\"}";
  return s + "]," + BOARD_SIZE + "}";
}

// State of the 30 s test. The list of results is only sent when the phone does not have it yet.
String statusJson(int phoneHas) {
  Live d = getLive();
  String s = "{\"state\":\"" + String(STATE_NAMES[testState]) + "\",\"reason\":\"" + (const char*)stopReason +
    "\",\"left\":" + num(secondsLeft) + ",\"on_board\":" + (d.onBoard ? "true" : "false") +
    ",\"cells_ok\":" + (d.allOk ? "true" : "false") + "," + BOARD_SIZE;
  xSemaphoreTake(lock_, portMAX_DELAY);
  if (phoneHas != resultCount || testState == DONE) {
    s.reserve(1000 + resultCount * 160 + trailCount * 16);
    s += ",\"results\":[";
    for (int i = 0; i < resultCount; i++) {
      Result &r = results[i];
      s += String(i ? "," : "") + "{\"time\":\"" + r.time + "\",\"left_pct\":" + num(r.leftPct) +
        ",\"front_pct\":" + num(r.frontPct) + ",\"speed_mm_s\":" + num(r.speed) +
        ",\"area_mm2\":" + String(r.area, 0) + ",\"path_mm\":" + String(r.pathMm, 0) + ",\"rate_hz\":" + num(r.rateHz) + "}";
    }
    s += "],\"trail\":[";
    for (int i = 0; i < trailCount; i++)
      s += String(i ? "," : "") + "[" + num(trail[i].x / 10.0) + "," + num(trail[i].y / 10.0) + "]";
    s += "]";
  }
  xSemaphoreGive(lock_);
  return s + "}";
}

void sendJson(const String &s) { web.sendHeader("Cache-Control", "no-store"); web.send(200, "application/json", s); }
bool testIsBusy() { return testState == READY || testState == RUNNING; }

// Keep only digits, space, - and : from the date that the phone sends
void setTestTime(const String &t) {
  int k = 0;
  for (char c : t) if (k < 16 && (isdigit(c) || c == ' ' || c == '-' || c == ':')) testTime[k++] = c;
  testTime[k] = 0;
}

void webTask(void*) {
  // First start: make a random Wi-Fi password and keep it (so it is never in the code or on GitHub)
  wifiPassword = flash.getString("wifi", "");
  if (wifiPassword.length() < 8) {
    WiFi.mode(WIFI_AP);                          // radio on = really random numbers
    wifiPassword = "";
    for (int i = 0; i < 10; i++) wifiPassword += String(esp_random() % 10);
    flash.putString("wifi", wifiPassword);
  }
  WiFi.mode(WIFI_AP);
  bool ok = WiFi.softAP(WIFI_NAME, wifiPassword.c_str());
  Serial.println(ok ? "Wi-Fi ready: open http://192.168.4.1" : "Wi-Fi FAILED");

#ifndef BOARD_BENCH
  auto screen = [] {
    web.sendHeader("Cache-Control", "no-store");
    web.send_P(200, "text/html; charset=utf-8", PRACTICE_PAGE);
  };
  web.on("/", screen);
  web.on("/patient", screen);
  web.on("/therapist", screen);
  web.on("/practice-data", [] { sendJson(practiceJson()); });
#else
  web.on("/", [] { web.send_P(200, "text/html; charset=utf-8", HOME_PAGE); });
  web.on("/test", [] { web.send_P(200, "text/html; charset=utf-8", TEST_PAGE); });
  web.on("/check", [] { web.send_P(200, "text/html; charset=utf-8", CHECK_PAGE); });
  web.on("/game", [] { web.send_P(200, "text/html; charset=utf-8", GAME_PAGE); });
  web.on("/stand", [] { web.sendHeader("Location", "/#stand"); web.send(302); });
  web.on("/data", [] { sendJson(dataJson()); });
  web.on("/test/status", [] { sendJson(statusJson(web.hasArg("have") ? web.arg("have").toInt() : -1)); });
  web.on("/test/start", [] {
    if (testIsBusy()) return sendJson("{\"error\":\"A test is already running.\"}");
    setTestTime(web.arg("time"));
    command = START;
    sendJson("{\"error\":\"\"}");
  });
  web.on("/tare", [] {
    if (testIsBusy()) return sendJson("{\"error\":\"Wait until the test is finished.\"}");
    command = TARE;
    sendJson("{\"error\":\"\"}");
  });
  web.on("/clear", [] {
    xSemaphoreTake(lock_, portMAX_DELAY);
    resultCount = trailCount = 0; flash.remove("results");
    xSemaphoreGive(lock_);
    sendJson("{\"error\":\"\"}");
  });
#endif
  web.begin();
  for (;;) { web.handleClient(); vTaskDelay(pdMS_TO_TICKS(2)); }
}

// ---------- core 1: measuring ----------
void setup() {
  Serial.begin(115200);
  pinMode(PIN_SCK, OUTPUT); digitalWrite(PIN_SCK, LOW);
  for (int i = 0; i < 4; i++) pinMode(PIN_DT[i], INPUT_PULLUP);
  delay(500);
  tare();                                        // board must be empty at power-on
  lock_ = xSemaphoreCreateMutex();
  flash.begin("physio");
  size_t bytes = flash.getBytesLength("results");
  if (bytes % sizeof(Result) == 0 && bytes <= sizeof(results))     // load the saved tests
    resultCount = flash.getBytes("results", results, sizeof(results)) / sizeof(Result);
  xTaskCreatePinnedToCore(webTask, "web", 12288, NULL, 1, NULL, 0);
}

void loop() {
  static float smooth[4] = {0, 0, 0, 0};
  Live now = {};
  readAll(now.raw, now.ok);
  now.allOk = now.ok[0] && now.ok[1] && now.ok[2] && now.ok[3];
  float load[4];
  for (int i = 0; i < 4; i++) load[i] = fabs(now.raw[i] - zero[i]);   // some cells count down

  // exact numbers for the test, filtered numbers for the screen
  Live shown = now;
  calculate(load, now);
  for (int i = 0; i < 4; i++) if (now.ok[i]) smooth[i] += FILTER * (load[i] - smooth[i]);
  calculate(smooth, shown);
  shown.onBoard = shown.onBoard && now.onBoard;
  testStep(now);

  if (now.allOk && !now.onBoard)                 // empty board: zero slowly follows drift
    for (int i = 0; i < 4; i++) zero[i] += ZERO_FOLLOW * (now.raw[i] - zero[i]);

  shown.at = millis();
  xSemaphoreTake(lock_, portMAX_DELAY);
  shown.sample = live.sample + 1;
  shown.breaks = live.breaks + (!shown.onBoard || shown.at - live.at > 550 ? 1 : 0);
  live = shown;
  xSemaphoreGive(lock_);

  if (Serial.available()) {                      // commands over USB
    char k = Serial.read();
    if (k == 't') command = TARE;
    if (k == 'p') Serial.println("Wi-Fi " + String(WIFI_NAME) + " password " + wifiPassword);
    if (k == 'j') Serial.println("JSON " + dataJson() + "\nJSON " + statusJson(-1));   // what the phone gets
  }
  Command c = command; command = NONE;
  if (c == START) startTest(now);
  if (c == STOP && (testState == READY || testState == RUNNING)) stopTest("Stopped by the user.");
  if (c == TARE && testState != READY && testState != RUNNING) tare();

  // same text as cell_test, so the PC page still works over USB
  String line;
  for (int i = 0; i < 4; i++) {
    line += String(NAMES[i]) + ": ";
    if (now.ok[i]) line += String((long)(now.raw[i] - zero[i])) + " (raw " + now.raw[i] + ")";
    else line += labs(now.raw[i]) >= 8388607 ? "FULL SCALE" : "NO SIGNAL";
    line += "   ";
  }
  Serial.println(line);
}
