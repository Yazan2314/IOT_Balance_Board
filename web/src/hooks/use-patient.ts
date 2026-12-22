"use client";
import { useRef, useState } from "react";
import { get, type ServerState, type Summary } from "@/lib/api";
import { usePoll } from "./use-poll";

/** The list of patients and the results of the chosen one. */
export function usePatient(ms = 1500) {
  const [server, setServer] = useState<ServerState | null>(null);
  const [summary, setSummary] = useState<Summary | null>(null);
  const asked = useRef(0);

  async function load() {
    const mine = ++asked.current;
    try {
      const state = await get<ServerState>("/api/state");
      const one = state.active ? await get<Summary>("/api/patient?id=" + state.active) : null;
      if (mine !== asked.current) return; // a newer question is on the way: ignore this old answer
      setServer((old) => same(old, state));
      setSummary((old) => same(old, one));
    } catch { /* useBoard shows "no connection" */ }
  }
  usePoll(load, ms);

  return { server, summary, load };
}
/** Keep the old object when nothing changed, so React does not draw again. */
const same = <T,>(old: T, next: T) => (JSON.stringify(old) === JSON.stringify(next) ? old : next);
