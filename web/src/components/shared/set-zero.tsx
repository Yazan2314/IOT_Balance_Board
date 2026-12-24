"use client";
import { useState } from "react";
import { Told } from "./told";
import { Window, WindowButtons } from "./window";
import { Button } from "@/components/ui/button";
import { useAction } from "@/hooks/use-action";
import type { Board } from "@/hooks/use-board";
import { get } from "@/lib/api";

/** The empty board becomes 0. We ask first: with somebody on the board all the next results are wrong.
 *  Only while the board sends numbers: the server would take the last old number as zero. */
export function SetZero({ board, look }: { board: Board; look?: "second" | "quiet" }) {
  const [open, setOpen] = useState(false);
  const { run, told } = useAction(), live = board.state === "empty" || board.state === "on";
  return (
    <>
      <Told told={told} />
      <Button look={look} size={look === "quiet" ? "small" : "normal"} disabled={!live} onClick={() => setOpen(true)}>Set zero</Button>
      <Window open={open} onOpen={setOpen} title="Is the board empty?" text="Nobody and nothing may be on it. If somebody stands on it, all the next results are wrong.">
        {board.state === "on" && <p className="font-semibold">The board measures a load now. If you see that it is empty, its zero has moved, and this repairs it.</p>}
        <WindowButtons><Button look="main" onClick={() => { setOpen(false); run(() => get("/tare"), "Zero is set"); }}>It is empty, set zero</Button></WindowButtons>
      </Window>
    </>
  );
}
