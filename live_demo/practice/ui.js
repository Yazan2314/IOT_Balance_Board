'use strict';
const $ = id => document.getElementById(id);
const demo = document.documentElement.dataset.demo === 'yes';
const storeKey = 'physio.practice.v1.' + (demo ? 'simulation' : 'board');
const labels = ['Easy', 'Just right', 'Hard'];
const esc = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
  .replaceAll('"','&quot;').replaceAll("'",'&#39;');
const pad = n => String(n).padStart(2,'0');
function duration(seconds) {
  const t = Math.round(seconds*10)/10;
  if (seconds>0 && !t) return 'Under 0.1 s';
  return t >= 60 ? Math.floor(t/60) + ' min' + (t%60 ? ' '+(Math.round((t%60)*10)/10)+' s' : '') : t + ' s';
}
const totalTime = plan => plan.reduce((s,r) => s+r.seconds,0);
const spent = v => duration(v.rounds.reduce((s,r) => s+r.elapsed,0)/1000);
const date = time => new Date(time).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'});
const clock = time => new Date(time).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'});
const settings = r => `${r.seconds} s / ${LEVELS[r.level]}`;
const heading = r => TASKS[r.type].name;
const svgPaths = {
  next:'M4 12h16m-7-7 7 7-7 7', go:'m9 5 7 7-7 7', back:'M20 12H4m7 7-7-7 7-7',
  plus:'M12 5v14M5 12h14', close:'m5 5 14 14M19 5 5 19', check:'m4 12 5 5 11-11',
  up:'m5 15 7-7 7 7', down:'m5 9 7 7 7-7', pause:'M8 5v14M16 5v14',
  users:'M14 21v-2c0-5-12-5-12 0v2M8 4a4 4 0 1 1 0 8 4 4 0 0 1 0-8Zm9 1a3.5 3.5 0 0 1 0 7m1 3q4 1 4 5',
  flag:'M5 21V4c5-4 9 4 15 0v10c-6 4-10-4-15 0', edit:'M4 20l5-1L21 7l-4-4L5 15l-1 5Zm10-14 4 4',
  time:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9-5v5l3 2',
  search:'M16 10a6 6 0 1 1-12 0 6 6 0 0 1 12 0Zm-1.5 4.5L21 21',
  hold:'M22 12A10 10 0 1 1 2 12a10 10 0 0 1 20 0Zm-7 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  trail:'M8 17a3 3 0 1 1-6 0 3 3 0 0 1 6 0Zm14-10a3 3 0 1 1-6 0 3 3 0 0 1 6 0Zm-6 0h-6a2.5 2.5 0 0 0 0 5h4a2.5 2.5 0 0 1 0 5H8',
  catch:'M3 19h18v3H3zM16 6a4 4 0 1 1-8 0 4 4 0 0 1 8 0Zm-4 7v2',
  history:'M3 12a9 9 0 1 1 3 7m-3-13v6h6m3-5v5l4 2'
};
const icon = (key,w=20) => `<svg aria-hidden="true" width="${w}" height="${w}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${svgPaths[key]}"/></svg>`;
const wordmark = `<span class="brand"><svg width="39" height="34" viewBox="0 0 39 34" aria-hidden="true">
  <circle cx="19.5" cy="7" r="6" fill="#ce5426"/><path d="M3 15Q19 23 36 15" stroke="#086754" stroke-width="5" fill="none" stroke-linecap="round"/>
  <path d="M19.5 22 9 32h21Z" fill="#086754"/></svg>Physio Board</span>`;

// Only aliases, settings and summaries persist. Do not use the demo roster for real input.
function profile(id,name) {
  return {id,name,goal:null,archived:false,plan:defaultPlan(),visits:[]};
}
function initialData() {
  const first = profile(1, demo ? 'Alex' : 'Guest');
  const people = [first];
  if (demo) {
    people.push(profile(2,'Sam'));
    first.goal=3;
    first.visits = [2,5,9].map((days,i) => ({
      sample:true, planned:3, time:Date.now()-86400000*days, effort:labels[[1,2,1][i]],
      rounds:first.plan.map(spec => ({...summary(roundFor(spec)), done:true, elapsed:30000,
        inZone:spec.type === 'hold' ? [24400,21100,17900][i] : 0,
        hits:spec.type === 'trail' ? [9,7,8][i] : spec.type === 'catch' ? [8,6,5][i] : 0,
        attempts:spec.type === 'catch' ? 10 : 0}))
    }));
  }
  return {people,active:1};
}

