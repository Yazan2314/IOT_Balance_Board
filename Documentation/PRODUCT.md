# Physio Board · supervised practice

**Demo goal** — A physiotherapist sets a short routine, hands over the same screen, and reviews the results with the patient. A visitor should be able to tell what to do, when to rest, and what was achieved without learning anything about sensors. The result is a practice record. It cannot establish recovery or diagnose a condition.

## What the team already has

Review baseline [6d47c6b](https://github.com/Yazan2314/IOT_Balance_Board/tree/6d47c6b5468d9a6383b3f694a62c734ab7d3ad0f). The README lists a dashboard and automatic sync as project goals. The implementation has separate pages, unassigned results and an optional upload for the short test. There is no implemented Flutter client.

| Decision | Evidence in the repository | Product consequence |
|---|---|---|
| Keep the board and signal path | [Firmware](../ESP32/physio_board/physio_board.ino) and [USB sketch](../ESP32/cell_test/cell_test.ino) read the four corners with a shared clock. Fixed deck, 640 × 230 mm sensor spacing, about ten samples per second. | Use relative pressure shifts. No tilt, steps, posture, tremor or individual leg forces can be inferred reliably here. No extra hardware. |
| Keep two ways to connect | The ESP32 serves pages over its own network. [The PC bridge](../live_demo/practice_server.py) reads the same corners through USB. | Share one offline interface and one scoring engine. Make the existing USB firmware the first demo route, then verify a rebuilt Wi-Fi image. |
| Rework the short test and [circles](../live_demo/game.html) | Timed sampling, two-axis control and dwell already exist. The old games, tests and checks store incompatible records. | Reuse those interactions, a short starting reference and the step-off guard. Keep plan settings with each round. Never guess which patient owns old results. |
| Remove technical and clinical interpretations from the product | The old home shows raw values. The check applies population thresholds. The 3D page needs an external script. | Present only exercise results. Keep old diagnostics and test history available separately for development. No eyes-closed protocol, health grades, leaderboard or remote upload from practice. |
| Defer extra infrastructure | The Wi-Fi network is local. Existing Firebase support covers a different record type. The Flutter directory is a placeholder. | Use aliases on a single supervised browser. Store summaries locally. Revisit authenticated cross-device sharing separately if required by the course. |

## Ten user stories

| Story Name | As a… | I want… | So that… |
|---|---|---|---|
| 1. Guided routine | Patient | to follow my assigned exercises in order and rest between them | I know what comes next and can continue when I’m ready. |
| 2. Steady hold | Patient | to keep a dot inside a ring and see how long it stays there | I can practise holding a steady position with immediate feedback. |
| 3. Weight-shift games | Patient | to steer toward targets or catch falling balls by shifting my weight | I can practise both precise movements and timed responses. |
| 4. Weekly practice goal | Patient | to agree on a weekly goal with my therapist and see the days I practised | I can see how my practice fits the schedule we chose. |
| 5. Session recap | Patient | to see my practice time and results for each exercise | I can see what I achieved and what to discuss with my therapist. |
| 6. Effort check-in | Patient | to tell my physiotherapist how hard the routine felt | we can discuss which exercises to adjust next time. |
| 7. Personal milestones | Patient | to see past sessions, practice milestones and personal bests | I can recognise consistent practice and see changes in my own results. |
| 8. Patient list | Physiotherapist | to add, find and archive patient profiles | I can open the right plan and keep each patient’s history separate. |
| 9. Exercise plan | Physiotherapist | to choose exercises, their order, duration and difficulty for each patient | I can tailor the next routine to that patient’s goals. |
| 10. Progress review | Physiotherapist | to review session details, effort and results under matching settings | I can decide with the patient whether to repeat or change the plan. |

### Why these ten

- In the [REWIRE pilot](https://pmc.ncbi.nlm.nih.gov/articles/PMC7142230/), selecting games, levels and duration gave the therapist distinct tasks to prescribe. That setup also used a camera. Our two games share a single weight-shift story and use only the two available axes. Hold, reach and intercept test three different interactions.
- The [ExerG usability study](https://pmc.ncbi.nlm.nih.gov/articles/PMC11844876/) observed both patients and therapists, including whether instructions were clear, where help was needed and how hard the tasks felt. Ask about perceived effort directly. A high score alone cannot tell us whether the routine felt manageable.
- [NICE guidance on shared rehabilitation goals](https://www.nice.org.uk/guidance/ng236/chapter/Recommendations#setting-goals-for-rehabilitation) motivates agreeing on a goal with the patient. Counting distinct days is a product choice. The team sets the goal together. The app does not prescribe a frequency.
- [BoBo](https://www.bobo-balance.com/products) combines games, prescriptions and progress review. [Tyromotion](https://www.tyromotion.com/product/tymo-balance-board-for-rehabilitation/) separates feedback from structured assessment. Borrow those workflow ideas without claiming their hardware capabilities, remote care or validated assessments.
- A [study of two games in healthy adults](https://pubmed.ncbi.nlm.nih.gov/25791870/) found task-specific effects. A better game result says how that game went. Do not label it an improvement in daily function or fall risk.

## Patient interface

| Screen | What the patient sees and does |
|---|---|
| Today | Confirm the alias. Read a short instruction, the ordered exercises and total active time. One primary action starts the routine. Progress is separate. |
| Practice | One large play area, a plain-language cue, time left and one score. A brief steady start establishes the centre. Pause and finish remain reachable throughout. The next exercise waits for an explicit start. |
| Recap | See active time, the actual result of each attempted exercise and which were cut short. Optionally report how the session felt. |
| Progress | See Monday–Sunday practice days against the agreed goal, completed routines, earned milestones, like-for-like bests and dated session details. A first visit explains what will appear. |

## Physiotherapist interface

Use a searchable patient list beside one selected profile. On a phone put the list above the profile. Show a concise plan with a deliberate handover action, then session history and a comparison by exercise, duration and level. Open a visit for results, pauses and feedback. Keep editing separate from practicing. Archive rather than erasing past visits. No chart should imply a change when there is just one matching result.

## Measures and decisions

| Exercise | What counts | How difficulty changes | Useful review question |
|---|---|---|---|
| Steady hold | Active seconds with the dot inside the ring | Narrower ring | How much of the same round was spent inside? |
| Target trail | One target per uninterrupted hold. The next target waits for the patient. | Smaller target and longer hold | Did the patient finish more targets in the same time? |
| Side catch | Balls intercepted at the paddle out of opportunities | Less time to move and a narrower paddle | How many arrivals were caught at this pace? |

Use a fixed sequence for each game so repeats have the same task. Count only fresh, valid practice time. Store an early finish as partial and exclude it from bests, milestones and comparisons. An effort response belongs to the session. Discuss high effort before changing settings. Never increase difficulty automatically.

## Short implementation roadmap

Estimates are person-days for a small student team familiar with this code. The first two stages are the shortest end-to-end demonstration. If time runs short, demonstrate that path first.

| Order | Deliverable and user value | Effort | Depends on | Exit check |
|---|---|---|---|---|
| 1 | Board input and Steady hold (2). Make one movement understandable. | 0.5–1 | Working USB sketch or simulator | Dot follows the expected direction. Removing input freezes time and score. |
| 2 | Patient list, plan, guided routine and recap (8, 9, 1, 5). Close the supervised visit. | 1–1.5 | 1 | Assign a round, finish it and reopen its summary under only that alias. |
| 3 | Target trail and Side catch (3). Give the therapist a choice of task. | 1 | 1, 2 | Score a hold and a catch. A miss, a pause and a rest earn nothing. |
| 4 | Weekly goal, effort, milestones and review (4, 6, 7, 10). Support the next visit. | 0.5–1 | 2, 3 | Count two same-day routines once for the weekly goal. Compare matching sessions, change level and confirm the old results stay separate. |
| 5 | Board and usability checks across USB and Wi-Fi | 0.5–1 plus lab access | 1–4 | Record the physical checks in [the verification guide](VERIFICATION.md). |

## Engineering acceptance criteria

- Start empty for zeroing. Establish the game centre separately from a short stable stance. Stop scoring on missing, stale, faulty or unloaded readings, a hidden tab or a manual pause. Require intentional resumption.
- Keep Wi-Fi setup, calibration, testing and diagnostics outside both roles. Use no external assets on the board network. A failed board connection must never switch to simulated results.
- Give simulation its own visible label and storage. Keep the patient alias and exercise settings fixed for a visit. Ask for no names, dates of birth or medical notes. Browser storage and a view switch are suitable only for a supervised prototype with fictitious identifiers. No real patient records.
- Provide keyboard access, large controls, text alternatives to colour and an explicit indication when a result cannot be saved. Use only movements essential to playing.
- Treat hardware tests and usability with representative users as separate gates. A browser test can verify score calculations but cannot establish physical accuracy, load limits or clinical benefit.
