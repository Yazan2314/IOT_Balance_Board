// Physio-Board: 4 load cell test.
// Prints the raw number from each HX711, 5 times per second.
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

// Reads one HX711 (channel A, gain 128). Returns false if it never got ready.
bool readCell(int i, long &value) {
  unsigned long start = millis();
  while (!isReady(i)) {
    if (millis() - start > 200) return false;  // not connected or not powered
    delay(1);
  }
  unsigned long raw = 0;
  noInterrupts();
  for (int b = 0; b < 24; b++) {
    digitalWrite(PIN_SCK, HIGH);
    delayMicroseconds(20);
    raw = (raw << 1) | digitalRead(PIN_DT[i]);
    digitalWrite(PIN_SCK, LOW);
    delayMicroseconds(20);
  }
  digitalWrite(PIN_SCK, HIGH);                 // 25th pulse: gain 128 next time
  delayMicroseconds(20);
  digitalWrite(PIN_SCK, LOW);
  interrupts();
  if (raw & 0x800000) raw |= 0xFF000000;       // sign extend 24 -> 32 bit
  value = (long)raw;
  return true;
}

void tare() {
  for (int i = 0; i < N; i++) {
    long sum = 0; int n = 0; long v;
    for (int k = 0; k < 10; k++) if (readCell(i, v)) { sum += v; n++; }
    zero[i] = n ? sum / n : 0;
  }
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
  for (int i = 0; i < N; i++) {
    long v;
    Serial.print(NAMES[i]);
    Serial.print(": ");
    bool ok = readCell(i, v);
    if (ok && (v >= 8388607 || v <= -8388608)) Serial.print("FULL SCALE - check cell wires");
    else if (ok) { Serial.print(v - zero[i]); Serial.print(" (raw "); Serial.print(v); Serial.print(")"); }
    else Serial.print("NO SIGNAL");
    Serial.print("   ");
  }
  Serial.println();
  delay(200);
}
