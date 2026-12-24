"use client";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { post, type Kind, type Live, type ScreenAnswer, type Summary } from "@/lib/api";
import { ORDER } from "@/lib/levels";
import { HOME, Session, type View } from "@/lib/session";
import { beQuiet, speak } from "@/lib/speech";
import { usePoll } from "./use-poll";

/** The exercise on the patient screen. The address says which one is open (?do=test), so a refresh and the browser's own Back also work.
 *  on = the patient stands on the board. It also does what the therapist screen asks (start, stop). */
export function useSession(on: boolean, summary: Summary | null) {
  const [view, setView] = useState<View>(HOME);
  const [session] = useState(() => new Session(setView, speak));
  // mute: the browser allows the voice only after a click on this page
  const [mute, setMute] = useState(() => typeof navigator === "undefined" || !navigator.userActivation?.hasBeenActive);
  const asked = useSearchParams().get("do"), kind = ORDER.find((k) => k === asked) ?? null; // null = the list of exercises
  const last = useRef<number | null>(null); // the last command of the therapist
  const [opened] = useState(() => Date.now()), used = useRef(opened); // when this screen was opened, or a button was pressed on it
  const locked = mute && kind === "voice", ready = !!summary;

  function open(next: Kind) {
    if (next === kind) { if (summary) session.open(next, summary.patient); return; } // the same one again
    // fromList: the browser remembers that the list is one step back, also after a refresh
    if (kind) window.history.replaceState({ fromList: window.history.state?.fromList }, "", "?do=" + next);
    else window.history.pushState({ fromList: true }, "", "?do=" + next);
  }
  /** Back to the list of exercises */
  function leave() {
    if (!kind) return;
    if (window.history.state?.fromList) window.history.back(); else window.history.replaceState(null, "", window.location.pathname);
  }
  const stop = () => { beQuiet(); return session.stop(); };

  // the address changed: open this exercise, or close it
  const follow = useEffectEvent(() => {
    if (kind && summary) return void session.open(kind, summary.patient);
    beQuiet();
    session.close();
  });
  useEffect(() => { if (ready) follow(); }, [kind, ready]);
  useEffect(() => { // leaving, closing or refreshing the page also stops the exercise
    const end = () => { beQuiet(); session.close(); };
    window.addEventListener("pagehide", end);
    return () => { window.removeEventListener("pagehide", end); end(); };
  }, [session]);

  usePoll(() => session.step(on && !locked), 80);
  usePoll(async () => {
    const live: Live = { page: kind ?? "home", locked, phase: !kind ? "home" : view.stage === "exercise" ? view.phase : view.stage, left: view.left, score: view.score };
    const d = await post<ScreenAnswer>("/api/patient-screen", { live, used: used.current }).catch(() => null);
    if (!d) return;
    if (d.other) { last.current = d.command.id; return leave(); } // two patient screens are open: the one used last does the exercise
    if (view.patient && view.patient !== d.active) return leave(); // the therapist chose another patient
    const isNew = last.current !== null && last.current !== d.command.id; // never repeat an old command after a reload
    if (isNew && d.command.action === "start" && summary?.patient.id !== d.active) return; // wait for the new patient
    last.current = d.command.id;
    if (!isNew) return;
    if (d.command.action === "start" && d.command.page !== "home") open(d.command.page); else await stop();
  }, 400);

  const begin = () => { speak("Welcome."); setMute(false); };
  const choose = (next: Kind) => { used.current = Date.now(); setMute(false); open(next); }; // a button of this screen, not the therapist
  return { stage: kind ? view.stage : "home", kind, view, session, locked, begin, open: choose, stop, leave } as const;
}
