// The simple sentences of the five results. All words and limits are in this one file.
import type { Goal, GoalKind, Summary, Week } from "./api.ts";

export type Side = "left" | "right" | "";
export type ResultId = "steadiness" | "sides" | "reach" | "control" | "practice";
export type Result = {
  id: ResultId;
  name: string;
  say: string; // the sentence
  number: string; // "" = no result this week
  unit: string;
  change: string; // compared with last week
  idea: string;
  what: string; // "What is this?"
  raw: [name: string, now: string, last: string][]; // "More details"
  weak: Side; // the side to show in colour
  weeks?: string; // the last 6 weeks
};

const CLEAR = 0.4; // sway speed: only a change of about 40 % is clearly real
// OUR OWN limits for the other results. A smaller change is called "about the same":
const LEG = 5, REACH = 0.25, ZONE = 15; // % of weight, part of the reach, % of the time
const SAME = "About the same as last week.", NONE = "Nothing from last week to compare.";

const cm = (mm: number) => (mm / 10).toFixed(1) + " cm";
const compare = (diff: number, limit: number, up: string, down: string) => (Math.abs(diff) < limit ? SAME : diff > 0 ? up : down);
const raw = (name: string, now: number | null, last: number | null, unit = ""): [string, string, string] =>
  [name, now == null ? "–" : now + unit, last == null ? "–" : last + unit];

export type Trend = "better" | "same" | "more" | "first" | "none";
/** Sway speed, this week and last week. "first" = nothing last week, "none" = no test this week */
export function trend(now: Week, last: Week): Trend {
  if (now.speed_mm_s == null) return "none";
  if (last.speed_mm_s == null) return "first";
  const change = (now.speed_mm_s - last.speed_mm_s) / Math.max(1, last.speed_mm_s);
  return change <= -CLEAR ? "better" : change >= CLEAR ? "more" : "same";
}

function steadiness(n: Week, l: Week, all: Week[]): Result {
  const t = trend(n, l);
  return {
    id: "steadiness", name: "Steadiness", weak: "",
    say: { better: "Clearly steadier than last week", same: "About as steady as last week", more: "Moves clearly more than last week",
      first: "First steadiness score", none: "No standing test this week" }[t],
    number: n.steadiness == null ? "" : String(Math.round(n.steadiness)), unit: "out of 100",
    change: l.steadiness == null ? NONE : `Last week the score was ${Math.round(l.steadiness)}.`,
    idea: { better: "Try a smaller target or a longer hold.", same: "Keep the same plan and test again next week.",
      more: "Check the standing place and the board, then test again.", first: "One more test this week makes the number more sure.",
      none: "Start with a standing test." }[t],
    what: "Everybody moves a little while standing still. We measure how fast. Slower means steadier. The score from 0 to 100 is our own scale, not a medical score. We call a change clear only when the speed changes by about 40%.",
    raw: [raw("Sway speed", n.speed_mm_s, l.speed_mm_s, " mm/s"), raw("Sway area", n.area_mm2, l.area_mm2, " mm²"), raw("Tests", n.tests, l.tests)],
    weeks: "Score of the last 6 weeks: " + all.map((w) => (w.steadiness == null ? "no test" : Math.round(w.steadiness))).join(", "),
  };
}

function sides(n: Week, l: Week): Result {
  const left = n.left_leg == null ? null : Math.round(n.left_leg), before = l.left_leg == null ? null : Math.round(l.left_leg);
  const weak: Side = left == null ? "" : left < 45 ? "left" : left > 55 ? "right" : "";
  const leg = weak || "left";
  return {
    id: "sides", name: "Left and right balance", weak,
    say: left == null ? "No standing test this week" : weak ? `Less weight on the ${weak} leg` : "Weight is about even on both legs",
    number: left == null ? "" : `${leg === "left" ? left : 100 - left}%`, unit: `on the ${leg} leg`,
    change: before == null ? NONE : left == null ? `Last week: ${before}% on the left leg.`
      : compare(Math.abs(before - 50) - Math.abs(left - 50), LEG, "More even than last week.", "Less even than last week."),
    idea: left == null ? "Start with a standing test." : weak ? `Add exercises that move the weight to the ${weak}.` : "Keep both sides in the exercises.",
    what: "How the weight is shared between the two legs in the standing test. The number is right only when the feet are on the marked places.",
    raw: [raw("Left leg", left, before, "%"), raw("Right leg", left == null ? null : 100 - left, before == null ? null : 100 - before, "%")],
  };
}

