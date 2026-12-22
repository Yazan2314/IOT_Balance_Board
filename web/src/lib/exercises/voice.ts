import type { BoardData, Level, Phase } from "../api";
import { mean, standing, type Exercise } from "./exercise.ts";

const READY_S = 3; // seconds of standing still: their average is the middle
const OUT_S = 0.7; // must be outside for this long: a short wobble gives no cue
const AGAIN_S = 3; // at least this long between two cues

/** Where to go BACK to. x and y = distance from the middle in mm, right and front are + */
export function direction(x: number, y: number) {
  if (Math.abs(x) >= Math.abs(y)) return x > 0 ? "Lean left" : "Lean right";
  return y > 0 ? "Lean back" : "Lean forward";
}

/** Decides when the voice speaks. It is quiet while the patient stays in the zone. */
export class Coach {
  cues = 0;
  private out = 0; private quiet = AGAIN_S;
  private inZone = 0; private all = 0; private run = 0; private best = 0;
  private zone: number;
  constructor(zoneMm: number) { this.zone = zoneMm; }

  /** Call it for every measurement, dt = seconds since the last one. Returns the words to say, or "". */
  step(x: number, y: number, dt: number) {
    this.all += dt; this.quiet += dt;
    if (Math.hypot(x, y) <= this.zone) {
      this.inZone += dt; this.run += dt; this.best = Math.max(this.best, this.run); this.out = 0;
      return "";
    }
    this.run = 0; this.out += dt;
    if (this.out < OUT_S || this.quiet < AGAIN_S) return "";
    this.quiet = 0; this.cues++;
    return direction(x, y);
  }
  /** After a pause: a new start, but the numbers stay */
  pause() { this.out = 0; this.run = 0; }
  result() { return { in_zone: this.all ? Math.round((this.inZone / this.all) * 100) : 0, cues: this.cues, longest_s: Math.round(this.best) }; }
}

/** Voice balance: the patient looks ahead, the voice speaks only when the weight drifts away. */
export class VoiceBalance implements Exercise {
  kind = "voice" as const;
  source = "/data" as const;
  phase: Phase = "ready";
  left: number;
  private ready = READY_S; private before: Phase = "ready"; private last = 0;
  private still: [number, number][] = []; private middle = [0, 0]; private smooth: number[] | null = null;
  private coach: Coach;
  private say: (words: string) => void;

  constructor(level: Level, say: (words: string) => void) { this.left = level.time; this.coach = new Coach(level.zone); this.say = say; }
  get score() { return this.coach.cues; }
  start(now: number) { this.last = now; this.say("Stand still and look ahead."); }

  data(d: BoardData | null, now: number) {
    const dt = Math.min(0.5, (now - this.last) / 1000), on = standing(d);
    this.last = now;
    if (this.phase === "done") return;
    if (this.phase === "paused") {
      if (!on) return;
      this.phase = this.before; this.coach.pause(); this.smooth = null; this.say("Go on.");
      if (this.phase === "ready") { this.ready = READY_S; this.still = []; } // the middle must come from quiet standing
      return;
    }
    if (!on) { this.before = this.phase; this.phase = "paused"; return this.say("Paused. Step back on the board."); }
    if (this.phase === "ready") {
      this.still.push(d.cop); this.ready -= dt;
      if (this.ready > 0 || this.still.length < 5) return;
      this.middle = [mean(this.still.map((p) => p[0])), mean(this.still.map((p) => p[1]))];
      this.phase = "running";
      return this.say("Start.");
    }
    const old = this.smooth;
    this.smooth = old ? old.map((v, i) => v + (d.cop[i] - v) * 0.4) : d.cop; // light filter, so noise gives no cue
    const words = this.coach.step(this.smooth[0] - this.middle[0], this.smooth[1] - this.middle[1], dt);
    if (words) this.say(words);
    this.left -= dt;
    if (this.left <= 0) { this.left = 0; this.phase = "done"; this.say("Finished. Well done."); }
  }
  metrics() { return this.coach.result(); }
}
