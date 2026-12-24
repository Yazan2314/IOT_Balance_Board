"use client";
import { useState } from "react";
import Link from "next/link";
import { Fold } from "../shared/fold";
import { FIELD, Told } from "../shared/told";
import { Window, WindowButtons } from "../shared/window";
import { Button, button } from "@/components/ui/button";
import { useAction } from "@/hooks/use-action";
import { post, type Saved, type ServerState, type Summary } from "@/lib/api";
import { dayText, KINDS, levelText, rawNumbers, savedSentence } from "@/lib/levels";

type Props = { summary: Summary; load: () => Promise<void>; server: ServerState | null };

/** All exercises, newest day first. Each day has a summary to print, each exercise can have a note. */
export function History({ summary, load, server }: Props) {
  const [show, setShow] = useState(4); // days on the screen
  const [writing, setWriting] = useState<Saved | null>(null); // the exercise that gets a note
  const days = [...new Set(summary.sessions.map((s) => s.time.slice(0, 10)))].reverse();
  if (!days.length) return <p className="text-2xl">No exercises yet. Begin with a standing test.</p>;
  return (
    <div className="grid gap-10">
      {days.slice(0, show).map((day) => (
        <section key={day}>
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 pb-3">
            <h2 className="text-2xl font-semibold">{dayText(day)}</h2>
            <Link href={`/summary?patient=${summary.patient.id}&date=${day}`} className={button()}>Open the summary</Link>
          </div>
          <ul>{summary.sessions.filter((s) => s.time.startsWith(day)).reverse().map((s) => <Item key={s.id} saved={s} onNote={() => setWriting(s)} />)}</ul>
        </section>
      ))}
      {days.length > show && <Button className="justify-self-start" onClick={() => setShow(show + 10)}>Show older days</Button>}
      {server && <p className="text-lg text-soft">{savedWhere(server)}</p>}
      {writing && <NoteWindow key={writing.id} saved={writing} load={load} onClose={() => setWriting(null)} />}
    </div>
  );
}

function savedWhere({ fake, cloud }: ServerState) {
  if (fake) return "Simulated data. Nothing is saved.";
  const where = { off: "Firebase is off.", saved: "They are also in Firebase.", waiting: "Sending them to Firebase." }[cloud];
  return "Results are saved on this PC. " + (where ?? "Firebase does not answer. It will try again.");
}

function Item({ saved: s, onNote }: { saved: Saved; onNote: () => void }) {
  return (
    <li className="grid gap-x-8 border-t border-line py-3 text-lg md:grid-cols-[17rem_1fr_auto]">
      <h3 className="font-semibold md:py-1.5">{KINDS[s.kind]}, {s.time.slice(11)}</h3>
      <div className="min-w-0 md:py-1.5">
        <p>{savedSentence(s.kind, s.metrics)}</p>
        {s.note && <p className="mt-2 rounded-xl bg-quiet px-4 py-3 whitespace-pre-wrap" dir="auto">{s.note}</p>}
        <Fold name="More details">
          <table className="tabular-nums"><tbody>{rawNumbers(s.kind, s.metrics).map(([name, value]) => <tr key={name}><td className="pr-8">{name}</td><td>{value}</td></tr>)}</tbody></table>
          {s.difficulty && <p className="mt-2 max-w-[50ch]">{levelText(s.kind, s.difficulty)}</p>}
        </Fold>
      </div>
      <Button look="quiet" size="small" className="self-start justify-self-start" onClick={onNote}>{s.note ? "Change the note" : "Add a note"}</Button>
    </li>
  );
}

/** Write a note. Only Save, Cancel and Escape close it, so a wrong click does not lose the text. */
function NoteWindow({ saved: s, load, onClose }: { saved: Saved; load: () => Promise<void>; onClose: () => void }) {
  const [note, setNote] = useState(s.note);
  const { run, told } = useAction(load);
  const save = async (e: React.FormEvent) => { e.preventDefault(); if (await run(() => post("/api/session/note", { id: s.id, note }))) onClose(); };
  return (
    <Window open onOpen={(open) => { if (!open) onClose(); }} title={`Note for ${KINDS[s.kind]}, ${s.time.slice(11)}`} text={dayText(s.time.slice(0, 10))} keep={note !== s.note}>
      <form onSubmit={save}>
        <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} rows={5} dir="auto"
          aria-label="Note" placeholder="What did you see? What is next?" className={"block py-3 " + FIELD} />
        <Told told={told} />
        <WindowButtons><Button type="submit" look="main" disabled={note === s.note}>Save note</Button></WindowButtons>
      </form>
    </Window>
  );
}
