import { Check, Footprints, Target, Volume2, type LucideIcon } from "lucide-react";
import type { Kind } from "@/lib/api";
import { HOW, KINDS, ORDER } from "@/lib/levels";

const ICON: Record<Kind, LucideIcon> = { test: Footprints, game: Target, voice: Volume2 };
type Props = { onPick: (kind: Kind) => void; done: Kind[]; more?: (kind: Kind) => string; className: string };

/** The three exercises, one big button for each. done = already done today */
export function ExerciseList({ onPick, done, more, className }: Props) {
  return (
    <ul className="grid gap-2">
      {ORDER.map((kind) => {
        const Icon = ICON[kind];
        return (
          <li key={kind}>
            <button type="button" onClick={() => onPick(kind)} className={"flex min-h-20 w-full items-center gap-4 rounded-2xl px-5 py-3 text-left transition-colors " + className}>
              <Icon className="size-9 shrink-0 text-pine" aria-hidden="true" />
              <span className="min-w-0 flex-1">
                <span className="block text-2xl leading-snug font-semibold">{KINDS[kind]}</span>
                <span className="block text-lg leading-snug text-soft">{more?.(kind) || HOW[kind]}</span>
              </span>
              {done.includes(kind) && <span className="flex shrink-0 items-center gap-1 text-lg max-sm:sr-only"><Check className="size-6 text-pine" aria-hidden="true" />Done today</span>}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
