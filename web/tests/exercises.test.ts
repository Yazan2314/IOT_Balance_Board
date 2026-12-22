// The exercises, without a board and without a screen. Run: npm test
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { test } from "node:test";
import type { BoardData } from "../src/lib/api.ts";
import { Circles } from "../src/lib/exercises/circles.ts";
import { Coach, VoiceBalance } from "../src/lib/exercises/voice.ts";

const at = (x: number, y: number, on = true): BoardData => ({ cells: [{ status: "ok" }], on_board: on, cop: on ? [x, y] : null, age: 0, fake: true });
const LEVEL = { size: 0.13, wait: 10, time: 30, hold: 1.5 };

/** A patient who always moves to the ring. off = seconds without the board */
function play(off?: [number, number]) {
  const game = new Circles(LEVEL), pos = { x: 5, y: 10 };
  let t = 0, paused = 0;
  game.start(0);
  for (; game.phase !== "done" && t < 90; t += 0.02) {
    const away = !!off && t > off[0] && t < off[1];
    if (Math.round(t * 50) % 5 === 0) {
      const g = game.target; // 10 mm to the front is where this patient stands
      if (g) { pos.x += (g.x * 60 - pos.x) * 0.2; pos.y += (g.y * 45 + 10 - pos.y) * 0.2; }
      game.data(at(pos.x + Math.random() * 0.01, pos.y, !away), t * 1000);
    }
    game.tick(0.02, t * 1000);
    if (game.phase === "paused") paused += 0.02;
  }
  return { game, t, paused, m: game.metrics() };
}

test("circles: the rings are reached and the movement is measured in mm", () => {
  const { game, t, m } = play();
  assert.equal(game.phase, "done");
  assert.ok(Math.abs(t - 33) < 0.5, "3 s ready + 30 s, was " + t);
  assert.ok(m.circles >= 8 && m.missed === 0);
  assert.ok(m.reach_left! > 40 && m.reach_left! < 55 && m.reach_right! > 40 && m.reach_right! < 55, JSON.stringify(m));
  assert.ok(m.straight! > 80);
  assert.equal(m.left_leg, 47.1); // 5 mm to the right
});
test("circles: a step off pauses the game, and the time does not run", () => {
  const { t, paused } = play([10, 15]);
  assert.ok(paused > 4.5 && paused < 5.5, String(paused));
  assert.ok(Math.abs(t - 38) < 0.6, String(t));
});
test("circles: no answer of the server also pauses", () => {
  const game = new Circles(LEVEL);
  game.start(0); game.data(at(0, 0), 0); game.tick(0.02, 1000); assert.equal(game.phase, "ready");
  game.data(null, 1600); game.tick(0.02, 1600); assert.equal(game.phase, "paused");
});
test("voice: the same cues as the old page (live_demo/cues.js)", () => {
  const old = createRequire(import.meta.url)("../../live_demo/cues.js");
  const a = new Coach(20), b = new old.Coach(20);
  for (let i = 0; i < 2000; i++) {
    const x = 35 * Math.sin(i / 40), y = 30 * Math.cos(i / 27);
    assert.equal(a.step(x, y, 0.1), b.step(x, y, 0.1));
    if (i === 900) { a.pause(); b.pause(); }
  }
  assert.deepEqual(a.result(), b.result());
  assert.ok(a.cues > 5);
});
test("voice: quiet in the middle, a cue when the patient drifts, a pause after a step off", () => {
  const said: string[] = [], v = new VoiceBalance({ zone: 20, time: 30 }, (w) => said.push(w));
  let t = 0;
  const run = (sec: number, x: number, on = true) => { for (const end = t + sec; t < end; t += 0.1) v.data(at(x, 0, on), t * 1000); };
  v.start(0); run(3.3, 0); assert.equal(v.phase, "running");
  run(5, 5); assert.deepEqual(said, ["Stand still and look ahead.", "Start."]);
  run(2, 40); assert.equal(said.at(-1), "Lean left");
  run(2, 0, false); assert.equal(v.phase, "paused");
  const left = v.left; run(2, 0, false); assert.equal(v.left, left);
  run(40, 0); assert.equal(v.phase, "done"); assert.equal(said.at(-1), "Finished. Well done.");
});
