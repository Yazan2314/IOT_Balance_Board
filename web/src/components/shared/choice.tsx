type Props<T> = { name: string; options: [value: T, text: string, more?: string][]; value: T; onChange: (value: T) => void };

const PART = "flex min-h-11 min-w-24 items-center justify-center rounded-full px-4 text-lg font-semibold transition-colors sm:min-w-28 " +
  "peer-checked:bg-pine peer-checked:text-white peer-[&:not(:checked)]:hover:bg-level " +
  "peer-focus-visible:outline-4 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink"; // with the keyboard

/** Choose one of a few. All choices lie on one bar, so everybody sees that they belong together and can be pressed. */
export function Choice<T extends string | number>({ name, options, value, onChange }: Props<T>) {
  return (
    <div role="radiogroup" aria-label={name} className="relative flex w-fit rounded-full bg-quiet p-1 ring-1 ring-line">
      {options.map(([v, text, more]) => (
        <label key={v} title={more} className="cursor-pointer">
          <input type="radio" name={name} checked={v === value} onChange={() => onChange(v)} className="peer sr-only" />
          <span className={PART}>{text}</span>
        </label>
      ))}
    </div>
  );
}
