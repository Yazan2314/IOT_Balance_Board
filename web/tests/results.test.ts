// The sentences follow our honest rules. Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Summary, Week } from "../src/lib/api.ts";
import { results, trend } from "../src/lib/results.ts";

const week = (w: Partial<Week>): Week => ({ week: "", count: 0, days: [0, 0, 0, 0, 0, 0, 0], tests: 0, steadiness: null, speed_mm_s: null, area_mm2: null,
  left_leg: null, circles: null, reach_left: null, reach_right: null, reach_front: null, reach_back: null, in_zone: null, cues: null, ...w });
const all = (now: Partial<Week>, last: Partial<Week> = {}) =>
  results({ patient: { id: "1", name: "A", goal: null }, goal: null, weeks: [week(last), week(now)] } as Summary);

test("sway speed needs a change of 40 % to be clear", () => {
  const speed = (now: number, last: number) => trend(week({ speed_mm_s: now }), week({ speed_mm_s: last }));
  assert.equal(speed(14, 20), "same");
  assert.equal(speed(26, 20), "same");
  assert.equal(speed(12, 20), "better");
  assert.equal(speed(28, 20), "more");
});
test("no result is said in words, not as 0", () => {
  const list = all({});
  assert.equal(list[0].say, "No standing test this week");
  assert.equal(list[0].number, "");
});
test("the weaker side is found, and only with a clear difference", () => {
  assert.equal(all({ left_leg: 41 })[1].weak, "left");
  assert.equal(all({ left_leg: 59 })[1].weak, "right");
  assert.equal(all({ left_leg: 47 })[1].weak, "");
  assert.equal(all({ reach_left: 40, reach_right: 70 })[2].weak, "left");
});
test("never a medical judgement", () => {
  const text = JSON.stringify([all({}), all({ left_leg: 20, speed_mm_s: 60, steadiness: 0, in_zone: 5, reach_left: 5, reach_right: 90 }, { speed_mm_s: 10, steadiness: 90, left_leg: 50, in_zone: 90 })]);
  assert.doesNotMatch(text, /healthy|sick|abnormal|normal|fall risk/i);
});
