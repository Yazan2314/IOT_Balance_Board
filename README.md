# Physio Board

A supervised balance practice prototype by

- Yaman Dahly
- Yazan Magamsa
- Nawar Sgier

A therapist sets a routine, opens the selected patient’s view and hands over the same device. The patient practises with live feedback, reviews time and results, and can rate the effort. The therapist can then compare sessions for the same task, duration and difficulty.

[Product review, research, ten stories and roadmap](Documentation/PRODUCT.md) · [Verification and board checklist](Documentation/VERIFICATION.md)

## Try the two views

Download [Physio_Board_Demo.html](Physio_Board_Demo.html) using **Download raw file** on GitHub. Open the saved file in a browser to try both views offline.

To rebuild the demo after editing the app, run this from the repository root with Python 3.10+.

```sh
python live_demo/practice/page.py
```

Alternatively, run `python live_demo/server.py --fake` and visit [localhost:8765](http://localhost:8765). Both simulations are labelled. Use the arrow keys, Home to centre, or touch the play area after the starting countdown. No USB device, cloud account, npm install or external assets are needed.

1. Choose **Therapist**. Try the sample profile or add a fictional alias.
2. In **Edit plan**, agree a weekly practice goal, choose activities, move them into order and set level and time. Try 15 seconds per activity for a short demonstration.
3. Open the named routine. Choose **Start routine**. Keep the dot in the ring, hold on each target, then move the paddle to catch the balls. Each round starts with a two-second reference. Take a break between rounds.
4. Review the recap and select an optional effort rating. Open **My progress**, then **Therapist** to compare matching rounds and inspect the visit. An early finish appears as partial.

## Use the existing board

**USB is the quickest path.** Either existing `cell_test` or `physio_board` firmware can send the four serial readings. Start with an empty deck for zeroing. Close Serial Monitor before starting Python.

```sh
python -m pip install pyserial
python live_demo/server.py
```

Open [patient practice](http://localhost:8765/patient) or [therapist view](http://localhost:8765/therapist) in the same browser. The server looks for the CP210x adapter at 115200 baud. A missing board never starts demo mode.

**Board Wi-Fi** uses a new firmware build. The page is embedded in `ESP32/physio_board/practice.h`. Rebuild it after any changes in `live_demo/practice`. Target Arduino ESP32 core 2.0.17, board ESP32 Dev Module.

```sh
python ESP32/physio_board/make_pages.py
arduino-cli compile --fqbn esp32:esp32:esp32 ESP32/physio_board
```

Upload the sketch using the Arduino IDE or CLI to the team’s ESP32. Start empty. Connect to the board’s **Physio-Board** Wi-Fi and open [192.168.4.1](http://192.168.4.1). The existing serial command `p` shows the locally generated password. Do not commit credentials.

- Hardware remains four HX711 modules on one shared clock. FL is cell 2 on D26, FR cell 3 on D27, BL cell 1 on D18 and BR cell 4 on D25. Shared SCK uses D19 and power is 3V3. Sensor spacing is 640 × 230 mm.
- The screen uses relative changes in centre of pressure. The results describe these exercises only. No posture, diagnostic or fall-risk claims. Check the equipment with bench loads first. Hardware acceptance is separate from software tests.
- This prototype is for a supervised demonstration with **fictional profiles only**. The two views have no authentication. Anyone with that browser can switch roles. Clearing site data removes local results. The USB origin, board Wi-Fi origin and standalone file have separate storage. Use one device, one origin and one tab throughout a visit.
- Practice saves summaries locally. It sends no records to Firebase and does not import unassigned historical data. Raw readings are absent from both interfaces. The technical tools and previous pages are retained for separate bench work. To run those on the PC install `requirements.txt` and use `--bench` (add `--fake` for simulation). Only the legacy real-board test can use Firebase when credentials are available. On the ESP32, `BOARD_BENCH` selects the legacy pages at compile time.
- Older handoff files describe earlier project directions. Use the current product plan and test checklist for this branch.

## Course materials

The final connection diagram is pending. Use the confirmed pin mapping above.

## Project poster

Planned for the project fair.

This project is part of ICST - The Interdisciplinary Center for Smart Technologies, Taub Faculty of Computer Science, [Technion](https://icst.cs.technion.ac.il/).
