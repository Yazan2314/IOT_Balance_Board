// Physio-Board: 4 load cell test.
// Prints the raw number from each HX711, about 10 times per second (HX711 speed).
// Press one corner: only that cell's number should change.
// No library needed.

const int PIN_SCK = 19;                       // yellow wire -> HX711 SCK
const int N = 4;                              // how many cells are connected now
// Order is always FL, FR, BL, BR (used by the CoP formula).
// FL = cell 2 (D26, moved from D21), FR = cell 3 (D27), BL = cell 1 (D18), BR = cell 4 (D25, moved from D26) - checked by press test. "Front" = up side of the board.
const int PIN_DT[4] = {26, 27, 18, 25};
const char* NAMES[4] = {"1 FL", "2 FR", "3 BL", "4 BR"};

long zero[4] = {0, 0, 0, 0};

bool isReady(int i) { return digitalRead(PIN_DT[i]) == LOW; }

// Reads all 4 HX711 at the same moment. They share one clock wire (SCK), so every
// clock pulse moves all of them: we must read the 4 DT pins on the same pulse.
// ok[i] = false if cell i never got ready (not connected or not powered).
void readAll(long value[], bool ok[]) {
  unsigned long start = millis();
  while (millis() - start < 200) {             // wait until every cell has a new number
    int ready = 0;
    for (int i = 0; i < N; i++) ready += isReady(i);
    if (ready == N) break;
    delay(1);
  }
  unsigned long raw[4] = {0, 0, 0, 0};
  for (int i = 0; i < N; i++) ok[i] = isReady(i);
  noInterrupts();
  for (int b = 0; b < 24; b++) {
    digitalWrite(PIN_SCK, HIGH);
    delayMicroseconds(20);
    for (int i = 0; i < N; i++) raw[i] = (raw[i] << 1) | digitalRead(PIN_DT[i]);
    digitalWrite(PIN_SCK, LOW);
    delayMicroseconds(20);
  }
  digitalWrite(PIN_SCK, HIGH);                 // 25th pulse: gain 128 next time
  delayMicroseconds(20);
  digitalWrite(PIN_SCK, LOW);
  interrupts();
  for (int i = 0; i < N; i++) {
    if (raw[i] & 0x800000) raw[i] |= 0xFF000000;   // sign extend 24 -> 32 bit
    value[i] = (long)raw[i];
  }
}

// Zero = average of 10 readings (about 1 second). Board must be empty.
void tare() {
  long sum[4] = {0, 0, 0, 0}; int n[4] = {0, 0, 0, 0};
  long v[4]; bool ok[4];
  for (int k = 0; k < 10; k++) {
    readAll(v, ok);
    for (int i = 0; i < N; i++) if (ok[i]) { sum[i] += v[i]; n[i]++; }
  }
  for (int i = 0; i < N; i++) zero[i] = n[i] ? sum[i] / n[i] : 0;
  Serial.println("Zero set.");
}

void setup() {
  Serial.begin(115200);
  pinMode(PIN_SCK, OUTPUT);
  digitalWrite(PIN_SCK, LOW);
  for (int i = 0; i < N; i++) pinMode(PIN_DT[i], INPUT_PULLUP);
  delay(500);
  Serial.println("Physio-Board cell test. Type t + Enter to set zero.");
  tare();
}

void loop() {
  if (Serial.available()) {
    char c = Serial.read();
    if (c == 't') tare();
  }
  long v[4]; bool ok[4];
  readAll(v, ok);                              // waits for new numbers, so no delay() needed
  for (int i = 0; i < N; i++) {
    Serial.print(NAMES[i]);
    Serial.print(": ");
    if (!ok[i]) Serial.print("NO SIGNAL");
    else if (v[i] >= 8388607 || v[i] <= -8388608) Serial.print("FULL SCALE - check cell wires");
    else { Serial.print(v[i] - zero[i]); Serial.print(" (raw "); Serial.print(v[i]); Serial.print(")"); }
    Serial.print("   ");
  }
  Serial.println();
}
