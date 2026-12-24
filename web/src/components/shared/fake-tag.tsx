"use client";
import { useEffect, useState } from "react";
import { get, type ServerState } from "@/lib/api";

/** Only when the server runs with --fake: every page says that the numbers are not real. */
export function FakeTag() {
  const [fake, setFake] = useState(false);
  useEffect(() => { get<ServerState>("/api/state").then((s) => setFake(s.fake), () => {}); }, []);
  if (!fake) return null;
  return <p className="pointer-events-none fixed top-20 right-2 z-50 rounded-lg bg-ink px-3 py-1.5 text-base text-white max-md:hidden print:hidden">Simulated data, not from a board</p>;
}
