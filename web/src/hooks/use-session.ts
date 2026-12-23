"use client";
import { useEffect, useState } from "react";
import { post, type Kind, type Live, type ScreenAnswer, type Summary } from "@/lib/api";
import { HOME, Session, type View } from "@/lib/session";
import { beQuiet, speak } from "@/lib/speech";
import { usePoll } from "./use-poll";

/** The exercise on the patient screen. It also does what the therapist screen asks (start, stop). */
export function useSession(on: boolean, locked: boolean, summary: Summary | null) {
  const [view, setView] = useState<View>(HOME);
  const [session] = useState(() => new Session(setView, speak));
  const [done] = useState<{ last: number | null }>({ last: null }); // the last command of the therapist

  const start = (kind: Kind) => { if (summary) session.open(kind, summary.patient); };
  const stop = () => { beQuiet(); return session.close(); };
  useEffect(() => () => { beQuiet(); session.close(); }, [session]); // leaving the page also stops the exercise

  usePoll(() => session.step(on), 80);
  usePoll(async () => {
    const v = view, busy = v.stage === "waiting" || v.stage === "exercise";
    const live: Live = { page: busy ? v.kind : "home", locked, phase: v.stage === "waiting" ? "waiting" : busy ? v.phase : "home", left: v.left, score: v.score };
    const d = await post<ScreenAnswer>("/api/patient-screen", { live }).catch(() => null);
    if (!d) return;
    if (session.patient && session.patient !== d.active) await stop(); // the therapist chose another patient
    const isNew = done.last !== null && done.last !== d.command.id; // never repeat an old command after a reload
    if (isNew && d.command.action === "start" && !locked && summary?.patient.id !== d.active) return; // wait for the new patient
    Object.assign(done, { last: d.command.id });
    if (!isNew || locked) return;
    if (d.command.action === "start" && d.command.page !== "home") start(d.command.page); else await stop();
  }, 400);

  return { view, session, start, stop };
}
