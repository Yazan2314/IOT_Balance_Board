// Names, choices and units of the three exercises. The server checks the same choices (store.py, CHOICES).
import type { Kind, Level, Metrics, Summary } from "./api";

export const KINDS: Record<Kind, string> = { test: "Standing test", game: "Circles game", voice: "Voice balance" };
export const ORDER = Object.keys(KINDS) as Kind[]; // the usual order of one visit
export const HOW: Record<Kind, string> = { test: "Stand still for 30 seconds", game: "Move the dot with your weight", voice: "Listen, without looking at the screen" };

type Choice = { key: string; name: string; options: [value: number, text: string, more: string][] };
export const LEVELS: Record<"game" | "voice", Choice[]> = {
  game: [
    { key: "size", name: "Circle size", options: [[0.18, "Large", ""], [0.13, "Medium", ""], [0.09, "Small", ""]] },
    { key: "wait", name: "Speed", options: [[15, "Slow", "15 s for each circle"], [10, "Normal", "10 s for each circle"], [6, "Fast", "6 s for each circle"]] },
    { key: "time", name: "Time", options: [[30, "30 s", ""], [60, "60 s", ""], [90, "90 s", ""]] },
    { key: "hold", name: "Stay in the circle", options: [[1, "1 s", ""], [1.5, "1.5 s", ""], [2.5, "2.5 s", ""]] },
  ],
  voice: [
    { key: "zone", name: "Zone around the middle", options: [[30, "Large", "3 cm"], [20, "Medium", "2 cm"], [12, "Small", "1.2 cm"]] },
    { key: "time", name: "Time", options: [[30, "30 s", ""], [60, "60 s", ""], [120, "2 min", ""]] },
  ],
};
/** "Circle size: medium, speed: normal, time: 60 s, stay in the circle: 1.5 s" */
export function levelText(kind: Kind, level: Level | null) {
  if (kind === "test" || !level) return "";
  const text = LEVELS[kind].map((c) => `${c.name}: ${c.options.find(([v]) => v === level[c.key])?.[1] ?? level[c.key]}`).join(", ").toLowerCase();
  return text[0].toUpperCase() + text.slice(1);
}

const METRICS: Record<Kind, [key: string, name: string, unit: string][]> = {
  test: [["steadiness", "Steadiness score", " out of 100"], ["speed_mm_s", "Sway speed", " mm/s"], ["area_mm2", "Sway area", " mm²"],
    ["left_leg", "Weight on the left leg", "%"]],
  game: [["circles", "Circles reached", ""], ["missed", "Circles missed", ""], ["reach_left", "Reach left", " mm"], ["reach_right", "Reach right", " mm"],
    ["reach_front", "Reach front", " mm"], ["reach_back", "Reach back", " mm"], ["straight", "Straight movement", "%"]],
  voice: [["in_zone", "Time in the zone", "%"], ["cues", "Voice cues", ""], ["longest_s", "Longest steady time", " s"]],
};
/** The raw numbers of one exercise, with names and units */
export const rawNumbers = (kind: Kind, m: Metrics): [name: string, value: string][] =>
  METRICS[kind].filter(([key]) => m[key] != null).map(([key, name, unit]) => [name, m[key] + unit]);

/** One saved exercise in one sentence, for the therapist */
export function savedSentence(kind: Kind, m: Metrics) {
  const left = Math.round(m.left_leg ?? 50);
  if (kind === "test") return `Steadiness ${m.steadiness} out of 100. Left leg ${left}%, right leg ${100 - left}%.`;
  if (kind === "game") return `${m.circles} ${m.circles === 1 ? "circle" : "circles"} reached.`;
  return `${Math.round(m.in_zone ?? 0)}% of the time in the zone, ${m.cues} voice ${m.cues === 1 ? "cue" : "cues"}.`;
}

/** The day before n days, like "2026-12-22". n = 0 is today */
export const dayAgo = (n: number) => { const d = new Date(); d.setDate(d.getDate() - n); return d.toLocaleDateString("sv"); }; // "sv" writes year-month-day
/** The exercises that this patient did today */
export const doneToday = (d: Summary | null) => d?.sessions.filter((s) => s.time.startsWith(dayAgo(0))).map((s) => s.kind) ?? [];
/** "today", "yesterday" or "22 December" */
export const dayShort = (day: string) => (day === dayAgo(0) ? "today" : day === dayAgo(1) ? "yesterday"
  : new Date(day + "T12:00").toLocaleDateString("en-GB", { day: "numeric", month: "long" }));
/** "2026-12-22" becomes "Tuesday 22 December 2026" */
export const dayText = (day: string) =>
  new Date(day + "T12:00").toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).replace(",", "");
