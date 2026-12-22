import type { Summary } from "@/lib/api";
import { lastWeek, thisWeek, trend } from "@/lib/results";

/** Home: better or not than last week, and the goal. */
export function Facts({ summary: d }: { summary: Summary }) {
  const better = { better: "Steadier than last week", same: "About as steady as last week", more: "More movement than last week",
    first: "Your first score. Compare it next week", none: "No standing test this week yet" }[trend(thisWeek(d), lastWeek(d))];
  return (
    <>
      <p className="font-semibold">{better}</p>
      <GoalLine summary={d} />
      {d.goal?.note && <p dir="auto">My goal: {d.goal.note}</p>}
    </>
  );
}

export function GoalLine({ summary: d }: { summary: Summary }) {
  const g = d.goal, kind = d.patient.goal?.kind;
  if (!g || !kind) return null;
  const what = { sessions: "exercises this week", steadiness: "points for steadiness", circles: "circles in one game" }[kind];
  return <p className="mt-1">{g.done ? "Goal reached: " : ""}{g.now} of {g.target} {what}</p>;
}
