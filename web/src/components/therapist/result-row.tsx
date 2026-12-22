"use client";
import { AnimatePresence, motion } from "framer-motion";
import { Plus } from "lucide-react";
import type { Result } from "@/lib/results";

/** One result. Closed: sentence, number, change. Open: also the idea, "What is this?" and "More details". */
export function ResultRow({ result: r, open, onOpen, children }: { result: Result; open: boolean; onOpen: () => void; children?: React.ReactNode }) {
  return (
    <li className={`rounded-3xl transition-colors ${open ? "bg-quiet" : ""}`}>
      <h3>
        <button onClick={onOpen} aria-expanded={open} className="grid w-full grid-cols-[1fr_auto] items-end gap-x-6 rounded-3xl px-5 py-4 text-left md:px-7">
          <span>
            <span className="block text-lg text-soft">{r.name}</span>
            <span className={`block leading-tight font-semibold text-balance ${open ? "text-2xl md:text-[1.75rem]" : "text-xl md:text-2xl"}`}>{r.say}</span>
          </span>
          {r.number && (
            <span className="text-right">
              <span className={`block leading-none font-semibold tracking-tight whitespace-nowrap text-pine ${open ? "text-5xl md:text-6xl" : "text-4xl"}`}>{r.number}</span>
              <span className="mt-1 block max-w-40 text-base leading-tight text-balance text-soft">{r.unit}</span>
            </span>
          )}
        </button>
      </h3>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.25 }} className="overflow-hidden">
            <div className="px-5 pb-5 text-lg md:px-7">
              {children}
              <p>{r.change}</p>
              <p className="mt-1"><b>Idea:</b> {r.idea}</p>
              <Fold name="What is this?"><p className="max-w-[60ch]">{r.what}</p></Fold>
              <Fold name="More details"><RawTable rows={r.raw} />{r.weeks && <p className="mt-2">{r.weeks}</p>}</Fold>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </li>
  );
}

export function Fold({ name, children }: { name: string; children: React.ReactNode }) {
  return (
    <details className="group mt-2 text-lg">
      <summary className="flex min-h-11 w-fit list-none items-center gap-2 font-semibold underline-offset-4 hover:underline">
        <Plus className="size-5 transition-transform group-open:rotate-45" aria-hidden="true" />{name}
      </summary>
      <div className="pb-2 pl-7">{children}</div>
    </details>
  );
}

function RawTable({ rows }: { rows: Result["raw"] }) {
  return (
    <table className="tabular-nums">
      <thead><tr className="text-left text-soft"><th /><th className="pr-8 font-normal">This week</th><th className="font-normal">Last week</th></tr></thead>
      <tbody>{rows.map(([name, now, last]) => <tr key={name}><td className="pr-8">{name}</td><td className="pr-8">{now}</td><td>{last}</td></tr>)}</tbody>
    </table>
  );
}
