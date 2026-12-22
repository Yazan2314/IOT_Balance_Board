'use strict';
let position = [0,0], sequence=0, pointer = null;
let latest = null, received = 0;
const manualPause='You paused the exercise. Take the time you need.';
const textAt=(id,text)=>{if ($(id).textContent!==text) $(id).textContent=text;};
const canResume=()=>!document.hidden && !problem(latest) && performance.now()-received+latest.age <= DELAY;

function beginRoutine() {
  const p=patient();
  visit={time:Date.now(), planned:p.plan.length, rounds:[], effort:null};
  startExercise();
}
function startExercise() {
  const index=visit.rounds.length, spec=patient().plan[index];
  round=roundFor(spec);
  screen='play';
  latest=null;
  position=[0,0];
  const token=++sequence;
  layout(heading(spec), `<div class="row play-heading">
    <div><div class="eyebrow">Exercise ${index+1} / ${visit.planned} &nbsp; · &nbsp; ${LEVELS[spec.level]}</div>
    <h1>${heading(spec)}</h1></div>
    <div class="timer"><strong id="seconds">${spec.seconds} s</strong><small>remaining</small></div></div>
    <div class="meter"><div id="elapsed"></div></div>
    <div class="row feedback"><strong id="cue" role="status">${TASKS[spec.type].cue}</strong><span id="points"></span></div>
    <div class="field-wrap"><svg id="field" viewBox="0 0 800 460" aria-hidden="true">
      <g transform="translate(400 230)">
      ${spec.type==='catch' ? `<path d="M-380 158H380" stroke="#98bdb0" stroke-dasharray="6 12" stroke-width="2"/>
        <rect id="paddle" y="158" width="${2*halfPaddle(spec)}" height="22" rx="10" fill="#065747"/>
        <circle id="ball" r="18" fill="#c64518" stroke="#fff" stroke-width="4"/>` :
      `<path d="M-370 0H370M0 -201V201" stroke="#a6cbbb" stroke-width="2" stroke-dasharray="5 10"/>
        <g id="zone"><circle id="ring" r="${ringSize(spec)}" stroke="#10634f" stroke-width="4" fill="white"/>
        <circle id="dwell" r="${ringSize(spec)}" transform="rotate(-90)" pathLength="100" stroke="#085141" fill="none"
        stroke-width="12" stroke-dasharray="0 100"/></g>
        <circle id="dot" r="17" fill="#c64518" stroke="white" stroke-width="5"/>`}
      </g></svg>
      <div class="veil" id="cover" role="status"><h2 id="coverTitle">Getting ready</h2><p id="message"></p></div></div>
    <div class="row play-controls"><button class="outline" data-act="end">End session</button>
    <button id="pause" class="primary" data-act="pause">${icon('pause')} Pause</button></div>
    <p class="note">${demo?'Demo controls — touch or drag on the play area, or use arrow keys. Press Home to centre.':'Practise with your therapist. Pause whenever you need a break.'}</p>`,'practice');
  renderPlay();
  poll(token);
}

// The standalone demo has no connection to the physical board. The server demo still
// exercises the serial parser. Live mode never accepts keyboard or pointer positions.
async function readFrame() {
  if (demo && document.documentElement.hasAttribute('data-standalone')) {
    const now=Math.round(performance.now());
    return {sample:now,at:now,age:0,breaks:0,on:true,ok:true,point:[0,0]};
  }
  const ctl=new AbortController();
  const timeout=setTimeout(()=>ctl.abort(),DELAY);
  const start=performance.now();
  try {
    const response=await fetch('/practice-data',{cache:'no-store',signal:ctl.signal});
    if (!response.ok) return null;
    const frame=await response.json();
    frame.age+=performance.now()-start;
    return frame;
  } catch {
    return null;
  } finally {clearTimeout(timeout);}
}
async function poll(token) {
  if (token!==sequence || screen!=='play') return;
  const frame=await readFrame();
  if (token!==sequence || screen!=='play') return;
  if (demo && frame && !problem(frame)) frame.point=position.slice();
  const now=performance.now();
  if (latest && frame && frame.at===latest.at && frame.sample===latest.sample) {
    frame.age=Math.max(frame.age, latest.age+now-received);
  }
  latest=frame;
  received=now;
  if (document.hidden) pauseRound(round,'Practice stopped while this screen was hidden.');
  advance(round,frame);
  if (round.mode==='done') {
    visit.rounds.push(summary(round));
    if (visit.rounds.length===visit.planned) return recap();
    return rest();
  }
  renderPlay();
  setTimeout(()=>poll(token),90);
}

