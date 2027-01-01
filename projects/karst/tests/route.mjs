// SPDX-License-Identifier: GPL-3.0-only
import {readFileSync} from 'node:fs';
import {inflateSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {Explorer, Passage, branches, bank, forkAt, stops, water, chamber, last} from '../src/route.ts';
const file = name => readFileSync(new URL('../public/karst/'+name, import.meta.url));
const passage = new Passage(JSON.parse(file('cave.json')), new Int16Array(inflateSync(file('clearance.bin')).buffer));
const idle = {side:0,ahead:0,rise:0,fast:false};
function check(c) {
  const floor = passage.at(c.x,c.s), roof = passage.at(c.x,c.s,1);
  assert.ok(c.y >= floor+.5 && c.y <= roof-.38, 'Clearance at '+c.s);
}

test('traverse both lakes and emerge after the siphon at several frame rates', () => {
  for (const fps of [12,30,60]) {
    const c = new Explorer(passage);
    c.guide(true);
    const seen = new Set();
    let high = -100, low = 100;
    for (let frame=0; c.tour && frame<fps*195; frame++) {
      c.update(1/fps, idle);
      check(c);
      seen.add(chamber(c.s));
      high = Math.max(c.y,high);
      low = Math.min(low,c.y);
    }
    assert.equal(c.s,last);
    assert.ok(high>8 && low<-18);
    assert.equal(seen.size,stops.length);
    assert.equal(c.submerged,false);
  }
});

test('the route is also traversable with normal movement in either direction', () => {
  for (const sign of [1,-1]) {
    const c = new Explorer(passage);
    if (sign < 0) c.visit(last);
    for (let i=0; i<6500; i++) {
      c.yaw = Math.atan2(passage.axis(c.s+sign)-c.x,sign);
      c.update(1/60,{...idle,ahead:1,fast:true});
      check(c);
    }
    assert.ok(sign===1 ? c.s>=last : c.s<=0, 'stuck at '+c.s);
  }
});

test('manual travel takes over and a vertical swim respects the bed and roof', () => {
  const c = new Explorer(passage);
  c.visit(21);
  c.guide(true);
  for (let i=0;i<40;i++) c.update(.1,{...idle,rise:-1});
  assert.ok(c.y < water(c.s)-.5 && !c.tour);
  check(c);
  for (let i=0;i<110;i++) c.update(.1,{...idle,rise:1});
  assert.ok(!c.submerged);
  check(c);
  for (let i=0;i<stops.length;i++) {
    c.visit(stops[i]);
    assert.equal(chamber(c.s),i);
    check(c);
  }
});


test('a full turn for every fish and bat stays clear of the cave walls', async () => {
  const {fauna,along} = await import('../src/schools.ts');
  const groups = fauna(passage);
  assert.ok(groups.some(g=>g.bat) && groups.some(g=>g.pale));
  for (const group of groups) {
    assert.ok(group.tracks.length>0);
    for (const path of group.tracks) for(let i=0;i<1024;i++){
      const a = along(passage,path,i*Math.PI/512);
      const floor=passage.habitat(a.x,a.s), top=passage.habitat(a.x,a.s,1);
      assert.ok(a.y > floor+.26 && a.y < top-.26, 'rock at '+a.s);
      if(!group.bat) assert.ok(a.y < water(a.s)-.093);
    }
  }
});

test('every observation starts inside the stated chamber and holds its height when idle',async()=>{
  const {observations}=await import('../src/route.ts');
  const c=new Explorer(passage);
  for(const [i,obs] of observations.entries()){
    c.guide(true);
    c.observe(obs);
    assert.equal(c.tour,false);
    assert.equal(chamber(c.s),i);
    assert.equal(c.submerged,i===0 || i===4);
    check(c);
    const y=c.y;
    for(let k=0;k<100;k++) c.update(.015,idle);
    assert.ok(Math.abs(c.y-y)<.005,'drifted at '+c.s);
  }
});

test('wheel keeps the chosen angle between gestures and the guide eases back',()=>{
  const c=new Explorer(passage);
  c.visit(15); c.look(-.41,.3);
  for (let i=0;i<2;i++){
    const yaw=c.yaw;
    c.wheel(1.9);
    assert.ok(Math.abs(c.yaw-yaw)<.001);
    for(let k=0;k<125;k++)c.update(1/60,idle);
  }
  const yaw=c.yaw;
  c.guide(true);
  assert.ok(Math.abs(c.yaw-yaw)<.001);
  c.look(1.3,.48);
  const original=new Explorer(passage);
  for(let i=0;i<25;i++)c.update(.04,idle);
  original.visit(c.s);
  assert.ok(c.yaw-original.yaw>.8);
  for(let i=0;i<145;i++)c.update(.04,idle);
  original.visit(c.s);
  assert.ok(Math.abs(c.yaw-original.yaw)<.003 && Math.abs(c.pitch-original.pitch)<.003);
});

test('ribbon grass is rooted below the waterline only in the skylight chamber',()=>{
  const roots=passage.survey.weeds;
  assert.ok(roots.length>80);
  for(const [x,s,y,r] of roots){
    assert.ok(s<51 && y<-.52 && y+.62*r<0);
    assert.ok(Math.abs(x-passage.axis(s))>1.13);
  }
});

test('the camera envelope excludes thin overhangs the bed survey misses',()=>{
  const samples=[[4.9461,10.95707,6.80431],[-5.02267,186.44223,-12.36]];
  for(const [x,s,y] of samples){
    const floor=passage.at(x,s), roof=passage.at(x,s,1);
    assert.ok(y<floor+.52 || y>roof-.4, 'unprotected overhang at '+s);
  }
});

test('free motion stays inside the swept volume, including lateral dives',async()=>{
  const {random}=await import('../src/route.ts');
  const rng=random(732);
  for(let s=0;s<=last;s+=2){
    const c=new Explorer(passage);
    c.visit(s);
    for(let j=0;j<7;j++){
      const a=rng()*Math.PI*2;
      const input={side:Math.cos(a),ahead:Math.sin(a),fast:rng()>.4,rise:rng()<.48?1:-1};
      for(let i=0;i<44;i++){
        c.update(.077,input);
        check(c);
      }
      c.look((rng()-.5)*5,(rng()-.5)*2);
    }
  }
});

test('the one-take camera passes all five habitats continuously and finishes at rest',async()=>{
  const {travel}=await import('../src/journey.ts');
  const c=new Explorer(passage);
  const seen=new Set();
  let dark=false,dive=false;
  for(let frame=0;frame<190*60;frame++){
    const {s,x,y}=c;
    const {lamp}=travel(c,frame);
    assert.ok(c.s>=s && Math.hypot(c.s-s,c.x-x,c.y-y)<.06);
    check(c);
    if(!lamp)dark=true;
    if(c.submerged)dive=true;
    seen.add(chamber(c.s));
  }
  assert.ok(dark && dive && !c.submerged);
  assert.equal(seen.size,5);
  assert.equal(c.s,last);
  assert.equal(c.moving,false);
});

test('walking is distance driven, settles at rest and softens in water',()=>{
  const c=new Explorer(passage);
  function measure(s){
    c.visit(s);
    c.yaw=0;
    let start,peak=0,side=0;
    for(let frame=0;frame<120;frame++){
      if(frame===60)start=c.s;
      c.update(1/60,{...idle,ahead:1});
      peak=Math.max(peak,Math.abs(c.bob));
      side=Math.max(side,Math.abs(c.sway));
      check(c);
    }
    return {speed:c.s-start,peak,side};
  }
  const dry=measure(63);
  assert.ok(dry.speed>1.58 && dry.speed<1.65);
  assert.ok(dry.peak>.018 && dry.peak<=.021 && dry.side>.014 && dry.side<=.017);
  for(let i=0;i<120;i++)c.update(1/60,idle);
  assert.equal(Math.abs(c.bob)+Math.abs(c.sway),0);
  const wet=measure(17);
  assert.ok(wet.speed<dry.speed && wet.speed>1.19 && wet.peak<dry.peak*.6);
  assert.ok(c.y>.7 && c.y<.84);
  assert.equal(measure(201).peak,0);
  c.visit(70);
  for(let i=0;i<40;i++)c.update(1/60,{...idle,rise:1});
  assert.equal(c.footfall,0);
  assert.equal(Math.abs(c.bob)+Math.abs(c.sway),0);
});

test('the wheel and guide accelerate without lurching at the shoreline',()=>{
  const c=new Explorer(passage);
  c.wheel(8);
  c.update(1/60,idle);
  assert.ok(c.s>0 && c.s<.012);
  c.visit(0);
  c.guide(true);
  let i=0;
  while(c.tour && i++<200*60){
    const {s,x,y}=c;
    c.update(1/60,idle);
    assert.ok(Math.hypot(c.s-s,c.x-x,c.y-y)<.031);
  }
  assert.ok(i/60>183 && i/60<187);
});

test('the five rock divides separate traversable caves and open at both ends',()=>{
  for(const [a,b,d] of branches){
    const s=(a+b)/2, x=passage.axis(s);
    assert.ok(bank(a)===0);
    assert.ok(bank(b)===0);
    assert.ok(Math.abs(d)>=13 && bank(s)===d);
    const blocked=Array.from({length:99},(_,j)=>x+d*(j+1)/100)
      .some(u=>passage.at(u,s,1)-passage.at(u,s)<1.28);
    assert.ok(blocked,'missing divide at '+s);
    for(const sign of [1,-1]){
      const v=new Explorer(passage);
      v.visit(sign>0?a:b);
      let entered=false;
      for(let k=0;k<3000;k++){
        const ahead=v.s+sign*.65;
        v.yaw=Math.atan2(passage.axis(ahead)+bank(ahead)-v.x,sign*.65);
        v.update(1/60,{...idle,ahead:1,fast:true});
        check(v);
        if(Math.abs(s-v.s)<.1)entered=v.onSide;
        if(sign>0?v.s>b+.5:v.s<a-.5)break;
      }
      assert.ok(entered && !v.onSide && (sign>0?v.s>b:v.s<a),'stuck in fork '+a);
      assert.ok(Math.abs(v.x-passage.axis(v.s))<.2);
    }
  }
});

test('two continuous laps via alternate caves, including moving turns and live choices',()=>{
  for(const [fps,mask] of [[12,0],[60,31],[30,21]]){
    const v=new Explorer(passage);
    v.circuit=true;
    v.guide(true);
    let distance=0,chosen=0,seen=0;
    for(let n=0;n<fps*930 && v.laps<2;n++){
      const {x,y,s,yaw}=v;
      if(!v.returning && v.next>=0 && (mask & (1<<v.next)) && !v.via(v.next)){
        chosen|=1<<v.chooseNext();
        assert.equal(v.x,x);
        assert.equal(v.s,s);
      }
      v.update(1/fps,idle);
      check(v);
      const d=Math.hypot(x-v.x,y-v.y,s-v.s);
      distance+=d;
      assert.ok(d<1.8/fps,'jump near '+s);
      if(v.turning)assert.ok(d>0,'stopped during turn');
      const turn=v.yaw-yaw;
      assert.ok(Math.abs(Math.atan2(Math.sin(turn),Math.cos(turn)))<1.16/fps,'turn near '+s);
      if(Math.abs(bank(v.s))>1){
        const i=forkAt(v.s);
        const side=Boolean(mask & (1<<i))!==v.returning;
        assert.equal(v.onSide,side);
        assert.ok(Math.abs(v.x-passage.axis(v.s)-(side?bank(v.s):0))<1e-5);
        if(side)seen|=1<<i;
      }
    }
    assert.equal(chosen,mask);
    assert.equal(seen,31);
    assert.equal(v.laps,2);
    assert.ok(distance>1212 && distance<1216);
    assert.ok(v.tour && !v.returning && v.s<1.8/fps);
    for(let i=0;i<fps;i++)v.update(1/fps,idle);
    assert.ok(v.s>1);
  }
});

test('wheel crosses the terminal pool and tour resumes on the same side',()=>{
  const v=new Explorer(passage);
  v.circuit=true;
  v.visit(last-2);
  for(let k=0;k<20;k++){
    v.wheel(1.8);
    for(let i=0;i<35;i++){
      const {x,s}=v;
      v.update(1/60,idle);
      assert.ok(Math.hypot(x-v.x,s-v.s)<.08);
      check(v);
    }
  }
  assert.ok(v.returning && v.onSide);
  const {x,s}=v;
  v.guide(true);
  assert.ok(v.returning && v.onSide && v.x===x && v.s===s);
});

test('departing bats clear the roof, rock and guided path on both approaches', async()=>{
  const {flight,roosts}=await import('../src/schools.ts');
  for(const roost of roosts)for(const sign of [1,-1]){
    for(let i=0;i<6;i++)for(let j=0;j<=400;j++){
      const {x,y,s}=flight(passage,roost,i,j/400,sign);
      assert.ok(y>passage.at(x,s)+.4 && y<passage.at(x,s,1)-.4);
      assert.ok(y>passage.height(s)+.6);
    }
  }
});

test('water changes the length of each stride without frame-dependent jitter',()=>{
  const steps=fps=>{
    const v=new Explorer(passage);
    v.visit(9);
    v.guide(true);
    const times=[];
    for(let frame=1;frame<=fps*14;frame++){
      const before=v.footfall;
      v.update(1/fps,idle);
      if(v.footfall!==before)times.push(frame/fps);
    }
    return times;
  };
  const a=steps(60), b=steps(24);
  const durations=a.slice(1).map((t,i)=>t-a[i]);
  assert.ok(durations.length>19);
  assert.ok(Math.min(...durations)>.39 && Math.max(...durations)<.75);
  assert.ok(Math.max(...durations)-Math.min(...durations)>.12);
  for(let i=0;i<Math.min(a.length,b.length);i++)assert.ok(Math.abs(a[i]-b[i])<.07);
});
