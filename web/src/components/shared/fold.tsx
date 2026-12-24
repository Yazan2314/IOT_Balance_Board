import { Plus } from "lucide-react";

/** A text that opens with a click, for the things that not everybody needs */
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
