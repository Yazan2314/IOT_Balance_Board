// Run from the repo folder:   node --test tests/words.test.js
const test = require('node:test'), assert = require('node:assert');
const Words = require('../live_demo/words.js');
const EMPTY = { count: 0, tests: 0, days: [0, 0, 0, 0, 0, 0, 0], steadiness: null, speed_mm_s: null, area_mm2: null, left_leg: null,
  circles: null, reach_left: null, reach_right: null, reach_front: null, reach_back: null, in_zone: null, cues: null };
const FULL = { ...EMPTY, count: 2, tests: 1, steadiness: 70, speed_mm_s: 20, area_mm2: 500, left_leg: 41, circles: 9,
  reach_left: 30, reach_right: 60, reach_front: 40, reach_back: 25, in_zone: 78, cues: 3 };
const data = (last, now, goal = null, kind = 'sessions') => ({ patient: { goal: goal && { kind } }, goal, weeks: [{ ...EMPTY }, { ...EMPTY, ...last }, { ...EMPTY, ...now }] });
const steady = (last, now) => Words.cards(data({ speed_mm_s: last, steadiness: 50 }, { speed_mm_s: now, steadiness: 50 })).steady;

test('only a change of about 40% in sway speed is called clear', () => {
  assert.equal(steady(20, 12.1).say, 'About the same as last week');
  assert.equal(steady(20, 27.9).say, 'About the same as last week');
  assert.equal(steady(20, 12).say, 'Clearly steadier than last week');
  assert.equal(steady(20, 28).say, 'Moves clearly more than last week');
});
test('the weaker side', () => {
  const c = Words.cards(data({ ...FULL, left_leg: 34 }, FULL));
  assert.equal(c.sides.say, 'Less weight on the left leg'); assert.equal(c.sides.change, 'More even than last week.');
  assert.equal(c.reach.say, 'Reaches less to the left'); assert.equal(c.reach.number, '3.0 cm');
  assert.equal(Words.cards(data({}, { left_leg: 52 })).sides.say, 'Weight is about even on both legs');
});
test('nothing is invented when a result is missing', () => {
  for (const d of [data({}, {}), data(FULL, {}), data({}, FULL), data(FULL, FULL), data({ ...FULL, reach_left: 0, reach_right: 0, speed_mm_s: 0 }, { ...FULL, reach_left: 0, reach_right: 0, reach_front: 0, reach_back: 0 })])
    for (const [id, c] of Object.entries(Words.cards(d))) {
      const all = JSON.stringify(c) + (Words.picture(id, d) || '');
      assert.ok(!/NaN|undefined|Infinity/.test(all), id + all);
      assert.ok(c.say && c.change && c.idea && c.what, id);
    }
  assert.equal(Words.picture('sides', data(FULL, {})), '');
});
test('the goal', () => {
  const say = (goal, kind) => Words.cards(data({}, { count: 2 }, goal, kind)).practice.say;
  assert.equal(say(null), '2 exercises this week');
  assert.equal(say({ now: 2, target: 3, text: '', done: false }), '1 more to reach the goal of this week');
  assert.equal(say({ now: 4, target: 3, text: '', done: true }), 'The goal of this week is reached');
  assert.equal(say({ now: 60, target: 80, text: 'steadiness score', done: false }, 'steadiness'), 'Goal: 80 steadiness score. Best this week: 60');
});
test('no medical judgement in any text', () => {
  const source = require('node:fs').readFileSync(__dirname + '/../live_demo/words.js', 'utf8');
  assert.ok(!/healthy|\bsick\b|abnormal|fall risk/i.test(source));
});
