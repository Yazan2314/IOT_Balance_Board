"use client";
import { useState } from "react";
import { FIELD, Told } from "./told";
import { Window, WindowButtons } from "./window";
import { Button } from "@/components/ui/button";
import { useAction } from "@/hooks/use-action";
import { post, type PatientName } from "@/lib/api";

type Props = { open: boolean; onOpen: (open: boolean) => void; names: PatientName[]; choose: boolean; load: () => Promise<void>; onAdded: (id: string) => void };

/** The window for a new patient. choose = the new patient is also the one who exercises now.
 *  A name can be there only once: we say it at once, and the server checks it again, also for the other PCs. */
export function AddPatient({ open, onOpen, names, choose, load, onAdded }: Props) {
  const [name, setName] = useState(""), [busy, setBusy] = useState(false);
  const { run, told } = useAction();
  const clean = name.trim().replace(/\s+/g, " ").toLowerCase(), taken = names.some((p) => p.name.toLowerCase() === clean);
  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return; // a double click must not add two
    setBusy(true);
    let id = "";
    if (await run(async () => { id = (await post<{ id: string }>("/api/patient/add", { name, select: choose })).id; })) { setName(""); onOpen(false); onAdded(id); }
    else await load(); // maybe another PC added this name: show it in the list
    setBusy(false);
  };
  return (
    <Window open={open} onOpen={onOpen} title="Add a new patient" text="Use a code, like P07. No full name, no ID number." keep={!!clean}>
      <form onSubmit={add}>
        <label className="font-semibold">Name or code
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} required autoComplete="off" dir="auto" className={"mt-2 font-normal " + FIELD} />
        </label>
        <p className="mt-2 min-h-7">{taken ? "This name is already in the list." : <Told told={told} />}</p>
        <WindowButtons><Button type="submit" look="main" disabled={busy || !clean || taken}>{busy ? "Adding" : "Add patient"}</Button></WindowButtons>
      </form>
    </Window>
  );
}
