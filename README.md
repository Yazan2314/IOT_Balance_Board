## IoT Physio-Board Project by:
- Yaman Dahly
- Yazan Magamsa
- Nawar Sgier

## Details about the project:
An interactive, IoT-based balance board designed for physical therapy and rehabilitation. The system uses load cells to calculate the user's Center of Pressure (CoP). The data is processed locally by an ESP32 microcontroller and used to control a gamified application in real-time, allowing patients to perform rehabilitation exercises safely and interactively. 
Key features include real-time CoP tracking, offline data logging with automatic cloud synchronization, and a multi-user admin dashboard.

## Folder description:
- ESP32: source code for the esp side (firmware).
- Documentation: wiring diagram + basic operating instructions
- Unit Tests: tests for individual hardware components (input / output devices)
- live_demo: Python server (reads the board, saves the results), the Live Data page and the old technical pages.
- web: the web app (Next.js, React, TypeScript). The Python server shows the built files.
- tests: tests of the Python part and of the old pages.
- Parameters: contains description of parameters and settings that can be modified IN YOUR CODE
- Assets: link to 3D printed parts, Audio files used in this project, Fritzing file for connection diagram (FZZ format) etc.

## ESP32 SDK version used in this project: 
esp32:esp32 core 2.0.17 (board "ESP32 Dev Module")

## Arduino/ESP32 libraries used in this project:
- WiFi, WebServer, Preferences: all come with the ESP32 core, nothing extra to install.
- HX711: no library, our own code reads the 4 cells on one shared clock pin.

Python packages for the PC tool (`live_demo/server.py`), listed in `requirements.txt`:
- pyserial: reads the ESP32 over USB.
- firebase-admin: saves and loads the test history in Firestore.

## Connection diagram:
[Will be added later in the semester]

## Project Poster:
[Will be added before the project fair]

This project is part of ICST - The Interdisciplinary Center for Smart Technologies, Taub Faculty of Computer Science, Technion
https://icst.cs.technion.ac.il/

## Start the app
**Only the first time** (needs internet): install [Python 3](https://www.python.org/) and [Node.js 20 or newer](https://nodejs.org/), then:
```
pip install -r requirements.txt
cd web
npm install
npm run build
cd ..
```
**Every time** (no internet needed):
1. Real board: upload `ESP32/cell_test/cell_test.ino` once, connect the USB cable, and keep **the board empty**.
2. Run `python live_demo/server.py`. Without a board: `python live_demo/server.py --fake` (simulated person, nothing is saved).
3. Open http://localhost:8765. This is the main menu:
   - **Patient Screen**: choose or add a patient, choose an exercise, do it, see the result. The result is saved to this patient.
   - **Therapist Screen**: *Live Data* (what the board measures now) and *Patient List* (results, plan, goal, notes and summary of each patient).
4. Two monitors: open a patient in the Patient List and press "Open the patient screen". Put that window on the second monitor.
   If it shows "Begin", press it once: this turns on the voice.

After `git pull`, or after a change in `web/`, run `npm install` and `npm run build` in `web/` again.

| Address | Page | Go Back opens |
|---|---|---|
| `/` (opens `/app`) | Main Menu | |
| `/app/patient` | Patient Screen: choose or add a patient | Main Menu |
| `/app/patient/exercises` | the three exercises, the live movement, the result | the patients (from an exercise or a result: the three exercises) |
| `/app/therapist` | Therapist Screen: Live Data, Patient List | Main Menu |
| `/app/live-data` | live numbers of the 4 sensors | Therapist Screen |
| `/app/therapist/patients` | Patient List | Therapist Screen |
| `/app/therapist/patient?id=ID` | "{name}'s Data": 5 results, plan, goal, exercises, notes | Patient List |
| `/app/summary?patient=ID&date=DAY` | summary of one day, to print or copy | the data of this patient |

Old addresses: `/therapist`, `/patient` and `/report` open the new pages. `/voice`, `/check`, `/test`, `/game`, `/game3d`, `/3d`, `/stand` and
`/cloud-history` are old technical pages. They still work, but they are not in the menus.

**The same patients on every PC:** the list of patients is read from Firebase each time it is opened. Every PC with the key of the same Firebase
project sees the same patients and results. Without internet the app shows the patients saved on this PC and says so.

**Change the app:** run the server with `--fake`, then `npm run dev` in `web/`, and open http://localhost:3000/app.
Where things are: `web/src/app` (addresses), `web/src/components` (screens), `web/src/lib` (words, limits, exercises, server API),
`web/src/hooks` (live board, patient, session). Colours and font: `web/src/app/globals.css`.

**Tests** (no board, no internet): `python -m unittest discover -s tests`, `node --test tests/cues.test.js tests/words.test.js tests/practice.test.js`,
and in `web/`: `npm test`, `npm run types`, `npm run lint`.

**Nawar's practice pages** (guided routine, [Documentation/PRODUCT.md](Documentation/PRODUCT.md)) have their own server:
`python live_demo/practice_server.py`, or with `--fake`. Run only one of the two servers at a time (same port, same USB cable).

The 10 user stories and where to find them: [Documentation/USER_STORIES.md](Documentation/USER_STORIES.md).

Wiring (confirmed): FL = cell 2 -> D26, FR = cell 3 -> D27, BL = cell 1 -> D18, BR = cell 4 -> D25,
all HX711 SCK -> D19, HX711 VCC -> 3V3. Full notes for the team: [CLAUDE.md](CLAUDE.md).
