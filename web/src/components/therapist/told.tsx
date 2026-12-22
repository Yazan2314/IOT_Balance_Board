/** The short answer after a click: "Saved", or what went wrong */
export const Told = ({ told }: { told: { text: string; bad: boolean } }) => (
  <span role="status" className={`text-lg ${told.bad ? "font-semibold text-alert" : ""}`}>{told.text}</span>
);
/** The two smaller buttons of the therapist screen */
export const SOLID = "min-h-12 rounded-full bg-pine px-6 text-lg font-semibold text-white hover:bg-pine-deep disabled:bg-soft";
export const LINE = "inline-flex min-h-12 items-center rounded-full border-2 border-pine px-6 text-lg font-semibold hover:bg-level";
export const FIELD = "min-h-12 w-full rounded-xl border-2 border-pine bg-white px-4 text-lg";
