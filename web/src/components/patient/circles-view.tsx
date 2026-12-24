"use client";
import { useRef } from "react";
import { motion, useAnimationFrame, useReducedMotion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { SHAPE, type Circles } from "@/lib/exercises/circles";
import type { View } from "@/lib/session";

const W = 500, H = W * SHAPE; // half of the board in the picture

/** The circles game. The ring you see is exactly the area that counts. */
export function CirclesView({ bar, game, view, title, onStop }: { bar: React.ReactNode; game: Circles; view: View; title: string; onStop: () => void }) {
  const bubble = useRef<SVGGElement>(null), ring = useRef<SVGGElement>(null), hold = useRef<SVGCircleElement>(null);
  const calm = useReducedMotion(), R = game.level.size * W, round = 2 * Math.PI * R;

  useAnimationFrame((time, delta) => {
    game.tick(Math.min(0.1, delta / 1000), performance.now());
    const t = game.target;
    bubble.current?.setAttribute("transform", `translate(${(game.bubble.x * W).toFixed(1)} ${(-game.bubble.y * H).toFixed(1)})`);
    ring.current?.setAttribute("visibility", t ? "visible" : "hidden");
    if (t) ring.current?.setAttribute("transform", `translate(${t.x * W} ${-t.y * H})`);
    hold.current?.setAttribute("stroke-dashoffset", String(round * (1 - game.hold)));
  });

  const paused = view.phase === "paused";
  return (
    <main className="flex h-dvh min-h-[34rem] flex-col bg-level">
      {bar}
      <div className="page-x flex min-h-0 flex-1 flex-col gap-4 pb-[4dvh] max-lg:pb-[calc(4dvh+1rem)]">
        <h1 role="status" className="text-[clamp(2.25rem,4.4vw,5rem)] leading-tight font-semibold tracking-[-.035em] text-balance">{title}</h1>
        <svg viewBox={`${-W - 8} ${-H - 8} ${2 * W + 16} ${2 * H + 16}`} className="min-h-0 w-full flex-1" role="img" aria-label="The board from above, with the ring and your bubble">
          <rect x={-W} y={-H} width={2 * W} height={2 * H} rx="36" className="fill-level-deep" />
          <g opacity={paused ? 0.25 : 1}>
            <g ref={ring} visibility="hidden">
              <circle r={R} className="fill-bubble stroke-pine" strokeWidth="5" />
              {!calm && view.score > 0 && ( /* the ring says "yes" when a circle is reached */
                <motion.circle key={view.score} fill="none" className="stroke-pine" strokeWidth="5" initial={{ r: R, opacity: 0.8 }} animate={{ r: R * 1.7, opacity: 0 }} transition={{ duration: 0.5 }} />
              )}
              <circle ref={hold} r={R} fill="none" className="stroke-pine" strokeWidth="16" transform="rotate(-90)" strokeDasharray={round} strokeDashoffset={round} />
            </g>
            <g ref={bubble}><circle r="27" className="fill-pine stroke-white" strokeWidth="5" /></g>
          </g>
        </svg>
        <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4 text-xl md:text-2xl">
          {/* the same place and width as Finish on the next screen (patient-app.tsx) */}
          <div className="max-md:order-last max-md:w-full"><Button look="main" size="large" onClick={onStop} className="max-md:w-[calc(50%-.375rem)]">Stop</Button></div>
          <Count value={view.score}>{view.score === 1 ? "circle" : "circles"} reached</Count>
          <Count value={view.left}>{view.left === 1 ? "second" : "seconds"} left</Count>
        </div>
      </div>
    </main>
  );
}
const Count = ({ value, children }: { value: number; children: React.ReactNode }) => (
  <p className="flex items-baseline gap-3 max-md:block"><b className="block text-6xl leading-none font-semibold tracking-tight tabular-nums md:text-7xl">{value}</b><span>{children}</span></p>
);
