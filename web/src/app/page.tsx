import Link from "next/link";

// First page: which screen is this?
export default function Page() {
  return (
    <main className="grid min-h-dvh content-center gap-8 bg-level px-[6vw] py-12">
      <h1 className="text-6xl font-bold tracking-tight md:text-8xl">Balance Board</h1>
      <div className="flex flex-wrap gap-4 text-2xl font-semibold">
        <Link href="/patient" className="rounded-full bg-pine px-9 py-5 text-white hover:bg-pine-deep">Open the patient screen</Link>
        <Link href="/therapist" className="rounded-full border-2 border-pine px-9 py-5 hover:bg-level-deep">Open the therapist screen</Link>
      </div>
    </main>
  );
}
