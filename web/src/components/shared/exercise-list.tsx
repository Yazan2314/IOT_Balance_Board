"use client";
import { useState } from "react";
import { cn } from "cn";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import type { Kind } from "@/lib/api";
import { HOW, KINDS } from "@/lib/levels";

/** The three exercises, one button for each */
export function ExerciseButtons({ onPick, more, className }: Pick<Props, "onPick" | "more" | "className">) {
  return (Object.keys(KINDS) as Kind[]).map((kind) => (
    <button key={kind} onClick={() => onPick(kind)} className={cn("rounded-2xl px-4 py-4 text-left text-2xl leading-snug font-semibold", className)}>
      {KINDS[kind]}
      <span className="block text-lg font-normal text-soft">{more?.(kind) || HOW[kind]}</span>
    </button>
  ));
}

type Props = { title: string; onPick: (kind: Kind) => void; more?: (kind: Kind) => string; children: React.ReactNode; className: string; disabled?: boolean };

/** A button that opens the three exercises. One click on an exercise starts it. */
export function ExerciseList({ title, onPick, more, children, className, disabled }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger className={className} disabled={disabled}>{children}</DialogTrigger>
      <DialogContent className="max-h-[92dvh] gap-0 overflow-y-auto rounded-3xl p-6 text-base ring-0 sm:max-w-2xl sm:p-10 [&_[data-slot=dialog-close]]:size-12 [&_[data-slot=dialog-close]_svg]:size-6">
        <DialogTitle className="mb-5 pr-12 pl-4 text-3xl leading-none font-semibold tracking-tight sm:text-4xl">{title}</DialogTitle>
        <ExerciseButtons more={more} onPick={(kind) => { setOpen(false); onPick(kind); }} className="hover:bg-level focus-visible:bg-level" />
      </DialogContent>
    </Dialog>
  );
}
