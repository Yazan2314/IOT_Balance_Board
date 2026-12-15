# Physio-Board (IoT lab 236332/236333, Group 1) — notes for Claude

Read this first. It is the current state of the project (updated 2026-12-08).
Team: Yaman Dahly, Yazan Magamsih, Noar Sgier. Technion students, basic English:
give short, simple answers, explain every code change before making it, keep code
minimal and commented so every team member can explain it at the demo.

## What the project is
A rehab balance board. A patient stands on a wooden board with 4 load cells under it.
The ESP32 reads the 4 cells and computes the weight split and the centre of pressure (CoP).
MAIN PURPOSE: SMART HEALTH (team decision) — measure how the patient stands and show progress
after injury/stroke. The games are only an extra for motivation. Not a medical diagnosis.
Health numbers: left/right %, front/back %, CoP, sway (path, speed, area), progress over time.

Flow NOW (Yazan's decision 2026-12-15, no Firebase): board (4 cells) -> ESP32 -> its OWN Wi-Fi network
"Physio-Board" -> web page on the phone (http://192.168.4.1). Old plan was ESP32 -> Firebase RTDB ->
Flutter app; the team still has to agree / ask the lecturer if cloud + Flutter are required (story 4
needs a cloud). The working-on-paper Firebase firmware is in git commit 7043668.

## Deadlines
- POC: 2026-12-22. Clean, reliable MVP only.
- Final submission: late January 2027 (Jan 25-28).

## Strict tech stack (no scope creep)
- Firmware: Arduino C++ on ESP32 (HX711 reading, later Firebase_ESP_Client).
- Cloud: Firebase RTDB (live data + commands like Tare/Start). Firestore only for history.
- App: Flutter (Dart) with Provider + StreamBuilder.
- Do NOT add: MQTT, 3D views, therapist dashboards, adaptive games, unless the team asks.
- BMI160 / IMU: DROPPED (2026-12-08). The board is fixed and does not move; all work is
  done with the 4 load cells.
- Lecturer: read the 4 HX711 efficiently (shared SCK), no blocking averages like
  get_units(20); keep filtering light and tunable.

## User stories (official, from the team's doc)
POC (Dec 22): 1 game control by shifting weight, 2 tare/zero, 8 pause + alert when the
patient steps off, 10 debug screen with raw numbers of all 4 cells.
Phase 2 (Jan): 3 save data on ESP32 if Wi-Fi drops, 4 sync when Wi-Fi returns,
5 therapist sets sensitivity/game speed, 6 CoP graph over time, 7 session history and
high scores, 9 connect board to new Wi-Fi from a phone.

## Hardware (built and tested 2026-12-08)
- Board: wood 74 x 37 cm. Cell centres: 640 mm left-right, 230 mm front-back.
- ESP32: DOIT ESP32 DEVKIT V1 (CP2102 USB chip). COM port changes (COM3/COM4) —
  find it by the CP210x chip (USB VID 0x10C4).
- 4x 50 kg half-bridge load cells (3 wires) + 4x HX711 (green boards, 10 Hz).
- Each cell: centre wire -> A+, outer wires -> E+ and E-, two 1 kOhm resistors in series
  from E+ to E-, their middle point -> A-. B+/B- empty. HX711 powered from 3V3 (not VIN).
- WIRE COLOURS DIFFER BETWEEN CELLS: always find the centre wire with a multimeter
  (it reads about the same resistance to both other wires). "FULL SCALE" = wiring error
  on the cell side (wrong wire on A+, missing A-, resistor in the wrong row).
- HX711 DT line rises slowly: clock must be slow (20 us high + 20 us low per bit;
  1 us reads all zeros). SCK high > 60 us = HX711 sleeps. Use INPUT_PULLUP on DT.

### Pin map (confirmed by press test). "Front" = the up side of the board.
| Corner | Team's cell number | DT pin | SCK |
|---|---|---|---|
| FL (front-left)  | cell 2 | D26 | D19 (shared) |
| FR (front-right) | cell 3 | D27 | D19 |
| BL (back-left)   | cell 1 | D18 | D19 |
| BR (back-right)  | cell 4 | D25 | D19 |
Code always uses the order FL, FR, BL, BR -> `PIN_DT = {26, 27, 18, 25}`.
(D21 had a bad contact, so FL moved to D26.)

### CoP formula (W = 640 mm left-right, L = 230 mm front-back)
x = (W/2) * ((FR+BR) - (FL+BL)) / total, y = (L/2) * ((FL+FR) - (BL+BR)) / total

## Files
- `ESP32/cell_test/cell_test.ino` — ESP32 test firmware. Reads all 4 HX711 with a shared SCK,
  no library, all 4 on the same clock pulses, prints ~10x per second: `1 FL: <value-zero> (raw <raw>)   2 FR: ...`.
  Prints `NO SIGNAL` (DT never ready: power/DT/SCK wire) or `FULL SCALE` (cell wiring).
  Sends `t` over serial = tare.
- `ESP32/physio_board/physio_board.ino` — MAIN FIRMWARE. Core 1 measures and runs the 30 s test, core 0 is the
  Wi-Fi access point + web server: `/` home, `/test`, `/game`, `/data`, `/test/status`, `/test/start`,
  `/tare`, `/clear`. Last 50 results are kept in flash. Serial keys: t = tare, p = Wi-Fi password,
  j = print the JSON the phone gets. The Wi-Fi password is random, made by the ESP32 on first start.
  Still prints the cell_test lines, so the PC page works over USB too.
- `ESP32/physio_board/home.html` — phone home page (live + raw numbers, Set zero). `/test` and `/game` are the
  same files as `live_demo/test.html` and `live_demo/game.html`. After changing a page run
  `ESP32/physio_board/make_pages.py` (writes `pages.h`) and upload again.
- NEVER put passwords in ESP32/SECRETS.h of the team repo: it is tracked by git and the repo is PUBLIC.
- `live_demo/server.py` — PC tool (Python 3.12 + pyserial). Reads the ESP32 over USB,
  serves a live page at http://localhost:8765. No calibration: load is in HX711 counts,
  zero is automatic (taken at start, then slowly follows drift while the board is empty).
  Computes left/right %, front/back %, CoP (mm) and sway. `python server.py --fake`
  runs without a board (simulated person). START IT WITH NOBODY ON THE BOARD.
- `live_demo/index.html` — the live page (top view with CoP dot, bars, corners, chart).
- `live_demo/check.html` — MAIN HEALTH FEATURE (2026-12-15) at /check, PC and phone. Empty board (own zero + own noise)
  -> step on -> eyes open 30 s -> eyes closed 30 s -> step off (zero again). All maths in the page, from raw numbers.
  3 Hz zero-delay low-pass, board noise removed: real = sqrt(v^2 - noise^2). If the zero moved by more than 5 % leg
  weight, the result is "not reliable" (board fault, not the patient). Limits in `LIMIT`: usual 13 / 19 mm/s = healthy
  young adults mean + 2 SD; high 20 / 33 = stroke mean + 1 SD and real change 6.1 / 9.5 mm/s: Gasq 2014 (PMC3999988).
  Zero first + low-pass idea: Leach 2014, Wii board (PMC4239899). Tremor is 3-7 Hz (Rezvanian 2018, PMC5948859): we CANNOT
  measure it at 10 readings/s; HX711 can do 80/s with its RATE pin. Limits are a guide until tested on healthy people.
  Known fault: the zero of the cells can jump (seen 640,000 counts on a probably empty board). Use Set zero (/tare).
- `live_demo/test.html` — short version: 30 s balance test at http://localhost:8765/test. 3 s get ready,
  30 s recording, stops if the patient steps off or a cell fails. Result: L/R %, F/B %, sway speed and
  area. server.py does the recording and saves to `live_demo/results.json` (health data: never commit).
- `live_demo/game.html` — CIRCLES EXERCISE (smart health game, Yazan 2026-12-15) at http://localhost:8765/game:
  60 s, circles in 13 fixed places (4 sides near the edge, 4 corners, 4 half-way, centre), mixed order, sides first.
  The play area is 2:1 like the board; the ball movement is magnified (SIDE_MM, FRONT_MM = mm to the edge).
  HEALTH RESULT = HOW THE PATIENT MOVED, NOT THE POINTS (Yazan's decision): reach to each side (mm), straightness
  (direct line / real path, %), speed (mm/s), shaking inside a circle (mm/s), path picture, weight per leg at the
  start. Pauses on step-off or cell fault. "Set centre" = average of 2 s standing becomes the middle (ball only).
  Last 50 games are saved in the browser (localStorage key `moves`), not on the board.
  WEIGHT PER LEG = 50 -/+ x / 170 mm (feet distance), NOT the left/right % of the cells (cells are 640 mm apart,
  so one leg only gives ~63/37). All pages convert with `leftLeg()`; the ESP32, server.py and saved results keep the cell %.
- `live_demo/game3d.html` — 3D version at http://localhost:8765/game3d (three.js from CDN, needs
  internet): the board tilts with your lean, a ball rolls, collect gems. Arrow keys = test.
- `live_demo/stand.html` — 3D model of the real board at http://localhost:8765/stand with WHERE TO
  STAND in cm: foot centres 28.5 and 45.5 cm from the left edge (17 cm apart, parallel), heels 7 cm
  from the back edge. Use this same stance for every balance test.
- `live_demo/cal.json` — only the board size (cell centre distances in mm).
- `live_demo/board3d.html` — 3D view (out of scope, not developed further).
- `Documentation/wiring_guide.html` — step-by-step breadboard picture. NOTE: its pin numbers are the
  OLD plan (D18/D25/D26/D27 for FL/FR/BL/BR); the real pins are in the table above.
- `Documentation/physio-board-build-guide.md`, `Documentation/HANDOFF.md` — older notes, partly outdated
  (mention MQTT, PlatformIO, BMI160). Trust this file over them.
- `Unit Tests/pin_check/` — old diagnostic sketch, not needed.

## Tools on Yazan's laptop (Windows)
- arduino-cli: `C:\Users\yazan\AppData\Local\Programs\Arduino IDE\resources\app\lib\backend\resources\arduino-cli.exe`
  core esp32:esp32 2.0.17. `compile --fqbn esp32:esp32:esp32 ESP32/cell_test`, then
  `upload -p COMx --fqbn esp32:esp32:esp32 ESP32/cell_test`.
- Serial: 115200 baud, DTR and RTS false. Stop the live page first (it holds the port).
- Flutter 3.50.1 in C:\src\flutter, Android Studio, Firebase CLI, FlutterFire CLI installed.
  Android SDK still needs the Android Studio first-start setup (licenses).

## Status and next steps
Done: all 4 cells wired and reading; corners mapped; live PC page works without calibration.
Next (POC):
1. Firmware: filter (light, tunable), compute total / L-R % / F-B % / CoP on the ESP32.
2. Firebase RTDB: ESP32 writes `/live` ~5x per second, reads `/commands` (tare, start, stop).
   Team members type Wi-Fi/Firebase passwords themselves.
3. Flutter app, in this order: balance test (stand still 30 s -> result: L/R %, F/B %, sway),
   debug screen (story 10), Tare button (story 2), step-off pause + alert (story 8),
   then the simple game (story 1, still an official POC story).
4. Real-board tests and demo script.

## Rules
- Never run `git push`; give the team the commands.
- Never type Wi-Fi / Firebase passwords; the team enters them.
- Safety: electronics must not be on the standing area; test with weights before a person.
