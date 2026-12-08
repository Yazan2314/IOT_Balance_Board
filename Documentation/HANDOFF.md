> OUTDATED (old chat notes from 2026-11-25). The current state is in CLAUDE.md.

I am continuing work from an older chat. Read all of this first.

ABOUT ME
- Technion student, basic English: give short, simple answers. Do most of the work for me.
- Hebrew drafts in my voice: male forms; start every Hebrew line with a Hebrew word.
- Never run git push; give me the commands. Never type my Wi-Fi / Firebase / broker passwords; I enter them myself.

PROJECT: "IoT Physio-Board" (IoT lab 236333). Team: Yaman Dahly, Yazan Magamsih, Noar Sgier.
A rehab balance board. THE PURPOSE IS HEALTH: help patients with rehab and balance.
Health numbers: left/right weight %, front/back %, sway (path, area, speed), progress over time.
Patient: short fun game, adaptive difficulty, safety warnings, pause if stepping off.
Therapist: dashboard, alerts (e.g. "70% on right leg"), simple report. Privacy. NOT a medical diagnosis.

HARDWARE (built)
- Wood plank, 4 half-bridge 3-wire 50 kg load cells in printed holders (FL, FR, BL, BR).
- ESP32 HW-463 (CP2102), shows as COM3. One HX711 per cell (need 4).
- Each cell: centre wire -> A+, outer wires -> E+ and E-, two 1k resistors in series E- to E+, midpoint -> A-. B+/B- empty.
- HX711 left header: VCC, SCK, DT, GND. 3V3 -> VCC (red), GND -> GND (brown).
- NOW: only cell 1 is wired: SCK = D19 (yellow), DT = D18 (orange). It works (raw about 1.54M at rest).
- PLAN for 4 cells: all SCK share D19. DT: cell1 D18, cell2 D21, cell3 D22, cell4 D23.
- IMPORTANT: HX711 DT line rises slowly -> bit-bang clock must be slow: 20 us high + 20 us low per bit
  (1 us reads all zeros). SCK high > 60 us = sleep. Use INPUT_PULLUP on DT.
- MPU6050: optional, skip (board is rigid).

TOOLS
- arduino-cli: "C:\Users\yazan\AppData\Local\Programs\Arduino IDE\resources\app\lib\backend\resources\arduino-cli.exe"
  core esp32:esp32 2.0.17. Upload: compile --fqbn esp32:esp32:esp32 <folder>, then upload -p COM3 --fqbn esp32:esp32:esp32 <folder>
- Python 3.12: C:\Users\yazan\AppData\Local\Programs\Python\Python312\python.exe (pyserial installed)
- Read serial: COM3, 115200, DTR and RTS false.

FILES (in Desktop\IOT)
- physio-board-build-guide.md : hardware guide.
- cell_test\cell_test.ino : working test, no library. N = 1 now, PIN_DT array, prints "1 FL: <value-zero> (raw <raw>)"
  5x per second, 't' = tare, prints NO SIGNAL / FULL SCALE on errors.
- live_demo\server.py : Python server on 127.0.0.1:8765, reads COM3, regex "raw (-?\d+)",
  routes /data, /zero, /cal?kg=X (saves scale to cal.json).
- live_demo\index.html : live page: big number (kg after calibration), bar, chart, Set zero + Calibrate buttons.
- pin_check\ : old diagnostic sketch, not needed.
- The old software folder (physio-board: game, dashboard, firmware, simulator) was LOST. Must rebuild.

NEXT STEPS
1. I wire cells 2-4. You change cell_test.ino to N = 4 with DT {18,21,22,23}, upload, check each corner live.
2. Extend live_demo to 4 cells: total kg, each corner kg, per-cell calibration, CoP dot on a top view,
   left/right % and front/back %, sway.
   CoP: x = (W/2)((FR+BR)-(FL+BL))/total, y = (L/2)((FL+FR)-(BL+BR))/total.
3. Rebuild software with health focus: firmware (4 cells, filter, CoP, MQTT over Wi-Fi, save offline and send later),
   game (move ball through gates by shifting weight, adaptive), therapist dashboard + Firebase, report screen.
4. Real-board tests (accuracy, noise, delay, Wi-Fi loss, power loss), then report and slides.

OPEN QUESTIONS FOR ME
- How many HX711 boards do we have? Deadline and presentation date? Distance between cell centres (left-right, front-back, mm)?
