"use client";
import { useState } from "react";
import { FIELD, SOLID, Told } from "./told";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAction } from "@/hooks/use-action";
import { post, type ServerState } from "@/lib/api";

const ADD = "add"; // the last line of the list

/** The name at the top is also the list of patients. */
export function PatientSelect({ server, load }: { server: ServerState; load: () => Promise<void> }) {
  const [adding, setAdding] = useState(false);
  const list = [...server.patients.map((p) => ({ value: p.id, label: p.name })), { value: ADD, label: "Add a new patient" }];
  const { run, told } = useAction(load);
  return (
    <>
      <Select value={server.active || null} items={list} onValueChange={(id) => { if (id === ADD) setAdding(true); else if (id) run(() => post("/api/patient/select", { id })); }}>
        <SelectTrigger aria-label="Patient" className="h-auto! max-w-full gap-3 border-0 p-0 text-4xl leading-tight font-semibold tracking-tight md:text-5xl [&_svg]:size-9! [&_svg]:text-ink">
          <SelectValue placeholder="Choose a patient" />
        </SelectTrigger>
        <SelectContent alignItemWithTrigger={false} className="max-h-[70dvh] min-w-80 rounded-2xl p-2 ring-2 ring-ink">
          {list.map((p) => <SelectItem key={p.value} value={p.value} className={`min-h-12 rounded-xl px-4 text-xl ${p.value === ADD ? "font-semibold text-pine" : ""}`}><span dir="auto">{p.label}</span></SelectItem>)}
        </SelectContent>
      </Select>
      <Told told={told} />
      <AddPatient open={adding} onOpen={setAdding} load={load} />
    </>
  );
}

export function AddPatient({ open, onOpen, load }: { open: boolean; onOpen: (open: boolean) => void; load: () => Promise<void> }) {
  const [name, setName] = useState("");
  const { run, told } = useAction(load);
  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (await run(() => post("/api/patient/add", { name }))) { setName(""); onOpen(false); }
  };
  return (
    <Dialog open={open} onOpenChange={onOpen}>
      <DialogContent className="gap-0 rounded-3xl p-8 text-lg ring-0 sm:max-w-xl sm:p-10 [&_[data-slot=dialog-close]]:size-12">
        <DialogTitle className="text-3xl leading-tight font-semibold tracking-tight">Add a patient</DialogTitle>
        <DialogDescription className="mt-2 mb-6 text-lg text-soft">A code is safer than the full name.</DialogDescription>
        <form onSubmit={add}>
          <label className="font-semibold">Name or code
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} required autoComplete="off" dir="auto" className={"mt-2 font-normal " + FIELD} />
          </label>
          <div className="mt-6 flex flex-wrap items-center gap-4"><button className={SOLID}>Add patient</button><Told told={told} /></div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
