"use client";
import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { TriangleAlert } from "lucide-react";
import { BubbleLevel } from "../shared/bubble-level";
import { ExerciseList } from "../shared/exercise-list";
import { GoBack } from "../shared/go-back";
import { PreviewBar } from "../shared/preview-bar";
import { BoardTools } from "./board-tools";
import { BodyFigure } from "./body-figure";
import { History } from "./history";
import { LivePanel } from "./live-panel";
import { Plan } from "./plan";
import { ResultRow } from "./result-row";
import { Told } from "../shared/told";
import { useAction } from "@/hooks/use-action";
import { useBoard, type Board } from "@/hooks/use-board";
import { usePatient } from "@/hooks/use-patient";
import { get, post, type Kind, type Live } from "@/lib/api";
import { KINDS, levelText } from "@/lib/levels";
import type { Preview } from "@/lib/preview";
import { results, type ResultId } from "@/lib/results";

const MAIN = "min-h-16 rounded-full bg-pine px-9 text-2xl font-semibold text-white hover:bg-pine-deep disabled:bg-soft";
const SHOWS: Record<Kind, ResultId> = { test: "steadiness", game: "reach", voice: "control" }; // the result that belongs to an exercise

/** The one status of the page. problem = something must be repaired */
function status(b: Board, live: Live | null, other: string, locked: boolean): { text: string; problem?: boolean } {
  switch (b.state) {
    case "loading": return { text: "Connecting to the board" };
    case "offline": return { text: "No connection. Start the server on this PC: python live_demo/server.py", problem: true };
    case "no-data": return { text: "No data from the board. Check the USB cable.", problem: true };
    case "sensor": return { text: `The ${b.badCell} sensor is not working. Check its wires.`, problem: true };
  }
  if (live) {
    const name = KINDS[live.page as Kind];
    return { text: { waiting: `${name}: waiting for the patient to step on the board`, ready: `${name}: starts now`, running: `${name} is running`, paused: `${name} is paused. The patient stepped off` }[live.phase as string] ?? `${name} is ending` };
  }
  if (other) return { text: `${other} is doing an exercise now` };
  if (locked) return { text: "Press Begin on the patient screen" };
  if (b.state === "empty") return { text: "Nobody is on the board" };
  return { text: "On the board, " + (b.restless ? "moving a lot" : b.lean ? `leaning ${b.lean}` : "standing steady") };
}

/** Everything about one patient: /app/therapist/patient?id=...  Looking at it does not change who is exercising. */
export function PatientData() {
  const id = useSearchParams().get("id") ?? "";
  const [preview, setPreview] = useState<Preview>("live");
  const [open, setOpen] = useState<ResultId>("sides");
  const [fresh, setFresh] = useState(false); // the newest results of the other PCs are here
  const { board, motion } = useBoard(preview);
  const { server, summary, load, problem } = usePatient(700, id);
  const { run, told } = useAction(load);

  useEffect(() => { get("/api/patients").catch(() => {}).then(() => setFresh(true)); }, [id]);

  const screen = !!server?.screen_open, locked = screen && !!server?.live.locked;
  const busy = screen && server?.live.page && server.live.page !== "home" ? (server.live as Live) : null;
  const live = server?.active === id ? busy : null, other = busy && !live ? server?.patients.find((p) => p.id === server.active)?.name ?? "Another patient" : "";
  const now = status(board, live, other, locked), list = summary ? results(summary) : [], shown = list.find((r) => r.id === open);
  const choose = () => post("/api/patient/select", { id }); // from now on this patient is exercising
  const command = (page: Kind | "home", action: "start" | "stop") => run(async () => { if (action === "start") await choose(); await post("/api/command", { page, action }); });

  return (
    <main className="min-h-dvh pb-16">
      <div className="px-5 pt-5 md:px-10"><GoBack to="/therapist/patients" /></div>
      <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-5 px-5 py-5 md:px-10">
        <div className="min-w-0">
          <h1 className="text-4xl leading-tight font-semibold tracking-tight break-words md:text-5xl">{summary ? <><bdi>{summary.patient.name}</bdi>&apos;s Data</> : "Patient Data"}</h1>
          <p role="status" className={`flex min-h-14 items-center gap-3 text-xl ${now.problem ? "font-semibold text-alert" : ""}`}>
            {now.problem ? <TriangleAlert className="size-8 shrink-0" aria-hidden="true" /> : <BubbleLevel motion={motion} on={board.state === "on"} className="size-14 shrink-0" />}
            {now.text}
          </p>
          <Told told={told} />
        </div>
        {board.fake && <PreviewBar className="order-last lg:order-none lg:ml-auto" value={preview} onChange={setPreview} />}
        {!summary ? null
          : live ? <button className={MAIN} onClick={() => command(live.page, "stop")}>Stop</button>
          : server && !screen ? <button className={MAIN} onClick={() => { run(choose); window.open("/app/patient/exercises", "patient"); }}>Open the patient screen</button>
          : <ExerciseList title="Start an exercise" disabled={locked || !!other} className={MAIN} onPick={(kind) => { setOpen(SHOWS[kind]); command(kind, "start"); }}
              more={(kind) => (kind === "test" ? "30 seconds, always the same" : levelText(kind, summary.patient.difficulty[kind] ?? null))}>Start an exercise</ExerciseList>}
      </header>

      {!summary && <p className="mx-5 rounded-3xl bg-level p-10 text-3xl font-semibold md:mx-10">{board.state === "offline" ? "The results are shown again when the server runs" : fresh && (problem || !id) ? "This patient was not found. Go back and choose one from the list" : "Loading the data of this patient"}</p>}
      {summary && shown && (
        <>
          <div className="lg:grid lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:items-start">
            <section aria-label={live ? "Live" : "Picture of the result"} className={`${live ? "grid" : "hidden"} content-center bg-level px-8 max-lg:mb-5 lg:sticky lg:top-5 lg:grid lg:h-[calc(100dvh-12rem)] lg:min-h-96 lg:rounded-r-[3rem]`}>
              {live ? <LivePanel live={live} motion={motion} on={board.state === "on"} /> : <BodyFigure result={shown} summary={summary} />}
            </section>
            <section aria-label="Results of this week" className="md:px-6">
              <h2 className="px-5 pt-2 pb-3 text-xl md:px-7">This week compared with last week</h2>
              <ul className="grid gap-1">
                {list.map((r) => (
                  <ResultRow key={r.id} result={r} open={r.id === open} onOpen={() => setOpen(r.id)}>
                    <div className="-mx-1 mb-4 rounded-2xl bg-level lg:hidden"><BodyFigure result={r} summary={summary} /></div>
                  </ResultRow>
                ))}
              </ul>
              <p className="max-w-[60ch] px-5 pt-6 text-lg text-soft md:px-7">Each patient is compared only with their own results, on the same board and the same standing place. The app gives ideas, you decide. This is not a medical diagnosis.</p>
            </section>
          </div>
          <Part title="Plan"><Plan summary={summary} load={load} /></Part>
          <Part title="Exercises and notes"><History key={summary.patient.id} summary={summary} /></Part>
        </>
      )}
      {server && summary && <Part title="Board"><BoardTools server={server} /></Part>}
    </main>
  );
}

function Part({ title, children }: { title: string; children: React.ReactNode }) {
  return <section aria-label={title} className="px-5 pt-20 md:px-10"><h2 className="mb-8 text-4xl font-semibold tracking-tight">{title}</h2>{children}</section>;
}
