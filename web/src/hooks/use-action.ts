"use client";
import { useState } from "react";

/** Run one change on the server. text = "Saved" or what went wrong. */
export function useAction(after?: () => Promise<void>) {
  const [told, setTold] = useState<{ text: string; bad: boolean }>({ text: "", bad: false });
  async function run(change: () => Promise<unknown>, ok = "") {
    setTold({ text: "", bad: false });
    try {
      await change();
      await after?.();
      setTold({ text: ok, bad: false });
      return true;
    } catch (e) {
      const text = e instanceof TypeError ? "Not saved. The server does not answer." : e instanceof Error ? e.message : String(e); // TypeError = no connection
      setTold({ text, bad: true });
      return false;
    }
  }
  return { run, told };
}
