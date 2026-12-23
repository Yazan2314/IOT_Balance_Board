"use client";
import { useState } from "react";
import { FIELD, SOLID, Told } from "../shared/told";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAction } from "@/hooks/use-action";
import { post, type GoalKind, type Patient, type Summary } from "@/lib/api";
import { KINDS, LEVELS } from "@/lib/levels";

/** Difficulty and goal of this patient. */
export function Plan({ summary, load }: { summary: Summary; load: () => Promise<void> }) {
  const p = summary.patient;
  return (
    <div className="grid gap-x-16 gap-y-12 lg:grid-cols-[1.35fr_1fr]">
      <div>
        <Difficulty game="game" patient={p} load={load} />
        <Difficulty game="voice" patient={p} load={load} />
        <p className="mt-6 max-w-[60ch] text-lg text-soft">The standing test is always the same, so its results can be compared.</p>
      </div>
      <GoalForm key={p.id} patient={p} load={load} />
    </div>
  );
}

function Difficulty({ game, patient, load }: { game: "game" | "voice"; patient: Patient; load: () => Promise<void> }) {
  const { run, told } = useAction(load);
  const now = patient.difficulty[game];
  const save = (key: string, value: number) => run(() => post("/api/patient/difficulty", { id: patient.id, game, values: { ...now, [key]: value } }), "Saved. Used from the next start.");
  return (
    <div className="mb-10">
      <div className="mb-3 flex flex-wrap items-baseline gap-x-5"><h3 className="text-2xl font-semibold">{KINDS[game]}</h3><Told told={told} /></div>
      {LEVELS[game].map((c) => (
        <fieldset key={c.key} className="mb-3 items-center gap-6 sm:flex">
          <legend className="float-left w-56 text-lg">{c.name}</legend>
          <div className="flex flex-wrap gap-1 max-sm:clear-both">
            {c.options.map(([value, text, more]) => (
              <label key={value} title={more} className="cursor-pointer">
                <input type="radio" name={`${game}-${c.key}`} checked={now[c.key] === value} onChange={() => save(c.key, value)} className="peer sr-only" />
                <span className="flex min-h-12 w-24 items-center sm:w-28 justify-center rounded-full text-lg font-semibold peer-checked:bg-pine peer-checked:text-white peer-focus-visible:outline-4 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink peer-[&:not(:checked)]:hover:bg-level">{text}</span>
              </label>
            ))}
          </div>
        </fieldset>
      ))}
    </div>
  );
}

const GOALS: { value: GoalKind | "none"; label: string }[] = [
  { value: "none", label: "No goal" }, { value: "sessions", label: "Exercises each week" },
  { value: "steadiness", label: "Steadiness score" }, { value: "circles", label: "Circles in one game" }];

function GoalForm({ patient, load }: { patient: Patient; load: () => Promise<void> }) {
  const [kind, setKind] = useState<GoalKind | "none">(patient.goal?.kind ?? "none");
  const [target, setTarget] = useState(String(patient.goal?.target ?? 3));
  const [note, setNote] = useState(patient.goal?.note ?? "");
  const { run, told } = useAction(load);
  const save = (e: React.FormEvent) => {
    e.preventDefault();
    run(() => post("/api/patient/goal", { id: patient.id, kind: kind === "none" ? "" : kind, target: +target, note }), "Goal saved");
  };
  return (
    <form onSubmit={save} className="grid h-fit gap-5 rounded-3xl bg-level p-6 md:p-8">
      <h3 className="text-2xl font-semibold">Goal, chosen together</h3>
      <div><span id="goal-kind" className="mb-1 block text-lg">What</span>
        <Select value={kind} items={GOALS} onValueChange={(v) => v && setKind(v)}>
          <SelectTrigger aria-labelledby="goal-kind" className={FIELD + " h-12!"}><SelectValue /></SelectTrigger>
          <SelectContent alignItemWithTrigger={false} className="rounded-2xl p-2 ring-2 ring-ink">{GOALS.map((g) => <SelectItem key={g.value} value={g.value} className="min-h-12 rounded-xl px-4 text-lg">{g.label}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      {kind !== "none" && (
        <>
          <label className="text-lg">Target<input type="number" min={1} max={100} required value={target} onChange={(e) => setTarget(e.target.value)} className={"mt-1 " + FIELD} /></label>
          <label className="text-lg">In the patient&apos;s own words<input value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} dir="auto" placeholder="Walk to the shop without a stick" className={"mt-1 placeholder:text-soft " + FIELD} /></label>
        </>
      )}
      <div className="flex flex-wrap items-center gap-4"><button className={SOLID}>Save goal</button><Told told={told} /></div>
    </form>
  );
}
