'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {advance, pauseRound, resumeRound, summary, roundFor, series, score,
  complete, ballX, target, practiceDays} = require('../live_demo/practice/model.js');

function rig(type='hold', level=0, seconds=15) {
  let n=0;
  const r=roundFor({type,level,seconds});
  function tick(x=0,y=0,overrides={}) {
    ++n;
    advance(r,{at:n*100,sample:n,point:[x,y],age:20,breaks:1,on:true,ok:true,...overrides});
  }
  function ready() {
    for (let i=0;i<=20;i++) tick();
    assert.equal(r.mode,'playing');
  }
  return {r,tick,ready};
}

test('the start reference is separate from active time and restarts on motion',()=>{
  const {r,tick}=rig();
  for(let i=0;i<18;i++) tick(20,10);
  for(let i=0;i<20;i++) tick(-20,0);
  assert.equal(r.mode,'settling');
  tick(-20,0);
  assert.equal(r.elapsed,0);
  assert.deepEqual(r.centre,[-20,0]);
  tick(-20,0);
  tick(20,20);
  assert.equal(r.inZone,100);
  assert.equal(r.elapsed,200);
  assert.ok(r.x>0 && r.y<0);
});

test('duplicate frames do not earn time and pause cannot auto-resume',()=>{
  const {r,tick,ready}=rig();
  ready(); tick();
  advance(r,r.last);
  assert.equal(r.elapsed,100);
  pauseRound(r,'Break');
  tick(); tick();
  assert.equal(r.mode,'paused');
  resumeRound(r); ready();
  assert.equal(r.elapsed,100);
  tick();
  assert.equal(r.inZone,200);
  assert.equal(r.pauses,1);
});
for (const [reason,frame] of Object.entries({
  stepOff:{on:false}, fault:{ok:false}, stale:{age:551}, invalid:{point:[NaN,1]},
  missedInterruption:{breaks:2}, reboot:{sample:1}, longGap:{at:5000}
})) {
  test(reason+' freezes time and clears unfinished dwell',()=>{
    const {r,tick,ready}=rig('trail');
    ready();tick(-33);tick(-33);tick(-33);
    assert.ok(r.dwell>0);
    tick(-33,0,frame);
    tick(-33);
    assert.equal(r.mode,'paused');
    assert.equal(r.elapsed,300);
    assert.equal(r.hits,0);
    assert.equal(r.dwell,0);
  });
}
test('dwell has to be uninterrupted',()=>{
  const {r,tick,ready}=rig('trail');
  ready();
  for(let i=0;i<6;i++) tick(-33);
  tick();
  for(let i=0;i<6;i++) tick(-33);
  assert.equal(r.hits,0);
  tick(-33);tick(-33);
  assert.equal(r.hits,1);
  assert.deepEqual(target(r),[0,0]);
});
test('difficulty changes the hold ring, dwell and paddle timing',()=>{
  const outcomes=[0,1,2].map(level=>{
    const hold=rig('hold',level),trail=rig('trail',level),game=rig('catch',level);
    for(const a of [hold,trail,game]) a.ready();
    hold.tick(13);
    for(let i=0;i<8;i++) trail.tick(-33);
    for(let i=0;i<150;i++) game.tick();
    assert.equal(game.r.hits,0);
    return [hold.r.inZone,trail.r.hits,game.r.attempts];
  });
  assert.deepEqual(outcomes,[[100,1,5],[0,0,6],[0,0,7]]);
});
test('all 36 combinations finish once at their assigned times',()=>{
  for(const seconds of [15,30,45,60]) for(const level of [0,1,2]) {
    for(const type of ['hold','catch','trail']) {
      const {r,tick,ready}=rig(type,level,seconds);
      ready();
      for(let n=0;n<=seconds*10;n++) {
        const [x,y]=type==='catch'?[ballX(r),0]:target(r);
        tick(x*60/325,-y*45/175);
      }
      assert.equal(r.elapsed,seconds*1000);
      assert.ok(score(r)>0);
      if(type==='catch') assert.equal(r.hits,r.attempts);
      if(type==='hold') assert.equal(score(r),seconds);
      assert.equal(r.mode,'done');
      assert.ok(!('samples' in summary(r)) && !('last' in summary(r)));
    }
  }
});
test('different tasks, settings and partial routines do not mix',()=>{
  const visit=(level=0,seconds=15,type='hold',done=true)=>({planned:1,rounds:[{level,seconds,type,done}]});
  const v=visit();
  const half={...v,planned:2};
  const groups=series([v,v,half,visit(1),visit(0,30),visit(0,15,'catch'),visit(0,15,'hold',false)]);
  assert.equal(complete(half),false);
  assert.equal(groups.size,4);
  assert.equal(groups.get('hold/15/0').length,2);
});
test('weekly goals count a date once and reset on Monday',()=>{
  const v=(day,hour,done=true)=>({time:+new Date(2026,11,day,hour),rounds:[{done}],planned:1});
  const p={visits:[v(20,10),v(21,9),v(21,15),v(22,10,false),v(23,11)]};
  assert.deepEqual(practiceDays(p,new Date(2026,11,23,14)),[true,false,true,false,false,false,false]);
  assert.equal(practiceDays(p,new Date(2026,11,28)).some(Boolean),false);
});
