"use client";
import { AnimatePresence, motion } from "framer-motion";
import type { Summary, Week } from "@/lib/api";
import { lastWeek, thisWeek, type Result, type Side } from "@/lib/results";

const MX = 320, MY = 232; // the middle of the board in the picture (640 x 460). The board is drawn 74 x 37 cm
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const label = "fill-ink text-[21px]";

/** The patient from above. The picture shows the result that is open in the list. */
export function BodyFigure({ result, summary }: { result: Result; summary: Summary }) {
  const now = thisWeek(summary), last = lastWeek(summary), empty = result.number === "";
  const layer = empty ? null
    : result.id === "steadiness" ? <Sway now={now} last={last} />
    : result.id === "reach" ? <Reach now={now} last={last} weak={result.weak} />
    : result.id === "control" ? <Zone now={now} last={last} /> : null;
  const under = { practice: "One pair of feet for each day of this week", sides: "Seen from above, front is up",
    control: "The ring is full when all the time is in the zone", steadiness: "Dark: this week. Dashed: last week", reach: "Dark: this week. Dashed: last week" }[result.id];
  return (
    <figure>
      <svg viewBox="0 52 640 336" className="w-full" role="img" aria-label={`${result.say}. ${result.number} ${result.unit}`}>
        <AnimatePresence mode="wait" initial={false}>
          <motion.g key={result.id + summary.patient.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
            {result.id === "practice" ? <Practice days={now.days} /> : (
              <>
                <rect x="40" y="92" width="560" height="280" rx="14" className="fill-white" />
                <g opacity={layer ? 0.32 : 1}><Body weak={result.id === "sides" ? result.weak : ""} /></g>
                {layer}
              </>
            )}
          </motion.g>
        </AnimatePresence>
      </svg>
      <figcaption className="pb-3 text-center text-lg print:pb-0 print:text-[9pt]">{empty && result.id !== "practice" ? "No result this week" : under}</figcaption>
    </figure>
  );
}

/** Feet, shoulders and head from above. The weaker side gets the main colour. */
function Body({ weak }: { weak: Side }) {
  const half = (side: Side) => (
    <g transform={side === "right" ? `matrix(-1 0 0 1 ${2 * MX} 0)` : undefined} strokeWidth="3" className={`stroke-pine ${weak === side ? "fill-pine" : "fill-bubble"}`}>
      {TOES.map(([x, y, r]) => <ellipse key={x} cx={x} cy={y} rx={r} ry={r * 1.25} />)}
      <path d="M236 250 C232 212 219 186 224 168 C229 152 270 143 285 152 C297 161 290 200 284 250Z" />
      <path d={`M${MX} 212 C270 208 204 208 176 224 C146 241 146 296 176 308 C204 318 270 316 ${MX} 314Z`} />
    </g>
  );
  return (
    <>
      {half("left")}{half("right")}
      <path d={`M${MX - 9} 210 Q${MX} 188 ${MX + 9} 210Z`} className="fill-ink" />
      <ellipse cx={MX - 47} cy="264" rx="8" ry="13" className="fill-ink" /><ellipse cx={MX + 47} cy="264" rx="8" ry="13" className="fill-ink" />
      <ellipse cx={MX} cy="260" rx="46" ry="55" className="fill-ink" />
    </>
  );
}
const TOES = [[277, 134, 11], [257, 133, 7.5], [242, 138, 7], [230, 146, 6], [220, 157, 5.5]]; // the left foot: x, y, size

/** The dashed line of last week. The white line under it keeps it visible on the dark shape. */
const Dashed = ({ d }: { d: string }) => (
  <g fill="none" strokeWidth="3" strokeLinejoin="round">
    <path d={d} className="stroke-white" /><path d={d} className="stroke-ink" strokeDasharray="8 7" />
  </g>
);

/** How much the patient moved while standing still: a circle with the same area, drawn larger than real. */
function Sway({ now, last }: { now: Week; last: Week }) {
  const circle = (r: number) => `M${MX - r} ${MY}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
  const r = (area: number | null) => Math.min(130, Math.sqrt((area ?? 0) / Math.PI) * 7);
  return (
    <>
      <motion.circle cx={MX} cy={MY} className="fill-pine" initial={{ r: r(last.area_mm2 ?? now.area_mm2) }} animate={{ r: r(now.area_mm2) }} transition={{ duration: 0.7, ease: "easeOut" }} />
      {last.area_mm2 != null && <Dashed d={circle(r(last.area_mm2))} />}
    </>
  );
}

type Way = "left" | "right" | "front" | "back";
/** How far to each side, drawn larger than real. */
function Reach({ now, last, weak }: { now: Week; last: Week; weak: Side }) {
  const value = (w: Week, s: Way) => w[`reach_${s}`] ?? 0;
  const most = (...list: Way[]) => Math.max(1, ...list.flatMap((s) => [value(now, s), value(last, s)]));
  const k = Math.min(2.8, 170 / most("left", "right"), 96 / most("front", "back"));
  const shape = (w: Week) => `M${MX - value(w, "left") * k} ${MY}L${MX} ${MY - value(w, "front") * k}L${MX + value(w, "right") * k} ${MY}L${MX} ${MY + value(w, "back") * k}Z`;
  const cm = (s: Way) => (value(now, s) / 10).toFixed(1) + " cm";
  const text = (x: number, y: number, s: Way, anchor: "start" | "middle" | "end") => (
    <text x={x} y={y} textAnchor={anchor} className={`${label} ${weak === s ? "font-bold" : ""}`}>{s} {cm(s)}</text>
  );
  return (
    <>
      <path d={shape(now)} className="fill-pine" strokeLinejoin="round" />
      {last.reach_left != null && <Dashed d={shape(last)} />}
      <circle cx={MX} cy={MY} r="6" className="fill-white" />
      {text(56, 122, "left", "start")}{text(584, 122, "right", "end")}
      {text(MX, 78, "front", "middle")}{text(584, 356, "back", "end")}
    </>
  );
}

/** Full ring = all the time in the zone. */
function Zone({ now, last }: { now: Week; last: Week }) {
  const part = (now.in_zone ?? 0) / 100, mark = last.in_zone == null ? null : (last.in_zone / 100) * 2 * Math.PI - Math.PI / 2;
  return (
    <g transform={`translate(${MX} ${MY})`}>
      <circle r="98" fill="none" className="stroke-level" strokeWidth="26" />
      <motion.circle r="98" fill="none" className="stroke-pine" strokeWidth="26" transform="rotate(-90)" initial={{ pathLength: 0 }} animate={{ pathLength: part }} transition={{ duration: 0.7, ease: "easeOut" }} />
      {mark != null && (
        <>
          <line x1={80 * Math.cos(mark)} y1={80 * Math.sin(mark)} x2={118 * Math.cos(mark)} y2={118 * Math.sin(mark)} className="stroke-ink" strokeWidth="5" />
          <text x={128 * Math.cos(mark)} y={128 * Math.sin(mark) + 6} textAnchor={Math.cos(mark) < 0 ? "end" : "start"} className={label}>last week</text>
        </>
      )}
    </g>
  );
}

/** One pair of feet for each day. Full = exercise done. */
function Practice({ days }: { days: number[] }) {
  const today = new Date().getDay();
  return (
    <>
      {days.map((n, i) => (
        <g key={i} transform={`translate(${50 + i * 90} 180)`} className={n ? "fill-pine stroke-pine" : "fill-none stroke-pine"} strokeWidth="3" strokeDasharray={!n && i > today ? "5 6" : undefined}>
          <rect x="-28" width="23" height="76" rx="11.5" /><rect x="5" width="23" height="76" rx="11.5" />
          <text y="116" textAnchor="middle" stroke="none" className={`${label} ${i === today ? "font-bold" : ""}`}>{i === today ? "Today" : DAYS[i]}</text>
          {n > 0 && <text y="-20" textAnchor="middle" stroke="none" className={`${label} font-bold`}>{n}</text>}
        </g>
      ))}
    </>
  );
}
