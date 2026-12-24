"use client";
import { useRef, useState } from "react";
import { get, type ServerState, type Summary } from "@/lib/api";
import { usePoll } from "./use-poll";

/** The state of the server and the results of one patient: this id, or else the patient who is exercising. */
export function usePatient(ms = 1500, id?: string) {
  const [server, setServer] = useState<ServerState | null>(null);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [problem, setProblem] = useState(""); // for example: unknown patient
  const asked = useRef(0);

  async function load() {
    const mine = ++asked.current;
    try {
      const state = await get<ServerState>("/api/state");
      const who = id ?? state.active;
      let one: Summary | null = null, wrong = "";
      if (who) {
        try { one = await get<Summary>("/api/patient?id=" + encodeURIComponent(who)); }
        catch (e) { if (e instanceof TypeError) throw e; wrong = (e as Error).message; } // TypeError = no connection
      }
      if (mine !== asked.current) return; // a newer question is on the way: ignore this old answer
      setProblem(wrong);
      setServer((old) => same(old, state));
      setSummary((old) => same(old, one));
    } catch { /* useBoard shows "no connection" */ }
  }
  usePoll(load, ms);

  return { server, summary, load, problem };
}
/** Keep the old object when nothing changed, so React does not draw again. */
const same = <T,>(old: T, next: T) => (JSON.stringify(old) === JSON.stringify(next) ? old : next);
