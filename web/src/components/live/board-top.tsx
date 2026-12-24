import { Feet } from "../shared/feet";
import type { LiveData } from "@/lib/api";
import { CELLS, counts } from "@/lib/board-words";

/** The board from above, front is up. The dot is the centre of pressure, the line is its way in the last 10 seconds.
 *  A sensor with more load has a larger circle. All positions are in mm, like on the real board. */
export function BoardTop({ data: d }: { data: LiveData }) {
  const x = d.cfg.width_mm / 2, y = d.cfg.length_mm / 2; // the sensors
  const trail = d.on_board ? d.sway?.trail.map(([a, b]) => `${a},${-b}`).join(" ") : "";
  return (
    <svg viewBox="-385 -240 770 480" className="w-full" role="img" aria-label="The board from above with the load of the four sensors and the centre of pressure">
      <rect x="-370" y="-185" width="740" height="370" rx="26" className="fill-level" />
      <g transform="scale(5)"><Feet className="fill-level-deep" /></g>
      <path d="M-370 0H370M0 -185V185" className="stroke-pine/25" strokeWidth="2" />
      {CELLS.map((c, i) => {
        const cx = i % 2 ? x : -x, cy = i < 2 ? -y : y, load = d.load[i], bad = d.cells[i].status !== "ok";
        const part = d.on_board && d.total ? (load ?? 0) / d.total : 0; // 0 .. 1 of the whole load
        return (
          <g key={c.name}>
            <circle cx={cx} cy={cy} r={16 + 60 * part} className={`transition-[r] duration-200 ${bad ? "fill-alert" : "fill-pine/30"}`} />
            <text x={cx} y={i < 2 ? -202 : 226} textAnchor="middle" fontSize="28" className={bad ? "fill-alert font-semibold" : "fill-ink"}>
              {bad ? "not working" : counts(load)}
            </text>
          </g>
        );
      })}
      <text y="-202" textAnchor="middle" fontSize="28" className="fill-soft">front</text>
      <text y="226" textAnchor="middle" fontSize="28" className="fill-soft">back</text>
      <polyline points={trail} fill="none" className="stroke-pine/60" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round" />
      {d.cop && <circle cx={d.cop[0]} cy={-d.cop[1]} r="14" className="fill-pine stroke-white" strokeWidth="4" />}
    </svg>
  );
}