function cueFor(r) {
  if (r.mode!=='playing') return TASKS[r.type].cue;
  if (r.type==='catch') {
    const diff=ballX(r)-r.x;
    if (Math.abs(diff)<=halfPaddle(r)) return 'Paddle in place';
    return diff<0?'Move the paddle left':'Move the paddle right';
  }
  if (r.inside) return r.type==='trail'?'Hold until the ring fills':'Inside the ring · Hold steady';
  const [x,y]=target(r);
  const dx=x-r.x, dy=y-r.y;
  return 'Move the dot '+(Math.abs(dx)>Math.abs(dy)? dx>0?'right':'left' : dy<0?'forward':'back');
}
function renderPlay() {
  const r=round;
  const paused=r.mode==='paused';
  const waiting=r.mode==='waiting';
  const active=r.mode==='playing';
  const remaining=Math.ceil(r.seconds-r.elapsed/1000);
  textAt('seconds',remaining+' s');
  textAt('cue',cueFor(r));
  textAt('points',r.type==='catch' && !r.attempts?'0 caught':resultText(r));
  $('elapsed').style.width=100*r.elapsed/(1000*r.seconds)+'%';
  $('cover').hidden=active;
  if (!active) {
    textAt('coverTitle',paused?'Paused':waiting?'Getting ready':'Stay steady for '+Math.ceil((SETTLE-r.centred)/1000)+' s');
    const readyMessage = r.reason===manualPause ? manualPause : 'Board ready. Resume when you and your therapist are ready.';
    textAt('message',paused ? (canResume()?readyMessage:problem(latest)||'Waiting for the board.') :
      waiting ? r.reason || 'Waiting for the board.' : 'Your starting position will be the centre.');
  }
  const pause=$('pause');
  const label=paused?'Resume':'Pause';
  if (pause.textContent.trim()!==label) pause.innerHTML=icon(paused?'next':'pause')+' '+label;
  pause.disabled=paused&&!canResume();
  if (!active) return;
  if (r.type==='catch') {
    $('paddle').setAttribute('x',r.x-halfPaddle(r));
    $('ball').setAttribute('cx',ballX(r));
    $('ball').setAttribute('cy',-198+338*((r.elapsed%ballPeriod(r))/ballPeriod(r)));
  } else {
    const [x,y]=target(r);
    $('zone').setAttribute('transform',`translate(${x} ${y})`);
    $('ring').setAttribute('fill',r.inside?'#90d5b4':'white');
    $('dwell').setAttribute('stroke-dasharray',100*r.dwell/dwellTime(r)+' 100');
    $('dot').setAttribute('cx',r.x);
    $('dot').setAttribute('cy',r.y);
  }
}
function togglePause() {
  if (round.mode==='paused') {
    if (!canResume()) return;
    position=[0,0];
    resumeRound(round);
  } else pauseRound(round,manualPause);
  renderPlay();
}
function rest() {
  screen='rest';
  const next=patient().plan[visit.rounds.length];
  const previous=visit.rounds.at(-1);
  layout('Rest',`<section class="break"><div class="eyebrow">${heading(previous)} complete</div>
    <h1>Take a break</h1><p>${resultText(previous)} / ${duration(previous.seconds)} round.</p>
    <div class="up-next">${icon(next.type,32)}<div><small>Up next / ${settings(next)}</small>
    <h2>${heading(next)}</h2><p>${TASKS[next.type].cue}</p></div></div>
    <div class="row"><button class="outline" data-act="end">End session</button>
    <button class="primary" data-act="next">Start next ${icon('next')}</button></div></section>`,'practice');
}
function endEarly() {
  if (screen==='play') {
    const before=round.pauses;
    pauseRound(round,manualPause);
    round.pauses=before; // Finishing early is recorded separately from rest breaks.
    renderPlay();
  }
  const hasWork=visit.rounds.length || round.elapsed;
  modal('End this session?',hasWork?'The recap will include your practice so far. Partial sessions stay out of personal bests.':
    'No practice time yet. Nothing will be saved.','End session',()=>{
    if (!hasWork) {sequence++;home();return;}
    if (screen==='play' && round.elapsed) visit.rounds.push(summary(round));
    recap();
  });
}
function recap() {
  screen='recap';
  sequence++;
  const p=patient();
  visit.time=Date.now();
  const prior=p.visits.filter(complete).length;
  p.visits.unshift(visit);
  save();
  const finished=complete(visit);
  const milestone=finished && [1,3,5,10,20].includes(prior+1);
  layout('Session recap',`<section class="recap">
    <div class="eyebrow">Session recap / ${esc(p.name)}</div>
    <h1>${finished?'Routine complete':'Practice so far'}</h1>
    <p>${spent(visit)} of practice / ${visit.rounds.filter(r=>r.done).length} of ${visit.planned} exercises completed</p>
    ${milestone?`<div class="award">${icon('flag')} ${prior===0?'First routine complete':(prior+1)+' routines complete'}</div>`:''}
    <div class="results">${breakdown(visit)}</div>
    <fieldset><legend>How did that feel?</legend><p class="muted">Optional. Your therapist can review this with you.</p>
    <div class="effort">${labels.map((l,i)=>`<button data-act="rate" data-i="${i}" aria-pressed="false">${l}</button>`).join('')}</div>
    <p class="note" role="status" id="rating">You can skip this question.</p></fieldset>
    <div class="row"><button class="quiet" data-act="progress">My progress ${icon('next')}</button>
    <button class="primary" data-act="home">Done ${icon('check')}</button></div></section>`,'practice');
}
function rate(i) {
  visit.effort=visit.effort===labels[i]?null:labels[i];
  save();
  document.querySelectorAll('[data-act="rate"]').forEach((b,n)=>b.setAttribute('aria-pressed',visit.effort===labels[n]));
  textAt('rating',visit.effort==='Hard'?'Discuss the difficulty with your therapist before the next routine.':
    visit.effort?'Included in your session recap.':'You can skip this question.');
}
Object.assign(actions,{start:beginRoutine, pause:togglePause, next:startExercise, end:endEarly, rate});
document.addEventListener('visibilitychange',()=>{
  if (screen==='play' && document.hidden) {
    pauseRound(round,'Practice stopped while this screen was hidden.');
    renderPlay();
  }
});
function controllable() {
  return demo && screen==='play' && round.mode==='playing' && !$('dialog').open;
}
document.addEventListener('keydown',e=>{
  if (screen!=='play' || $('dialog').open) return;
  if (e.key==='Escape') {if (round.mode!=='paused') togglePause();return;}
  if (!controllable()) return;
  const steps={ArrowLeft:[-5,0],ArrowRight:[5,0],ArrowUp:[0,5],ArrowDown:[0,-5]};
  if (e.key==='Home') {position=[0,0];e.preventDefault();}
  if (Object.hasOwn(steps,e.key)) {
    e.preventDefault();
    position=position.map((n,i)=>clamp(n+steps[e.key][i],i?-45:-60,i?45:60));
  }
});
function moveMarker(e) {
  const field=$('field');
  const p=field.createSVGPoint();
  p.x=e.clientX; p.y=e.clientY;
  const q=p.matrixTransform(field.getScreenCTM().inverse());
  position=[(q.x-400)*60/325,(230-q.y)*45/175];
}
document.addEventListener('pointerdown',e=>{
  if (controllable() && e.target.closest('#field')) {
    pointer=e.pointerId;
    $('field').setPointerCapture(pointer);
    moveMarker(e);
  }
});
document.addEventListener('pointermove',e=>{
  if (pointer===e.pointerId && controllable()) moveMarker(e);
});
for (const name of ['pointerup','pointercancel','lostpointercapture'])
  document.addEventListener(name,()=>{pointer=null;});
if (therapistPath) staff(); else home();
