"use client";
import { useState } from "react";
import Link from "next/link";
import { Fold } from "./result-row";
import { FIELD, LINE, Told } from "../shared/told";
import { useAction } from "@/hooks/use-action";
import { post, type Saved, type Summary } from "@/lib/api";
import { dayText, KINDS, levelText, rawNumbers, savedSentence } from "@/lib/levels";

/** All exercises, newest day first, with a note for each one. */
export function History({ summary }: { summary: Summary }) {
  const [show, setShow] = useState(4); // days on the screen
  const days = [...new Set(summary.sessions.map((s) => s.time.slice(0, 10)))].reverse();
  if (!days.length) return <p className="rounded-3xl bg-level p-8 text-2xl font-semibold">No exercises yet. Start with a standing test.</p>;
  return (
    <>
      {days.slice(0, show).map((day) => (
        <section key={day} className="mb-12 gap-10 lg:grid lg:grid-cols-[17rem_1fr]">
          <div className="mb-5 lg:sticky lg:top-6 lg:h-fit">
            <h3 className="mb-3 text-2xl leading-tight font-semibold">{dayText(day)}</h3>
            <Link href={`/summary?patient=${summary.patient.id}&date=${day}`} className={LINE}>Open the summary</Link>
          </div>
          <ul className="grid gap-8">{summary.sessions.filter((s) => s.time.startsWith(day)).reverse().map((s) => <Item key={s.id} saved={s} />)}</ul>
        </section>
      ))}
      {days.length > show && <button className={LINE} onClick={() => setShow(show + 10)}>Show older days</button>}
    </>
  );
}

function Item({ saved: s }: { saved: Saved }) {
  const [note, setNote] = useState(s.note), [kept, setKept] = useState(s.note); // kept = what the server has
  const { run, told } = useAction();
  const save = async () => { if (await run(() => post("/api/session/note", { id: s.id, note }), "Note saved")) setKept(note); };
  return (
    <li className="grid gap-x-10 gap-y-3 md:grid-cols-2">
      <div>
        <h4 className="text-xl font-semibold">{KINDS[s.kind]}, {s.time.slice(11)}</h4>
        <p className="text-lg">{savedSentence(s.kind, s.metrics)}</p>
        <Fold name="More details">
          <table className="tabular-nums"><tbody>{rawNumbers(s.kind, s.metrics).map(([name, value]) => <tr key={name}><td className="pr-8">{name}</td><td>{value}</td></tr>)}</tbody></table>
          {s.difficulty && <p className="mt-2 max-w-[50ch]">{levelText(s.kind, s.difficulty)}</p>}
        </Fold>
      </div>
      <div>
        <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} rows={2} dir="auto" aria-label={`Note for ${KINDS[s.kind]}, ${s.time.slice(11)}`} placeholder="What did you see? What is next?" className={"py-3 placeholder:text-soft " + FIELD} />
        <div className="mt-1 flex min-h-12 items-center gap-4">{note !== kept && <button onClick={save} className={LINE}>Save note</button>}{(note === kept || told.bad) && <Told told={told} />}</div>
      </div>
    </li>
  );
}
