"use client";
import { PREVIEW, type Preview } from "@/lib/preview";

/** Only with simulated data (--fake): look at every state of the screen. Not part of the product. */
export function PreviewBar({ value, onChange, className = "" }: { value: Preview; onChange: (p: Preview) => void; className?: string }) {
  return (
    <label className={`z-40 flex w-fit items-center gap-2 rounded-lg bg-ink px-3 py-1 text-base text-white ${className}`}>
      Simulated data
      <select value={value} onChange={(e) => onChange(e.target.value as Preview)} className="min-h-11 rounded bg-ink font-semibold">
        <option value="live">Live</option>
        {Object.entries(PREVIEW).map(([id, p]) => <option key={id} value={id}>{p.label}</option>)}
      </select>
    </label>
  );
}
