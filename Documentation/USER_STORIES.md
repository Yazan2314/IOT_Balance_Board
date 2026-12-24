# User stories (updated 2026-12-24)

User types: **Patient** (stands on the board) and **Physiotherapist** (chooses the patient, the difficulty and the goal).

| # | Story | As a... | I want... | So that... | Where it is |
|---|---|---|---|---|---|
| 1 | Weekly Progress Tracking | Patient | to see my results over the weeks, this week compared with last week | I know if I am getting better and stay motivated | Patient Screen, under the three exercises. "{name}'s Data", "Results" |
| 2 | Weight-Shift Balance Game | Patient | to play balance games by shifting my weight on the board | practice is fun and I keep doing my exercises | Patient Screen, "Circles game" |
| 3 | Adjustable Game Difficulty | Physiotherapist | to set the difficulty of each game (target size, speed and time) for each patient | the exercise matches the patient's current ability | "{name}'s Data", "Plan" |
| 4 | Separate Patient and Therapist Screens | Physiotherapist | my own screen next to the patient's game screen | I can follow and control the session without interrupting the patient | Main Menu: Patient Screen and Therapist Screen. For two windows: "{name}'s Data", "Start an exercise", "Only open the patient screen" |
| 5 | Shared Goal Setting | Patient | a goal that I set together with my therapist | I know what I am working towards | Set in "{name}'s Data", "Plan". Shown on the Patient Screen under the three exercises |
| 6 | Therapist Notes on Tests | Physiotherapist | to add notes to each test | I remember what I saw and can plan the next session | "{name}'s Data", "Exercises and notes" |
| 7 | Shareable Session Summary Report | Physiotherapist | to generate a clean, shareable session summary (metrics, selected difficulty and notes) for a patient's chart or referring doctor | balance-board results can be used outside the app | "{name}'s Data", "Exercises and notes", "Open the summary" (print, PDF or text) |
| 8 | 30-Second Standing Balance Test | Patient | a short test where I stand still for 30 seconds and get a steadiness score | my balance is measured the same way every time, not only through games | Patient Screen, "Standing test" |
| 9 | Patient Profile Management | Physiotherapist | to add and select patients, each with their own history | every patient's results stay separate | Therapist Screen, "Patient List". A patient can also be chosen or added on the Patient Screen |
| 10 | Screen-Free / Voice-Guided Balance | Patient | to receive short spoken directional cues only when I drift out of the target zone | I can practice keeping my head up and balancing without watching a screen, closer to daily life | Patient Screen, "Voice balance" |

## How it works
- Start: double-click `start.cmd`. The app opens with the Main Menu. All pages and where the buttons are: `README.md`.
- The app is in `web/` (Next.js, only built files).
- `server.py` reads the board and serves the pages. `store.py` keeps the patients and results.
- Everything is saved first in `live_demo/clinic.json` (health data, never in git). With Firebase, every change is also
  copied to the cloud: `patients`, `test_results` (the collection of the Cloud history page) and `exercise_results`.
  Without internet nothing is lost: it is sent later. The list of patients is read from Firebase again each time it is opened.
- The therapist screen sends a command to the server. The patient screen asks the server about 2 times per second and does it.
  If two patient screens are open, only the one that was used last does the exercise.

## Our own numbers (not medical)
- **Steadiness score** = 100 - 2 x (sway speed - 5 mm/s), between 0 and 100. We chose this scale. Compare a patient only
  with the same patient on the same board.
- **Week** = Sunday to Saturday. Games are compared only with games of the same difficulty.
- **Voice cue**: the middle is the average of the first 3 seconds. The voice speaks after 0.7 s outside the zone, and at most
  every 3 s. It says where to go back to ("Lean left").

## Status
- Tested with the simulated person (`--fake`): all 10 stories in the app, every button and every Go Back, at laptop, tablet and phone size,
  also with Hebrew and Arabic names.
- Real Firebase: reading the patients and results works (checked 2026-12-23, nothing was written).
- **Not tested yet:** the new pages with the real board, saving from the new pages to the real Firebase, two PCs with the real Firebase,
  the real voice, and a real phone.
- Both screens run on the same PC (two windows or two monitors). A therapist screen on another phone needs a login first,
  because it shows health data.
- The pages inside the ESP32 (`pages.h`) are still the old ones.
