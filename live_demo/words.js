// The simple sentences and the pictures of the 5 cards.
// The therapist screen and the session summary both use this file, so they always say the same thing.
// Input: the weekly averages from the server (store.py, weekly()). Only numbers from the server and our own
// fixed words go into the texts here, never a name or a note.
const Words = (() => {
  const CLEAR = 0.4;       // sway speed: only a change of about 40 % is clearly real
  // OUR OWN limits for the other cards. A smaller change is called "about the same":
  const LEG = 5, REACH = 0.25, ZONE = 15;       // % of weight, part of the reach, % of the time
  const cm = mm => (mm / 10).toFixed(1) + ' cm';
  const SAME = 'About the same as last week.', NONE = 'Nothing from last week to compare.';

  // Sway speed this week and last week: 'better', 'same', 'more' (moves more), 'first' (nothing last week), 'none' (no test this week)
  function trend(now, last) {
    if (now.speed_mm_s == null) return 'none';
    if (last.speed_mm_s == null) return 'first';
    const change = (now.speed_mm_s - last.speed_mm_s) / Math.max(1, last.speed_mm_s);
    return change <= -CLEAR ? 'better' : change >= CLEAR ? 'more' : 'same';
  }
  const compare = (diff, limit, up, down) => Math.abs(diff) < limit ? SAME : diff > 0 ? up : down;
  // One line of "More details": name, this week, last week
  const raw = (name, now, last, unit = '') => [name, now == null ? '–' : now + unit, last == null ? '–' : last + unit];

  function steady(n, l) {
    const t = trend(n, l), before = l.steadiness == null ? '' : `Last week the score was ${Math.round(l.steadiness)}.`;
    return { name: 'Steadiness', trend: t,
      say: { better: 'Clearly steadier than last week', same: 'About the same as last week', more: 'Moves clearly more than last week',
             first: 'No test from last week to compare', none: 'No standing test this week' }[t],
      number: t === 'none' ? null : Math.round(n.steadiness), unit: 'out of 100',
      change: before || 'Test again next week to see a change.',
      idea: { better: 'Try a smaller target or a longer hold.', same: 'Keep the same plan and test again next week.',
              more: 'Check the standing place and the board, then test again.', first: 'One more test this week makes the number more sure.',
              none: 'Start with a standing test.' }[t],
      what: 'Everybody moves a little while standing still. We measure how fast. Slower means steadier. The score from 0 to 100 is our own scale, not a medical score. We call a change clear only when the speed changes by about 40%.',
      raw: [raw('Sway speed', n.speed_mm_s, l.speed_mm_s, ' mm/s'), raw('Sway area', n.area_mm2, l.area_mm2, ' mm²'), raw('Tests', n.tests, l.tests)] };
  }

  function sides(n, l) {
    const has = n.left_leg != null, left = has ? Math.round(n.left_leg) : null, before = l.left_leg == null ? null : Math.round(l.left_leg);
    const less = !has ? '' : left < 45 ? 'left' : left > 55 ? 'right' : '';
    return { name: 'Left and right balance', less, left,
      say: !has ? 'No standing test this week' : less ? `Less weight on the ${less} leg` : 'Weight is about even on both legs',
      number: null, unit: '',
      change: before == null ? NONE : !has ? `Last week: left leg ${before}%, right leg ${100 - before}%.`
        : compare(Math.abs(before - 50) - Math.abs(left - 50), LEG, 'More even than last week.', 'Less even than last week.'),
      idea: !has ? 'Start with a standing test.' : less ? `Add exercises that move the weight to the ${less}.` : 'Keep both sides in the exercises.',
      what: 'How the weight is shared between the two legs in the standing test. The leg with less weight is blue in the picture. The number is right only when the feet are on the marked places.',
      raw: [raw('Left leg', left, before, '%'), raw('Right leg', has ? 100 - left : null, before == null ? null : 100 - before, '%')] };
  }

  function reach(n, l) {
    const has = n.reach_left != null, all = ['left', 'right', 'front', 'back'];
    const short = !has ? '' : n.reach_left < n.reach_right * 0.8 ? 'left' : n.reach_right < n.reach_left * 0.8 ? 'right' : '';
    const far = w => short ? w['reach_' + short] : (w.reach_left + w.reach_right) / 2;      // the shorter side, or the average of both
    return { name: 'Safe reach', short,
      say: !has ? 'No circles game this week' : short ? `Reaches less to the ${short}` : 'Reaches about the same to the left and right',
      number: has ? cm(far(n)) : null, unit: short ? `to the ${short}` : 'to each side',
      change: l.reach_left == null ? NONE : !has ? `Last week: left ${cm(l.reach_left)}, right ${cm(l.reach_right)}.`
        : compare(far(n) / Math.max(1, far(l)) - 1, REACH, `Further than last week (${cm(far(l))}).`, `Less than last week (${cm(far(l))}).`),
      idea: !has ? 'Play the circles game.' : short ? `Practise slow leaning to the ${short}, with support close by.` : 'Practise all four directions.',
      what: 'How far the patient moves the weight to each side in the circles game without stepping off. It shows how far they went, not how far they could go. We compare only games with the same difficulty.',
      raw: [...all.map(s => raw(s[0].toUpperCase() + s.slice(1), n['reach_' + s], l['reach_' + s], ' mm')), raw('Circles', n.circles, l.circles)] };
  }

  function control(n, l) {
    const has = n.in_zone != null, z = Math.round(n.in_zone), before = l.in_zone == null ? null : Math.round(l.in_zone);
    return { name: 'Control', zone: has ? z : null,
      say: !has ? 'No voice balance this week' : z >= 70 ? 'Stays in the zone most of the time' : z >= 40 ? 'Stays in the zone about half of the time' : 'Is outside the zone most of the time',
      number: has ? z + '%' : null, unit: 'of the time in the zone',
      change: before == null ? NONE : !has ? `Last week: ${before}% of the time.`
        : compare(z - before, ZONE, `More than last week (${before}%).`, `Less than last week (${before}%).`),
      idea: !has ? 'Do the voice balance exercise.' : z >= 70 ? 'Try a smaller zone.' : z >= 40 ? 'Keep the same zone.' : 'Try a larger zone.',
      what: 'How long the patient stays close to the middle in the voice balance exercise. We compare only exercises with the same difficulty.',
      raw: [raw('Time in the zone', has ? z : null, before, '%'), raw('Voice cues', n.cues, l.cues)] };
  }

  function practice(n, l, goal) {
    const many = c => `${c} ${c === 1 ? 'exercise' : 'exercises'}`, count = goal && goal.kind === 'sessions';
    return { name: 'Practice',
      say: !goal ? `${many(n.count)} this week` : goal.done ? 'The goal of this week is reached'
        : count ? `${goal.target - goal.now} more to reach the goal of this week` : `Goal: ${goal.target} ${goal.text}. Best this week: ${goal.now}`,
      number: n.count, unit: count ? `of ${many(goal.target)} this week` : n.count === 1 ? 'exercise this week' : 'exercises this week',
      change: `Last week: ${l.count}.`,
      idea: !goal ? 'Set a goal together.' : goal.done ? 'Choose the next goal together.' : 'Plan the next exercise together.',
      what: 'All tests and games of this week, from Sunday to Saturday. You and the patient choose the goal together.',
      raw: [raw('Exercises', n.count, l.count), ...(goal ? [['Goal', `${goal.now} of ${goal.target} ${goal.text}`, '']] : [])] };
  }

  // d = answer of /api/patient
  function cards(d) {
    const [l, n] = d.weeks.slice(-2), goal = d.goal && { ...d.goal, kind: d.patient.goal.kind };
    return { steady: steady(n, l), sides: sides(n, l), reach: reach(n, l), control: control(n, l), practice: practice(n, l, goal) };
  }

  // One result in simple words
  function result(s) {
    const m = s.metrics, left = Math.round(m.left_leg);
    if (s.kind === 'test') return `Steadiness ${m.steadiness} out of 100. Left leg ${left}%, right leg ${100 - left}%.`;
    if (s.kind === 'game') return `${m.circles} circles reached.`;
    return `${Math.round(m.in_zone)}% of the time in the zone, ${m.cues} voice cues.`;
  }

  // ---------- pictures (SVG). n = this week, l = last week, c = the card from above ----------
  const BLUE = '#1246c8', MIST = '#b7c7ea', INK = '#131c3b';
  const draw = {
    // Two lines of water. A calm line = a steady patient
    steady(n, l) {
      const wave = (speed, y) => { let d = ''; for (let x = 0; x <= 400; x += 4) d += `${x ? 'L' : 'M'}${x} ${(y + Math.min(speed, 40) * Math.sin(x / 13) * (0.7 + 0.3 * Math.sin(x / 37))).toFixed(1)}`; return d; };
      const line = (speed, y, colour, text) => `<path d="${wave(speed, y)}" fill="none" stroke="${colour}" stroke-width="6" stroke-linecap="round"/><text x="400" y="${y + 56}" text-anchor="end" class="s">${text}</text>`;
      const two = l.speed_mm_s != null;
      return `<svg viewBox="0 -12 400 ${two ? 200 : 104}" role="img" aria-label="Two lines, a calm line means steady">` +
        line(n.speed_mm_s, 28, BLUE, 'this week') + (two ? line(l.speed_mm_s, 124, MIST, 'last week') : '') + '</svg>';
    },
    // The patient from above, on the board. The side with less weight is blue
    sides(n, l, c) {
      const colour = s => c.less === s ? BLUE : MIST;
      // one half of the body: shoe, arm and shoulder. The right half is the mirror picture of the left half
      const half = s => `<g fill="${colour(s)}" ${s === 'right' ? 'transform="matrix(-1 0 0 1 560 0)"' : ''}>
        <path d="M231 96C226 72 229 54 245 54s20 18 15 42z"/>
        <path d="M278 88C246 86 206 92 190 112C178 128 172 150 176 166C179 178 194 178 198 167C201 156 204 150 212 146C232 152 258 154 278 154Z"/></g>`;
      return `<svg viewBox="0 0 560 216" role="img" aria-label="The patient from above. Left leg ${c.left} percent, right leg ${100 - c.left} percent">
        <rect x="128" y="12" width="304" height="192" rx="6" fill="#fff"/>${half('left')}${half('right')}
        <ellipse cx="280" cy="118" rx="29" ry="34" fill="${INK}"/><path d="M272 87l8-13 8 13z" fill="${INK}"/><path d="M251 112q-8 6 0 14M309 112q8 6 0 14" fill="none" stroke="${INK}" stroke-width="6" stroke-linecap="round"/>
        <text x="112" y="112" font-size="50" font-weight="600" text-anchor="end">${c.left}%</text><text x="112" y="142" class="m" text-anchor="end">left leg</text>
        <text x="448" y="112" font-size="50" font-weight="600">${100 - c.left}%</text><text x="448" y="142" class="m">right leg</text></svg>`;
    },
    // How far to each side, seen from above. Blue = this week, dashed line = last week
    reach(n, l, c) {
      const two = l.reach_left != null, most = (...k) => Math.max(1, ...k.flatMap(s => [n['reach_' + s], two ? l['reach_' + s] : 0]));
      const k = Math.min(2, 150 / most('left', 'right'), 72 / most('front', 'back'));        // same scale in all directions
      const shape = w => `M${280 - w.reach_left * k} 112L280 ${112 - w.reach_front * k}L${280 + w.reach_right * k} 112L280 ${112 + w.reach_back * k}Z`;
      const side = (x, a, s) => `<text x="${x}" text-anchor="${a}" class="m" font-weight="${c.short === s ? 700 : 400}"><tspan x="${x}" y="108">${s}</tspan><tspan x="${x}" dy="1.2em">${cm(n['reach_' + s])}</tspan></text>`;
      const line = (y, s) => `<text x="280" y="${y}" text-anchor="middle" class="m">${s} ${cm(n['reach_' + s])}</text>`;
      return `<svg viewBox="0 0 560 222" role="img" aria-label="Reach to the four sides, front is up"><path d="${shape(n)}" fill="${BLUE}"/>` +
        (two ? `<path d="${shape(l)}" fill="none" stroke="${INK}" stroke-width="3" stroke-dasharray="7 6"/>` : '') +
        `<circle cx="280" cy="112" r="6" fill="#fff"/>` + side(280 - n.reach_left * k - 16, 'end', 'left') + side(280 + n.reach_right * k + 16, 'start', 'right') +
        line(112 - n.reach_front * k - 14, 'front') + line(112 + n.reach_back * k + 32, 'back') + '</svg>' + (two ? '<p class="legend">Dashed line: last week</p>' : '');
    },
    // 50 dots: the part of the time inside the zone = full dots. (Not the real places of the weight)
    control(n, l, c) {
      let s = '';
      for (let i = 0; i < 50; i++) {
        const inside = i < c.zone / 2, a = i * 2.4, r = inside ? 58 * Math.sqrt(i / (c.zone / 2)) : 76 + (i * 7) % 26;
        s += `<circle cx="${(200 + r * 1.5 * Math.cos(a)).toFixed(1)}" cy="${(92 + r * 0.82 * Math.sin(a)).toFixed(1)}" r="5" ${inside ? `fill="${BLUE}"` : 'fill="none" stroke="#4b5679" stroke-width="2"'}/>`;
      }
      return `<svg viewBox="0 0 400 184" role="img" aria-label="${c.zone} percent of the time inside the zone"><ellipse cx="200" cy="92" rx="100" ry="55" fill="#e8eefb"/>${s}</svg>`;
    } };

  // The picture of one card, or nothing when there is no result this week
  function picture(id, d) {
    const [l, n] = d.weeks.slice(-2), c = cards(d)[id];
    const has = { steady: n.speed_mm_s, sides: n.left_leg, reach: n.reach_left, control: n.in_zone }[id] != null;
    return has ? draw[id](n, l, c) : '';
  }
  return { cards, picture, result, trend };
})();
if (typeof module !== 'undefined') module.exports = Words;       // for tests/words.test.js