let locked = false;
function warning(msg) {
  $('warning').hidden = false;
  $('warning').textContent = msg;
}
function loadData() {
  try {
    const raw = localStorage.getItem(storeKey);
    if (!raw) return initialData();
    const data = JSON.parse(raw);
    const valid = r => TYPES.includes(r.type) && TIMES.includes(r.seconds) && [0,1,2].includes(r.level);
    if (!data.people.some(p => p.id === data.active && !p.archived) ||
      !data.people.every(p => Number.isInteger(p.id) && (p.goal===null || (Number.isInteger(p.goal) && p.goal>0 && p.goal<8)) && typeof p.name === 'string' &&
        p.plan.length && p.plan.every(valid) && p.visits.every(v =>
          Number.isFinite(v.time) && Number.isInteger(v.planned) &&
          v.rounds.every(r => valid(r) && [r.elapsed,r.pauses,r.inZone,r.hits,r.attempts].every(Number.isFinite)))))
      throw Error();
    return data;
  } catch {
    locked = true;
    warning('Saved practice is unavailable. Changes in this tab will not be saved.');
    return initialData();
  }
}
function save() {
  if (locked) return;
  try {
    localStorage.setItem(storeKey,JSON.stringify(data));
    $('warning').hidden = true;
  } catch {
    warning('Storage is unavailable. This change is only in memory. Keep this tab open.');
  }
}
window.addEventListener('storage', e => {
  if ((e.key === storeKey || e.key === null) && !locked) {
    locked = true;
    warning('Records changed in another tab. Changes here will not be saved. Use a single tab and reload.');
  }
});

const data = loadData();
const patient = () => data.people.find(p=>p.id === data.active);
let selected = data.active, previewIndex = 0, archived = false, search = '';
let screen = '', editing = null, chosenSeries = '', visit = null, round = null;
const therapistPath = location.pathname === '/therapist';

