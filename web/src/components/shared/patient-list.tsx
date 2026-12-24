"use client";
import { useState } from "react";
import { Check, ChevronRight, Plus, Search } from "lucide-react";
import { cn } from "cn";
import { AddPatient } from "./add-patient";
import { BoardHelp } from "./board-line";
import { Page } from "./page";
import { FIELD } from "./told";
import { Button } from "@/components/ui/button";
import { NO_BOARD } from "@/hooks/use-board";
import { useRoster } from "@/hooks/use-roster";
import type { PatientName } from "@/lib/api";
import { dayShort } from "@/lib/levels";
import type { Place } from "@/lib/places";

const MANY = 8; // from here on there is a field to find a name
const FROM: Record<string, string> = { // only for the therapist: where the list comes from
  saved: "Every PC with the same Firebase project shows this list.",
  off: "Firebase is not connected. This is the list saved on this PC.",
  fake: "Example patients. Nothing is saved.",
};
type Props = { title: string; way: Place[]; choose?: boolean; onPick: (id: string) => void };

/** All patients. choose = the Patient Screen: a click says who is exercising. For the therapist a click opens the data. */
export function PatientList({ title, way, choose = false, onPick }: Props) {
  const { patients, active, cloud, load, again } = useRoster();
  const [adding, setAdding] = useState(false), [find, setFind] = useState("");
  const shown = patients?.filter((p) => p.name.toLowerCase().includes(find.trim().toLowerCase())) ?? [];
  const loading = cloud === "loading", offline = cloud === "offline";
  const problem = offline ? "The server is not running"
    : loading || cloud in FROM ? "" : "Firebase does not answer. This is the list saved on this PC.";
  const info = loading ? "Loading the newest list" : choose ? "" : FROM[cloud];

  const line = (
    <div className={cn("flex flex-wrap items-center gap-x-5 text-lg", choose ? "min-h-8" : "min-h-12")}>
      <p role="status" className={problem ? "font-semibold text-alert" : choose ? "" : "text-soft"}>{problem || info}</p>
      {offline && <BoardHelp board={{ ...NO_BOARD, state: "offline" }} />}
      {problem && !offline && <Button look="quiet" size="small" onClick={again}>Try again</Button>}
    </div>
  );
  return (
    <Page way={way} title={title} lime={choose} line={line}
      actions={<Button icon={Plus} disabled={!patients || offline} onClick={() => setAdding(true)}>Add a new patient</Button>}>
      <div className="page-x grid grid-cols-[minmax(0,1fr)] gap-4">
        {patients && patients.length > MANY && (
          <label className="relative block max-w-md">
            <span className="sr-only">Find a name</span><Search className="absolute top-3 left-4 size-6 text-soft" aria-hidden="true" />
            <input type="search" value={find} onChange={(e) => setFind(e.target.value)} placeholder="Find a name" className={FIELD + " pl-13"} />
          </label>
        )}
        {!patients && loading && [1, 2, 3].map((n) => <div key={n} className={cn("h-18 animate-pulse rounded-2xl", choose ? "bg-level-deep" : "bg-quiet")} />)}
        {patients && !patients.length && !loading && (
          <div><p className="mb-5 text-2xl">No patients yet.</p><Button look="main" icon={Plus} onClick={() => setAdding(true)}>Add the first patient</Button></div>
        )}
        {!!find && !shown.length && <p className="text-2xl">No patient with this name.</p>}
        <ul className={choose ? "grid gap-2 lg:grid-cols-2 lg:gap-3" : shown.length ? "border-t border-line" : ""}>
          {shown.map((p) => <li key={p.id}><Row patient={p} choose={choose} now={p.id === active} disabled={offline} onClick={() => onPick(p.id)} /></li>)}
        </ul>
      </div>
      <AddPatient open={adding} onOpen={setAdding} names={patients ?? []} choose={choose} load={load} onAdded={onPick} />
    </Page>
  );
}

type RowProps = { patient: PatientName; choose: boolean; now: boolean; disabled: boolean; onClick: () => void };
/** One patient, one big button. For the therapist also the last exercise. now = this patient is chosen now */
function Row({ patient: { name, last, week }, choose, now, disabled, onClick }: RowProps) {
  const look = choose ? "min-h-18 rounded-2xl bg-bubble px-6 hover:bg-white" : "min-h-20 border-b border-line px-3 hover:bg-quiet";
  const when = last == null ? "" : last ? "Last exercise: " + dayShort(last) : "No exercises yet"; // null = the list is still loading
  return (
    <button type="button" disabled={disabled} onClick={onClick}
      className={cn("flex w-full items-center gap-x-6 text-left disabled:pointer-events-none disabled:opacity-50", look)}>
      <span className="min-w-0 flex-1 items-center gap-x-6 py-2 md:flex">
        <bdi className="block min-w-0 flex-1 text-2xl font-semibold break-words">{name}</bdi>
        {!choose && <span className="block text-lg text-soft md:w-72">{when}</span>}
        {!choose && <span className="block text-lg text-soft max-md:hidden md:w-36">{!!week && `${week} this week`}</span>}
        {choose && now && <span className="flex items-center gap-2 text-lg"><Check className="size-6 text-pine" aria-hidden="true" />Chosen now</span>}
      </span>
      <ChevronRight className="size-7 shrink-0 text-pine" aria-hidden="true" />
    </button>
  );
}
