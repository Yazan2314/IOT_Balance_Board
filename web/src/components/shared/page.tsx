import { TopBar } from "./top-bar";
import type { Place } from "@/lib/places";

type Props = { way: Place[]; here?: string; title: React.ReactNode; line?: React.ReactNode; actions?: React.ReactNode; lime?: boolean; children: React.ReactNode };

/** A normal page: the top line, the title, one line with the state, then the content. */
export function Page({ way, here, title, line, actions, lime, children }: Props) {
  return (
    <main className={`min-h-dvh pb-28 md:pb-16 ${lime ? "bg-level" : ""}`}>
      <TopBar way={way} here={here ?? String(title)} lime={lime}>{actions}</TopBar>
      <header className="page-x pt-6 pb-4 print:hidden">
        <h1 className="text-4xl leading-tight font-semibold tracking-tight break-words md:text-5xl">{title}</h1>
        {line && <div className="mt-1">{line}</div>}
      </header>
      {children}
    </main>
  );
}
