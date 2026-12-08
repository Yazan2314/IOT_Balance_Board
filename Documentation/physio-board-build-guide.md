# Hardware guide

This guide uses the cheapest common parts: the 4-piece "bathroom scale" load cell kit. Nothing here has been tested on a real board yet, so check every step with the sensor check tool before moving on.

## Shopping list

| Part | How many | Notes |
|---|---|---|
| ESP32 dev board (ESP32-WROOM-32, "DevKit V1") | 1 | Buy 2 if cheap. A spare saves days if one breaks |
| 50 kg half-bridge load cell kit (3 wires per cell) | 1 kit = 4 cells | Usually sold with 1 HX711 board. Buy 2 kits for spares |
| HX711 board | 4 in total | One per cell. Buy 5–6, as some arrive faulty |
| Resistors, 1 kΩ, 1% or better | 8 + spares | Two per cell. Measure your cells first (see step 1) |
| MPU6050 board (GY-521) | 1 | Optional. The project works without it |
| Plywood, 18 mm | 1 piece, 500 × 400 mm | A hardware store can cut it |
| Load cell holders | 4 | Printed holders for "50 kg half-bridge load cell", or wood blocks (see below) |
| Rubber feet | 4 | Thin, hard rubber. Soft foam makes readings drift |
| Non-slip mat or anti-slip tape | 1 | For the top |
| Small plastic box, about 100 × 70 × 30 mm | 1 | For the ESP32 |
| USB power bank and cable | 1 | Any phone power bank works |
| Breadboard and jumper wires | 1 set | For testing before soldering |
| Thin wire (4-core cable is easiest), heat-shrink, zip ties | | |

### Tools

Multimeter (needed for step 1), soldering iron, drill, screwdriver, ruler. Hot glue helps hold wires in place.

### Before you buy, check

- **HX711 speed:** many boards are fixed at 10 readings per second, which makes the game feel slow. Look for a board with a RATE jumper or pad (80 per second). If you can only find 10-per-second boards, the project still works but feels slower, and the app shows a warning.
- **Load cell type:** the cheap cells have 3 wires (usually red, black, white). That is fine because each one gets its **own** HX711 plus 2 resistors. Do not join all four into one HX711: that gives only total weight, and the center of pressure cannot be calculated.

## How a 3-wire cell connects to its HX711

Each cell is half of a measuring bridge. Two resistors make the other half.

```
            E+ ───────┬──────────────┐
                      │              │
                 cell wire A      resistor 1 kΩ
                      │              │
 A+ ── cell centre wire          A- ─┤ (middle of the two resistors)
                      │              │
                 cell wire B      resistor 1 kΩ
                      │              │
            E- ───────┴──────────────┘
```

1. Use a multimeter to find the centre wire: it measures about the same resistance to both other wires (often about 1 kΩ each), and the two outer wires measure about double that between them. The centre wire is often red, but check, because colors vary.
2. Outer wires go to E+ and E-. The centre wire goes to A+.
3. Put two equal resistors in series from E+ to E-. Their middle point goes to A-.
4. Choose resistors close to the value you measured from the centre wire to each outer wire.

If a reading goes down when you press, swap the two outer wires. Calibration also handles this.

## Wiring to the ESP32

All parts share ESP32 3V3 and GND. Power the HX711 boards from 3.3 V so their signals are safe for the ESP32.

| From | To ESP32 |
|---|---|
| All 4 HX711 SCK | GPIO 33 (shared) |
| HX711 front left DT | GPIO 25 |
| HX711 front right DT | GPIO 26 |
| HX711 back left DT | GPIO 27 |
| HX711 back right DT | GPIO 32 |
| MPU6050 SDA | GPIO 21 |
| MPU6050 SCL | GPIO 22 |

Front and left are from the patient's point of view when standing on the board.

## Mounting the cells

These cells measure by bending their middle part. The middle (the part with the bump or the centre tab) must be free to move.

- The **outer frame** of the cell rests on its holder, screwed to the underside of the board.
- The holder needs a **hollow under the middle**, so the middle can move up a little.
- The **middle bump** sits on the rubber foot, or directly on the floor.
- Only the bump may touch the floor. If the board, holder or wires touch the floor, the reading is wrong.

Place the four cells about 50 mm in from each corner. A printed holder is easiest. With wood, drill a shallow hole (about 20 mm wide, 3 mm deep) in a small block under the middle of the cell.

## Build order

Do these in order, and do not go on until each step works.

1. **Test one cell on the table.** Find its centre wire, wire it with 2 resistors to one HX711, and connect the HX711 to the ESP32. Upload the sensor check from the `firmware` folder:
   ```bash
   pio run -e sensorcheck -t upload
   ```
   ```bash
   pio device monitor
   ```
   Pressing the cell's middle should change its number a lot.
2. **Add the other three cells** on the breadboard. Press each one: only that cell's number should change.
3. **Build the board.** Cut and sand the plywood, screw the four holders under it, add the cells and feet, then add the non-slip top.
4. **Solder and tidy.** Move from the breadboard to soldered wires. Put the ESP32 in its box in the middle, and tie wires so nothing hangs to the floor.
5. **Set your sizes.** Measure the distance between the cell centres (left to right, and front to back), and enter them as `BOARD_WIDTH_MM` and `BOARD_LENGTH_MM` in `firmware/include/config.h`.
6. **Upload the full firmware.** Copy `firmware/include/secrets.example.h` to `secrets.h`, fill in your Wi-Fi and broker, then:
   ```bash
   pio run -e esp32dev -t upload
   ```
7. **Calibrate** in `pio device monitor`:
   - With the board empty, type `tare`.
   - Put a known weight, 5 kg or more, directly over one cell and type, for example, `cal 0 5` for 5 kg on cell 0.
   - Do this for each cell: 0 is front left, 1 front right, 2 back left, 3 back right.
8. **Run the tests below** and write down the results for your report.

## Tests only the real board can do

| Test | How | Target to compare with |
|---|---|---|
| Weight accuracy | Known weights in the center | Error within about 1 kg |
| CoP accuracy | Known weight at measured positions, compare with x and y in Settings | Error within about 10 mm |
| Noise | Fixed weight for 60 seconds, watch x and y change | Small and steady |
| Sensor rate | `status` in the serial monitor | About 80 per second, or 10 if the HX711 cannot be changed |
| Delay | Film the board and screen in slow motion, count frames from movement to reaction | Under about 150 ms |
| Lost network | Turn the router off during a session, then back on | Session appears complete |
| Power loss | Unplug during a session, then power on | Saved data appears, marked "Not finished" |

These targets are starting suggestions, not course requirements.

## Safety

Test with weights before standing on it. When a person stands on it, keep a rail, a wall or a helper within reach.
