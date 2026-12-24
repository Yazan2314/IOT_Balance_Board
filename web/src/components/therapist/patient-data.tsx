"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Tabs } from "@base-ui/react/tabs";
import { BoardLine } from "../shared/board-line";
import { Page } from "../shared/page";
import { SetZero } from "../shared/set-zero";
import { Told } from "../shared/told";
import { History } from "./history";
import { Plan } from "./plan";
import { Results } from "./results";
import { StartWindow } from "./start-window";
import { Button, button } from "@/components/ui/button";
import { useAction } from "@/hooks/use-action";
import { useBoard } from "@/hooks/use-board";
import { usePatient } from "@/hooks/use-patient";
import { get, post, type Kind, type Live } from "@/lib/api";
import { KINDS } from "@/lib/levels";
import { dataOf, MENU, PARTS, PATIENTS, THERAPIST, type Part } from "@/lib/places";
import type { ResultId } from "@/lib/results";

const GIVES: Record<Kind, ResultId> = { test: "steadiness", game: "reach", voice: "control" }; // the result that an exercise gives
const RUNS = ["waiting", "ready", "running", "paused"]; // the exercise is not over yet
const TAB = "min-h-13 min-w-11 shrink-0 border-y-4 border-transparent text-lg font-semibold text-soft sm:text-xl " +
  "hover:text-ink data-active:border-b-pine data-active:text-ink";

/** What the patient screen does now, in one sentence */
function liveText({ page, locked, phase }: Live) {
  if (page === "home") return "";
  const name = KINDS[page];
  if (locked) return `${name}: press Begin on the patient screen`;
  return {
    home: "",
    waiting: `${name}: waiting for the patient to step on the board`,
    ready: `${name} starts now`,
    running: `${name} is running`,
    paused: `${name} is paused. The patient stepped off`,
    done: `${name} is ending`,
    result: `${name} is finished`,
    stopped: `${name} was stopped. Nothing was saved`,
  }[phase];
}

/** Everything about one patient: /app/therapist/patient?id=...&show=results  Looking at it does not change who is exercising. */
export function PatientData() {
  const q = useSearchParams(), id = q.get("id") ?? "";
  const show = (Object.keys(PARTS) as Part[]).find((p) => p === q.get("show")) ?? "results";
  const [picked, setPicked] = useState<ResultId>("sides"); // the open result
  const [choosing, setChoosing] = useState(false); // the window with the exercises is open
  const [fresh, setFresh] = useState(false); // the newest results of the other PCs are here
  const { board, motion } = useBoard();
  const { server, summary, load, problem } = usePatient(700, id);
  const { run, told } = useAction(load);
  useEffect(() => { get("/api/patients").catch(() => {}).then(() => setFresh(true)); }, [id]);

  const name = summary?.patient.name ?? "";
  const screen = !!server?.screen_open; // a patient screen is open somewhere
  const live = screen && server?.live.page ? (server.live as Live) : null, runs = !!live && RUNS.includes(live.phase);
  const mine = server?.active === id; // this patient is the one who is exercising
  const other = runs && !mine ? server?.patients.find((p) => p.id === server.active) : undefined;

  /** From now on this patient is exercising. If no patient screen is open, we open one. */
  const start = (kind?: Kind) => run(async () => {
    setChoosing(false);
    if (kind) setPicked(GIVES[kind]);
    await post("/api/patient/select", { id });
    if (screen) return kind && post("/api/command", { page: kind, action: "start" });
    // a window of its own, to put on the second screen
    const opened = window.open("/app/patient/exercises" + (kind ? "?do=" + kind : ""), "patient", "popup,width=1280,height=800");
    if (!opened) throw new Error("The browser blocked the new window. Allow it for this page, then try again.");
    opened.focus();
  });
  const stop = () => run(() => post("/api/command", { page: "home", action: "stop" }));
  /** Open another part of the page. The address remembers it, so Go Back from a summary opens the same part. */
  const turn = (part: Part) => window.history.replaceState(null, "", dataOf(id, name, part).to.replace(/^[^?]*/, ""));

  const action = runs && mine
    ? <Button look="main" onClick={stop}>Stop the exercise</Button>
    : <Button look="main" disabled={!!other || board.state === "offline"} onClick={() => setChoosing(true)}>Start an exercise</Button>;
  const line = (
    <>
      <BoardLine board={board} motion={motion} text={other ? `${other.name} is exercising now` : live && mine ? liveText(live) : ""}>
        {other && <Link href={dataOf(other.id, other.name).to} className={button({ look: "quiet", size: "small" })}>Open this patient</Link>}
        {!runs && <SetZero board={board} look="quiet" />}
      </BoardLine>
      <Told told={told} />
    </>
  );
  const none = board.state === "offline" ? "The results are shown again when the server runs."
    : fresh && (problem || !id) ? "This patient was not found." : "Loading the data of this patient";

  return (
    <Page way={[MENU, THERAPIST, PATIENTS]} here={name || "Patient Data"} title={name ? <><bdi>{name}</bdi>&apos;s Data</> : "Patient Data"}
      actions={summary && action} line={line}>
      {!summary && (
        <div className="page-x grid justify-items-start gap-5 text-2xl">
          <p>{none}</p>
          {none.includes("not found") && <Link href={PATIENTS.to} className={button({ look: "main" })}>Open the Patient List</Link>}
        </div>
      )}
      {summary && (
        <Tabs.Root value={show} onValueChange={turn}>
          <Tabs.List className="page-x flex gap-x-5 overflow-x-auto border-b border-line sm:gap-x-8">
            {Object.entries(PARTS).map(([part, title]) => <Tabs.Tab key={part} value={part} className={TAB}>{title}</Tabs.Tab>)}
          </Tabs.List>
          <Tabs.Panel value="results" className="pt-6">
            <Results summary={summary} open={picked} onOpen={setPicked} live={runs && mine ? live : null} motion={motion} on={board.state === "on"} />
          </Tabs.Panel>
          {/* keepMounted: a goal that is not saved yet stays there when you look at another part */}
          <Tabs.Panel value="plan" className="page-x pt-8" keepMounted><Plan key={id} summary={summary} load={load} /></Tabs.Panel>
          <Tabs.Panel value="notes" className="page-x pt-8"><History key={id} summary={summary} load={load} server={server} /></Tabs.Panel>
        </Tabs.Root>
      )}
      {summary && <StartWindow open={choosing} onOpen={setChoosing} summary={summary} board={board} screen={screen} onStart={start} />}
    </Page>
  );
}