function reach(n: Week, l: Week): Result {
  const has = n.reach_left != null && n.reach_right != null, before = l.reach_left != null && l.reach_right != null;
  const a = n.reach_left ?? 0, b = n.reach_right ?? 0;
  const weak: Side = !has ? "" : a < b * 0.8 ? "left" : b < a * 0.8 ? "right" : "";
  // the shorter side, or the average of both sides
  const far = (w: Week) => (weak ? w[`reach_${weak}`] ?? 0 : ((w.reach_left ?? 0) + (w.reach_right ?? 0)) / 2);
  return {
    id: "reach", name: "Safe reach", weak,
    say: !has ? "No circles game this week" : weak ? `Reaches less to the ${weak}` : "Reaches about the same to both sides",
    number: has ? cm(far(n)) : "", unit: weak ? `to the ${weak}` : "to each side",
    change: !before ? NONE : !has ? `Last week: ${cm(far(l))} to each side.`
      : compare(far(n) / Math.max(1, far(l)) - 1, REACH, `Further than last week (${cm(far(l))}).`, `Less than last week (${cm(far(l))}).`),
    idea: !has ? "Play the circles game." : weak ? `Practise slow leaning to the ${weak}, with support close by.` : "Practise all four directions.",
    what: "How far the patient moves the weight to each side in the circles game without stepping off. It shows how far they went, not how far they could go. We compare only games with the same difficulty.",
    raw: [raw("Left", n.reach_left, l.reach_left, " mm"), raw("Right", n.reach_right, l.reach_right, " mm"), raw("Front", n.reach_front, l.reach_front, " mm"),
      raw("Back", n.reach_back, l.reach_back, " mm"), raw("Circles", n.circles, l.circles)],
  };
}

function control(n: Week, l: Week): Result {
  const z = n.in_zone == null ? null : Math.round(n.in_zone), before = l.in_zone == null ? null : Math.round(l.in_zone);
  return {
    id: "control", name: "Control", weak: "",
    say: z == null ? "No voice balance this week" : z >= 70 ? "Stays in the zone most of the time" : z >= 40 ? "In the zone about half of the time" : "Outside the zone most of the time",
    number: z == null ? "" : `${z}%`, unit: "of the time in the zone",
    change: before == null ? NONE : z == null ? `Last week: ${before}% of the time.` : compare(z - before, ZONE, `More than last week (${before}%).`, `Less than last week (${before}%).`),
    idea: z == null ? "Do the voice balance exercise." : z >= 70 ? "Try a smaller zone." : z >= 40 ? "Keep the same zone." : "Try a larger zone.",
    what: "How long the patient stays close to the middle in the voice balance exercise. We compare only exercises with the same difficulty.",
    raw: [raw("Time in the zone", z, before, "%"), raw("Voice cues", n.cues, l.cues)],
  };
}

function practice(n: Week, l: Week, goal: Goal | null, kind?: GoalKind): Result {
  const days = n.days.filter((c) => c > 0).length;
  const many = (c: number) => `${c} ${c === 1 ? "exercise" : "exercises"}`, count = goal && kind === "sessions";
  return {
    id: "practice", name: "Practice", weak: "",
    say: !goal ? (days ? `Practised on ${days} ${days === 1 ? "day" : "days"} this week` : "No practice this week yet") : goal.done ? "The goal of this week is reached"
      : count ? `${goal.target - goal.now} more to reach the goal of this week` : `Goal: ${goal.target} ${goal.text}. Best this week: ${goal.now}`,
    number: String(n.count), unit: count ? `of ${many(goal.target)} this week` : n.count === 1 ? "exercise this week" : "exercises this week",
    change: `Last week: ${l.count}.`,
    idea: !goal ? "Set a goal together." : goal.done ? "Choose the next goal together." : "Plan the next exercise together.",
    what: "All tests and games of this week, from Sunday to Saturday. You and the patient choose the goal together.",
    raw: [raw("Exercises", n.count, l.count)],
  };
}

export const thisWeek = (d: Summary) => d.weeks[d.weeks.length - 1];
export const lastWeek = (d: Summary) => d.weeks[d.weeks.length - 2];
export function results(d: Summary): Result[] {
  const n = thisWeek(d), l = lastWeek(d);
  return [steadiness(n, l, d.weeks), sides(n, l), reach(n, l), control(n, l), practice(n, l, d.goal, d.patient.goal?.kind)];
}
