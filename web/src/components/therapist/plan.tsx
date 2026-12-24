"use client";
import { useState } from "react";
import { Choice } from "../shared/choice";
import { FIELD, Told } from "../shared/told";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAction } from "@/hooks/use-action";
import { post, type GoalKind, type Patient, type Summary } from "@/lib/api";
import { KINDS, LEVELS } from "@/lib/levels";

/** Difficulty and goal of this patient. */
export function Plan({ summary, load }: { summary: Summary; load: () => Promise<void> }) {
  const p = summary.patient;
  return (
    <div className="grid gap-x-16 gap-y-12 lg:grid-cols-[1.5fr_1fr]">
      <div className="grid h-fit gap-10">
        <Difficulty game="game" patient={p} load={load} />
        <Difficulty game="voice" patient={p} load={load} />
        <p className="max-w-[60ch] text-lg text-soft">The standing test is always the same, so its results can be compared.</p>
      </div>
      <GoalForm patient={p} load={load} />
    </div>
  );
}

/** One click changes the difficulty, no Save button. */
function Difficulty({ game, patient, load }: { game: "game" | "voice"; patient: Patient; load: () => Promise<void> }) {
  const { run, told } = useAction(load);
  const now = patient.difficulty[game];
  const save = (key: string, value: number) =>
    run(() => post("/api/patient/difficulty", { id: patient.id, game, values: { ...now, [key]: value } }), "Saved. Used from the next start.");
  return (
    <section>
      <div className="flex min-h-10 flex-wrap items-baseline gap-x-5"><h2 className="text-2xl font-semibold">{KINDS[game]}</h2><Told told={told} /></div>
      {LEVELS[game].map((c) => (
        <div key={c.key} className="flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-line py-3 text-lg">
          <span className="w-60">{c.name}<span className="block text-soft empty:hidden">{c.options.find(([value]) => value === now[c.key])?.[2]}</span></span>
          <Choice name={`${KINDS[game]}, ${c.name}`} options={c.options} value={now[c.key]} onChange={(value) => save(c.key, value)} />
        </div>
      ))}
    </section>
  );
}

const GOALS: { value: GoalKind | "none"; label: string }[] = [
  { value: "none", label: "No goal" }, { value: "sessions", label: "Exercises each week" },
  { value: "steadiness", label: "Steadiness score" }, { value: "circles", label: "Circles in one game" }];

/** The goal has a Save button, because it has a text to write. */
function GoalForm({ patient: { id, goal }, load }: { patient: Patient; load: () => Promise<void> }) {
  const [kind, setKind] = useState<GoalKind | "none">(goal?.kind ?? "none");
  const [target, setTarget] = useState(String(goal?.target ?? 3));
  const [note, setNote] = useState(goal?.note ?? "");
  const { run, told } = useAction(load);
  const changed = kind !== (goal?.kind ?? "none") || (!!goal && kind !== "none" && (+target !== goal.target || note.trim() !== goal.note));
  const save = (e: React.FormEvent) => {
    e.preventDefault();
    run(() => post("/api/patient/goal", { id, kind: kind === "none" ? "" : kind, target: +target, note }), "Goal saved");
  };
  return (
    <form onSubmit={save} className="grid h-fit gap-5 rounded-3xl bg-level p-6 md:p-8">
      <h2 className="text-2xl font-semibold">Goal, chosen together</h2>
      <div><span id="goal-kind" className="mb-1 block text-lg">What</span>
        <Select value={kind} items={GOALS} onValueChange={(v) => v && setKind(v)}>
          <SelectTrigger aria-labelledby="goal-kind" className={FIELD + " h-12!"}><SelectValue /></SelectTrigger>
          <SelectContent alignItemWithTrigger={false} className="rounded-2xl p-2 ring-2 ring-ink">
            {GOALS.map((g) => <SelectItem key={g.value} value={g.value} className="min-h-12 rounded-xl px-4 text-lg">{g.label}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
      {kind !== "none" && (
        <>
          <label className="text-lg">Target
            <input type="number" min={1} max={100} required value={target} onChange={(e) => setTarget(e.target.value)} className={"mt-1 " + FIELD} />
          </label>
          <label className="text-lg">In the patient&apos;s own words
            <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} dir="auto" placeholder="Walk to the shop without a stick" className={"mt-1 " + FIELD} />
          </label>
        </>
      )}
      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" look="main" disabled={!changed}>Save goal</Button>
        {changed && !told.bad ? <span className="text-lg">Not saved yet</span> : <Told told={told} />}
      </div>
    </form>
  );
}
