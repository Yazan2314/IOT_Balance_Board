"use client";
import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Copy, Printer } from "lucide-react";
import { TopBar } from "../shared/top-bar";
import { BodyFigure } from "../therapist/body-figure";
import { Button } from "@/components/ui/button";
import { get, type Saved, type Summary } from "@/lib/api";
import { dayText, KINDS, levelText, rawNumbers, savedSentence } from "@/lib/levels";
import { dataOf, MENU, PATIENTS, THERAPIST } from "@/lib/places";
import { results } from "@/lib/results";

const END = "Compared only with the patient's own results, on the same board and the same standing place. " +
  "The steadiness score is our own scale from 0 to 100. The limits for \"about the same\" are our own choice. " +
  "Made with a student prototype (IoT lab, Technion, Group 1). This is not a medical diagnosis.";
const OFFLINE = "The server is not running. Start it, then open the summary again.";
const NOT_FOUND = "This summary was not found. Go back and open it from the exercises of a patient.";
const HEAD = "mt-9 mb-4 text-3xl font-semibold tracking-tight print:mt-5 print:mb-2 print:text-xl";
const EACH = { sessions: "exercises each week", steadiness: "points for steadiness", circles: "circles in one game" };
const raw = (s: Saved) => rawNumbers(s.kind, s.metrics).map(([name, value]) => `${name}: ${value}`).join(", ");

/** /app/summary?patient=ID&date=2026-12-22 : the results until this day, and everything done on this day. For paper, PDF or text. */
export function SummaryPage() {
  const [page, setPage] = useState<Summary | null>(null);
  const [error, setError] = useState(""), [told, setTold] = useState("");
  const q = useSearchParams(), id = q.get("patient") ?? "", day = q.get("date") ?? "";
  useEffect(() => {
    get<Summary>(`/api/patient?${new URLSearchParams({ id, date: day })}`)
      .then(setPage, (e) => setError(e instanceof TypeError ? OFFLINE : NOT_FOUND)); // TypeError = no connection
  }, [id, day]);
  // Go Back opens the exercises of the patient, where this summary was opened
  const way = [MENU, THERAPIST, PATIENTS, ...(id ? [dataOf(id, page?.patient.name ?? "Patient Data", "notes")] : [])];
  if (!page) return <main><TopBar way={way} here="Summary" /><p className="page-x pt-8 text-2xl" role="status">{error || "Loading the summary"}</p></main>;

  const d = page, list = d.sessions.filter((s) => s.time.startsWith(day)), g = d.patient.goal;
  const goal = g ? `Goal: ${g.target} ${EACH[g.kind]}${g.note ? `. ${g.note}` : ""}` : "No goal yet";
  const cards = results(d), sides = cards.find((r) => r.id === "sides")!;
  const copy = async () => {
    const week = cards.map((r) => `${r.name}: ${r.say}. ${r.number ? `${r.number} ${r.unit}. ` : ""}${r.change}`);
    const one = (s: Saved) => [`${KINDS[s.kind]}, ${s.time.slice(11)}`, raw(s), levelText(s.kind, s.difficulty), s.note && "Therapist note: " + s.note].filter(Boolean).join("\n  ") + "\n";
    const text = ["Balance Board session summary", `${d.patient.name}, ${dayText(day)}`, goal, "", "This week", ...week, "", ...list.map(one), END].join("\n");
    await navigator.clipboard.writeText(text).then(() => setTold("Copied"), () => setTold("The browser did not allow copying"));
  };
  return (
    <main className="pb-28 text-lg md:pb-16 print:p-0 print:text-[10.5pt]">
      <TopBar way={way} here="Summary" title={"Summary " + day}>
        <span role="status" className="text-lg empty:absolute">{told}</span>
        <Button icon={Copy} onClick={copy}>Copy text</Button>
        <Button icon={Printer} look="main" onClick={() => window.print()}>Print or PDF</Button>
      </TopBar>
      {/* on a laptop the week and the day stand side by side, on paper one under the other */}
      <div className="page-x grid gap-x-16 pt-6 lg:grid-cols-2 print:block print:p-0">
        <header className="grid items-center gap-6 rounded-3xl bg-level p-7 md:grid-cols-[1fr_20rem] lg:col-span-2 print:grid-cols-[1fr_12rem] print:p-5">
          <div>
            <h1 className="text-5xl leading-tight font-semibold tracking-tight break-words print:text-3xl"><bdi>{d.patient.name}</bdi></h1>
            <p className="mt-2 text-xl print:text-base">Session summary, {dayText(day)}</p>
            <p className="text-xl print:text-base" dir="auto">{goal}</p>
          </div>
          {sides.number && <BodyFigure result={sides} summary={d} />}
        </header>
        <section>
          <h2 className={HEAD}>This week</h2>
          <dl className="grid gap-4 print:gap-1.5">
            {cards.map((r) => (
              <div key={r.id} className="break-inside-avoid gap-6 sm:grid sm:grid-cols-[13rem_1fr] print:grid print:grid-cols-[12rem_1fr]">
                <dt className="text-soft">{r.name}</dt>
                <dd><b className="font-semibold">{r.say}.</b> {r.number && `${r.number} ${r.unit}.`} {r.change}</dd>
              </div>
            ))}
          </dl>
        </section>
        <section>
          <h2 className={HEAD}>Exercises on this day</h2>
          {!list.length && <p>No exercises on this day.</p>}
          {list.map((s) => (
            <div key={s.id} className="mb-6 break-inside-avoid print:mb-3">
              <h3 className="text-xl font-semibold print:text-base">{KINDS[s.kind]}, {s.time.slice(11)}</h3>
              <p>{savedSentence(s.kind, s.metrics)}</p>
              <p className="text-soft">{raw(s)}</p>
              {s.difficulty && <p className="text-soft">{levelText(s.kind, s.difficulty)}</p>}
              {s.note && <p className="mt-2 rounded-xl bg-quiet px-4 py-3 whitespace-pre-wrap" dir="auto"><b className="font-semibold">Therapist note:</b> {s.note}</p>}
            </div>
          ))}
        </section>
        <p className="mt-10 max-w-[90ch] text-base text-soft lg:col-span-2 print:mt-5 print:max-w-none print:text-[9pt]">{END}</p>
      </div>
    </main>
  );
}
