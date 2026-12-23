"use client";
import { useState } from "react";
import { FIELD, SOLID, Told } from "./told";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useAction } from "@/hooks/use-action";
import { post } from "@/lib/api";

type Props = { open: boolean; onOpen: (open: boolean) => void; active: boolean; load: () => Promise<void>; onAdded: (id: string) => void };

/** The window for a new patient. The server refuses a name that already exists, also from another PC. */
export function AddPatient({ open, onOpen, active, load, onAdded }: Props) {
  const [name, setName] = useState(""), [busy, setBusy] = useState(false);
  const { run, told } = useAction();
  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return; // a double click must not add two
    setBusy(true);
    let id = "";
    if (await run(async () => { id = (await post<{ id: string }>("/api/patient/add", { name, select: active })).id; })) { setName(""); onOpen(false); onAdded(id); }
    else await load(); // maybe another PC added this name: show it in the list
    setBusy(false);
  };
  return (
    <Dialog open={open} onOpenChange={onOpen}>
      <DialogContent className="gap-0 rounded-3xl p-8 text-lg ring-0 sm:max-w-xl sm:p-10 [&_[data-slot=dialog-close]]:size-12">
        <DialogTitle className="text-3xl leading-tight font-semibold tracking-tight">Add a new patient</DialogTitle>
        <DialogDescription className="mt-2 mb-6 text-lg text-soft">A code is safer than the full name.</DialogDescription>
        <form onSubmit={add}>
          <label className="font-semibold">Name or code
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} required autoComplete="off" dir="auto" className={"mt-2 font-normal " + FIELD} />
          </label>
          <div className="mt-6 flex flex-wrap items-center gap-4"><button className={SOLID} disabled={busy}>{busy ? "Adding" : "Add patient"}</button><Told told={told} /></div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
