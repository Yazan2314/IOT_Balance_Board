import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { BoardNow } from "./board-line";
import { TopBar } from "./top-bar";
import type { Place } from "@/lib/places";

const TILE = "flex min-h-44 flex-col justify-between gap-8 rounded-[2.5rem] bg-pine p-7 text-white transition-colors hover:bg-pine-deep md:min-h-[min(18rem,38dvh)] md:p-10";
export type MenuItem = { name: string; what: string; icon: LucideIcon; to: string };

/** A page with only big buttons: the Main Menu and the Therapist Screen. One line says if the board works. */
export function Menu({ title, here = title, way, items }: { title: string; here?: string; way?: Place[]; items: MenuItem[] }) {
  return (
    <main className="flex min-h-dvh flex-col bg-level">
      <TopBar way={way} here={here} lime />
      <div className="page-x my-auto pb-8">
        <h1 className="text-5xl leading-none font-semibold tracking-[-.035em] md:text-7xl lg:text-8xl">{title}</h1>
        <div className="mt-3 mb-6 md:mt-5 md:mb-10"><BoardNow /></div>
        <nav aria-label={title} className="grid gap-4 md:grid-cols-2 md:gap-6">
          {items.map(({ name, what, icon: Icon, to }) => (
            <Link key={name} href={to} className={TILE}>
              <Icon className="size-12 text-level md:size-16" strokeWidth={1.75} aria-hidden="true" />
              <span>
                <span className="block text-3xl font-semibold tracking-tight md:text-5xl">{name}</span>
                <span className="mt-2 block text-lg md:text-xl">{what}</span>
              </span>
            </Link>
          ))}
        </nav>
      </div>
    </main>
  );
}
