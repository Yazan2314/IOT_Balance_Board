// The words about the board itself: is it connected, what is wrong, and what to do. The same words on every page.
import type { Board } from "../hooks/use-board";

/** The four sensors in the order of the server. cell = the number of the team, pin = the DT wire on the ESP32 */
export const CELLS = [
  { name: "front left", cell: 2, pin: "D26" },
  { name: "front right", cell: 3, pin: "D27" },
  { name: "back left", cell: 1, pin: "D18" },
  { name: "back right", cell: 4, pin: "D25" },
];

/** A load in thousands: "523k". Raw sensor counts, never kg */
export const counts = (load: number | null) => (load == null ? "–" : Math.round(load / 1000).toLocaleString("en") + "k");

/** The state of the board in one sentence. problem = something must be repaired first */
export function boardText(b: Board): { text: string; problem?: boolean } {
  switch (b.state) {
    case "loading": return { text: "Looking for the board" };
    case "offline": return { text: "The server is not running", problem: true };
    case "no-data": return { text: "The board is not connected", problem: true };
    case "sensor": return { text: `The ${CELLS[b.cell].name} sensor is not working`, problem: true };
    case "empty": return { text: "The board is ready. Nobody is on it" };
    case "on": return { text: "Somebody is on the board, " + (b.restless ? "moving a lot" : b.lean ? `leaning ${b.lean}` : "standing steady") };
  }
}

/** What to do about the problem, step by step */
export function boardSteps(b: Board): string[] {
  const s = CELLS[b.cell], last = "Connect the USB cable again. Nobody may stand on the board.";
  if (b.state === "offline") return ["Open the project folder on this PC.", "Double-click start.cmd.", "Wait a few seconds. This page connects by itself."];
  if (b.state === "sensor" && b.cause === "FULL SCALE") return ["Disconnect the USB cable.",
    `Check the wires between cell ${s.cell} (${s.name}) and its green HX711 board: E+, E-, A+ and A-. The centre wire of the cell goes to A+.`, last];
  if (b.state === "sensor") return ["Disconnect the USB cable.",
    `Check the wires from the green HX711 board of cell ${s.cell} (${s.name}) to the ESP32: 3V3, GND, DT to ${s.pin} and SCK to D19.`, last];
  return ["Connect the USB cable of the board to this PC. Nobody may stand on the board.", "Wait a few seconds. The numbers start by themselves.",
    "Still nothing? Use another USB socket, or another cable. Some cables only charge."];
}
