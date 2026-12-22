import type { BoardData, Level, Phase } from "../api";
import { mean, standing, type Exercise } from "./exercise.ts";

const FEET_MM = 170; // distance between the feet
const SIDE_MM = 60, FRONT_MM = 45; // weight movement that brings the bubble to the edge
export const SHAPE = 37 / 74; // the real board is 74 x 37 cm: the height is half of the width
/** 13 fixed places, so games can be compared. -1 .. 1, right and front are + */
const PLACES: [x: number, y: number][] = [
  [-0.85, 0], [0.85, 0], [0, 0.72], [0, -0.72], // left, right, front, back
  [-0.7, 0.6], [0.7, 0.6], [-0.7, -0.6], [0.7, -0.6], // corners
  [-0.38, 0.34], [0.38, 0.34], [-0.38, -0.34], [0.38, -0.34], [0, 0], // half-way and the middle
];
const mix = <T,>(list: T[]) => [...list].sort(() => Math.random() - 0.5);
const limit = (v: number, most: number) => Math.max(-most, Math.min(most, v));
const one = (v: number | null) => (v == null ? null : Math.round(v * 10) / 10);

type Point = { x: number; y: number; t: number }; // mm and ms
type Target = { x: number; y: number; wait: number; reached: boolean; from: Point | null; path: number; sec: number; broken: boolean };

/** The circles game: move the bubble into the ring with your weight. The result is how the weight moved, not the points. */
export class Circles implements Exercise {
  kind = "game" as const;
  source = "/data" as const;
  phase: Phase = "ready";
  left: number;
  score = 0;
  ready = 3; // first seconds: stand still. Gives the weight on each leg and the front/back middle
  bubble = { x: 0, y: 0 }; // what the screen draws, -1 .. 1
  target: Target | null = null;
  level: Level;

  private goTo = { x: 0, y: 0 }; private on = true; private lastData = 0; private missed = 0;
  private order: [number, number][] = []; private holdS = 0; private settle = 0;
  private still: [number, number][] = []; private middle = 0; // mm, front/back
  private moves: Point[] = []; private now: Point | null = null; private lastCop: [number, number] | null = null;
  private sum = { holdMm: 0, holdSec: 0, direct: 0, path: 0, sec: 0 };

  constructor(level: Level) { this.level = level; this.left = level.time; }
  start(now: number) { this.lastData = now; }
  /** How long the bubble is in the ring, 0 .. 1 */
  get hold() { return Math.min(1, this.holdS / this.level.hold); }

  data(d: BoardData | null, now: number) {
    if (!d) return; // no answer: tick() notices it after 1.5 seconds
    this.lastData = now;
    this.on = standing(d);
    if (!standing(d) || this.phase === "done") return;
    if (this.phase === "ready") this.still.push(d.cop);
    if (this.phase === "running" && this.settle <= 0) this.track(d.cop, now);
    this.goTo = { x: limit(d.cop[0] / SIDE_MM, 0.95), y: limit((d.cop[1] - this.middle) / FRONT_MM, 0.9) }; // stops at the edge, inside the ring
  }

  /** Called for every picture, dt in seconds */
  tick(dt: number, now: number) {
    if (this.phase === "done") return;
    this.bubble.x += (this.goTo.x - this.bubble.x) * Math.min(1, dt * 8); // light filter, removes jitter
    this.bubble.y += (this.goTo.y - this.bubble.y) * Math.min(1, dt * 8);
    if (now - this.lastData > 1500) this.on = false;
    if (!this.on) {
      if (this.now && this.target) { // stepped off: forget the last moments, they are not balance
        this.moves.splice(-5); this.now = null; this.settle = 1; this.target.broken = true;
      }
      this.phase = "paused";
      return;
    }
    this.phase = this.target ? "running" : "ready";
    if (this.phase === "ready") this.getReady(dt); else this.play(dt);
  }

  private getReady(dt: number) {
    this.ready -= dt;
    if (this.ready > 0) return;
    if (this.still.length < 5) { this.ready = 1; return; } // not enough data yet
    this.middle = mean(this.still.map((p) => p[1])); // middle = same weight on both legs, front/back as the patient stands
    this.ready = 0; this.phase = "running";
    this.next();
  }

  private next() {
    if (!this.order.length) this.order = [...mix(PLACES.slice(0, 4)), ...mix(PLACES.slice(4))]; // the 4 sides first, so every game has them
    const [x, y] = this.order.shift()!;
    this.target = { x, y, wait: 0, reached: false, from: this.now, path: 0, sec: 0, broken: !this.now };
    this.holdS = 0;
  }

  private play(dt: number) {
    const t = this.target!, s = this.sum;
    this.settle -= dt; this.left -= dt;
    const inside = Math.hypot(this.bubble.x - t.x, (this.bubble.y - t.y) * SHAPE) < this.level.size;
    this.holdS = inside ? this.holdS + dt : Math.max(0, this.holdS - dt * 2);
    if (!t.reached) {
      t.wait += dt;
      if (inside) {
        t.reached = true;
        if (!t.broken && t.path > 10 && t.from && this.now) { // straight line compared with the real way
          s.direct += Math.hypot(this.now.x - t.from.x, this.now.y - t.from.y); s.path += t.path; s.sec += t.sec;
        }
      } else if (t.wait > this.level.wait) { this.missed++; this.next(); }
    }
    if (this.holdS >= this.level.hold) { this.score++; this.next(); }
    if (this.left <= 0) { this.left = 0; this.phase = "done"; }
  }

  /** Record one new measurement of the weight centre */
  private track(cop: [number, number], now: number) {
    if (this.lastCop && cop[0] === this.lastCop[0] && cop[1] === this.lastCop[1]) return; // the same measurement again
    this.lastCop = cop;
    const old = this.now, t = this.target!;
    const p = old ? { x: old.x + (cop[0] - old.x) * 0.4, y: old.y + (cop[1] - old.y) * 0.4, t: now } : { x: cop[0], y: cop[1], t: now }; // light filter
    if (old) {
      const mm = Math.hypot(p.x - old.x, p.y - old.y), sec = (now - old.t) / 1000;
      if (!t.reached) { t.path += mm; t.sec += sec; } // on the way to the ring
      else if (this.holdS > 0.5) { this.sum.holdMm += mm; this.sum.holdSec += sec; } // staying in it
    }
    this.now = p; this.moves.push(p);
  }

  metrics() {
    // how far to one side (mm). The most extreme 2 % are ignored: they can be noise
    const reach = (way: (p: Point) => number) => {
      const list = this.moves.map(way).sort((a, b) => a - b);
      return list.length ? one(Math.max(0, list[Math.floor((list.length - 1) * 0.98)])) : 0;
    };
    const s = this.sum, x = mean(this.still.map((p) => p[0]));
    return {
      circles: this.score, missed: this.missed,
      left_leg: one(Math.max(0, Math.min(100, 50 - (x / FEET_MM) * 100))), // uses the feet, because the sensors are further apart
      reach_left: reach((p) => -p.x), reach_right: reach((p) => p.x), reach_front: reach((p) => p.y - this.middle), reach_back: reach((p) => this.middle - p.y),
      straight: one(s.path ? (s.direct / s.path) * 100 : null), speed_mm_s: one(s.sec ? s.path / s.sec : null), shake_mm_s: one(s.holdSec ? s.holdMm / s.holdSec : null),
    };
  }
}
