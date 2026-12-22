"use client";
import { useState } from "react";
import { LINE, SOLID, Told } from "./told";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useAction } from "@/hooks/use-action";
import { get, type ServerState } from "@/lib/api";

/** Set zero, where to stand, and where the results are saved. */
export function BoardTools({ server }: { server: ServerState }) {
  const [open, setOpen] = useState(false);
  const { run, told } = useAction();
  const saved = server.fake ? "Simulated data. Nothing is saved." : ({ off: "Results are saved on this PC. Firebase is off.", saved: "Results are saved on this PC and in Firebase.", waiting: "Results are saved on this PC. Sending to Firebase." })[server.cloud]
    ?? "Results are saved on this PC. Firebase does not answer. It will try again.";
  return (
    <>
      <p className="mb-5 text-lg">{saved}</p>
      <div className="flex flex-wrap items-center gap-3">
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger className={LINE}>Set zero</DialogTrigger>
          <DialogContent className="gap-0 rounded-3xl p-8 text-lg ring-0 sm:max-w-xl sm:p-10 [&_[data-slot=dialog-close]]:size-12">
            <DialogTitle className="text-3xl leading-tight font-semibold tracking-tight">Is the board empty?</DialogTitle>
            <DialogDescription className="mt-3 mb-7 text-lg text-ink">Nobody and nothing may be on it. If somebody stands on it, all the next results are wrong.</DialogDescription>
            <button onClick={() => { setOpen(false); run(() => get("/tare"), "Zero is set"); }} className={SOLID + " w-fit"}>It is empty, set zero</button>
          </DialogContent>
        </Dialog>
        <a href="/stand" target="_blank" className={LINE}>Where to stand</a>
        <a href="/" target="_blank" className={LINE}>Live numbers</a>
        <a href="/cloud-history" target="_blank" className={LINE}>Cloud history</a>
        <Told told={told} />
      </div>
    </>
  );
}
