"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
import { BubbleLevel } from "../shared/bubble-level";
import { TopBar } from "../shared/top-bar";
import { Choose, Saving, Trouble } from "./choose";
import { CirclesView } from "./circles-view";
import { GoalLine } from "./facts";
import { StandHere } from "./stand-here";
import { Button } from "@/components/ui/button";
import { useBoard } from "@/hooks/use-board";
import { usePatient } from "@/hooks/use-patient";
import { useSession } from "@/hooks/use-session";
import { boardText } from "@/lib/board-words";
import { Circles } from "@/lib/exercises/circles";
import { doneToday, KINDS, ORDER } from "@/lib/levels";
import { headline, hint, resultPart, resultText } from "@/lib/patient-words";
import { MENU, WHO } from "@/lib/places";

const BIG = "mb-5 max-w-[10em] text-[clamp(2.5rem,10vw,5.5rem)] leading-[1.02] font-semibold tracking-[-.035em] text-balance lg:text-[clamp(3rem,5.2vw,6.5rem)]";
const TEXT = "my-auto text-[1.35rem] leading-snug max-lg:pt-4 md:text-3xl lg:text-[clamp(1.4rem,1.9vw,2.25rem)]";

/** The patient screen of the chosen patient: choose an exercise, do it, see the result.
 *  Go Back is always on top left. The buttons of an exercise are always at the bottom left.
 *  Where Stop was, the next button is Finish: somebody who presses Stop two times must not start an exercise again.
 *  So on a phone Stop is only on the left half, like Finish.
 *  The list and the result have more text than an exercise, so in a small window (short:) their picture is smaller. */
export function PatientApp() {
  const { board, motion } = useBoard();
  const { server, summary } = usePatient(), router = useRouter();
  const { stage, kind, view, session, locked, begin, open, stop, leave } = useSession(board.state === "on", summary);

  const on = board.state === "on", result = stage === "result", over = result || stage === "stopped", problem = !over && boardText(board).problem;
  const say = useSlow(locked && !problem ? "Press Begin" : headline(board, view, summary), kind ? 0 : 600);
  const name = summary?.patient.name ?? "", done = doneToday(summary);
  const next = ORDER.find((k) => k !== kind && !done.includes(k)); // the first exercise that is not done today
  useEffect(() => { if (server && !server.active) router.replace(WHO.to); }, [server, router]); // nobody is chosen

  const bar = <TopBar lime way={[MENU, WHO]} here={name || "Exercises"} trail={!kind} onBack={kind ? leave : undefined}
    note={kind && <p className="min-w-0 text-right leading-tight"><bdi className="block truncate text-xl font-semibold">{name}</bdi>{KINDS[kind]}</p>} />;
  if (stage === "exercise" && session.exercise instanceof Circles) return <CirclesView bar={bar} game={session.exercise} view={view} title={say} onStop={stop} />;

  const again = () => { if (kind) open(kind); };
  return (
    <main className="min-h-dvh bg-level">
      {bar}
      <div className="page-x grid min-h-[calc(100dvh-4.5rem)] gap-x-8 max-lg:grid-rows-[auto_1fr] lg:grid-cols-[minmax(0,1fr)_min(50vw,100dvh-6rem)]">
        <div className={`mx-auto w-full lg:order-last lg:h-[calc(100dvh-6rem)] ${kind ? "h-[34dvh] md:h-[40dvh]" : "h-[22dvh] md:h-[30dvh]"} ${!kind || result ? "short:h-[18dvh]" : ""}`}>
          {stage === "waiting" && !locked ? <StandHere on={on} call={board.state === "empty"} />
            : <BubbleLevel motion={motion} on={!!kind || on} still={!!kind} className="size-full"
                text={result ? resultText(view) : stage === "exercise" ? String(view.left) : undefined}
                part={result ? resultPart(view) : stage === "exercise" && view.phase !== "ready" ? view.left / view.all : undefined} />}
        </div>
        <div className={`flex min-w-0 flex-col ${kind ? "lg:pb-[4dvh]" : "pb-[4dvh]"}`}>
          {!kind && summary && <Choose summary={summary} say={say} board={board} done={done} saving={view.saving} onPick={open} />}
          {kind && (
            <>
              <div className={TEXT + (result ? " short:text-[1.35rem]" : "")}>
                <h1 role="status" className={BIG + (result ? " short:mb-3 short:text-[2.5rem]" : "")}>{say}</h1>
                {problem ? <Trouble board={board} /> : <p className="max-w-[24em]">{locked ? "This turns on the voice." : hint(view, on)}</p>}
                {result && summary && <GoalLine summary={summary} />}
                {result && view.saving === "saved" && (
                  <p className="mt-1 flex items-center gap-2"><Check className="size-[1.1em] shrink-0" strokeWidth={2.5} aria-hidden="true" /><span>Saved for <bdi>{name}</bdi></span></p>
                )}
                <Saving saving={view.saving} what="The result" />
              </div>
              <div className="mt-6 flex flex-wrap gap-3 short:mt-0 max-lg:sticky max-lg:bottom-0 max-lg:bg-level max-lg:pt-4 max-lg:pb-[calc(4dvh+1rem)] max-md:grid max-md:grid-cols-2">
                {locked && <Button look="main" size="large" className="max-md:col-span-2" onClick={begin}>Begin</Button>}
                {stage === "exercise" && <Button look="main" size="large" onClick={stop}>Stop</Button>}
                {stage === "stopped" && <><Button look="main" size="large" onClick={leave}>Finish</Button><Button size="large" onClick={again}>Start again</Button></>}
                {result && (
                  <>
                    {next && <div className="basis-full max-md:col-span-2 max-md:grid"><Button look="main" size="large" onClick={() => open(next)}>Next: {KINDS[next]}</Button></div>}
                    <Button look={next ? "second" : "main"} size="large" onClick={leave}>Finish</Button>
                    <Button size="large" onClick={again}>Do it again</Button>
                  </>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </main>
  );
}

/** The text changes not faster than people can read. */
function useSlow(text: string, ms: number) {
  const [shown, setShown] = useState(text);
  useEffect(() => { const t = setTimeout(() => setShown(text), text === shown ? 0 : ms); return () => clearTimeout(t); }, [text, shown, ms]);
  return shown;
}
