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
- live_demo: Python server (reads the board, saves the results) and the old pages.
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
3. Open http://localhost:8765/app/therapist and press "Open the patient screen". Put that window on the second monitor.
4. Press "Begin" on the patient screen (this also turns on the voice). Then start an exercise from either screen.

After `git pull`, or after a change in `web/`, run `npm install` and `npm run build` in `web/` again.

| Address | What |
|---|---|
| `/app/therapist` | therapist: patients, live session, 5 results, plan, notes, summary |
| `/app/patient` | patient: big bubble, three exercises, result |
| `/therapist`, `/patient` | the old pages, they still work |
| `/` | live numbers of the 4 sensors |

**Change the app:** run the server with `--fake`, then `npm run dev` in `web/`, and open http://localhost:3000/app/therapist.
Where things are: `web/src/app` (addresses), `web/src/components` (screens), `web/src/lib` (words, limits, exercises, server API),
`web/src/hooks` (live board, patient, session). Colours and font: `web/src/app/globals.css`.

**Tests** (no board, no internet): `python -m unittest discover -s tests`, `node --test tests/cues.test.js tests/words.test.js tests/practice.test.js`,
and in `web/`: `npm test`, `npm run types`, `npm run lint`.

**Nawar's practice pages** (guided routine, [Documentation/PRODUCT.md](Documentation/PRODUCT.md)) have their own server:
`python live_demo/practice_server.py`, or with `--fake`. Run only one of the two servers at a time (same port, same USB cable).

The 10 user stories and where to find them: [Documentation/USER_STORIES.md](Documentation/USER_STORIES.md).

Wiring (confirmed): FL = cell 2 -> D26, FR = cell 3 -> D27, BL = cell 1 -> D18, BR = cell 4 -> D25,
all HX711 SCK -> D19, HX711 VCC -> 3V3. Full notes for the team: [CLAUDE.md](CLAUDE.md).
