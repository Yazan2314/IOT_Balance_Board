// Made by make_pages.py - do not edit here
#pragma once
const char HOME_PAGE[] PROGMEM = R"=====(<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Physio-Board</title>
<style>
  body { margin:0; background:#f3f6f5; color:#17231f; font-family:system-ui,sans-serif; line-height:1.45; }
  main { max-width:640px; margin:0 auto; padding:20px 16px 40px; }
  h1 { margin:0; } h2 { margin:26px 0 8px; font-size:1.1rem; }
  .muted { color:#52635c; }
  .alert { color:#a82a20; font-weight:700; min-height:1.5em; }
  a.btn, button { display:block; box-sizing:border-box; width:100%; text-align:center; font:inherit; font-weight:700; padding:14px; margin-top:10px; border-radius:10px; border:1px solid #0b6b52; background:#fff; color:#0b6b52; text-decoration:none; cursor:pointer; }
  a.main { background:#0b6b52; color:#fff; font-size:1.2rem; }
  .two { display:grid; grid-template-columns:1fr 1fr; gap:10px; }
  .card { background:#fff; border:1px solid #d5dfda; border-radius:12px; padding:12px; }
  .card b { display:block; font-size:1.5rem; font-variant-numeric:tabular-nums; }
  .bad { border-color:#c5372c; background:#fdeceb; }
</style>
</head>
<body>
<main>
  <h1>Physio-Board</h1>
  <div class="alert" id="msg" role="status">Connecting…</div>
  <a class="btn main" href="/check">Balance check (2 min)</a>
  <a class="btn" href="/test">Short test (30 s)</a>
  <a class="btn" href="/game">Circles exercise (60 s)</a>

  <h2>Live numbers</h2>
  <div class="two">
    <div class="card">Left / right leg<b id="lr">–</b></div>
    <div class="card">Front / back<b id="fb">–</b></div>
  </div>

  <h2>The 4 load cells (raw numbers)</h2>
  <div class="two" id="cells"></div>
  <button id="tare">Set zero (board must be empty)</button>

  <h2 id="stand">Where to stand</h2>
  <div class="muted">Measure from the left edge and the back edge of the board. Left foot centre: 28.5 cm.
    Right foot centre: 45.5 cm. Heels: 7 cm from the back edge. Use the same place for every test.</div>
  <button id="clear">Delete all saved results</button>
</main>
<script>
// Asks the board for its newest numbers 5x per second
const $ = id => document.getElementById(id);
const NAMES = ['Front-left · cell 2', 'Front-right · cell 3', 'Back-left · cell 1', 'Back-right · cell 4'];
$('cells').innerHTML = NAMES.map(n => `<div class="card">${n}<b>–</b></div>`).join('');
// Weight on the left leg in %. The cells are far apart (640 mm) but the feet are only 170 mm apart,
// so the left/right % of the cells looks smaller than the real difference between the legs.
const FEET_MM = 170;
const leftLeg = (cellPct, cellsMm) => cellPct == null ? null : Math.max(0, Math.min(100, 50 + (cellPct - 50) * cellsMm / FEET_MM));
const split = p => p == null ? '–' : `${p.toFixed(0)} / ${(100 - p).toFixed(0)} %`;

async function poll() {
  try {
    const d = await (await fetch('/data')).json();
    const broken = d.cells.some(c => c.status !== 'ok');
    $('msg').textContent = broken ? 'A load cell is not working. Check its wires.'
      : d.on_board ? '' : 'Nobody is on the board.';
    $('lr').textContent = split(leftLeg(d.left_pct, d.cfg.width_mm)); $('fb').textContent = split(d.front_pct);
    d.cells.forEach((c, i) => {
      const card = $('cells').children[i];
      card.classList.toggle('bad', c.status !== 'ok');
      card.lastElementChild.textContent = c.status === 'ok' ? c.raw : c.status;
    });
  } catch { $('msg').textContent = 'No connection to the board. Check the Wi-Fi.'; }
  setTimeout(poll, 200);
}
poll();
$('tare').onclick = async () => alert((await (await fetch('/tare')).json()).error || 'Zero is set.');
$('clear').onclick = async () => { if (confirm('Delete ALL saved test results? This cannot be undone.')) await fetch('/clear'); };
</script>
</body>
</html>
)=====";
const char TEST_PAGE[] PROGMEM = R"=====(<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Balance test</title>
<style>
  body { margin:0; background:#f3f6f5; color:#17231f; font-family:system-ui,sans-serif; line-height:1.45; }
  main { max-width:820px; margin:0 auto; padding:20px 16px 40px; }
  h1 { margin:0 0 4px; } h2 { margin:28px 0 10px; font-size:1.2rem; }
  .muted { color:#52635c; }
  .stage { background:#fff; border:1px solid #d5dfda; border-radius:12px; padding:24px; margin-top:16px; text-align:center; }
  #msg { font-size:1.4rem; font-weight:700; }
  #count { font-size:5rem; font-weight:800; line-height:1.1; font-variant-numeric:tabular-nums; }
  .stage.alert { background:#fdeceb; border-color:#c5372c; }
  button { font:inherit; font-size:1.1rem; font-weight:700; min-height:52px; padding:0 28px; margin-top:12px; border:0; border-radius:10px; background:#0b6b52; color:#fff; cursor:pointer; }
  button:disabled { background:#9fb0a9; cursor:default; }
  .cards { display:grid; grid-template-columns:repeat(auto-fit,minmax(170px,1fr)); gap:12px; }
  .card { background:#fff; border:1px solid #d5dfda; border-radius:12px; padding:14px; }
  .card b { display:block; font-size:1.6rem; font-variant-numeric:tabular-nums; }
  canvas { width:100%; display:block; background:#fff; border:1px solid #d5dfda; border-radius:12px; margin-top:12px; }
  .scroll { overflow-x:auto; }
  table { width:100%; border-collapse:collapse; background:#fff; font-variant-numeric:tabular-nums; }
  th, td { padding:8px 10px; border-bottom:1px solid #d5dfda; text-align:right; white-space:nowrap; }
  th:first-child, td:first-child { text-align:left; }
  a { color:#0b6b52; }
</style>
</head>
<body>
<main>
  <h1>Balance test</h1>
  <div class="muted">Stand on the marked place (<a href="/stand">see where</a>), look forward and stand still for 30 seconds. <a href="/">Live numbers</a></div>

  <div class="stage" id="stage" role="status">
    <div id="msg">Connecting…</div>
    <div id="count"></div>
    <button id="start" disabled>Start test</button>
  </div>

  <div id="result" hidden>
    <h2>Last result <span class="muted" id="when"></span></h2>
    <div class="cards">
      <div class="card">Left / right leg<b id="lr"></b><span class="muted">weight on each leg, feet 17 cm apart</span></div>
      <div class="card">Front / back<b id="fb"></b><span class="muted">front / back half of the board</span></div>
      <div class="card">Sway speed<b id="speed"></b><span class="muted" id="dSpeed"></span></div>
      <div class="card">Sway area<b id="area"></b><span class="muted" id="dArea"></span></div>
    </div>
    <canvas id="plot" width="1280" height="460" aria-label="How the weight centre moved during the last test"></canvas>
    <div class="muted">The line shows how your weight centre moved on the board. Less movement = steadier.
      Measured <span id="rate"></span> times per second. For training only, not a medical diagnosis.</div>

    <h2>All tests</h2>
    <div class="scroll"><table>
      <thead><tr><th>Date</th><th>Left / right leg %</th><th>Front / back %</th><th>Sway speed mm/s</th><th>Sway area mm²</th></tr></thead>
      <tbody id="rows"></tbody>
    </table></div>
  </div>
</main>

<script>
// The server records and calculates the test. This page only shows its state (asked 5x per second).
const $ = id => document.getElementById(id);
const split = p => `${p.toFixed(0)} / ${(100 - p).toFixed(0)}`;
// Weight on the left leg in %. The cells are far apart (640 mm) but the feet are only 170 mm apart,
// so the left/right % of the cells looks smaller than the real difference between the legs.
const FEET_MM = 170;
const leftLeg = (cellPct, cellsMm) => cellPct == null ? null : Math.max(0, Math.min(100, 50 + (cellPct - 50) * cellsMm / FEET_MM));
let startError = '', shown = null, have = -1;

$('start').onclick = async () => {
  // the board has no clock, so the phone sends the date and time
  const now = new Date(), two = v => String(v).padStart(2, '0');
  const time = `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())} ${two(now.getHours())}:${two(now.getMinutes())}`;
  try { startError = (await (await fetch('/test/start?time=' + encodeURIComponent(time))).json()).error; }
  catch { startError = 'The server is not running.'; }
  poll();
};

// what to write in the big box for each state
function showState(d) {
  const busy = d.state === 'ready' || d.state === 'running';
  if (busy || !d.on_board) startError = busy ? '' : startError;
  let msg = d.on_board ? 'Ready. Press Start and stand still.' : 'Stand on the board to begin.';
  if (d.state === 'done') msg = 'Test finished. ' + (d.on_board ? 'You can step off.' : '');
  if (d.state === 'stopped') msg = `Test stopped: ${d.reason} Please try again.`;
  if (d.state === 'ready') msg = 'Get ready…';
  if (d.state === 'running') msg = 'Stand still';
  if (!busy && d.cells_ok === false) msg = 'A load cell is not working. Open "Live numbers" to see which one.';
  if (!busy && d.age > 2) msg = 'No data from the board. Check the USB cable.';
  if (startError) msg = startError;
  if (d.fake) msg += ' (SIMULATED DATA)';
  if ($('msg').textContent !== msg) $('msg').textContent = msg;
  $('count').textContent = busy ? Math.ceil(d.left) : '';
  $('stage').classList.toggle('alert', d.state === 'stopped' || !!startError);
  $('start').disabled = busy || !d.on_board || d.age > 2;
}

// compare with the test before (no "good/bad" judgement, we are not doctors)
function change(now, before, unit) {
  if (before == null) return 'first test';
  const diff = now - before;
  return `${diff > 0 ? '+' : ''}${diff.toFixed(unit === 'mm²' ? 0 : 1)} ${unit} from last test`;
}

function showResults(d) {
  if (!d.results) return;               // the board sends the list only when it is new
  const n = d.results.length;
  const key = n + (n ? d.results[n - 1].time + d.results[n - 1].path_mm : '');
  if (key === shown) return;            // nothing new
  shown = key; have = n; $('result').hidden = n === 0;
  if (!n) return;
  const r = d.results[n - 1], old = d.results[n - 2] || {};
  $('when').textContent = r.time;
  $('lr').textContent = split(leftLeg(r.left_pct, d.cfg.width_mm)) + ' %'; $('fb').textContent = split(r.front_pct) + ' %';
  $('speed').textContent = r.speed_mm_s + ' mm/s'; $('area').textContent = r.area_mm2 + ' mm²';
  $('dSpeed').textContent = change(r.speed_mm_s, old.speed_mm_s, 'mm/s');
  $('dArea').textContent = change(r.area_mm2, old.area_mm2, 'mm²');
  $('rate').textContent = r.rate_hz;
  $('rows').innerHTML = d.results.slice().reverse().map(t =>
    `<tr><td>${t.time}</td><td>${split(leftLeg(t.left_pct, d.cfg.width_mm))}</td><td>${split(t.front_pct)}</td><td>${t.speed_mm_s}</td><td>${t.area_mm2}</td></tr>`).join('');
  drawTrail(d.trail, d.cfg);
}

// board seen from above, front = up, same scale in both directions
function drawTrail(trail, cfg) {
  const c = $('plot'), g = c.getContext('2d'), k = Math.min(c.width / cfg.width_mm, c.height / cfg.length_mm) * 0.85;
  const X = x => c.width / 2 + x * k, Y = y => c.height / 2 - y * k;
  g.clearRect(0, 0, c.width, c.height);
  g.strokeStyle = '#c3d0ca'; g.lineWidth = 2;
  g.strokeRect(X(-cfg.width_mm / 2), Y(cfg.length_mm / 2), cfg.width_mm * k, cfg.length_mm * k);
  g.beginPath(); g.moveTo(X(0), Y(cfg.length_mm / 2)); g.lineTo(X(0), Y(-cfg.length_mm / 2));
  g.moveTo(X(-cfg.width_mm / 2), Y(0)); g.lineTo(X(cfg.width_mm / 2), Y(0)); g.stroke();
  g.fillStyle = '#52635c'; g.font = '24px system-ui'; g.textAlign = 'center';
  g.fillText('FRONT', X(0), 26); g.fillText('BACK', X(0), c.height - 10);
  g.textAlign = 'left'; g.fillText('LEFT', X(-cfg.width_mm / 2) + 10, Y(0) - 10);
  g.textAlign = 'right'; g.fillText('RIGHT', X(cfg.width_mm / 2) - 10, Y(0) - 10);
  g.strokeStyle = '#0b6b52'; g.lineWidth = 3; g.lineJoin = 'round'; g.beginPath();
  trail.forEach(([x, y]) => g.lineTo(X(x), Y(y))); g.stroke();
}

async function poll() {
  try { const d = await (await fetch('/test/status?have=' + have)).json(); showState(d); showResults(d); }
  catch { $('msg').textContent = 'The server is not running.'; $('start').disabled = true; }
}
(async function loop() { await poll(); setTimeout(loop, 200); })();   // next question only after the answer
</script>
</body>
</html>
)=====";
const char GAME_PAGE[] PROGMEM = R"=====(<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Circles exercise</title>
<style>
  :root { --bg:#0f1a17; --panel:#17241f; --fg:#eef4f0; --muted:#8fa69a; --ball:#ffb347; --target:#3fd3a2; --warn:#ff6b6b; }
  * { box-sizing:border-box; }
  html, body { margin:0; height:100%; background:var(--bg); color:var(--fg); font-family:system-ui,sans-serif; overflow:hidden; }
  #c { position:fixed; inset:0; width:100%; height:100%; display:block; }
  .hud { position:fixed; top:12px; left:16px; right:16px; display:flex; gap:22px; align-items:baseline; flex-wrap:wrap; pointer-events:none; }
  .big { font-size:2.4rem; font-weight:800; font-variant-numeric:tabular-nums; }
  .k { color:var(--muted); font-size:.95rem; }
  .bar { position:fixed; bottom:14px; left:16px; right:16px; display:flex; gap:10px; flex-wrap:wrap; align-items:center; }
  button { font:inherit; font-weight:700; min-height:44px; padding:0 18px; border:0; border-radius:10px; background:var(--target); color:#06231a; cursor:pointer; }
  button:disabled { opacity:.45; cursor:default; }
  button.ghost { background:var(--panel); color:var(--fg); }
  label { color:var(--muted); display:flex; gap:8px; align-items:center; }
  .over { position:fixed; inset:0; display:none; align-items:center; justify-content:center; text-align:center; background:rgba(10,18,15,.78); }
  .over.on { display:flex; }
  .over > div { max-height:100%; overflow:auto; padding:16px; }
  #end { background:var(--bg); }
  .over h1 { font-size:clamp(1.6rem,5vw,2.6rem); margin:0 0 8px; }
  .sides { display:grid; grid-template-columns:1fr 1fr; gap:10px; margin:0 auto 14px; max-width:460px; }
  .side { background:var(--panel); border:2px solid transparent; border-radius:12px; padding:10px; }
  .side b { display:block; font-size:1.6rem; }
  table { margin:0 auto 14px; border-collapse:collapse; font-size:.9rem; } td, th { padding:4px 8px; } th { color:var(--muted); }
  .over p { color:var(--muted); font-size:1.2rem; margin:0 0 18px; }
  @media (max-width:480px) { table { font-size:.72rem; } td, th { padding:3px; } }
</style>
</head>
<body>
<canvas id="c"></canvas>
<div class="hud">
  <div><span class="big" id="score">0</span> <span class="k">targets</span></div>
  <div><span class="big" id="time">60</span> <span class="k">seconds</span></div>
  <div><span class="big" id="lr">—</span> <span class="k">% left / right leg</span></div>
  <div class="k" id="src">connecting…</div>
</div>
<div class="bar">
  <button id="start">Start (60 s)</button>
  <button class="ghost" id="zero">Set zero (empty board)</button>
  <button class="ghost" id="centre">Set centre</button>
  <label>Sensitivity <input id="gain" type="range" min="1.5" max="4" step="0.5" value="2"></label>
  <label>Hold time <select id="hold"><option value="1">1 s</option><option value="1.5" selected>1.5 s</option><option value="2.5">2.5 s</option></select></label>
  <a href="/"><button class="ghost">Numbers page</button></a>
</div>
<div class="over" id="pause"><div><h1>Paused</h1><p id="pauseP"></p></div></div>
<div class="over" id="end"><div><h1 id="endT">Well done!</h1><p id="endP"></p>
  <div class="sides" id="sides"></div>
  <p id="slow"></p>
  <canvas id="path" width="920" height="460" style="width:100%;max-width:460px" aria-label="The path of your weight during the game, front is up"></canvas>
  <p style="font-size:.9rem">The path of your weight during the game (front is up).</p>
  <table id="history"></table>
  <p style="font-size:.9rem">Compare only games with the same settings and the same standing place. Not a medical diagnosis.</p>
  <button id="again">Play again</button> <button class="ghost" id="clear">Delete saved games</button></div></div>

<script>
{
// Health exercise. The board sends the centre of the weight (CoP) in mm and it moves the ball.
// Circles come in 13 places: 4 sides, 4 corners, 4 half-way to the corners, and the centre.
// The HEALTH RESULT does not use the points. It uses how the weight moved during the whole game:
// how far to each side, how straight, how fast, and how much it shook while staying in a circle.
const cv = document.getElementById('c'), cx = cv.getContext('2d');
const $ = id => document.getElementById(id);
let W = 0, H = 0;
function resize() { W = cv.width = innerWidth * devicePixelRatio; H = cv.height = innerHeight * devicePixelRatio; }
addEventListener('resize', resize); resize();

const FEET_MM = 170;      // distance between the feet (see "where to stand")
const SIDE_MM = 60, FRONT_MM = 45;    // weight movement that brings the ball to the edge (at sensitivity 2)
const PLACES = {          // [x, y]: -1..1. Always the same places, so games can be compared
  left:[-0.85, 0], right:[0.85, 0], front:[0, 0.72], back:[0, -0.72],
  'front-left':[-0.7, 0.6], 'front-right':[0.7, 0.6], 'back-left':[-0.7, -0.6], 'back-right':[0.7, -0.6],
  'half front-left':[-0.38, 0.34], 'half front-right':[0.38, 0.34], 'half back-left':[-0.38, -0.34], 'half back-right':[0.38, -0.34],
  centre:[0, 0] };
const SHAPE = 37 / 74;    // the real board is 74 x 37 cm: the height is half of the width
const MAX_WAIT = 10;      // seconds; after this the circle counts as "not reached" and we go on

const game = { running:false, paused:false, score:0, left:60, ready:0, target:null, holdT:0, trail:[] };
const ball = { x:0, y:0, tx:0, ty:0 };       // -1..1 in both axes
let onBoard = false, problem = '', lastData = 0;
let cop = null;                              // newest weight centre [x, y] in mm
let still = [];                              // how the patient stands before the first circle
let centre = [0, 0], centreSet = false;      // weight centre (mm) that puts the ball in the middle
let setting = 0, samples = [];               // seconds left while "Set centre" measures
let order = [], missed = 0;                  // places still to come, circles not reached
let moves = [], avg = null, lastCop = null;  // the recorded movement (mm), the newest smoothed point
let settle = 0, sum = {};                    // seconds to ignore after stepping back on, running sums

// Weight on the left leg in %. The cells are 640 mm apart but the feet only 170 mm,
// so we use the distance between the feet and not the distance between the cells.
const leftLeg = x => Math.max(0, Math.min(100, 50 - x / FEET_MM * 100));

const mix = a => a.sort(() => Math.random() - 0.5);
function newTarget() {
  if (!order.length) {                       // all 13 places, the 4 sides first so every game has them
    const all = Object.keys(PLACES);
    order = [...mix(all.slice(0, 4)), ...mix(all.slice(4))];
  }
  const side = order.shift(), [x, y] = PLACES[side];
  game.target = { side, x, y, r:0.13, wait:0, reached:false, from:avg, path:0, sec:0, broken:!avg };
  game.holdT = 0;
}

// Record one new measurement of the weight centre
function track(p) {
  if (lastCop && p[0] === lastCop[0] && p[1] === lastCop[1]) return;      // same measurement again
  lastCop = p;
  const t = game.target, now = performance.now();
  const q = avg ? { x:avg.x + (p[0] - avg.x) * 0.4, y:avg.y + (p[1] - avg.y) * 0.4, t:now }    // light filter
                : { x:p[0], y:p[1], t:now };
  if (avg) {
    const mm = Math.hypot(q.x - avg.x, q.y - avg.y), sec = (now - avg.t) / 1000;
    if (!t.reached) { t.path += mm; t.sec += sec; }                       // on the way to the circle
    else if (game.holdT > 0.5) { sum.holdMm += mm; sum.holdSec += sec; }  // staying in it (after arriving)
  }
  avg = q; moves.push(q);
}

async function poll() {
  try {
    const d = await (await fetch('/data')).json();
    lastData = performance.now();
    const bad = d.cells.some(c => c.status !== 'ok');
    problem = bad ? 'A load cell is not working. Check its wires.' : d.age > 2 ? 'No data from the board.' : '';
    onBoard = d.on_board && !problem;
    cop = d.cop;
    $('src').textContent = d.fake ? 'FAKE data' : (d.age < 2 ? 'live from board' : 'no data from board');
    $('lr').textContent = cop ? `${leftLeg(cop[0]).toFixed(0)} / ${(100 - leftLeg(cop[0])).toFixed(0)}` : '—';
    if (cop) {
      const g = $('gain').value / 2, limit = (v, m) => Math.max(-m, Math.min(m, v));   // ball stops at the edge, inside the circle
      if (game.running && game.ready > 0 && onBoard) still.push(cop);
      if (setting > 0 && onBoard) samples.push(cop);
      if (game.running && game.ready <= 0 && onBoard && settle <= 0) track(cop);
      ball.tx = limit((cop[0] - centre[0]) / SIDE_MM * g, 0.95);
      ball.ty = limit((cop[1] - centre[1]) / FRONT_MM * g, 0.9);
    }
  } catch (e) { $('src').textContent = 'server stopped'; }
}
(async function loop() { await poll(); setTimeout(loop, 80); })();   // next question only after the answer

function start() {
  setting = 0;
  Object.assign(game, { running:true, paused:false, score:0, left:60, ready:3, target:null, trail:[] });
  order = []; still = []; moves = []; avg = lastCop = null; missed = settle = 0;
  sum = { holdMm:0, holdSec:0, direct:0, path:0, sec:0 };
  $('gain').disabled = $('hold').disabled = true;             // same settings for the whole game
  $('end').classList.remove('on');
}
const mean = a => a.length ? a.reduce((s, v) => s + v, 0) / a.length : null;

// First 3 seconds: stand still. Gives the weight on each leg and the front/back middle.
function getReady(dt) {
  game.ready -= dt;
  if (game.ready > 0) return;
  if (still.length < 5) { game.ready = 1; return; }           // not enough data yet
  // no click on "Set centre": middle = same weight on both legs, front/back as the patient stands
  if (!centreSet) centre = [0, mean(still.map(p => p[1]))];
  newTarget();
}

$('zero').onclick = async () => {
  if (game.running || !confirm('Is the board EMPTY? Nobody may stand on it.')) return;
  const e = (await (await fetch('/tare')).json()).error; if (e) alert(e);
};
// "Set centre": the patient stands, we average 2 seconds, and this place becomes the middle.
// It moves only the ball. The % on each leg stays the real number.
$('centre').onclick = () => { if (!game.running && onBoard) { setting = 2; samples = []; } };
function setCentre(dt) {
  if (!onBoard) { setting = 0; return; }                      // stepped off: cancel, keep the old centre
  setting -= dt;
  if (setting > 0) return;
  if (samples.length < 5) { setting = 0.5; return; }          // not enough data yet
  centre = [mean(samples.map(p => p[0])), mean(samples.map(p => p[1]))];
  centreSet = true; setting = 0;
  $('centre').textContent = 'Centre set ✓ (click to redo)';
}

function play(dt) {
  settle -= dt;
  game.left -= dt;
  const t = game.target, inside = Math.hypot(ball.x - t.x, (ball.y - t.y) * SHAPE) < t.r;
  if (!t.reached) {
    t.wait += dt;
    if (inside) {
      t.reached = true;
      if (!t.broken && t.path > 10) {        // straight line compared with the real way
        sum.direct += Math.hypot(avg.x - t.from.x, avg.y - t.from.y); sum.path += t.path; sum.sec += t.sec;
      }
    }
    else if (t.wait > MAX_WAIT) { missed++; newTarget(); }
  }
  game.holdT = inside ? game.holdT + dt : Math.max(0, game.holdT - dt * 2);
  if (game.holdT >= +$('hold').value) { game.score++; newTarget(); }
  if (game.left <= 0) finish();
  game.trail.push([ball.x, ball.y]); if (game.trail.length > 90) game.trail.shift();
}

// Saved games stay in this browser only (phone or laptop)
const load = () => { try { return JSON.parse(localStorage.getItem('moves')) || []; } catch { return []; } };

// How far the weight moved to one side (mm). The most extreme 2 % are ignored: they can be noise.
function reach(values) {
  const a = values.sort((p, q) => p - q);
  return a.length ? Math.max(0, a[Math.floor((a.length - 1) * 0.98)]) : 0;
}

function finish() {
  game.running = false; game.left = 0;
  $('gain').disabled = $('hold').disabled = false;
  const now = new Date(), two = v => String(v).padStart(2, '0');
  const r = { date:`${two(now.getDate())}/${two(now.getMonth() + 1)} ${two(now.getHours())}:${two(now.getMinutes())}`,
    leg:leftLeg(mean(still.map(p => p[0]))), gain:$('gain').value, hold:$('hold').value, centreSet,
    left:reach(moves.map(p => centre[0] - p.x)), right:reach(moves.map(p => p.x - centre[0])),
    front:reach(moves.map(p => p.y - centre[1])), back:reach(moves.map(p => centre[1] - p.y)),
    straight:sum.path ? sum.direct / sum.path * 100 : null,
    speed:sum.sec ? sum.path / sum.sec : null,
    shake:sum.holdSec ? sum.holdMm / sum.holdSec : null };
  const all = [...load(), r].slice(-50);
  try { localStorage.setItem('moves', JSON.stringify(all)); } catch {}

  const n = (v, unit) => v == null ? '–' : v.toFixed(0) + unit;
  const card = (name, value, text) => `<div class="side">${name}<b>${value}</b><span class="k">${text}</span></div>`;
  $('endT').textContent = 'How you moved';
  $('endP').textContent = `Standing still at the start: ${r.leg.toFixed(0)} % left leg, ${(100 - r.leg).toFixed(0)} % right leg.`;
  $('sides').innerHTML =
    card('Reach left / right', `${n(r.left, '')} / ${n(r.right, ' mm')}`, 'how far your weight moved') +
    card('Reach front / back', `${n(r.front, '')} / ${n(r.back, ' mm')}`, 'how far your weight moved') +
    card('Straight movement', n(r.straight, ' %'), '100 % = straight to the circle') +
    card('Movement speed', n(r.speed, ' mm/s'), 'on the way to a circle') +
    card('Shaking', n(r.shake, ' mm/s'), 'while staying in a circle. Less = steadier') +
    card('Game score', game.score, `circles, ${missed} not reached`);
  const less = r.left < r.right * 0.8 ? ['left', 'right'] : r.right < r.left * 0.8 ? ['right', 'left'] : null;
  $('slow').textContent = less ? `Your weight moved less to the ${less[0]} than to the ${less[1]}.` : 'Your weight moved about the same to the left and to the right.';
  drawPath();
  // progress: only games with the same settings
  $('history').innerHTML = '<tr><th>date</th><th>left leg</th><th>reach L/R</th><th>reach F/B</th><th>straight</th><th>speed</th><th>shaking</th></tr>' +
    all.filter(g => g.gain === r.gain && g.hold === r.hold && g.centreSet === r.centreSet).slice(-6).reverse().map(g =>
      `<tr><td>${g.date}</td><td>${n(g.leg, ' %')}</td><td>${n(g.left, '')}/${n(g.right, '')}</td><td>${n(g.front, '')}/${n(g.back, '')}</td>` +
      `<td>${n(g.straight, ' %')}</td><td>${n(g.speed, '')}</td><td>${n(g.shake, '')}</td></tr>`).join('');
  $('end').classList.add('on');
}
// Picture of the whole movement, same scale as in the game
function drawPath() {
  const c = $('path'), g = c.getContext('2d'), k = $('gain').value / 2, w = c.width, h = c.height;
  const X = p => w / 2 + (p.x - centre[0]) / SIDE_MM * k * w / 2, Y = p => h / 2 - (p.y - centre[1]) / FRONT_MM * k * h / 2;
  g.clearRect(0, 0, w, h);
  g.strokeStyle = 'rgba(255,255,255,.25)'; g.lineWidth = 2;
  g.strokeRect(1, 1, w - 2, h - 2);
  g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke();
  g.strokeStyle = '#ffb347'; g.lineWidth = 3; g.lineJoin = 'round'; g.beginPath();
  moves.forEach(p => g.lineTo(X(p), Y(p))); g.stroke();
}
$('clear').onclick = () => { if (confirm('Delete all saved games in this browser?')) { localStorage.removeItem('circles'); localStorage.removeItem('moves'); $('history').innerHTML = ''; } };
$('start').onclick = start; $('again').onclick = start;

// screen <-> game coordinates (front = up on screen)
// S = half of the board width on the screen. The circle you see is exactly the area that counts
const S = () => Math.min(W * 0.42, H * 0.34 / SHAPE);
const sx = x => W / 2 + x * S(), sy = y => H / 2 - y * S() * SHAPE;

let prev = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - prev) / 1000); prev = now;
  // smooth the ball toward the CoP (light filter, removes jitter)
  ball.x += (ball.tx - ball.x) * Math.min(1, dt * 8);
  ball.y += (ball.ty - ball.y) * Math.min(1, dt * 8);

  if (now - lastData > 1500) { onBoard = false; problem = 'No data from the board.'; }
  game.paused = game.running && !onBoard;
  $('start').disabled = setting > 0; $('centre').disabled = game.running || !onBoard;
  if (setting > 0) setCentre(dt);
  $('pauseP').textContent = problem || 'Step back on the board to continue.';
  $('pause').classList.toggle('on', game.paused);
  if (game.paused && avg) {                  // stepped off: forget the last moments, they are not balance
    moves.splice(-5); avg = null; settle = 1; game.target.broken = true;
  }
  if (game.running && !game.paused) {
    if (game.ready > 0) getReady(dt); else play(dt);
  }
  $('score').textContent = game.score; $('time').textContent = Math.ceil(game.left);
  draw(); requestAnimationFrame(frame);
}

function draw() {
  const u = devicePixelRatio;
  cx.fillStyle = '#0f1a17'; cx.fillRect(0, 0, W, H);
  // board outline + centre cross
  cx.strokeStyle = 'rgba(255,255,255,.08)'; cx.lineWidth = 2 * u;
  cx.strokeRect(sx(-1), sy(1), sx(1) - sx(-1), sy(-1) - sy(1));
  cx.beginPath(); cx.moveTo(sx(0), sy(1)); cx.lineTo(sx(0), sy(-1)); cx.moveTo(sx(-1), sy(0)); cx.lineTo(sx(1), sy(0)); cx.stroke();
  cx.fillStyle = 'rgba(255,255,255,.35)'; cx.font = `${14 * u}px system-ui`; cx.textAlign = 'center';
  cx.fillText('FRONT', sx(0), sy(1) - 8 * u); cx.fillText('LEFT', sx(-1) + 24 * u, sy(0) - 8 * u); cx.fillText('RIGHT', sx(1) - 26 * u, sy(0) - 8 * u);
  // target with hold ring
  const t = game.target;
  if (game.running && t) {
    const R = t.r * S();
    cx.fillStyle = 'rgba(63,211,162,.18)'; cx.beginPath(); cx.arc(sx(t.x), sy(t.y), R, 0, 7); cx.fill();
    cx.strokeStyle = '#3fd3a2'; cx.lineWidth = 3 * u; cx.stroke();
    const p = game.holdT / +$('hold').value;
    cx.lineWidth = 8 * u; cx.beginPath(); cx.arc(sx(t.x), sy(t.y), R + 10 * u, -Math.PI / 2, -Math.PI / 2 + p * Math.PI * 2); cx.stroke();
  }
  // trail + ball
  cx.strokeStyle = 'rgba(255,179,71,.35)'; cx.lineWidth = 4 * u; cx.beginPath();
  game.trail.forEach(([x, y], i) => i ? cx.lineTo(sx(x), sy(y)) : cx.moveTo(sx(x), sy(y))); cx.stroke();
  cx.fillStyle = onBoard ? '#ffb347' : '#5d6b64';
  cx.beginPath(); cx.arc(sx(ball.x), sy(ball.y), S() * 0.05, 0, 7); cx.fill();
  cx.strokeStyle = '#fff'; cx.lineWidth = 3 * u; cx.stroke();
  if (game.running && game.ready > 0) {
    cx.fillStyle = '#eef4f0'; cx.font = `700 ${22 * u}px system-ui`;
    cx.fillText(`Stand still… ${Math.ceil(game.ready)}`, W / 2, sy(0.55));
  }
  if (!game.running && !$('end').classList.contains('on')) {
    cx.fillStyle = '#eef4f0'; cx.font = `700 ${Math.min(28 * u, W / 26)}px system-ui`;
    cx.fillText(problem || (setting > 0 ? 'Stand still… setting the centre' : onBoard ? 'Press Start, then move the ball with your weight' : 'Step on the board, then press Start'), W / 2, sy(0.55));
  }
}
requestAnimationFrame(frame);
}
</script>
</body>
</html>
)=====";
const char CHECK_PAGE[] PROGMEM = R"=====(<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Balance check</title>
<style>
  body { margin:0; background:#f3f6f5; color:#17231f; font-family:system-ui,sans-serif; line-height:1.45; }
  main { max-width:720px; margin:0 auto; padding:20px 16px 40px; }
  h1 { margin:0 0 4px; } h2 { margin:0; font-size:1.1rem; }
  .muted { color:#52635c; } a { color:#0b6b52; }
  .box { background:#fff; border:1px solid #d5dfda; border-radius:12px; padding:18px; margin-top:14px; }
  #stage { text-align:center; } #stage.alert { background:#fdeceb; border-color:#c5372c; }
  #step { font-weight:700; color:#0b6b52; min-height:1.4em; }
  #msg { font-size:1.5rem; font-weight:700; }
  #count { font-size:5rem; font-weight:800; line-height:1.1; font-variant-numeric:tabular-nums; }
  button { font:inherit; font-size:1.1rem; font-weight:700; min-height:52px; padding:0 26px; margin-top:12px; border:0; border-radius:10px; background:#0b6b52; color:#fff; cursor:pointer; }
  button.ghost { background:#fff; color:#0b6b52; border:1px solid #0b6b52; font-size:1rem; min-height:44px; }
  #head { border-left:10px solid #2f8f5b; } #head.more { border-color:#c98a00; } #head.bad { border-color:#7b8a84; }
  #head b { font-size:1.5rem; display:block; }
  .word { font-size:1.35rem; font-weight:700; }
  .bar { position:relative; height:18px; border-radius:9px; display:flex; overflow:hidden; margin-top:22px; }
  .wrap { position:relative; } .mark { position:absolute; top:-18px; transform:translateX(-50%); font-size:1rem; }
  .ends { display:flex; justify-content:space-between; font-size:.85rem; color:#52635c; margin-top:4px; }
  .pics { display:grid; grid-template-columns:1fr 1fr; gap:12px; } canvas { width:100%; display:block; }
  .scroll { overflow-x:auto; } table { border-collapse:collapse; width:100%; font-size:.9rem; } td, th { padding:6px; border-bottom:1px solid #d5dfda; text-align:right; }
  summary { cursor:pointer; font-weight:700; }
</style>
</head>
<body>
<main>
  <h1>Balance check</h1>
  <div class="muted">About 2 minutes. <a href="/stand">Where to stand</a> · <a href="/">Live numbers</a></div>
  <div class="box" id="stage" role="status">
    <div id="step"></div><div id="msg">Keep the board empty, then press Start.</div><div id="count"></div>
    <button id="start">Start</button> <button id="cancel" class="ghost" hidden>Stop</button>
    <p class="muted" id="safe">One part is with closed eyes: a helper must stand next to the patient. The page speaks, so turn the sound on.</p>
  </div>

  <div id="result" hidden>
    <div class="box" id="head"><b id="headT"></b><span id="headP"></span></div>
    <div id="cards"></div>
    <div class="box"><h2>How the weight moved</h2>
      <div class="pics"><div><canvas id="p1" width="400" height="400"></canvas>eyes open</div><div><canvas id="p2" width="400" height="400"></canvas>eyes closed</div></div>
      <div class="muted">A small knot = steady. A big knot = more movement. Each square is 1 cm, front is up.</div></div>
    <details class="box"><summary>Numbers for the therapist</summary>
      <div class="scroll"><table id="nums"></table></div>
      <h2 style="margin-top:16px">Saved checks (this browser only)</h2>
      <div class="scroll"><table id="saved"></table></div><button class="ghost" id="clear">Delete saved checks</button></details>
    <p class="muted">For training only, not a medical diagnosis. The "usual" areas come from studies with other devices, so use them as a guide.</p>
  </div>
</main>
<script>
// BALANCE CHECK
// 1 empty board: take the zero and record the board's OWN noise   2 step on   3 eyes open 30 s
// 4 eyes closed 30 s   5 step off: look at the zero again. If the board moved, the result is not used.
// Everything is calculated here from the raw numbers of the 4 cells (order FL, FR, BL, BR).
const $ = id => document.getElementById(id);
const FEET_MM = 170, FS = 10;             // distance between the feet; samples per second after resampling
const STILL = 4000;                       // an empty board changes less than this (counts) in 3 s
const MIN_LOAD = 200000;                  // about 10 kg: someone is standing
const REC_S = 30;
// Limits in mm/s. usual = healthy young adults, mean + 2 SD. high = stroke patients, mean + 1 SD (Gasq 2014).
// real = smallest change that is a real change and not chance (Gasq 2014)
const LIMIT = { open:{ usual:13, high:20, real:6.1 }, closed:{ usual:19, high:33, real:9.5 } };

let W = 640, L = 230, phase = 'idle', t0 = 0, buf = [], lastRaw = '', lastT = 0;
let zero, sign, noise, body, rec;

// ---------- small maths ----------
const mean = a => a.reduce((s, v) => s + v, 0) / a.length;
const means = rows => [0, 1, 2, 3].map(i => mean(rows.map(r => r.raw[i])));
const ranges = rows => [0, 1, 2, 3].map(i => Math.max(...rows.map(r => r.raw[i])) - Math.min(...rows.map(r => r.raw[i])));
const total = raw => raw.reduce((s, v, i) => s + Math.abs(v - zero[i]), 0);

// centre of the weight in mm
function cop(raw, z) {
  const [fl, fr, bl, br] = raw.map((v, i) => sign[i] * (v - z[i])), sum = fl + fr + bl + br;
  return [W / 2 * (fr + br - fl - bl) / sum, L / 2 * (fl + fr - bl - br) / sum];
}
// same time between all points
function resample(t, v) {
  const out = []; let j = 0;
  for (let s = t[0]; s <= t[t.length - 1]; s += 1 / FS) {
    while (j < t.length - 2 && t[j + 1] < s) j++;
    out.push(v[j] + (v[j + 1] - v[j]) * Math.min(1, (s - t[j]) / (t[j + 1] - t[j])));
  }
  return out;
}
// Butterworth low-pass filter, forward + backward = no delay
function lowpass(v, hz) {
  const k = Math.tan(Math.PI * hz / FS), q = Math.SQRT2, n = 1 / (1 + q * k + k * k);
  const b = k * k * n, a1 = 2 * (k * k - 1) * n, a2 = (1 - q * k + k * k) * n;
  const pass = x => { let x1 = x[0], x2 = x1, y1 = x1, y2 = x1;
    return x.map(u => { const y = b * (u + 2 * x1 + x2) - a1 * y1 - a2 * y2; x2 = x1; x1 = u; y2 = y1; y1 = y; return y; }); };
  return pass(pass(v).reverse()).reverse();
}
const cut = (a, b) => Math.sqrt(Math.max(0, a * a - b * b));    // remove the noise part

// points = [[x, y]...], t = seconds
function movement(t, points) {
  const x = resample(t, points.map(p => p[0])), y = resample(t, points.map(p => p[1]));
  const fx = lowpass(x, 3), fy = lowpass(y, 3), sx = lowpass(x, 1), sy = lowpass(y, 1);   // all / only slow
  let path = 0; for (let i = 1; i < fx.length; i++) path += Math.hypot(fx[i] - fx[i - 1], fy[i] - fy[i - 1]);
  const mx = mean(fx), my = mean(fy), xx = mean(fx.map(v => (v - mx) ** 2)), yy = mean(fy.map(v => (v - my) ** 2));
  const xy = mean(fx.map((v, i) => (v - mx) * (fy[i] - my)));
  return { speed:path / ((fx.length - 1) / FS), area:Math.PI * 5.991 * Math.sqrt(Math.max(0, xx * yy - xy * xy)),
    fast:Math.sqrt(mean(fx.map((v, i) => (v - sx[i]) ** 2 + (fy[i] - sy[i]) ** 2))), x:mx, y:my, trail:fx.map((v, i) => [v - mx, fy[i] - my]) };
}
function analyse(rows) {
  const m = movement(rows.map(r => r.t), rows.map(r => cop(r.raw, zero))), mid = means(rows);
  // the noise of the empty board, as it would look with this person standing on it
  const n = movement(noise.map(r => r.t), noise.map(r => cop(r.raw.map((v, i) => mid[i] + v - zero[i]), zero)));
  return { ...m, noise:n.speed, speed:cut(m.speed, n.speed), fast:cut(m.fast, n.fast), mid,
    leg:Math.max(0, Math.min(100, 50 - m.x / FEET_MM * 100)), rate:(rows.length - 1) / (rows[rows.length - 1].t - rows[0].t) };
}

// ---------- the steps ----------
let audio;
function say(text) {                                  // voice + beep, because the eyes are closed
  try { const o = audio.createOscillator(), g = audio.createGain(); g.gain.value = .2; o.connect(g).connect(audio.destination); o.start(); o.stop(audio.currentTime + .25); } catch {}
  try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang = 'en-US'; speechSynthesis.speak(u); } catch {}
}
const TEXT = {
  empty:['Step 1 of 5', 'Keep the board empty. Do not touch it.'], on:['Step 2 of 5', 'Step on the board and stand still.'],
  open:['Step 3 of 5', 'Look forward and stand still.'], ready:['Step 4 of 5', 'Close your eyes now. Helper: stand close.'],
  closed:['Step 4 of 5', 'Eyes closed. Stand still.'], off:['Step 5 of 5', 'Open your eyes and step off the board.'] };
function go(p) {
  phase = p; buf = []; t0 = performance.now() / 1000;
  if (TEXT[p]) { $('step').textContent = TEXT[p][0]; $('msg').textContent = TEXT[p][1]; if (p !== 'closed') say(TEXT[p][1]); }
  $('start').hidden = !!TEXT[p]; $('cancel').hidden = !TEXT[p]; $('count').textContent = '';
}
function stop(why) { go('idle'); $('step').textContent = ''; $('msg').textContent = why; $('stage').classList.add('alert'); }
$('start').onclick = () => {
  try { audio = audio || new AudioContext(); audio.resume(); } catch {}
  $('stage').classList.remove('alert'); $('result').hidden = true; rec = {}; go('empty');
};
$('cancel').onclick = () => stop('Stopped. Keep the board empty, then press Start.');

// called for every new measurement
function sample(raw, t) {
  buf.push({ raw, t });
  const last3 = buf.filter(r => r.t > t - 3), full = t - t0 >= 3 && last3.length >= 15;
  const still = full && ranges(last3).every(v => v < STILL);
  if (phase === 'empty') {
    if (still) { zero = means(last3); noise = last3; go('on'); }
    else if (t - t0 > 15) $('msg').textContent = 'The board is not still. Step off and do not touch it. If it is empty, check the wires.';
  } else if (phase === 'on') {
    if (total(raw) < MIN_LOAD) { buf = []; t0 = t; }                   // wait until someone stands for 3 s
    else if (full) { const m = means(last3); sign = m.map((v, i) => Math.sign(v - zero[i]) || 1); body = total(m); go('open'); }
  } else if (phase === 'open' || phase === 'closed' || phase === 'ready') {
    if (total(raw) < body / 2) return stop('The patient stepped off. Keep the board empty, then press Start.');
    if (phase === 'ready') { if (t - t0 > 5) go('closed'); }
    else if (t - t0 >= REC_S) { rec[phase] = buf; go(phase === 'open' ? 'ready' : 'off'); }
  } else if (phase === 'off') {
    if (total(raw) < body / 3 && still) finish(means(last3));
  }
}
async function poll() {
  const now = () => performance.now() / 1000;
  try {
    const d = await (await fetch('/data')).json(), raw = d.cells.map(c => c.raw), key = raw.join();
    W = d.cfg.width_mm; L = d.cfg.length_mm;
    if (phase !== 'idle') {
      if (d.cells.some(c => c.status !== 'ok')) stop('A load cell is not working. Check its wires.');
      else if (key !== lastRaw) { lastT = now(); sample(raw, lastT); }
    }
    lastRaw = key;
  } catch { }
  if (phase === 'idle') lastT = now();
  else if (now() - lastT > 1.5) stop('No data from the board. Check the cable or the Wi-Fi.');
  if (phase === 'open' || phase === 'closed') $('count').textContent = Math.max(0, Math.ceil(REC_S - (now() - t0)));
  if (phase === 'ready') $('count').textContent = Math.max(0, Math.ceil(5 - (now() - t0)));
}
(async function loop() { await poll(); setTimeout(loop, 40); })();

// ---------- the result ----------
const load = () => { try { return JSON.parse(localStorage.getItem('checks')) || []; } catch { return []; } };
const zone = (v, l) => v <= l.usual ? 0 : v <= l.high ? 1 : 2;
const WORDS = ['Steady', 'A bit more movement than usual', 'Clearly more movement than usual'];

function scale(v, parts, max, left, right) {          // coloured bar with a marker
  const pos = Math.max(2, Math.min(98, v / max * 100));
  return `<div class="wrap"><div class="bar">${parts.map(([w, c]) => `<div style="width:${w / max * 100}%;background:${c}"></div>`).join('')}</div>
    <div class="mark" style="left:${pos}%">▼</div></div><div class="ends"><span>${left}</span><span>${right}</span></div>`;
}
const G = '#8fd0ab', Y = '#f2d27a', R = '#e9a38f';

function finish(zero1) {
  const o = analyse(rec.open), c = analyse(rec.closed);
  // how much would the result move if we used the zero from after the check?
  const shift = Math.abs(cop(o.mid, zero)[0] - cop(o.mid, zero1)[0]);
  let bad = '';
  if (shift > FEET_MM * 0.05) bad = 'The zero of the board moved during the check. This is a problem of the board, not of the patient. Check the cells and wires, then repeat.';
  else if (Math.min(o.rate, c.rate) < 7) bad = 'Too few measurements arrived. Move closer to the board or use the cable, then repeat.';
  else if (o.speed < 1.5) bad = 'There is almost no movement. Is a person standing on the board?';
  const old = load(), prev = old[old.length - 1], d = new Date(), two = v => String(v).padStart(2, '0');
  const r = { date:`${two(d.getDate())}/${two(d.getMonth() + 1)} ${two(d.getHours())}:${two(d.getMinutes())}`, open:o.speed, closed:c.speed, leg:o.leg, area:o.area, areaC:c.area };
  if (!bad) { old.push(r); try { localStorage.setItem('checks', JSON.stringify(old.slice(-50))); } catch {} }

  const zo = zone(o.speed, LIMIT.open), zc = zone(c.speed, LIMIT.closed), legOk = Math.abs(o.leg - 50) <= 10;
  const notes = [];
  if (zo) notes.push('more movement than usual with eyes open'); if (zc) notes.push('more movement than usual with eyes closed');
  if (!legOk) notes.push(`more weight on the ${o.leg > 50 ? 'left' : 'right'} leg`);
  $('head').className = 'box' + (bad ? ' bad' : notes.length ? ' more' : '');
  $('headT').textContent = bad ? 'Result not reliable' : notes.length ? 'Something to look at' : 'Steady standing';
  $('headP').textContent = bad || (notes.length ? `This check shows ${notes.join(' and ')}. One check is not enough: rest and repeat it 2 more times.`
    : 'The movement and the weight on both legs are in the usual area.');

  const change = (now, key) => { if (!prev || bad) return ''; const diff = now - prev[key];
    return Math.abs(diff) < LIMIT[key].real ? 'About the same as the last check.' : diff < 0 ? 'Steadier than the last check.' : 'More movement than the last check.'; };
  const sway = (title, v, key, z) => { const l = LIMIT[key], max = l.high * 1.5;
    return `<div class="box"><h2>${title}</h2><div class="word">${WORDS[z]}</div>${scale(v, [[l.usual, G], [l.high - l.usual, Y], [max - l.high, R]], max, 'steady', 'much movement')}<div class="muted">${change(v, key)}</div></div>`; };
  $('cards').innerHTML = bad ? '' :
    `<div class="box"><h2>Weight on the legs</h2><div class="word">Left ${o.leg.toFixed(0)} % · Right ${(100 - o.leg).toFixed(0)} %</div>
     ${scale(100 - o.leg, [[40, Y], [20, G], [40, Y]], 100, 'left leg', 'right leg')}<div class="muted">${legOk ? 'About the same on both legs.' : 'Not equal. First check that the feet are on the marks.'}</div></div>` +
    sway('Standing with eyes open', o.speed, 'open', zo) + sway('Standing with eyes closed', c.speed, 'closed', zc);

  draw('p1', o.trail); draw('p2', c.trail);
  const row = (name, a, b) => `<tr><td style="text-align:left">${name}</td><td>${a}</td><td>${b}</td></tr>`;
  $('nums').innerHTML = row('', '<b>open</b>', '<b>closed</b>') + row('Sway speed (mm/s)', o.speed.toFixed(1), c.speed.toFixed(1)) +
    row('Noise of the board, already removed (mm/s)', o.noise.toFixed(1), c.noise.toFixed(1)) + row('Sway area 95 % (mm²)', o.area.toFixed(0), c.area.toFixed(0)) +
    row('Fast shaking, 1-3 Hz (mm)', o.fast.toFixed(2), c.fast.toFixed(2)) + row('Left leg (%)', o.leg.toFixed(0), c.leg.toFixed(0)) +
    row('Closed / open', '', (c.speed / Math.max(o.speed, .1)).toFixed(1) + ' x') + row('Measurements per second', o.rate.toFixed(1), c.rate.toFixed(1)) + row('Zero moved (mm)', shift.toFixed(1), '');
  table(); $('result').hidden = false;
  go('idle'); $('step').textContent = ''; $('msg').textContent = 'Finished. Press Start for a new check.';
}
function table() {
  const a = load();
  $('saved').innerHTML = '<tr><th>date</th><th>open mm/s</th><th>closed mm/s</th><th>left leg</th></tr>' + a.slice(-8).reverse().map(r =>
    `<tr><td>${r.date}</td><td>${r.open.toFixed(1)}</td><td>${r.closed.toFixed(1)}</td><td>${r.leg.toFixed(0)} %</td></tr>`).join('') +
    (a.length >= 3 ? `<tr><th>average of last 3</th>${['open', 'closed', 'leg'].map(k => `<th>${mean(a.slice(-3).map(r => r[k])).toFixed(k === 'leg' ? 0 : 1)}</th>`).join('')}</tr>` : '');
}
$('clear').onclick = () => { if (confirm('Delete all saved checks in this browser?')) { localStorage.removeItem('checks'); table(); } };

function draw(id, trail) {                            // 8 x 8 cm around the middle
  const g = $(id).getContext('2d'), k = 5, P = v => 200 + v * k;
  g.clearRect(0, 0, 400, 400); g.strokeStyle = '#e1e8e5'; g.lineWidth = 1;
  for (let i = 0; i <= 400; i += 50) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 400); g.moveTo(0, i); g.lineTo(400, i); g.stroke(); }
  g.strokeStyle = '#0b6b52'; g.lineWidth = 2.5; g.lineJoin = 'round'; g.beginPath(); trail.forEach(([x, y]) => g.lineTo(P(x), P(-y))); g.stroke();
}
</script>
</body>
</html>
)=====";
