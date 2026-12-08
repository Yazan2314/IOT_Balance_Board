// Reads the HX711 with slow and fast clock, prints raw hex.
const int SCK_PIN = 19, DT_PIN = 18;
long readRaw(int us) {
  unsigned long t = millis();
  while (digitalRead(DT_PIN) == HIGH) if (millis() - t > 500) return -999999999;
  unsigned long raw = 0;
  for (int b = 0; b < 24; b++) {
    digitalWrite(SCK_PIN, HIGH); delayMicroseconds(us);
    raw = (raw << 1) | digitalRead(DT_PIN);
    digitalWrite(SCK_PIN, LOW);  delayMicroseconds(us);
  }
  digitalWrite(SCK_PIN, HIGH); delayMicroseconds(us); digitalWrite(SCK_PIN, LOW);
  return raw;
}
void setup() { Serial.begin(115200); pinMode(SCK_PIN, OUTPUT); digitalWrite(SCK_PIN, LOW); pinMode(DT_PIN, INPUT); }
void loop() {
  int speeds[3] = {1, 10, 40};
  for (int s = 0; s < 3; s++) {
    long r = readRaw(speeds[s]);
    int after = digitalRead(DT_PIN);
    Serial.printf("us=%d raw=0x%06lX DTafter=%d | ", speeds[s], r, after);
    delay(150);
  }
  Serial.println();
}
