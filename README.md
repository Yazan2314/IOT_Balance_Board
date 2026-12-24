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
- start.cmd: double-click it to start everything.
- live_demo: Python server (reads the board, saves the results, shows the app) and the old technical pages.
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
**Double-click `start.cmd`.** Nobody may stand on the board while it starts, because the empty board becomes zero.
It installs and builds what is missing, starts the server and opens the app in the browser (http://localhost:8765).
Keep its window open. To stop the app, close it.
- **The first time** it needs internet and two programs: [Python 3](https://www.python.org/) and [Node.js 20 or newer](https://nodejs.org/). It takes a few
  minutes. Later it takes a few seconds and needs no internet.
- **After `git pull`** start it again: it sees that the code is newer and builds the app.
- **The board:** upload `ESP32/cell_test/cell_test.ino` once, then connect the USB cable, with nobody on the board. It can also be connected after the start.
- **Without a board:** `.\start.cmd --fake` in a terminal shows a simulated person. Nothing is saved and nothing goes to Firebase.
- If something is wrong with the board, every page says it in red under the title. "What to do" next to it shows the steps to repair it.

### The pages
| Address | Page | Go Back opens |
|---|---|---|
| `/` (opens `/app`) | Main Menu: Patient Screen, Therapist Screen | |
| `/app/patient` | "Who is exercising?": choose or add a patient | Main Menu |
| `/app/patient/exercises` | the three exercises of this patient | "Who is exercising?" |
| `/app/patient/exercises?do=test` (or `game`, `voice`) | one exercise: step on, do it, result | the three exercises |
| `/app/therapist` | Therapist Screen: Live Data, Patient List | Main Menu |
| `/app/live-data` | what the board measures now: legs, front and back, load, centre of pressure, sway, the four sensors | Therapist Screen |
| `/app/therapist/patients` | Patient List: open or add a patient | Therapist Screen |
| `/app/therapist/patient?id=ID` | "{name}'s Data": Results, Plan, Exercises and notes | Patient List |
| `/app/summary?patient=ID&date=DAY` | summary of one day, to print or copy | the exercises and notes of this patient |

**Two screens, for the therapist and the patient:** open a patient in the Patient List, press "Start an exercise", then "Only open the patient screen". Put the new window on a second
monitor, or next to the first window. From now on the therapist starts and stops the exercises from the first window. If the new window shows "Begin", press it once: this turns on the voice.

**Where the buttons are, the same on every page:**
- Top left: **Go Back**. It always opens the page above, never "the last page". A small house next to it (or the names of the pages) opens the Main Menu.
- Top right, on a phone at the bottom: what you can do on this page.
- One filled button = the usual next step. The other buttons have only a line around them. Small things are underlined text.
- In a window: first the button that does it, then Cancel.
- Patient, in an exercise: one big button at the bottom left. After Stop there is Finish in the same place, never a button that starts something.
- Pressing two or three times is safe: a new button in the place of the last one works only after one second.

**Old pages:** `/therapist`, `/patient` and `/report` open the new pages. `/live`, `/voice`, `/check`, `/test`, `/game`, `/game3d`, `/3d`, `/stand` and
`/cloud-history` are old technical pages. They still work, but they are not in the menus.

**The same patients on every PC:** the list of patients is read from Firebase each time it is opened. Every PC with the key of the same Firebase
project sees the same patients and results. Without internet the app shows the patients saved on this PC and says so.

### Change the app
Run `.\start.cmd --fake`, then `npm run dev` in `web/`, and open http://localhost:3000/app.
Where things are: `web/src/app` (addresses), `web/src/components` (screens), `web/src/lib` (words, limits, exercises, server API),
`web/src/hooks` (live board, patient, session). The pages and their Go Back: `web/src/lib/places.ts`. Colours and font: `web/src/app/globals.css`.

**Tests** (no board, no internet): `python -m unittest discover -s tests`, `node --test tests/cues.test.js tests/words.test.js tests/practice.test.js`,
and in `web/`: `npm test`, `npm run types`, `npm run lint`.

**Nawar's practice pages** (guided routine, [Documentation/PRODUCT.md](Documentation/PRODUCT.md)) have their own server:
`python live_demo/practice_server.py`, or with `--fake`. Run only one of the two servers at a time (same port, same USB cable).

The 10 user stories and where to find them: [Documentation/USER_STORIES.md](Documentation/USER_STORIES.md).

Wiring (confirmed): FL = cell 2 -> D26, FR = cell 3 -> D27, BL = cell 1 -> D18, BR = cell 4 -> D25,
all HX711 SCK -> D19, HX711 VCC -> 3V3. Full notes for the team: [CLAUDE.md](CLAUDE.md).
