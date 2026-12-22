"use client";
import { useEffect, useRef } from "react";

/** Run f again and again. The next run starts only after the last one is finished. */
export function usePoll(f: () => Promise<void>, ms: number) {
  const newest = useRef(f);
  useEffect(() => { newest.current = f; });
  useEffect(() => {
    let on = true, timer = 0;
    const loop = async () => {
      await newest.current();
      if (on) timer = window.setTimeout(loop, ms);
    };
    loop();
    return () => { on = false; clearTimeout(timer); };
  }, [ms]);
}
