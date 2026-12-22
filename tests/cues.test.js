// Run from the repo folder:   node --test tests/cues.test.js
const test = require('node:test'), assert = require('node:assert');
const { Coach, direction } = require('../live_demo/cues.js');
const run = (c, x, y, sec) => { const said = []; for (let i = 0; i < sec * 10; i++) { const w = c.step(x, y, 0.1); if (w) said.push(w); } return said; };

test('the cue tells the way back to the middle', () => {
  assert.deepEqual([direction(25, 5), direction(-25, 5), direction(5, 25), direction(5, -25)],
    ['Lean left', 'Lean right', 'Lean back', 'Lean forward']);
});
test('quiet inside the zone', () => {
  const c = new Coach(20);
  assert.deepEqual(run(c, 10, 10, 30), []);
  assert.deepEqual(c.result(), { in_zone: 100, cues: 0, longest_s: 30 });
});
test('a short wobble gives no cue', () => assert.deepEqual(run(new Coach(20), 30, 0, 0.5), []));
test('drift gives a cue, and not more than one every 3 seconds', () => {
  assert.deepEqual(run(new Coach(20), 30, 0, 1), ['Lean left']);
  assert.equal(run(new Coach(20), 30, 0, 9.5).length, 3);
});
test('result: half of the time in the zone', () => {
  const c = new Coach(20); run(c, 0, 0, 10); run(c, 30, 0, 10);
  assert.equal(c.result().in_zone, 50); assert.equal(c.result().longest_s, 10);
});
