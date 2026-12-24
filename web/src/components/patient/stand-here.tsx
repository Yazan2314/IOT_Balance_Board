import { Feet } from "../shared/feet";

/** Before an exercise: the board from above and where the feet go. on = somebody stands on it. call = the feet blink: step on */
export function StandHere({ on, call }: { on: boolean; call: boolean }) {
  return (
    <svg viewBox="-100 -100 200 200" className="size-full" role="img" aria-label="The board from above, with the place for the two feet">
      <circle r="98" className="fill-level-deep" />
      <rect x="-74" y="-37" width="148" height="74" rx="6" className="fill-bubble stroke-pine" strokeWidth="2.4" />
      <Feet className={`stroke-pine stroke-2 ${on ? "fill-pine" : "fill-level"} ${call ? "animate-pulse" : ""}`} />
    </svg>
  );
}
