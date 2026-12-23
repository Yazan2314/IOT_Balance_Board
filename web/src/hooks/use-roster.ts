"use client";
import { useCallback, useEffect, useState } from "react";
import { get, type PatientName, type Roster, type ServerState } from "@/lib/api";

/** All patients. First the copy on this PC, so the list is there at once, then the newest list from Firebase.
 *  cloud: loading, offline (the Python server does not answer), fake, off, saved, or the text of an error */
export function useRoster() {
  const [patients, setPatients] = useState<PatientName[] | null>(null);
  const [cloud, setCloud] = useState("loading");
  const load = useCallback(async () => {
    try {
      setPatients((await get<ServerState>("/api/state")).patients);
      const d = await get<Roster>("/api/patients");
      setPatients(d.patients);
      setCloud(d.fake ? "fake" : d.cloud);
    } catch { setCloud("offline"); }
  }, []);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- load changes the state only after the server answered
  useEffect(() => { load(); }, [load]);
  return { patients, cloud, load, again: () => { setCloud("loading"); return load(); } };
}
