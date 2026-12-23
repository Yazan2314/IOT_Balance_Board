import Link from "next/link";
import { ArrowLeft } from "lucide-react";

const LOOK = "inline-flex min-h-12 w-fit shrink-0 items-center gap-2 rounded-full border-2 border-pine py-1 pr-6 pl-4 text-lg font-semibold hover:bg-level print:hidden";

/** The Go Back button of every page. It has a fixed place to go, so it also works after a refresh or a direct link.
 *  Inside one page (an exercise) it gets onClick instead. */
export function GoBack({ to, onClick, className = "" }: { to?: string; onClick?: () => void; className?: string }) {
  const inside = <><ArrowLeft className="size-6" aria-hidden="true" />Go Back</>;
  return to ? <Link href={to} className={`${LOOK} ${className}`}>{inside}</Link> : <button onClick={onClick} className={`${LOOK} ${className}`}>{inside}</button>;
}
