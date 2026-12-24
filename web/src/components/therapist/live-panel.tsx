import { BubbleLevel } from "../shared/bubble-level";
import type { Motion } from "@/hooks/use-board";
import type { Live } from "@/lib/api";
import { KINDS } from "@/lib/levels";

/** While an exercise runs: the movement of the patient, live. The patient does not see this movement in the test. */
export function LivePanel({ live, motion, on }: { live: Live; motion: React.RefObject<Motion>; on: boolean }) {
  const counting = live.phase === "running" || live.phase === "paused";
  return (
    <div className="grid justify-items-center gap-2 py-6 text-center">
      <BubbleLevel motion={motion} on={on} className="max-h-[46dvh] w-full short:max-h-[22dvh]" />
      <p className="text-3xl font-semibold">{KINDS[live.page as keyof typeof KINDS]}</p>
      <p className="min-h-8 text-xl">
        {counting && `${live.left} ${live.left === 1 ? "second" : "seconds"} left`}
        {counting && live.page === "game" && `, ${live.score} ${live.score === 1 ? "circle" : "circles"} reached`}
        {counting && live.page === "voice" && `, ${live.score} voice ${live.score === 1 ? "cue" : "cues"}`}
      </p>
    </div>
  );
}
