import { BodyFigure } from "./body-figure";
import { LivePanel } from "./live-panel";
import { ResultRow } from "./result-row";
import type { Motion } from "@/hooks/use-board";
import type { Live, Summary } from "@/lib/api";
import { results, type ResultId } from "@/lib/results";

type Props = { summary: Summary; open: ResultId; onOpen: (id: ResultId) => void; live: Live | null; motion: React.RefObject<Motion>; on: boolean };

const PICTURE = "content-center bg-level px-8 max-lg:mb-5 lg:sticky lg:top-24 lg:grid lg:h-[calc(100dvh-20rem)] lg:min-h-96 lg:rounded-r-[3rem]";

/** The five results of this week. On the left: the picture of the open result, or the movement while an exercise runs (live). */
export function Results({ summary, open, onOpen, live, motion, on }: Props) {
  const list = results(summary), shown = list.find((r) => r.id === open)!;
  return (
    <div className="lg:grid lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:items-start">
      <section aria-label={live ? "Live" : "Picture of the result"} className={`${live ? "grid" : "hidden"} ${PICTURE}`}>
        {live ? <LivePanel live={live} motion={motion} on={on} /> : <BodyFigure result={shown} summary={summary} />}
      </section>
      <section aria-label="Results of this week" className="md:pr-[calc(var(--side)-1.75rem)] md:pl-[calc(var(--side)-1.75rem)] lg:pl-6">
        <h2 className="px-5 pb-3 text-xl md:px-7">This week compared with last week</h2>
        <ul className="grid gap-1">
          {list.map((r) => (
            <ResultRow key={r.id} result={r} open={r.id === open} onOpen={() => onOpen(r.id)}>
              <div className="-mx-1 mb-4 rounded-2xl bg-level lg:hidden"><BodyFigure result={r} summary={summary} /></div>
            </ResultRow>
          ))}
        </ul>
        <p className="max-w-[60ch] px-5 pt-6 text-lg text-soft md:px-7">
          Each patient is compared only with their own results, on the same board and the same standing place.
          The app gives ideas, you decide. This is not a medical diagnosis.
        </p>
      </section>
    </div>
  );
}
