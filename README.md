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
- flutter_app: dart code for our Flutter app.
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

## Try it now (current state)
1. Upload `ESP32/cell_test/cell_test.ino` to the ESP32 (board "ESP32 Dev Module").
2. Install Python 3 and run `pip install -r requirements.txt`.
3. With **nobody on the board**, run `python live_demo/server.py` (no board: add `--fake`).
4. Open http://localhost:8765 (numbers), http://localhost:8765/game (2D game),
   http://localhost:8765/game3d (3D game).

Wiring (confirmed): FL = cell 2 -> D26, FR = cell 3 -> D27, BL = cell 1 -> D18, BR = cell 4 -> D25,
all HX711 SCK -> D19, HX711 VCC -> 3V3. Full notes for the team: [CLAUDE.md](CLAUDE.md).
