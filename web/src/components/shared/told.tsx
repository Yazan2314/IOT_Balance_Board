/** The short answer after a click: "Saved", or what went wrong. While it is empty it takes no place. */
export const Told = ({ told }: { told: { text: string; bad: boolean } }) => (
  <span role="status" className={`text-lg empty:absolute ${told.bad ? "font-semibold text-alert" : ""}`}>{told.text}</span>
);
/** The look of a field to write in */
export const FIELD = "min-h-12 w-full rounded-xl border-2 border-pine bg-white px-4 text-lg placeholder:text-soft focus-visible:outline-offset-0";
