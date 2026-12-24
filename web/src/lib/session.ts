import { get, post, type Kind, type Level, type Metrics, type Patient, type Phase, type Summary } from "./api.ts";
import { Circles } from "./exercises/circles.ts";
import type { Exercise } from "./exercises/exercise.ts";
import { StandingTest } from "./exercises/standing.ts";
import { VoiceBalance } from "./exercises/voice.ts";

/** What the patient screen shows. stopped = somebody pressed Stop, nothing is saved */
export type View = {
  stage: "home" | "waiting" | "exercise" | "result" | "stopped";
  kind: Kind;
  patient: string; // who does this exercise. "" = nobody, the list of exercises
  phase: Phase;
  left: number;
  all: number; // seconds of the whole exercise
  score: number;
  again: boolean; // the test starts again, because the patient stepped off
  metrics: Metrics | null; // the result
  saving: "" | "saved" | "trying" | "failed";
};
export const HOME: View = { stage: "home", kind: "test", patient: "", phase: "ready", left: 0, all: 0, score: 0, again: false, metrics: null, saving: "" };

type Run = { kind: Kind; patient: string; level: Level | null; all: number; exercise: Exercise | null; stood: number; again: boolean };
const pause = () => new Promise((ok) => setTimeout(ok, 2000));
const STAND = 12; // about 1 second on the board (12 x 80 ms), then the exercise starts by itself

/** One exercise from "step on the board" to the saved result. The hook use-session.ts connects it to the screen. */
export class Session {
  view = HOME;
  exercise: Exercise | null = null; // the running exercise, for the picture of the circles game
  private run: Run | null = null;
  private shown: Run | null = null; // its result is on the screen
  private onChange: (view: View) => void;
  private say: (words: string) => void;
  constructor(onChange: (view: View) => void, say: (words: string) => void) { this.onChange = onChange; this.say = say; }

  async open(kind: Kind, patient: Patient) {
    const before = this.run, level = kind === "test" ? null : patient.difficulty[kind];
    const run: Run = { kind, patient: patient.id, level, all: level ? level.time : 30, exercise: null, stood: 0, again: false };
    this.run = run; this.exercise = this.shown = null;
    await this.end(before);
    if (this.run === run) this.wait(run);
  }

  /** The Stop button. Nothing is saved, and the screen says so. */
  async stop() {
    const run = this.run;
    if (!run) return;
    this.run = this.exercise = null;
    this.show({ ...HOME, stage: "stopped", kind: run.kind, patient: run.patient });
    await this.end(run);
  }

  /** Back to the list of exercises. Nothing is saved. */
  async close() {
    const run = this.run;
    this.run = this.exercise = this.shown = null;
    this.show({ ...HOME, saving: this.view.saving === "saved" ? "" : this.view.saving }); // a result that is not saved yet must not be forgotten
    await this.end(run);
  }

  /** The server records the standing test itself, so it must also stop it. keepalive: also while the page is closing */
  private async end(run: Run | null) { if (run?.exercise && run.kind === "test") await fetch("/test/stop", { keepalive: true }).catch(() => {}); }

  /** Called every 80 ms. on = the patient stands on the board */
  async step(on: boolean) {
    const run = this.run;
    if (!run) return;
    if (!run.exercise) {
      run.stood = on ? run.stood + 1 : 0;
      if (run.stood >= STAND) await this.begin(run);
      return;
    }
    const answer = await get<never>(run.exercise.source).catch(() => null);
    if (this.run !== run) return; // stopped while we were asking
    const e = run.exercise;
    e.data(answer, performance.now());
    if (e.phase === "done") return void this.finish(run, e); // no await: saving can take long, and the screen must not wait for it
    if (e.phase === "stopped") { run.again = true; return this.wait(run); } // the test cannot go on after a step off: do it again
    this.show({ stage: "exercise", phase: e.phase, left: Math.ceil(e.left), score: e.score });
  }

  private wait(run: Run) {
    run.exercise = this.exercise = null; run.stood = 0;
    this.show({ ...HOME, stage: "waiting", kind: run.kind, patient: run.patient, left: run.all, all: run.all, again: run.again });
  }

  private async begin(run: Run) {
    if (run.kind === "test") {
      await get("/test/stop").catch(() => {}); // a test that a lost page left behind must not go on
      const ok = await get("/test/start").then(() => true, () => false);
      if (this.run !== run) { if (ok) await get("/test/stop").catch(() => {}); return; }
      if (!ok) { run.stood = 0; return; } // for example: stepped off again. We try again
    }
    run.exercise = this.exercise = run.kind === "test" ? new StandingTest() : run.kind === "game" ? new Circles(run.level!) : new VoiceBalance(run.level!, this.say);
    run.exercise.start(performance.now());
  }

  private async finish(run: Run, e: Exercise) {
    this.run = this.exercise = null;
    this.shown = run;
    const metrics = e.metrics();
    if (metrics) {
      this.show({ stage: "result", left: 0, score: e.score, metrics });
      return this.save(run, metrics);
    }
    // the server has already saved the standing test: ask for its result until it answers
    while (this.shown === run) {
      const d = await get<Summary>("/api/patient?id=" + run.patient).catch(() => null);
      const test = d?.sessions.filter((s) => s.kind === "test").pop();
      if (test && this.shown === run) return this.show({ stage: "result", left: 0, metrics: test.metrics, saving: "saved" });
      await pause();
    }
  }

  /** Try until the server answers, so a break of the server loses nothing */
  private async save(run: Run, metrics: Metrics) {
    for (;;) {
      try {
        await post("/api/session/add", { patient: run.patient, kind: run.kind, metrics, difficulty: run.level });
        return this.show({ saving: "saved" });
      } catch (e) {
        if (!(e instanceof TypeError)) return this.show({ saving: "failed" }); // the server said no. TypeError = no connection
        this.show({ saving: "trying" });
        await pause();
      }
    }
  }

  private show(change: Partial<View>) {
    const next = { ...this.view, ...change };
    if (JSON.stringify(next) === JSON.stringify(this.view)) return;
    this.view = next;
    this.onChange(next);
  }
}
