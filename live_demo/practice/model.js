// The play area uses the same 60 mm side / 45 mm forward gain as the 2D prototype.
// Only the browser sees the derived position. A saved round has no position trail.
const LEVELS = ['Gentle', 'Standard', 'Challenge'];
const TIMES = [15, 30, 45, 60];
const TASKS = {
  hold: {name: 'Steady hold', cue: 'Keep the dot inside the ring.', level: 'A smaller ring as difficulty increases.'},
  trail: {name: 'Target trail', cue: 'Move to the ring and hold until it fills.', level: 'Smaller targets and longer holds.'},
  catch: {name: 'Side catch', cue: 'Move the paddle sideways to catch each ball.', level: 'Faster balls and a narrower paddle.'}
};
const TYPES = Object.keys(TASKS);
const defaultPlan = () => TYPES.map(type => ({type, seconds: 30, level: 0}));
const seriesKey = r => [r.type, r.seconds, r.level].join('/');
const complete = visit => visit.rounds.length === visit.planned && visit.rounds.every(r => r.done);
const clamp = (v, low, high) => Math.max(low, Math.min(high, v));
const DELAY = 550; // ms without a fresh frame
const SETTLE = 2000;
const ringSize = r => (r.type === 'hold' ? [84, 64, 46] : [69, 54, 42])[r.level];
const dwellTime = r => [600, 800, 1000][r.level];
const ballPeriod = r => [3000, 2500, 2000][r.level];
const halfPaddle = r => [106, 85, 66][r.level];
const gates = [[-178,0],[0,0],[178,0],[0,0],[0,-112],[0,0],[0,112],[0,0]];
const lanes = [-165, 132, -146, 185, -130, 158, -188, 140];
const target = r => r.type === 'hold' ? [0,0] : gates[r.hits % gates.length];
const ballX = r => lanes[r.attempts % lanes.length];

function roundFor(settings) {
  return {...settings, elapsed: 0, inZone: 0, hits: 0, attempts: 0, pauses: 0,
    mode: 'waiting', reason: '', x: 0, y: 0, inside: false, dwell: 0,
    samples: [], centred: 0, centre: null, last: null};
}
function pauseRound(r, why) {
  if (!['waiting','settling','playing'].includes(r.mode)) return;
  if (r.elapsed > 0 || r.mode === 'playing') r.pauses++;
  r.mode = 'paused';
  r.reason = why;
  r.dwell = 0;
  r.last = null;
}
function resumeRound(r) {
  if (r.mode !== 'paused') return;
  r.mode = 'waiting';
  r.reason = '';
  r.samples = [];
  r.centred = 0;
}
function problem(d) {
  if (!d || ![d.age,d.at,d.sample,d.breaks].every(Number.isFinite) || d.age > DELAY || d.age < 0)
    return 'Board disconnected. Ask your therapist to check the connection.';
  if (d.ok !== true) return 'Board unavailable. Ask your therapist for help.';
  if (d.on !== true) return 'Waiting for you on the board. Start with your therapist.';
  if (!Array.isArray(d.point) || d.point.length !== 2 || !d.point.every(Number.isFinite) ||
      Math.abs(d.point[0]) > 320 || Math.abs(d.point[1]) > 115)
    return 'Movement unavailable. Ask your therapist for help.';
  return '';
}

// Advance only on distinct board frames. No animation clock or paused time contributes.
function advance(r, d) {
  if (r.mode === 'paused' || r.mode === 'done') return;
  const previous = r.last;
  const why = problem(d);
  if (why) {
    if (r.mode === 'waiting') r.reason = why;
    else pauseRound(r, why);
    return;
  }
  if (previous && d.sample === previous.sample && d.at === previous.at) return;
  const dt = previous ? d.at - previous.at : 0;
  if (previous && (dt <= 0 || dt > DELAY || d.breaks !== previous.breaks || d.sample <= previous.sample)) {
    pauseRound(r, 'Board input was interrupted.');
    return;
  }
  r.last = d;
  if (r.mode === 'waiting') {
    r.mode = 'settling';
    r.reason = '';
  }
  const [x,y] = d.point;
  if (r.mode === 'settling') {
    // A large movement restarts the reference interval, including after a break.
    const first = r.samples[0];
    if (first && Math.hypot(x - first[0], y - first[1]) > 12) {
      r.samples = [];
      r.centred = 0;
    }
    if (r.samples.length) r.centred += dt;
    r.samples.push(d.point);
    if (r.centred >= SETTLE && r.samples.length >= 8) {
      r.centre = [0,1].map(i => r.samples.reduce((sum,p) => sum+p[i], 0) / r.samples.length);
      r.samples = [];
      r.mode = 'playing';
      r.x = r.y = 0;
      r.inside = r.type === 'hold';
    }
    return;
  }
  r.x = clamp((x - r.centre[0]) * 325 / 60, -360, 360);
  r.y = clamp((r.centre[1] - y) * 175 / 45, -193, 193);
  const step = Math.min(dt, r.seconds * 1000 - r.elapsed);
  r.elapsed += step;
  if (r.type === 'catch') {
    r.x = clamp(r.x, halfPaddle(r)-380, 380-halfPaddle(r));
    if (r.elapsed >= (r.attempts + 1) * ballPeriod(r)) {
      if (Math.abs(r.x - ballX(r)) <= halfPaddle(r)) r.hits++;
      r.attempts++;
    }
  } else {
    const [tx,ty] = target(r);
    const wasInside = r.inside;
    r.inside = Math.hypot(r.x-tx, r.y-ty) <= ringSize(r);
    if (r.type === 'hold') {
      if (r.inside) r.inZone += step;
    } else {
      r.dwell = r.inside && wasInside ? r.dwell + step : 0;
      if (r.dwell >= dwellTime(r)) {
        r.hits++;
        r.dwell = 0;
        r.inside = false;
      }
    }
  }
  if (r.elapsed >= r.seconds * 1000) r.mode = 'done';
}

function summary(r) {
  const {type, seconds, level, elapsed, inZone, hits, attempts, pauses} = r;
  return {type, seconds, level, elapsed, inZone, hits, attempts, pauses, done: r.mode === 'done'};
}
const score = r => r.type === 'hold' ? Math.round(r.inZone/100)/10 : r.hits;
function resultText(r) {
  if (r.type === 'hold') return score(r) + ' s in the ring';
  if (r.type === 'catch') return r.attempts ? r.hits + ' of ' + r.attempts + ' caught' : 'No balls yet';
  return r.hits + (r.hits === 1 ? ' target' : ' targets');
}
// The plan can change between visits. Never mix tasks, levels, durations or incomplete visits.
function series(visits) {
  const groups = new Map();
  for (const visit of visits.filter(complete)) {
    for (const r of visit.rounds) {
      const key = seriesKey(r);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push({time: visit.time, round: r});
    }
  }
  return groups;
}

// Count local calendar days, including across daylight-saving changes.
function practiceDays(p, now=new Date()) {
  const start = new Date(now);
  start.setHours(0,0,0,0);
  start.setDate(start.getDate() - (start.getDay()+6)%7);
  return Array.from({length:7},(_,i)=>{
    const day = new Date(start);
    day.setDate(start.getDate()+i);
    return p.visits.some(v=>complete(v) && v.time<=now.getTime() &&
      new Date(v.time).toDateString() === day.toDateString());
  });
}
if (typeof module === 'object') module.exports = {advance, pauseRound, resumeRound, summary,
  roundFor, series, score, problem, resultText, complete, defaultPlan, ballX, target, ballPeriod, practiceDays};
