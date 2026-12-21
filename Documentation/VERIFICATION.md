# Practice verification and bench handover

**Scope** — A supervised project demonstration using fictional aliases. Board presence, task scores and a self-reported effort rating are the only observations used. No patient data, human outcomes or medical validation were part of these tests.

## Verified build

The [branch verification run](https://github.com/Yazan2314/IOT_Balance_Board/actions/runs/50814304543) passed at `a2bc7d1` on 21 December 2026. All 22 logic and bridge tests passed, as did the separate Chromium visit. The ESP32 Dev Module build used 827,001 bytes of program storage (63%). Global variables occupied 50,732 bytes (15% of dynamic memory). These are compiler figures. Peak memory during Wi-Fi requests still needs a bench check.

## Software checks

From the repository root, use Python 3.10+ and Node 22. These checks use generated signals and require no cloud account.

```sh
python ESP32/physio_board/make_pages.py
git diff --exit-code -- ESP32/physio_board/practice.h
node --test tests/practice.test.js
python -m unittest discover -s tests -v
```

The browser check below is optional for local development. Use a disposable virtual environment. It starts the PC server on an available loopback port. It supplies synthetic serial lines to the normal parser. Do not connect a device to run it.

```sh
python -m pip install playwright==1.56.0
python -m playwright install chromium --only-shell
python tests/browser_flow.py
```

| Evidence | What it checks | Limit |
|---|---|---|
| 14 JavaScript tests | All 36 combinations of task, level and duration. Uninterrupted holds, misses, stale input, score freezes, personal bests and Monday–Sunday counting. | Simulated time and positions. |
| 8 Python tests | Four corners, signed readings, fault packets, data age, separation of old routes, same embedded page, checker behaviour and a known 15-target replay through the USB parser and scoring code. | No USB adapter or physical load cells. |
| Browser visit | Create and assign an alias, edit the plan, play both games and a hold, recover after unloading, rate the visit, reload, review, switch profiles and archive. | Synthetic packets via the Python bridge. |
| Interactive Chrome review | Completed a three-round, 45-second demo including rest, pause, feedback, history, weekly credit and profile restoration. Checked the layouts at 320, 390 and 600 pixels and desktop. | Emulated display widths. No physical phone or representative patient testing. |
| ESP32 build | Compile the generated page with the ESP32 Dev Module target and the project’s Arduino core 2.0.17. | A successful compile verifies the build, not Wi-Fi behaviour or sensing. |

## Bench gate — pending

**No board was attached to the development environment.** Use the team’s actual assembly and test loads first. Confirm the team has checked the deck and electronics before any supervised human demonstration. No target here establishes a safe physical load or a recommended exercise protocol.

1. Record the board ID, firmware commit, browser, date, operator and transport. Follow the [setup guide](../README.md). USB works with either existing serial sketch. For Wi-Fi, upload the branch’s rebuilt `physio_board` sketch first.
2. Start with an empty deck. Keep the browser in normal board mode. With the PC server running, use `python tests/check_board.py usb`. For a computer joined to the board’s network, use `python tests/check_board.py wifi`. Run the checker before starting a session.
3. Follow the prompts with a stable test load. It checks fresh packets at empty, centre, left, right, front, back and unloaded states. The directional dead band only rejects ambiguous test movements. It does not certify measurement accuracy. Investigate any failed sign or unexplained load before continuing.
4. Repeat the table on both transports in one browser tab per test. Give each profile a fictional code. Mark pass only from observed behaviour on that device.

| Story | Physical demonstration and acceptance check | USB | Wi-Fi |
|---|---|---|---|
| 8. Patient list | Add two aliases and find one. Its visits are absent from the other. Restore an archived alias without losing its plan. | Pending | Pending |
| 9. Exercise plan | Choose three 15-second rounds. Change order, set Side catch to Standard and open the named routine. | Pending | Pending |
| 1. Guided routine | Confirm the chosen order and duration. Each rest waits for Start next. | Pending | Pending |
| 2. Steady hold | After the reference, move the load out of the ring and back. Only time inside is credited. | Pending | Pending |
| 3. Weight-shift games | Hold on a target, then leave one early. Only the sustained hold counts. Move the paddle under a ball and miss another. Confirm the tally. | Pending | Pending |
| 5. Session recap | Check the active time, outcomes and pauses against observation. End a separate attempt early and verify the partial label. | Pending | Pending |
| 6. Effort check-in | Select Hard. Open the same visit as therapist and confirm the rating. Skip it on a later visit. | Pending | Pending |
| 4. Weekly practice goal | Agree a two-day goal. Two full routines on one day earn one day. An early stop adds none. | Pending | Pending |
| 7. Personal milestones | Open My progress after a reload. The milestone and bests remain and partial scores cannot replace them. | Pending | Pending |
| 10. Progress review | Compare two completed visits. Change duration or difficulty and complete a new visit. The previous series stays separate. | Pending | Pending |

**Interruption checks.** Remove the load mid-round, interrupt the data connection, then hide the tab. Each time check that practice time and score freeze, that the app indicates a pause and that returning alone earns no credit. Require Resume and a new steady reference. Test a bad-channel condition with a fixture or serial replay. Do not rewire a powered board. Confirm the new patient and therapist views never show technical values.

**Usability check.** Give a first-time tester the assigned routine without narrating the controls. Record where they need help to start, understand the dot, stop or explain their result. Ask a second tester to find the right profile, change one setting and explain which previous visit is comparable. Resolve ambiguous directions and handoffs before demonstrating to patients.
