"use client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";

type Props = { open: boolean; onOpen: (open: boolean) => void; title: string; text?: string; keep?: boolean; children: React.ReactNode };

/** Every window of the app: a title, what happens, and the buttons at the bottom. Escape and a click outside also close it.
 *  keep = somebody wrote text: a click outside must not lose it. */
export function Window({ open, onOpen, title, text, keep, children }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpen} disablePointerDismissal={keep}>
      <DialogContent className="max-h-[94dvh] gap-0 overflow-y-auto rounded-3xl p-6 text-lg ring-0 sm:max-w-xl sm:p-9">
        <DialogTitle className="pr-12 text-3xl leading-tight font-semibold tracking-tight">{title}</DialogTitle>
        {text ? <DialogDescription className="mt-2 text-lg text-soft">{text}</DialogDescription> : null}
        <div className="mt-6">{children}</div>
      </DialogContent>
    </Dialog>
  );
}

/** The bottom of a window: first the button that does it, then the way back. */
export const WindowButtons = ({ children, back = "Cancel" }: { children?: React.ReactNode; back?: string }) => (
  <div className="mt-8 flex flex-wrap items-center gap-3">{children}<DialogClose render={<Button />}>{back}</DialogClose></div>
);
