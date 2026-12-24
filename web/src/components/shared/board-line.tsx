"use client";
import { useState } from "react";
import { TriangleAlert } from "lucide-react";
import { BubbleLevel } from "./bubble-level";
import { Window, WindowButtons } from "./window";
import { Button } from "@/components/ui/button";
import { useBoard, type Board, type Motion } from "@/hooks/use-board";
import { boardSteps, boardText } from "@/lib/board-words";

type Props = { board: Board; motion: React.RefObject<Motion>; text?: string; help?: boolean; children?: React.ReactNode };

/** The state of the board in one line, always under the title. With a problem it is red, and "What to do" explains it.
 *  text = other words when the board works. help = false: the page itself shows the steps. children = a small button about the board. */
export function BoardLine({ board, motion, text, help = true, children }: Props) {
  const now = boardText(board);
  return (
    <div className="flex min-h-14 flex-wrap items-center gap-x-5">
      <p role="status" className={`flex items-center gap-3 text-xl ${now.problem ? "font-semibold text-alert" : ""}`}>
        {now.problem ? <TriangleAlert className="size-8 shrink-0" aria-hidden="true" /> : <BubbleLevel motion={motion} on={board.state === "on"} className="size-12 shrink-0" />}
        {now.problem ? now.text : text || now.text}
      </p>
      {now.problem ? help && <BoardHelp board={board} /> : children}
    </div>
  );
}
/** The same line for a page that does not use the board itself: the menus */
export function BoardNow() {
  const { board, motion } = useBoard();
  return <BoardLine board={board} motion={motion} />;
}

/** "What to do": opens the steps to repair the board */
export function BoardHelp({ board }: { board: Board }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button look="quiet" size="small" onClick={() => setOpen(true)}>What to do</Button>
      <Window open={open} onOpen={setOpen} title={boardText(board).text}><BoardSteps board={board} /><WindowButtons back="Close" /></Window>
    </>
  );
}
export function BoardSteps({ board }: { board: Board }) {
  return (
    <>
      <ol className="grid list-decimal gap-3 pl-6 text-xl marker:font-semibold">{boardSteps(board).map((s) => <li key={s} className="pl-2">{s}</li>)}</ol>
      {board.cause && <p className="mt-5 text-base break-words text-soft">For the team: {board.cause}</p>}
    </>
  );
}
