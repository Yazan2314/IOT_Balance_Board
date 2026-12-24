import Link from "next/link";
import { ArrowLeft, ChevronRight, House } from "lucide-react";
import { cn } from "cn";
import { button } from "@/components/ui/button";
import { MENU, type Place } from "@/lib/places";

const BACK = button({ className: "pr-6 pl-4" });
type Props = {
  way?: Place[]; // the pages above this page. Go Back opens the last one
  here: string; // the name of this page
  title?: string; // the name on the tab of the browser, if it is not the name of the page
  onBack?: () => void; // Go Back does something inside the page instead: it closes the exercise
  trail?: boolean; // false = do not show the names of the pages above
  lime?: boolean;
  note?: React.ReactNode; // a short text on the right
  children?: React.ReactNode; // the buttons of this page. On a phone they are at the bottom, near the thumb
};

/** The line on top of every page. Left: Go Back, always in the same place, also when you scroll. Right: the buttons of this page. */
export function TopBar({ way = [], here, title = here, onBack, trail = true, lime, note, children }: Props) {
  const above = way.at(-1), back = <><ArrowLeft className="size-6" aria-hidden="true" />Go Back</>;
  const look = lime ? "bg-level" : "border-b border-line bg-white", lookPhone = lime ? "max-md:bg-level" : "max-md:border-t max-md:border-line max-md:bg-white";
  return (
    <div className={cn("page-x sticky top-0 z-30 flex h-18 items-center justify-between gap-x-6 text-base print:hidden", look)}>
      <title>{`${title} - Balance Board`}</title>
      {onBack ? <button type="button" onClick={onBack} className={BACK}>{back}</button> : above && <Link href={above.to} className={BACK}>{back}</Link>}
      {trail && above && <Trail way={way} here={here} />}
      {note}
      {children && (
        <div className={cn("flex items-center gap-3 max-md:fixed max-md:inset-x-0 max-md:bottom-0 max-md:p-3 max-md:[&>button]:flex-1", lookPhone)}>{children}</div>
      )}
    </div>
  );
}

/** Where you are: a click on a name opens that page. On a smaller screen there is only a house, for the Main Menu. */
function Trail({ way, here }: { way: Place[]; here: string }) {
  const house = button({ look: "quiet", size: "icon", className: "-ml-4 xl:hidden" });
  return (
    <nav aria-label="Where you are" className="mr-auto min-w-0">
      {way.length > 1 && <Link href={MENU.to} aria-label="Main Menu" className={house}><House className="size-6" aria-hidden="true" /></Link>}
      <ol className="flex items-center gap-1.5 text-soft max-xl:hidden">
        {way.map((p) => (
          <li key={p.to} className="flex shrink-0 items-center gap-1.5">
            <Link href={p.to} className="flex min-h-11 items-center underline-offset-4 hover:text-ink hover:underline">
              <bdi className="max-w-52 truncate">{p.name}</bdi>
            </Link>
            <ChevronRight className="size-4" aria-hidden="true" />
          </li>
        ))}
        <li aria-current="page" className="truncate font-semibold text-ink"><bdi>{here}</bdi></li>
      </ol>
    </nav>
  );
}
