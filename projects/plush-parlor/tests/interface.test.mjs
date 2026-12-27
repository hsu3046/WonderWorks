// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import test from 'node:test';
import assert from 'node:assert/strict';
import {clean,specs} from '../src/collection.ts';
import {listen} from './mixer.mjs';
import {compose} from '../src/sound.ts';
import {at,defaults,front} from '../src/aisle-sound.ts';

const state={belt:0,drum:0,x:-.41,presses:0,knocks:0,wins:0,phase:'right'};
test('an untrusted saved collection cannot insert records or invalid counts',()=>{
  const cat={count:3,scale:.94,mass:.077};
  assert.deepEqual(clean(null),{});
  assert.deepEqual(clean({cat,bear:{...cat,count:Infinity},rabbit:{...cat,scale:5},unknown:cat,seal:{...cat,mass:-3}}),{cat});
  assert.deepEqual(clean({cat:{...cat,count:'3'}}),{});
  const chick={count:1,scale:.43,mass:.061*.43**2.32};
  assert.deepEqual(clean({chick}),{chick});
  assert.equal(specs('cat',.94,.077),'약 17 cm · 77 g');
});
test('without files the idle machine stays quiet, speed drives the winch and each prize rings once',()=>{
  const m=listen(compose);
  assert.equal(m.play({...state,wins:4}).length,0);
  assert.ok(m.layers.every(layer=>layer.loudness===0));
  const moving={...state,wins:4,belt:1.32,x:.41,presses:1};
  assert.ok(m.play(moving).length>0);assert.ok(m.layers[0].loudness>0);
  assert.equal(m.play(moving).length,0);
  const hoist={...moving,phase:'lift',belt:0,drum:.9,knocks:1};
  assert.ok(m.play(hoist).length>0);
  assert.ok(m.layers.find(l=>l.options.wave==='triangle'&&l.options.hz===160).loudness>0);
  const won={...hoist,wins:5,phase:'release',drum:0};
  assert.equal(m.play(won).filter(hit=>hit.hz===918).length,1);
  assert.deepEqual(m.play(won),[]);
});

test('one music source, one hall and one motor survive refills, duck on the win, and respect the mix',()=>{
  const levels={...defaults};
  const m=listen(desk=>compose(desk,levels),{recorded:true});
  assert.deepEqual(m.play(state),[]);
  assert.equal(m.tracks.length,1);
  const [theme]=m.tracks;
  assert.deepEqual(theme.part,{from:.5,loop:[.5,90.5]});
  const hall=m.loops.find(l=>l.url.endsWith('hall.m4a')),motor=m.loops.find(l=>l.url.endsWith('winch.m4a'));
  assert.equal(m.loops.length,2);assert.ok(hall.loudness>0&&theme.loudness>0);assert.equal(motor.loudness,0);
  const idle=theme.loudness,room=hall.loudness;
  const lift={...state,phase:'lift',drum:1,presses:1};
  assert.ok(m.play(lift).some(h=>h.url?.includes('press-')));
  assert.ok(motor.loudness>0);
  const win={...state,wins:1,phase:'release'};
  const hits=m.play(win);
  assert.equal(hits.filter(h=>h.url?.includes('catch')).length,1);
  assert.equal(hits.filter(h=>h.url?.includes('spark')).length,1);
  assert.deepEqual(m.play(win),[]);
  assert.ok(theme.loudness<idle&&hall.loudness<room);
  for(let i=0;i<69;i++)m.play(state);
  assert.equal(theme.loudness,idle);
  levels.arcade=0;
  m.play(state);assert.equal(hall.loudness,0);assert.equal(theme.loudness,idle);
  levels.music=0;
  assert.ok(m.play(lift).length);assert.equal(theme.loudness,0);
  levels.cabinet=0;
  assert.deepEqual(m.play(win),[]);
  assert.ok(m.layers.every(l=>l.loudness===0));
  assert.equal(theme.changes.length,1);
});

test('each neighbouring game and coin cue plays once per rotation and the listener can turn around them',()=>{
  const m=listen(compose,{recorded:true});
  const cues=[];
  for(let i=0;i<1700;i++)cues.push(...m.play(state,.1));
  assert.ok(cues.length>=28);
  assert.ok(cues.every(h=>h.kind==='take'&&h.level>0&&h.level<1&&Math.abs(h.pan)<=.88));
  const coins=cues.filter((_,i)=>!(i%2)),games=cues.filter((_,i)=>i%2);
  for(const [group,count] of [[coins,6],[games,7]]){
    assert.equal(new Set(group.slice(0,count).map(h=>h.url)).size,count);
    assert.ok(group.every((h,i)=>!i||h.url!==group[i-1].url));
  }
  const cabinet=[2.89,.89];
  const straight=at(front,...cabinet);
  const turned=at({x:1.9,z:0,rightX:0,rightZ:-1},...cabinet);
  assert.ok(straight.pan>0&&turned.pan<0&&turned.distance<straight.distance);
});

test('one plush tumbling through adjacent toys makes one soft impact, at the actual contact side',()=>{
  const m=listen(compose,{recorded:true});
  m.play(state);
  const first={...state,knocks:1,impactPan:.52,force:.5};
  const puff=m.play(first).find(h=>h.url?.includes('puff-'));
  assert.equal(puff.pan,.52);
  assert.deepEqual(m.play({...first,knocks:4},.05),[]);
  m.play({...first,knocks:4},.1);
  const harder=m.play({...first,knocks:5,force:.95},.05).find(h=>h.url?.includes('puff-'));
  assert.ok(harder.level>puff.level&&harder.speed<puff.speed);
});
