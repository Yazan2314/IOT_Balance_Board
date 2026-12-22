// The words of the patient screen. No mm, no mm/s, no tables here.
import type { Board } from "../hooks/use-board";
import type { Summary } from "./api.ts";
import { lastWeek, thisWeek, trend } from "./results.ts";
import type { View } from "./session.ts";

/** The one big sentence */
export function headline(b: Board, v: View, d: Summary | null) {
  if (v.stage === "result") return resultSentence(v, d);
  if (b.state === "loading") return "One moment";
  if (b.state !== "on" && b.state !== "empty") return "Please call your therapist";
  if (!d) return "Please wait for your therapist";
  if (v.stage === "waiting") return b.state === "empty" ? "Step on the board" : "Stand still";
  if (v.stage === "exercise") {
    if (v.phase === "paused") return "Step back on the board";
    if (v.phase === "ready") return "Stand still";
    return { test: "Stand still and look ahead", game: "Move the dot into the circle", voice: "Look ahead and listen" }[v.kind];
  }
  if (b.state === "empty") return "Step on the board";
  if (b.restless) return "Slow down and stand still";
  return b.lean ? `You lean ${b.much ? "" : "a little "}to the ${b.lean}` : "You are steady";
}

/** After an exercise. Compared only with the patient's own results. */
function resultSentence(v: View, d: Summary | null) {
  const m = v.metrics ?? {};
  if (v.kind === "game") return `You reached ${m.circles} ${m.circles === 1 ? "circle" : "circles"}`;
  if (v.kind === "voice") return (m.in_zone ?? 0) >= 70 ? "Near the middle most of the time" : (m.in_zone ?? 0) >= 40 ? "Near the middle half of the time" : "Keep practising to stay near the middle";
  const before = d && [...d.weeks].slice(0, -1).reverse().find((w) => w.speed_mm_s != null); // the last week with a test
  if (!before) return "Well done. This is your first score";
  const t = trend({ ...thisWeek(d), speed_mm_s: m.speed_mm_s ?? null }, before), when = before === lastWeek(d) ? "last week" : "your last week";
  return { better: `You are steadier than ${when}`, same: `About as steady as ${when}`, more: `You moved more than ${when}`, first: "Well done", none: "Well done" }[t];
}
/** The number in the bubble, and how much of the ring is full */
export const resultText = (v: View) => String(v.kind === "test" ? v.metrics?.steadiness : v.kind === "game" ? v.metrics?.circles : `${v.metrics?.in_zone}%`);
export const resultPart = (v: View) => (v.kind === "game" ? undefined : ((v.kind === "test" ? v.metrics?.steadiness : v.metrics?.in_zone) ?? 0) / 100);
