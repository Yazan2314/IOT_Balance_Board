"use client";
import { useState } from "react";
import { ChevronRight } from "lucide-react";
import { AddPatient } from "./add-patient";
import { GoBack } from "./go-back";
import { LINE, SOLID } from "./told";
import { useRoster } from "@/hooks/use-roster";

const CLOUD: Record<string, string> = {
  loading: "Loading the patients from Firebase",
  saved: "Everyone who uses this Firebase project sees this list.",
  fake: "Simulated patients. Nothing is saved.",
  off: "Firebase is not connected. These are the patients saved on this PC.",
  offline: "No connection. Start the server on this PC: python live_demo/server.py",
};

/** All registered patients, for the therapist and for the patient screen. active = a new patient also becomes the one who exercises */
export function PatientList({ title, back, active, onPick }: { title: string; back: string; active: boolean; onPick: (id: string) => void }) {
  const { patients, cloud, load, again } = useRoster();
  const [adding, setAdding] = useState(false);
  const bad = !["loading", "saved", "fake"].includes(cloud);
  return (
    <main className={`min-h-dvh px-5 py-5 pb-16 md:px-10 ${active ? "bg-level" : ""}`}>
      <GoBack to={back} className={active ? "hover:bg-level-deep" : ""} />
      <div className="mx-auto mt-8 grid max-w-5xl gap-8">
      <header className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
        <h1 className="text-5xl leading-none font-semibold tracking-tight md:text-6xl">{title}</h1>
        <button className={SOLID + " min-h-14 text-xl"} disabled={!patients || cloud === "offline"} onClick={() => setAdding(true)}>Add a new patient</button>
      </header>
      <div className="flex min-h-12 flex-wrap items-center gap-4">
        <p role="status" className={`text-lg ${bad ? "font-semibold text-alert" : active ? "" : "text-soft"}`}>{CLOUD[cloud] ?? "Firebase does not answer. These are the patients saved on this PC."}</p>
        {bad && cloud !== "off" && <button className={LINE} onClick={again}>Try again</button>}
      </div>
      {patients && !patients.length && cloud !== "loading" && <p className="text-2xl font-semibold">No patients yet. Add the first one.</p>}
      {!!patients?.length && (
        <ul className="grid gap-2">
          {patients.map((p) => (
            <li key={p.id}>
              <button onClick={() => onPick(p.id)} className={`flex min-h-18 w-full items-center justify-between gap-4 rounded-2xl px-6 text-left text-2xl font-semibold ${active ? "bg-bubble hover:bg-white" : "bg-quiet hover:bg-level"}`}>
                <bdi className="min-w-0 break-words">{p.name}</bdi><ChevronRight className="size-7 shrink-0 text-pine" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <AddPatient open={adding} onOpen={setAdding} active={active} load={load} onAdded={onPick} />
      </div>
    </main>
  );
}
