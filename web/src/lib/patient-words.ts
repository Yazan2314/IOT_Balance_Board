// The words of the patient screen. No mm, no mm/s, no tables here.
import type { Board } from "../hooks/use-board";
import type { Kind, Summary } from "./api.ts";
import { boardText } from "./board-words.ts";
import { lastWeek, thisWeek, trend } from "./results.ts";
import type { View } from "./session.ts";

/** The one big sentence */
export function headline(b: Board, v: View, d: Summary | null) {
  if (v.stage === "result") return resultSentence(v, d);
  if (v.stage === "stopped") return "Stopped";
  if (b.state === "loading" || !d) return "One moment";
  if (boardText(b).problem) return "Please call your therapist";
  if (v.stage === "waiting") return b.state === "empty" ? "Step on the board" : "Stand still";
  if (v.stage === "exercise") {
    if (v.phase === "paused") return "Step back on the board";
    if (v.phase === "ready") return "Stand still";
    return { test: "Stand still and look ahead", game: "Move the dot into the circle", voice: "Look ahead and listen" }[v.kind];
  }
  if (b.state === "empty") return "The board is ready"; // the list of exercises: first choose, then step on
  if (b.restless) return "Slow down and stand still";
  return b.lean ? `You lean ${b.much ? "" : "a little "}to the ${b.lean}` : "You are steady";
}

/** The small text under the big sentence, while an exercise is open. on = the patient stands on the board */
export function hint(v: View, on: boolean) {
  if (v.stage === "stopped") return "Nothing was saved.";
  if (v.stage === "waiting" && !on) return v.again ? "You stepped off, so the test starts again." : "It starts by itself when you stand on the board.";
  if (v.stage === "waiting" || v.phase === "ready") return "Get ready.";
  if (v.stage === "exercise") return v.phase === "paused" ? "It goes on when you stand on the board." : DURING[v.kind];
  return v.kind === "test" ? "Your steadiness score, from 0 to 100. Compare it only with your own scores." : "";
}
const DURING: Record<Kind, string> = { test: "The number shows the seconds.", game: "", voice: "The voice tells you where to lean." };

/** After an exercise. Compared only with the patient's own results. */
function resultSentence(v: View, d: Summary | null) {
  const m = v.metrics ?? {};
  if (v.kind === "game") return `You reached ${m.circles} ${m.circles === 1 ? "circle" : "circles"}`;
  if (v.kind === "voice") {
    const zone = m.in_zone ?? 0;
    return zone >= 70 ? "Near the middle most of the time" : zone >= 40 ? "Near the middle half of the time" : "Keep practising to stay near the middle";
  }
  const before = d && [...d.weeks].slice(0, -1).reverse().find((w) => w.speed_mm_s != null); // the last week with a test
  if (!before) return "Well done. This is your first score";
  const t = trend({ ...thisWeek(d), speed_mm_s: m.speed_mm_s ?? null }, before), when = before === lastWeek(d) ? "last week" : "your last week";
  return { better: `You are steadier than ${when}`, same: `About as steady as ${when}`, more: `You moved more than ${when}`, first: "Well done", none: "Well done" }[t];
}
/** The number in the bubble, and how much of the ring is full */
export const resultText = (v: View) => String(v.kind === "test" ? v.metrics?.steadiness : v.kind === "game" ? v.metrics?.circles : `${v.metrics?.in_zone}%`);
export const resultPart = (v: View) => (v.kind === "game" ? undefined : ((v.kind === "test" ? v.metrics?.steadiness : v.metrics?.in_zone) ?? 0) / 100);
