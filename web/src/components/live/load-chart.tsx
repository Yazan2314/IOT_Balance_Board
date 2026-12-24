"use client";
import { useState } from "react";
import { counts } from "@/lib/board-words";

export const SECONDS = 40; // how much time the chart shows
export type Loads = [time: number, load: number][]; // time in ms

/** A round number above all values, for the top line of the chart: 1,461k becomes 2,000k */
function roundUp(most: number) {
  const ten = 10 ** Math.floor(Math.log10(most));
  return ten * [1, 2, 5, 10].find((n) => n * ten >= most)!;
}

/** The total load of the last 40 seconds. With the mouse on it you read an older value. */
export function LoadChart({ loads }: { loads: Loads }) {
  const [mouse, setMouse] = useState<number | null>(null); // 0 = left, 1 = right
  const end = loads.at(-1)?.[0] ?? 0, top = roundUp(Math.max(1000, ...loads.map((l) => l[1])));
  const x = (time: number) => 1 - (end - time) / (SECONDS * 1000), y = (load: number) => 1 - load / top; // 0 .. 1, from the left and from the top
  const line = loads.map(([time, load]) => `${(1000 * x(time)).toFixed(1)},${(200 * y(load)).toFixed(1)}`).join(" ");
  const far = (l: Loads[number]) => Math.abs(x(l[0]) - mouse!);
  const near = mouse == null || !loads.length ? null : loads.reduce((a, b) => (far(b) < far(a) ? b : a)); // the value next to the mouse
  const move = (e: React.PointerEvent) => { const box = e.currentTarget.getBoundingClientRect(); setMouse((e.clientX - box.left) / box.width); };
  const text = near ? `${Math.round((end - near[0]) / 1000)} seconds ago: ${counts(near[1])}` : loads.length ? `Now: ${counts(loads.at(-1)![1])}` : "";
  return (
    <figure className="text-base text-soft">
      <figcaption className="mb-3 flex flex-wrap items-baseline justify-between gap-x-6 text-lg">
        <b className="font-semibold text-ink">Total load, last {SECONDS} seconds</b><span className="tabular-nums">{text}</span>
      </figcaption>
      <div className="grid grid-cols-[4.5rem_1fr]">
        <div className="flex h-44 flex-col justify-between text-right tabular-nums [&>span]:-my-3 [&>span]:pr-3">
          <span>{counts(top)}</span><span>{counts(top / 2)}</span><span>0</span>
        </div>
        <div className="relative h-44" onPointerMove={move} onPointerLeave={() => setMouse(null)}>
          <svg viewBox="0 0 1000 200" preserveAspectRatio="none" className="size-full overflow-visible" role="img" aria-label="Total load in sensor counts">
            <g fill="none" className="[&>*]:[vector-effect:non-scaling-stroke]">
              <path d="M0 0H1000M0 100H1000M0 200H1000" className="stroke-line" />
              <polyline points={line} className="stroke-pine" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
              {near && <path d={`M${1000 * x(near[0])} 0V200`} className="stroke-ink" />}
            </g>
          </svg>
          {near && <i className="absolute size-3 -translate-1/2 rounded-full bg-pine ring-2 ring-white" style={{ left: `${100 * x(near[0])}%`, top: `${100 * y(near[1])}%` }} />}
        </div>
        <div className="col-start-2 mt-2 flex justify-between"><span>{SECONDS} seconds ago</span><span>now</span></div>
      </div>
    </figure>
  );
}