function layout(title, body, kind='patient') {
  const practice = kind === 'practice';
  const staff = kind === 'staff';
  // Reloading a handed-over screen should keep the patient in their own view.
  if (!document.documentElement.hasAttribute('data-standalone')) {
    const path = staff ? '/therapist' : '/patient';
    if (location.pathname !== path) history.replaceState(null,'',path);
  }
  document.title = title + ' | Physio Board';
  $('announcement').textContent='';
  $('top').innerHTML = `<div class="bar">${wordmark}
    ${staff ? '<span class="staff-label">Physiotherapist</span>' : practice ? '' : `<nav aria-label="Patient">
      <button data-act="home" ${screen==='home'?'aria-current="page"':''}>Today</button>
      <button data-act="progress" ${screen==='progress'?'aria-current="page"':''}>My progress</button></nav>`}
    <div class="bar-end">${demo ? '<span class="demo">Demo mode</span>' : ''}
      ${practice ? '' : staff ? (archived || selected!==data.active ?
        `<button class="quiet" data-act="home">${icon('back',18)} Back to ${esc(patient().name)}</button>` : '') :
       `<button class="quiet" data-act="staff">${icon('users')} Therapist</button>`}</div></div>`;
  $('main').className = kind;
  $('main').innerHTML = body;
  $('main').focus({preventScroll:true});
  window.scrollTo(0,0);
}
function previewArt(type) {
  // Preview the actual control, rather than illustrating a particular patient or posture.
  const dot = (x,y) => `<circle cx="${x}" cy="${y}" r="15" fill="#cf4e1b" stroke="#fff" stroke-width="4"/>`;
  const ring = (x,y,r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#a7dbc4" stroke="#126653" stroke-width="3"/>`;
  const art = {
    hold: `<circle cx="250" cy="112" r="102" stroke-dasharray="3 8" stroke="#73ad99" fill="none"/>
      <path d="M110 112H390M250 0V224" stroke="#99cbb6" stroke-width="1.5"/>
      ${ring(250,112,74)}<path d="M242 112h16m-8-8v16" stroke="#277764" stroke-width="2"/>
      ${dot(275,93)}`,
    trail: `<path d="M98 150C210 213 194 25 353 93" fill="none" stroke="#367b68" stroke-width="3" stroke-dasharray="6 8"/>
      ${ring(353,93,56)}${dot(98,150)}<path d="m215 94 15-2 2 15" fill="none" stroke="#126653" stroke-width="4"/>`,
    catch: `<path d="M175 48V169" stroke="#367b68" stroke-width="3" stroke-dasharray="6 8"/>${dot(175,48)}
      <path d="M366 149h-96l12 12m-12-12 12-12" stroke="#126653" stroke-width="4" fill="none"/>
      <rect x="188" y="182" width="150" height="16" rx="8" fill="#126653"/>`
  };
  return `<svg class="preview-art" viewBox="0 0 500 224" aria-hidden="true">${art[type]}</svg>`;
}
function planRows(plan,interactive=false) {
  return plan.map((r,i) => {
    const label = `<span class="num">${pad(i+1)}</span>${icon(r.type,24)}
      <span class="grow"><strong>${heading(r)}</strong><small>${settings(r)}</small></span>`;
    return interactive ?
      `<button class="plan-row" data-act="preview" data-i="${i}" aria-label="Preview ${heading(r)}, ${settings(r)}" aria-pressed="${i===previewIndex}">${label}${icon('go',18)}</button>` :
      `<div class="plan-row">${label}</div>`;
  }).join('');
}
function showPreview() {
  const r = patient().plan[previewIndex];
  $('preview').innerHTML = `<div class="eyebrow">Preview ${pad(previewIndex+1)} / ${pad(patient().plan.length)}</div>
    ${previewArt(r.type)}<h2>${heading(r)}</h2><p>${TASKS[r.type].cue}</p>`;
  document.querySelectorAll('[data-act="preview"]').forEach((b,i)=>b.setAttribute('aria-pressed',i===previewIndex));
}
function home() {
  screen = 'home';
  previewIndex = 0;
  const p = patient(), n=p.plan.length, last=p.visits[0];
  layout('Today', `<div class="title"><div><div class="eyebrow">${new Date().toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long'})}</div>
    <h1>Hello, ${esc(p.name)}</h1></div></div>
    <div class="today">
      <section id="preview" aria-label="Exercise preview" aria-live="polite"></section>
      <section class="routine"><h2>Today’s routine</h2>
      <p class="muted">${n} exercise${n===1?'':'s'} / ${duration(totalTime(p.plan))} of practice</p>
      <div class="plan-list">${planRows(p.plan,true)}</div>
      <button class="primary full" data-act="start">Start routine ${icon('next')}</button>
      <small>${demo?'Use the arrow keys or touch the play area.':'Use weight shifts to play with your therapist.'}${n>1?' Rest between exercises.':''}</small></section>
    </div>
    ${weekly(p)}<section class="footline">${icon(last?'history':'flag',26)}
      <div class="grow"><strong>${last?'Last practice':'Your first milestone'}</strong>
      <small>${last?date(last.time)+' / '+spent(last)+(last.sample?' / Sample session':''):'Finish your first routine to mark it here.'}</small></div>
      <button class="quiet" data-act="progress">View progress ${icon('next',17)}</button></section>`);
  showPreview();
}

function breakdown(v) {
  return v.rounds.map(r=>`<div class="outcome">${icon(r.type,23)}
    <div class="grow"><strong>${heading(r)}</strong>
    <small>${LEVELS[r.level]} / ${duration(r.elapsed/1000)}${r.done?'':' of '+duration(r.seconds)+' (partial)'}${r.pauses?' / '+r.pauses+(r.pauses===1?' pause':' pauses'):''}</small></div>
    <strong>${resultText(r)}</strong></div>`).join('');
}
function historyList(p) {
  if (!p.visits.length) return '<p class="empty">Your first practice will appear here.</p>';
  return p.visits.map(v=>`<details class="visit"><summary>
    <div>${date(v.time)}<small>${clock(v.time)}${v.sample?' / Sample':''}</small></div>
    <div>${spent(v)}<small>${complete(v)?'Complete':'Partial'}</small></div>
    <div>${esc(v.effort || 'Not rated')}<small>Effort</small></div>${icon('down',18)}</summary>
    <div class="detail">${breakdown(v)}<small>${v.rounds.filter(r=>r.done).length} of ${v.planned} exercises completed</small></div></details>`).join('');
}

function progress() {
  screen = 'progress';
  const p = patient(), count=p.visits.filter(complete).length;
  const goals = [1,3,5,10,20];
  const best = Array.from(series(p.visits).values()).map(items =>
    items.reduce((a,b)=> score(b.round)>score(a.round)?b:a));
  layout('My progress',`<div class="title"><div><div class="eyebrow">${esc(p.name)}</div><h1>My progress</h1></div>
    <button class="outline" data-act="home">Today’s routine ${icon('next',18)}</button></div>
    ${weekly(p)}<div class="milestones"><div><h2>${count} complete routine${count===1?'':'s'}</h2>
      <p>${goals.find(n=>n>count)?'Next milestone at '+goals.find(n=>n>count)+(count===0?' routine.':' routines.'):'All five milestones reached.'}</p></div>
    <ol>${goals.map(n=>`<li class="${count>=n?'earned':''}" aria-label="${n} routine milestone ${count>=n?'earned':'ahead'}">${n}${count>=n?icon('check',16):''}</li>`).join('')}</ol></div>
    ${p.visits.some(v=>v.sample)?'<p class="note">Demo totals include the sample sessions below.</p>':''}
    <div class="columns"><section><h2>Personal bests</h2><p class="muted">Full routines with the same settings.</p>
      ${best.length?best.map(({round:r,time})=>`<div class="best">${icon(r.type,23)}
        <div><strong>${heading(r)}</strong><small>${settings(r)} / ${date(time)}</small></div>
        <strong>${resultText(r)}</strong></div>`).join(''):'<p class="empty">Complete a routine to see your first results.</p>'}
      </section><section><h2>Session history</h2><p class="muted">Open a session for the exercise results.</p>${historyList(p)}</section></div>`);
}

function comparison(p) {
  const groups = series(p.visits);
  if (!groups.size) return '<p class="empty">Complete a routine to start a comparison.</p>';
  if (!groups.has(chosenSeries)) chosenSeries=groups.keys().next().value;
  const items = groups.get(chosenSeries).slice(0,6).reverse();
  const r=items.at(-1).round;
  const values=items.map(o=>score(o.round));
  const change=Math.round((values.at(-1)-values[values.length-2])*10)/10;
  const unit = r.type==='hold'?'s in the ring':r.type==='trail'?(Math.abs(change)===1?'target':'targets'):'caught';
  const max = r.type==='hold' ? r.seconds : r.type==='catch' ? r.attempts : Math.max(1,...values);
  const text = items.length<2 ? 'Repeat these settings to compare results.' :
    (change===0 ? 'Same result as last time.' :
    `${change>0?'+':'−'}${Math.abs(change)} ${unit} since the previous session at these settings.`);
  return `<label for="series" class="sr">Compare exercise and settings</label>
    <select id="series">${Array.from(groups,([key,list])=>`<option value="${key}" ${chosenSeries===key?'selected':''}>${heading(list[0].round)} / ${settings(list[0].round)}</option>`).join('')}</select>
    <p class="delta">${text}</p>
    <ol class="chart">${items.map(({time,round:r})=>`<li>
    <span>${date(time).slice(0,-5)}<span class="sr"> ${clock(time)}</span></span>
    <span class="track" aria-hidden="true"><span style="width:${100*score(r)/max}%"></span></span>
    <b>${resultText(r)}</b></li>`).join('')}</ol>
    <small>Up to six complete sessions with matching settings, oldest first.</small>`;
}

// Therapist controls never render inside a round.
function roster() {
  const matches=data.people.filter(p=>p.archived===archived && p.name.toLowerCase().includes(search.toLowerCase()));
  $('roster').innerHTML = matches.map(p=>`<button data-act="select" data-i="${p.id}" aria-pressed="${p.id===selected}">
    <span class="initial">${esc(Array.from(p.name)[0].toUpperCase())}</span>
    <span>${esc(p.name)}<small>${p.visits.length?date(p.visits[0].time):'No sessions'}</small></span>
    ${icon('go',16)}</button>`).join('') || '<p class="empty">No matching profiles.</p>';
}
const selectedPerson = () => data.people.find(p=>p.id===selected);
function staff() {
  screen='staff';
  const p=selectedPerson();
  const latest=p?.visits[0];
  layout('Physiotherapist', `<aside>
    <div class="row"><h2>Patients</h2><button class="quiet" data-act="add">${icon('plus',17)} Add</button></div>
    <div class="search">${icon('search',18)}<input id="search" aria-label="Search patients" placeholder="Find a patient" type="search" value="${esc(search)}"></div>
    <div class="filters"><button data-act="active" aria-pressed="${!archived}">Active</button>
      <button data-act="archived" aria-pressed="${archived}">Archived</button></div>
    <div id="roster"></div><small>Use practice aliases only. Records stay in this browser on this device.</small>
    </aside>
    ${!p?'<section><h1>Archived patients</h1><p>No archived profiles yet.</p></section>':`<article>
    <div class="row profile"><div><div class="eyebrow">${p.archived?'Archived profile':'Patient profile'}</div><h1>${esc(p.name)}</h1></div>
    ${p.archived?'<button class="outline" data-act="restore">Restore profile</button>':
       `<button class="primary" data-act="handover">Open ${esc(p.name)}’s routine ${icon('next')}</button>`}</div>
    <p class="muted">${latest?`Last session ${date(latest.time)} / ${spent(latest)} / ${esc(latest.effort || 'No effort rating')}${latest.sample?' (sample)':''}`:'No sessions yet. Review the plan before handing over.'}</p>
    <section class="prescription"><div class="row"><h2>Exercise plan <small>${duration(totalTime(p.plan))}</small></h2>
    ${p.archived?'':`<button class="quiet" data-act="edit">${icon('edit',17)} Edit plan</button>`}</div>
    <div class="plan-compact">${planRows(p.plan)}</div></section>
    ${weekly(p)}<div class="columns"><section><h2>Compare results</h2><div id="compare">${comparison(p)}</div></section>
    <section><h2>Session history</h2>${historyList(p)}</section></div>
    <div class="row bottom"><small>${demo?'Demo mode uses separate records. Sample sessions are fictional.':'Supervised prototype. Use fictitious aliases and one browser tab.'}</small>
    ${p.archived?'':`<button class="quiet" data-act="archive" ${data.people.filter(p=>!p.archived).length===1?'disabled title="Keep one active profile"':''}>Archive profile</button>`}</div></article>`}`,'staff');
  roster();
}
function modal(title,body,button,action) {
  const dialog=$('dialog');
  dialog.innerHTML=`<form id="editor"><div class="row"><h2 id="dialogTitle">${title}</h2>
    <button type="button" class="quiet square" aria-label="Close" data-act="close">${icon('close')}</button></div>
    ${body}<p id="error" role="alert"></p>
    <div class="actions"><button type="button" class="outline" data-act="close">Cancel</button>
    <button type="submit" class="primary">${button}</button></div></form>`;
  dialog.showModal();
  $('editor').onsubmit=e=>{
    e.preventDefault();
    const error=action();
    if (error) { $('error').textContent=error; return; }
    dialog.close();
  };
}
function addPerson() {
  modal('Add patient',`<label class="field">Practice alias
    <input id="alias" required maxlength="24" autocomplete="off" placeholder="e.g. Robin 04"></label>
    <p>Use a made-up name or code. This supervised demo has no account sign-in.</p>`,'Add patient',()=>{
    const name=$('alias').value.trim();
    if (!name) return 'Enter a practice alias.';
    if (data.people.some(p=>p.name.toLowerCase()===name.toLowerCase())) return 'That alias is already in use. Check archived profiles too.';
    selected=Math.max(...data.people.map(p=>p.id))+1;
    data.people.push(profile(selected,name));
    search=''; archived=false; chosenSeries='';
    save(); staff();
  });
  $('alias').focus();
}
function archivePerson() {
  const p=selectedPerson();
  modal('Archive '+esc(p.name)+'?', '<p>The plan and previous sessions will stay available in Archived.</p>','Archive',()=>{
    const next=data.people.find(other=>!other.archived && p!==other);
    if (!next) return 'Keep one active profile.';
    p.archived=true;
    if (data.active===selected) data.active=next.id;
    selected=next.id; search='';
    save(); staff();
  });
}
function editPlan() {
  const p=selectedPerson();
  const extra=defaultPlan().filter(r=>!p.plan.some(s=>s.type===r.type));
  editing=[...p.plan,...extra].map((r,i)=>({...r,enabled:i<p.plan.length}));
  modal('Exercise plan for '+esc(p.name),`<p>Choose activities in practice order. Settings apply to the next routine.</p><label class="field">Weekly goal agreed with patient
    <select id="goal"><option value="">No goal yet</option>${[1,2,3,4,5,6,7].map(d=>`<option value="${d}" ${p.goal===d?'selected':''}>${d} practice day${d===1?'':'s'}</option>`).join('')}</select></label><div id="choices"></div>`,'Save plan',()=>{
    const next=editing.filter(r=>r.enabled).map(({type,seconds,level})=>({type,seconds,level}));
    if (!next.length) return 'Choose at least one exercise.';
    p.goal=Number($('goal').value)||null;
    p.plan=next;
    save(); staff();
    $('announcement').textContent='Plan updated for '+p.name;
  });
  renderChoices();
}
function renderChoices() {
  $('choices').innerHTML=editing.map((r,i)=>`<div class="choice"><div class="row">
    <label><input type="checkbox" data-field="enabled" data-i="${i}" ${r.enabled?'checked':''}>${heading(r)}</label>
    <div>${['up','down'].map((key,k)=>`<button type="button" aria-label="Move ${heading(r)} ${key}" class="quiet square" data-act="${key}" data-i="${i}" ${i===k*(editing.length-1)?'disabled':''}>${icon(key,18)}</button>`).join('')}</div></div>
    <div class="fields"><label>Duration<select aria-label="${heading(r)} duration" data-field="seconds" data-i="${i}" ${r.enabled?'':'disabled'}>
      ${TIMES.map(t=>`<option value="${t}" ${t===r.seconds?'selected':''}>${t} seconds</option>`).join('')}</select></label>
    <label>Difficulty<select aria-label="${heading(r)} difficulty" data-field="level" data-i="${i}" ${r.enabled?'':'disabled'}>
      ${LEVELS.map((l,k)=>`<option value="${k}" ${k===r.level?'selected':''}>${l}</option>`).join('')}</select></label></div>
    <small>${TASKS[r.type].level}</small></div>`).join('');
}
document.addEventListener('input',e=>{
  if (e.target.id==='search') {search=e.target.value;roster();}
});
document.addEventListener('change',e=>{
  const el=e.target, {field,i}=el.dataset;
  if (field) {
    editing[i][field]=field==='enabled'?el.checked:Number(el.value);
    if (field==='enabled') el.closest('.choice').querySelectorAll('select').forEach(s=>s.disabled=!el.checked);
  } else if (el.id==='series') {
    chosenSeries=el.value;
    $('compare').innerHTML=comparison(selectedPerson());
    $('series').focus();
  }
});
function moveTask(i,step) {
  const j=i+step;
  [editing[i],editing[j]]=[editing[j],editing[i]];
  renderChoices();
  $('choices').querySelectorAll('input')[j].focus();
}
function filterPeople(showArchived) {
  archived=showArchived; search='';
  selected=data.people.find(p=>p.archived===archived)?.id;
  chosenSeries=''; staff();
}

const actions = {
  home, progress,
  preview(i) {previewIndex=i;showPreview();},
  staff() {selected=data.active;archived=false;search='';chosenSeries='';staff();},
  add:addPerson, edit:editPlan, archive:archivePerson,
  active(){filterPeople(false);}, archived(){filterPeople(true);},
  restore(){selectedPerson().archived=false;archived=false;search='';save();staff();},
  select(i){selected=i;chosenSeries='';staff();},
  handover(){data.active=selected; save(); home();},
  up(i){moveTask(i,-1);}, down(i){moveTask(i,1);},
  close(){$('dialog').close();}
};
document.addEventListener('click',e=>{
  const b=e.target.closest('button[data-act]');
  if (b && !b.disabled) actions[b.dataset.act](Number(b.dataset.i));
});

function weekly(p) {
  const days=practiceDays(p);
  const count=days.filter(Boolean).length;
  const title=p.goal ? `${count} of ${p.goal} practice day${p.goal===1?'':'s'}${count>=p.goal?' · Goal reached':''}` : 'Set a goal with your therapist';
  return `<section class="week"><div><strong>${title}</strong>
    <small>This week, complete a routine to mark a day.${p.visits.some(v=>v.sample)?' Includes samples.':''}</small></div>
    <ol aria-label="This week">${days.map((done,i)=>`<li class="${done?'earned':''} ${(new Date().getDay()+6)%7===i?'current-day':''}"
      aria-label="${['Mon','Tue','Wed','Thu','Fri','Sat','Sun'][i]} ${done?'complete':'no complete session'}">${done?icon('check',20):'MTWTFSS'[i]}</li>`).join('')}</ol></section>`;
}
