"use client";
import { useRef } from "react";
import { useAnimationFrame, useReducedMotion } from "framer-motion";
import type { Motion } from "@/hooks/use-board";

const RING = 46, BUBBLE = 34; // the picture is 200 x 200, the middle is 0, 0
const FAR = 60; // the bubble never leaves the glass
const ROUND = 2 * Math.PI * RING;

type Props = {
  motion: React.RefObject<Motion>;
  on: boolean; // the patient is on the board
  still?: boolean; // the bubble does not show the movement
  text?: string; // a number in the bubble
  part?: number; // how much of the ring is full, 0 .. 1. Empty = the whole ring
  className?: string;
};

/** The living shape: a bubble level. In the ring = steady. It goes to the side where the weight is. */
export function BubbleLevel({ motion, on, still, text, part, className }: Props) {
  const bubble = useRef<SVGGElement>(null), edge = useRef<SVGPathElement>(null);
  const now = useRef({ x: 0, y: FAR, wave: 0 });
  const calm = useReducedMotion(); // the person asked for less movement: the bubble moves, but its edge does not wobble

  useAnimationFrame((time, delta) => {
    const m = still ? { side: 0, front: 0, moving: 0 } : motion.current, p = now.current, dt = Math.min(0.1, delta / 1000);
    // nobody on the board: the bubble rests outside the ring. 0.1 (45 / 55 %) = the bubble touches the ring
    let x = on ? m.side * 120 : 0, y = on ? -m.front * 120 : FAR;
    const long = Math.hypot(x, y);
    if (long > FAR) { x *= FAR / long; y *= FAR / long; }
    p.x += (x - p.x) * Math.min(1, dt * 3);
    p.y += (y - p.y) * Math.min(1, dt * 3);
    p.wave += ((calm ? 0 : 0.012 + 0.075 * m.moving) - p.wave) * Math.min(1, dt * 1.5);
    bubble.current?.setAttribute("transform", `translate(${p.x.toFixed(2)} ${p.y.toFixed(2)})`);
    edge.current?.setAttribute("d", outline(p.wave, time / 1000));
  });

  const ring = part == null ? <circle r={RING} fill="none" className="stroke-pine" strokeWidth="2.4" />
    : part > 0 && <circle r={RING} fill="none" className="stroke-pine transition-[stroke-dashoffset] duration-700 ease-linear" strokeWidth="5" transform="rotate(-90)" strokeDasharray={ROUND} strokeDashoffset={ROUND * (1 - part)} />;
  return (
    <svg viewBox="-100 -100 200 200" className={className} aria-hidden="true">
      <circle r="98" className="fill-level-deep" />
      {part != null && <circle r={RING} fill="none" className="stroke-bubble" strokeWidth="5" />}
      {text && ring /* behind the bubble, so it never crosses the number */}
      <g ref={bubble} transform={`translate(0 ${FAR})`}>
        <path ref={edge} d={outline(0, 0)} className="fill-bubble stroke-pine" strokeWidth="2.4" />
        {text ? <text y="10.5" textAnchor="middle" fontSize={text.length > 2 ? 23 : 30} fontWeight="600" letterSpacing="-1" className="fill-ink">{text}</text>
          : <path d="M-22 -8A23 23 0 0 1 -8 -22" className="stroke-white" strokeWidth="5" strokeLinecap="round" fill="none" />}
      </g>
      {!text && ring}
    </svg>
  );
}

/** A circle with small waves on it. wave 0 = a perfect circle */
function outline(wave: number, t: number) {
  let d = "";
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * Math.PI * 2, r = BUBBLE * (1 + wave * (Math.sin(2 * a + t * 1.7) + 0.7 * Math.sin(3 * a - t * 2.3)));
    d += `${i ? "L" : "M"}${(r * Math.cos(a)).toFixed(2)} ${(r * Math.sin(a)).toFixed(2)}`;
  }
  return d + "Z";
}
