import type { LucideIcon } from "lucide-react";
import { GoBack } from "./go-back";

export type MenuItem = { name: string; what: string; icon: LucideIcon; href: string };

/** A page with only big buttons: the Main Menu and the Therapist Screen. */
export function Menu({ title, back, items }: { title: string; back?: string; items: MenuItem[] }) {
  return (
    <main className="flex min-h-dvh flex-col bg-level px-5 py-5 md:px-10">
      <div className="min-h-12">{back && <GoBack to={back} className="hover:bg-level-deep" />}</div>
      <div className="m-auto w-full max-w-6xl py-8">
        <h1 className="mb-8 text-5xl leading-none font-semibold tracking-[-.035em] md:mb-12 md:text-7xl lg:text-8xl">{title}</h1>
        <nav aria-label={title} className="grid gap-4 md:grid-cols-2 md:gap-6">
          {items.map(({ name, what, icon: Icon, href }) => (
            // a normal link, because Live Data is a page of the Python server and not of this app. So the address has /app
            <a key={name} href={"/app" + href} className="flex min-h-44 flex-col justify-between gap-8 rounded-[2.5rem] bg-pine p-7 text-white transition-colors hover:bg-pine-deep md:min-h-72 md:p-10">
              <Icon className="size-12 text-level md:size-16" strokeWidth={1.75} aria-hidden="true" />
              <span><span className="block text-3xl font-semibold tracking-tight md:text-5xl">{name}</span><span className="mt-2 block text-lg md:text-xl">{what}</span></span>
            </a>
          ))}
        </nav>
      </div>
    </main>
  );
}
