// Small helpers for the patient screen, the therapist screen and the report.
const $ = id => document.getElementById(id);

// Make an element. Text is always added as text (never as HTML), so a name or a note cannot break the page.
function el(tag, props = {}, ...children) {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...children.filter(c => c != null));
  return e;
}

async function get(path) {
  const d = await (await fetch(path, { cache: 'no-store' })).json();
  if (d.error) throw new Error(d.error);
  return d;
}
async function post(path, data) {
  const r = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
  const d = await r.json();
  if (d.error) throw new Error(d.error);
  return d;
}

const KINDS = { test: 'Standing test', game: 'Circles game', voice: 'Voice balance' };

// The numbers of each exercise: [name in the data, text, unit]
const METRICS = {
  test: [['steadiness', 'Steadiness score', ' / 100'], ['speed_mm_s', 'Sway speed', ' mm/s'], ['area_mm2', 'Sway area', ' mm²'],
         ['left_leg', 'Weight on the left leg', ' %']],
  game: [['circles', 'Circles reached', ''], ['missed', 'Circles missed', ''], ['reach_left', 'Reach left', ' mm'], ['reach_right', 'Reach right', ' mm'],
         ['reach_front', 'Reach front', ' mm'], ['reach_back', 'Reach back', ' mm'], ['straight', 'Straight movement', ' %']],
  voice: [['in_zone', 'Time in the zone', ' %'], ['cues', 'Voice cues', ''], ['longest_s', 'Longest steady time', ' s']] };

// The choices of the therapist: [value, text]. The same values are checked in store.py (CHOICES).
const LEVELS = {
  game: { size: ['Target size', [[0.18, 'Large'], [0.13, 'Medium'], [0.09, 'Small']]],
          wait: ['Speed', [[15, 'Slow (15 s per circle)'], [10, 'Normal (10 s)'], [6, 'Fast (6 s)']]],
          time: ['Time', [[30, '30 s'], [60, '60 s'], [90, '90 s']]],
          hold: ['Stay in the circle', [[1, '1 s'], [1.5, '1.5 s'], [2.5, '2.5 s']]] },
  voice: { zone: ['Target zone', [[30, 'Large (3 cm)'], [20, 'Medium (2 cm)'], [12, 'Small (1.2 cm)']]],
           time: ['Time', [[30, '30 s'], [60, '60 s'], [120, '2 min']]] } };

function difficultyText(kind, d) {
  if (!d || !LEVELS[kind]) return 'always the same';
  return Object.entries(LEVELS[kind]).map(([k, [name, list]]) => `${name}: ${(list.find(c => c[0] === d[k]) || [0, d[k]])[1]}`).join(', ');
}

// ---------- the live board, in words and as water ----------
const FEET_MM = 170;                      // distance between the feet (see /stand)
const LEAN = 0.1, MOVES_A_LOT = 0.6;      // our own limits: 0.1 = 45 / 55 % on the legs, 0.6 = about 36 mm/s
const board = { onBoard: false, problem: '', lean: 0, moving: 0, fake: false };   // lean: -1 left .. 1 right, moving: 0 .. 1
let smooth = null, seen = 0;

// Ask the server for the newest measurement. Only for the picture and the words: nothing from here is saved.
async function readBoard() {
  let d;
  try { d = await get('/data'); } catch { board.problem = 'The server is not running.'; board.onBoard = false; smooth = null; return; }
  const names = ['front left', 'front right', 'back left', 'back right'], bad = d.cells.findIndex(c => c.status !== 'ok');
  board.fake = d.fake;
  board.problem = d.age > 2 ? 'No data from the board. Check the USB cable.' : bad >= 0 ? `The ${names[bad]} sensor is not working. Check its wires.` : '';
  board.onBoard = d.on_board && !board.problem;
  const now = performance.now(), dt = Math.min(1, (now - seen) / 1000); seen = now;
  if (!board.onBoard) { smooth = null; board.lean = board.moving = 0; return; }
  const old = smooth || d.cop, k = Math.min(1, dt * 2);                          // light filter against noise
  smooth = old.map((v, i) => v + (d.cop[i] - v) * k);
  board.lean = Math.max(-1, Math.min(1, smooth[0] / (FEET_MM / 2)));
  const speed = Math.hypot(smooth[0] - old[0], smooth[1] - old[1]) / Math.max(dt, 0.05);
  board.moving += (Math.min(1, speed / 60) - board.moving) * Math.min(1, dt);
}

// "left" / "right" / "" when the weight is about in the middle
const leanSide = () => Math.abs(board.lean) < LEAN ? '' : board.lean < 0 ? 'left' : 'right';

// The surface of the water at place x. lean -1 = left side is low, 1 = right side is low
const surface = (x, w, base, waves, t, lean) => base + lean * 0.13 * (x - w / 2) + waves * (Math.sin(x / 95 + t * 1.3) + 0.5 * Math.sin(x / 41 - t * 1.9));
function water(path, w, h, base, waves, t, lean) {
  let d = `M0 ${h} `;
  for (let i = 0; i <= 120; i++) { const x = w * i / 120; d += `L${x.toFixed(1)} ${surface(x, w, base, waves, t, lean).toFixed(1)} `; }
  path.setAttribute('d', d + `L${w} ${h}Z`);
}
const stillWater = matchMedia('(prefers-reduced-motion: reduce)');             // the person asked for less movement: no waves
// Write text only when it is new (a screen reader would read it again)
const put = (id, text) => { if ($(id).textContent !== text) $(id).textContent = text; };
const every = (f, ms) => (async function loop() { try { await f(); } catch {} setTimeout(loop, ms); })();
// 2026-12-22 -> Tuesday 22 December 2026
const dayText = day => new Date(day + 'T12:00').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).replace(',', '');
