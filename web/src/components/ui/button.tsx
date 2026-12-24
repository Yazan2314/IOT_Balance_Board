import { cva, type VariantProps } from "class-variance-authority";
import type { LucideIcon } from "lucide-react";
import { cn } from "cn";

/** All buttons of the app. The look says how important the button is:
 *  main = the next step, only one on a screen. second = other actions. quiet = small things.
 *  size large = the patient screen. */
export const button = cva(
  "inline-flex shrink-0 items-center justify-center gap-[.5em] rounded-full font-semibold whitespace-nowrap transition-colors active:translate-y-px disabled:pointer-events-none",
  {
    variants: {
      look: {
        main: "bg-pine text-white hover:bg-pine-deep disabled:bg-line disabled:text-soft",
        second: "border-2 border-pine hover:bg-pine/10 disabled:border-line disabled:text-soft",
        quiet: "underline decoration-1 underline-offset-4 hover:decoration-2",
      },
      size: {
        normal: "min-h-12 px-6 text-lg",
        large: "min-h-[max(4rem,2.6em)] px-[1.35em] text-[clamp(1.375rem,1.9vw,2.25rem)]",
        small: "min-h-11 px-1 text-lg", // for quiet buttons inside a text
        icon: "size-12 no-underline hover:bg-pine/10",
      },
    },
    defaultVariants: { look: "second", size: "normal" },
  },
);

type Props = React.ComponentProps<"button"> & VariantProps<typeof button> & { icon?: LucideIcon };
export function Button({ look, size, icon: Icon, className, children, ...rest }: Props) {
  return (
    <button type="button" className={cn(button({ look, size }), className)} {...rest}>
      {Icon && <Icon className="size-[1.2em] shrink-0" strokeWidth={2.25} aria-hidden="true" />}{children}
    </button>
  );
}
