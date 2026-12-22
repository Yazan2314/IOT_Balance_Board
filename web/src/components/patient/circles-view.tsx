"use client";
import { useRef } from "react";
import { motion, useAnimationFrame, useReducedMotion } from "framer-motion";
import { SHAPE, type Circles } from "@/lib/exercises/circles";
import type { View } from "@/lib/session";

const W = 500, H = W * SHAPE; // half of the board in the picture

/** The circles game. The ring you see is exactly the area that counts. */
export function CirclesView({ game, view, title, onStop }: { game: Circles; view: View; title: string; onStop: () => void }) {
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
    <main className="flex min-h-dvh flex-col justify-between gap-6 bg-level px-[4vw] py-[4dvh]">
      <h1 role="status" className="text-[clamp(2.25rem,6vw,5rem)] leading-[1.02] font-semibold tracking-[-.035em] text-balance">{title}</h1>
      <svg viewBox={`${-W - 8} ${-H - 8} ${2 * W + 16} ${2 * H + 16}`} className="mx-auto max-h-[60dvh] w-full" role="img" aria-label="The board from above, with the ring and your bubble">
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
      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4 text-xl md:text-3xl">
        <p><b className="block text-6xl leading-none font-semibold tracking-tight md:text-8xl">{view.score}</b>{view.score === 1 ? "circle" : "circles"} reached</p>
        <p><b className="block text-6xl leading-none font-semibold tracking-tight md:text-8xl">{view.left}</b>seconds left</p>
        <button onClick={onStop} className="min-h-16 rounded-full border-3 border-pine px-9 text-2xl font-semibold hover:bg-level-deep md:min-h-20 md:text-3xl">Stop</button>
      </div>
    </main>
  );
}
