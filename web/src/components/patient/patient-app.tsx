"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { BubbleLevel } from "../shared/bubble-level";
import { ExerciseButtons, ExerciseList } from "../shared/exercise-list";
import { GoBack } from "../shared/go-back";
import { PreviewBar } from "../shared/preview-bar";
import { CirclesView } from "./circles-view";
import { Facts, GoalLine } from "./facts";
import { useBoard } from "@/hooks/use-board";
import { usePatient } from "@/hooks/use-patient";
import { useSession } from "@/hooks/use-session";
import { Circles } from "@/lib/exercises/circles";
import type { Preview } from "@/lib/preview";
import { headline, resultPart, resultText } from "@/lib/patient-words";
import { speak } from "@/lib/speech";

const MAIN = "min-h-18 rounded-full bg-pine px-10 text-2xl font-semibold text-white hover:bg-pine-deep md:min-h-24 md:px-14 md:text-4xl lg:min-h-20 lg:px-11 lg:text-3xl";
const QUIET = "min-h-16 rounded-full border-3 border-pine px-9 text-2xl font-semibold hover:bg-level-deep md:min-h-20 md:text-3xl lg:min-h-16 lg:text-2xl";

/** The patient screen of the chosen patient: choose an exercise, do it, see the result. */
export function PatientApp() {
  const [preview, setPreview] = useState<Preview>("live");
  const [locked, setLocked] = useState(() => typeof navigator === "undefined" || !navigator.userActivation?.hasBeenActive); // after a refresh "Begin" is needed: the browser allows the voice only after a click
  const { board, motion } = useBoard(preview);
  const { server, summary, load } = usePatient(), router = useRouter();
  const { view, session, start, stop } = useSession(board.state === "on", locked, summary);

  const broken = board.state !== "on" && board.state !== "empty" && board.state !== "loading";
  const say = useSlow(locked ? "Balance Board" : headline(board, view, summary), locked || view.stage !== "home" ? 0 : 600);
  const busy = view.stage === "waiting" || view.stage === "exercise", result = view.stage === "result";
  const choose = !locked && view.stage === "home" && !!summary && !broken && board.state !== "loading"; // step 2: the list of exercises
  const back = busy || result ? { onClick: () => { stop(); load(); } } : { to: "/patient" };
  useEffect(() => { if (server && !server.active) router.replace("/patient"); }, [server, router]); // nobody is chosen

  if (view.stage === "exercise" && session.exercise instanceof Circles) return <CirclesView game={session.exercise} view={view} title={say} name={summary?.patient.name} onStop={stop} />;

  return (
    <main className="relative grid min-h-dvh grid-rows-[auto_auto_1fr] overflow-hidden bg-level lg:grid-cols-[minmax(0,1fr)_min(58vw,92dvh)] lg:grid-rows-1">
      <header className="z-20 flex items-center justify-between gap-5 px-5 pt-4 md:px-10 md:pt-6 lg:absolute lg:top-[5dvh] lg:left-[6vw] lg:p-0">
        <GoBack {...back} className="hover:bg-level-deep" />
        {!choose && <p className="min-w-0 truncate text-2xl font-semibold" dir="auto">{summary?.patient.name}</p>}
      </header>
      <BubbleLevel motion={motion} on={result || locked || board.state === "on"} still={busy || result || locked}
        text={result ? resultText(view) : busy ? String(view.left) : undefined}
        part={result ? resultPart(view) : view.stage === "exercise" && view.phase !== "ready" ? view.left / view.all : undefined}
        className={`mx-auto mt-2 w-full ${choose ? "h-[24dvh] md:h-[32dvh]" : "h-[38dvh] md:h-[46dvh]"} lg:order-2 lg:mt-0 lg:h-dvh lg:scale-105`} />
      <div className={`z-10 flex flex-col px-[6vw] pb-20 lg:pr-0 ${choose ? "lg:justify-center lg:pt-[calc(5dvh+4rem)] lg:pb-[4dvh]" : "lg:py-[6dvh]"}`}>
        {choose && <h1 className="mt-3 text-5xl leading-tight font-semibold tracking-tight break-words md:text-6xl" dir="auto">{summary.patient.name}</h1>}
        {choose ? <p role="status" className="mt-1 text-2xl">{say}</p> : <h1 role="status" className="mt-3 max-w-[9em] text-[clamp(2.5rem,10.5vw,5.75rem)] leading-[1.02] font-semibold tracking-[-.035em] text-balance lg:my-auto lg:text-[clamp(3rem,5.4vw,6.5rem)]">{say}</h1>}
        <div className={`mt-6 text-[1.35rem] leading-snug md:text-4xl lg:text-[1.65rem] ${choose ? "lg:mt-5" : "lg:mt-0"}`}>
          {locked && <><button className={MAIN} onClick={() => { speak("Welcome."); setLocked(false); }}>Begin</button><p className="mt-4">This also turns on the voice.</p></>}
          {!locked && busy && (
            <>
              <p className="mb-6">{view.again ? "You stepped off, so the test starts again." : view.stage === "waiting" ? "It starts when you stand on the board." : view.phase === "ready" ? "Get ready." : view.kind === "voice" ? "The voice tells you where to lean." : "The number shows the seconds."}</p>
              <button className={QUIET} onClick={stop}>Stop</button>
            </>
          )}
          {!locked && result && summary && (
            <>
              {view.kind === "test" && <p className="max-w-[24em] lg:max-w-[19em]">Your steadiness score, from 0 to 100. It is our own scale. Compare it only with your own scores.</p>}
              <GoalLine summary={summary} />
              {view.saving && <p role="alert" className="mt-2 font-semibold text-alert">{view.saving === "trying" ? "Not saved yet. Trying again." : "The result was not saved. Please tell your therapist."}</p>}
              <div className="mt-7 flex flex-wrap gap-4">
                <button className={MAIN} onClick={() => { stop(); load(); }}>Finish</button>
                <ExerciseList title="What do you want to do?" onPick={go} className={QUIET}>Another exercise</ExerciseList>
              </div>
            </>
          )}
          {choose && (
            <>
              <h2 className="mb-3 text-3xl font-semibold tracking-tight">Choose an exercise</h2>
              <div className="mb-5 grid gap-2 lg:max-w-md"><ExerciseButtons onPick={go} className="bg-bubble px-6 py-3 hover:bg-white md:max-lg:py-5" /></div>
              <div className="text-xl"><Facts summary={summary} /></div>
            </>
          )}
        </div>
      </div>
      {board.fake && !busy && !result && <PreviewBar className="absolute bottom-3 left-3 lg:top-6 lg:right-6 lg:bottom-auto lg:left-auto" value={preview} onChange={setPreview} />}
    </main>
  );

  function go(kind: Parameters<typeof start>[0]) { setPreview("live"); start(kind); }
}

/** The text changes not faster than people can read. */
function useSlow(text: string, ms: number) {
  const [shown, setShown] = useState(text);
  useEffect(() => { const t = setTimeout(() => setShown(text), text === shown ? 0 : ms); return () => clearTimeout(t); }, [text, shown, ms]);
  return shown;
}
