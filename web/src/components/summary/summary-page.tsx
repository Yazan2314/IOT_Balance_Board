"use client";
import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { GoBack } from "../shared/go-back";
import { BodyFigure } from "../therapist/body-figure";
import { LINE, SOLID } from "../shared/told";
import { get, type Saved, type Summary } from "@/lib/api";
import { dayText, KINDS, levelText, rawNumbers, savedSentence } from "@/lib/levels";
import { results } from "@/lib/results";

const END = "Compared only with the patient's own results, on the same board and the same standing place. The steadiness score is our own scale from 0 to 100. The limits for \"about the same\" are our own choice. Made with a student prototype (IoT lab, Technion, Group 1). This is not a medical diagnosis.";
const EACH = { sessions: "exercises each week", steadiness: "points for steadiness", circles: "circles in one game" };
const raw = (s: Saved) => rawNumbers(s.kind, s.metrics).map(([name, value]) => `${name}: ${value}`).join(", ");

/** /app/summary?patient=ID&date=2026-12-22 : the results until this day, and everything done on this day. For paper, PDF or text. */
export function SummaryPage() {
  const [page, setPage] = useState<Summary | null>(null);
  const [error, setError] = useState(""), [told, setTold] = useState("");
  const q = useSearchParams(), id = q.get("patient") ?? "", day = q.get("date") ?? "";
  const back = <GoBack to={id ? "/therapist/patient?id=" + encodeURIComponent(id) : "/therapist/patients"} />;
  useEffect(() => {
    if (!id || !day) return;
    get<Summary>(`/api/patient?${new URLSearchParams({ id, date: day })}`)
      .then((d) => { setPage(d); document.title = `Session summary ${day}`; })
      .catch((e) => setError(e instanceof TypeError ? "No connection. Start the server, then open the summary again." : e.message));
  }, [id, day]);
  if (!page) return <main className="mx-auto grid max-w-4xl gap-8 px-5 py-6">{back}<p className="text-3xl font-semibold" role="status">{error || (id && day ? "Loading the summary" : "This summary was not found. Go back and open it from the exercises of a patient.")}</p></main>;

  const d = page, list = d.sessions.filter((s) => s.time.startsWith(day)), g = d.patient.goal;
  const goal = g ? `Goal: ${g.target} ${EACH[g.kind]}${g.note ? `. ${g.note}` : ""}` : "No goal yet";
  const cards = results(d), sides = cards.find((r) => r.id === "sides")!;
  const copy = async () => {
    const text = ["Balance Board session summary", `${d.patient.name}, ${dayText(day)}`, goal, "", "This week",
      ...cards.map((r) => `${r.name}: ${r.say}. ${r.number ? `${r.number} ${r.unit}. ` : ""}${r.change}`), "",
      ...list.flatMap((s) => [`${KINDS[s.kind]}, ${s.time.slice(11)}`, "  " + raw(s), ...(s.difficulty ? ["  " + levelText(s.kind, s.difficulty)] : []), ...(s.note ? ["  Therapist note: " + s.note] : []), ""]), END].join("\n");
    await navigator.clipboard.writeText(text).then(() => setTold("Copied"), () => setTold("The browser did not allow copying."));
  };
  return (
    <main className="mx-auto max-w-4xl px-5 pb-16 text-lg print:max-w-none print:p-0 print:text-[10.5pt]">
      <div className="flex flex-wrap items-center gap-4 py-6 print:hidden">
        {back}
        <button className={SOLID} onClick={() => window.print()}>Print or save as PDF</button>
        <button className={LINE} onClick={copy}>Copy as text</button><span role="status">{told}</span>
      </div>
      <header className="grid items-center gap-6 rounded-3xl bg-level p-7 md:grid-cols-[1fr_16rem] print:grid-cols-[1fr_12rem] print:p-5">
        <div>
          <h1 className="text-5xl leading-tight font-semibold tracking-tight print:text-3xl" dir="auto">{d.patient.name}</h1>
          <p className="mt-2 text-xl print:text-base">Session summary, {dayText(day)}</p>
          <p className="text-xl print:text-base" dir="auto">{goal}</p>
        </div>
        {sides.number && <BodyFigure result={sides} summary={d} />}
      </header>
      <h2 className="mt-9 mb-4 text-3xl font-semibold tracking-tight print:mt-5 print:mb-2 print:text-xl">This week</h2>
      <dl className="grid gap-4 print:gap-1.5">
        {cards.map((r) => (
          <div key={r.id} className="break-inside-avoid gap-6 sm:grid sm:grid-cols-[13rem_1fr] print:grid print:grid-cols-[12rem_1fr]">
            <dt className="text-soft">{r.name}</dt>
            <dd><b className="font-semibold">{r.say}.</b> {r.number && `${r.number} ${r.unit}.`} {r.change}</dd>
          </div>
        ))}
      </dl>
      <h2 className="mt-9 mb-4 text-3xl font-semibold tracking-tight print:mt-5 print:mb-2 print:text-xl">Exercises on this day</h2>
      {!list.length && <p>No exercises on this day.</p>}
      {list.map((s) => (
        <section key={s.id} className="mb-6 break-inside-avoid print:mb-3">
          <h3 className="text-xl font-semibold print:text-base">{KINDS[s.kind]}, {s.time.slice(11)}</h3>
          <p>{savedSentence(s.kind, s.metrics)}</p>
          <p className="text-soft">{raw(s)}</p>
          {s.difficulty && <p className="text-soft">{levelText(s.kind, s.difficulty)}</p>}
          {s.note && <p className="mt-2 rounded-xl bg-quiet px-4 py-3 whitespace-pre-wrap" dir="auto"><b className="font-semibold">Therapist note:</b> {s.note}</p>}
        </section>
      ))}
      <p className="mt-10 text-base text-soft print:mt-5 print:text-[9pt]">{END}</p>
    </main>
  );
}
