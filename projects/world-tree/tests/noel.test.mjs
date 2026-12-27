// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict';
import test from 'node:test';
import {stat} from 'node:fs/promises';
import {intro,cycle,joinCarol,chimes} from '../src/noel.ts';
import {filmWalk,fullDuration,traverse} from '../src/cinema.ts';
import {zAt} from '../src/trail.ts';

test('a single loop keeps the decaying resonance across the frame boundary',async()=>{
  for(const rate of [8000,44100,48000]){
    const length=rate*144,first=Math.round(intro*rate),end=first+rate*cycle;
    const wave=new Float32Array(length);
    wave[end]=.012;wave[end+1]=.011;wave[first]=.00013;wave[first+rate]=.75;
    const buffer={numberOfChannels:1,getChannelData:()=>wave,length,sampleRate:rate};
    assert.equal(joinCarol(buffer),buffer);
    assert.equal(wave[first],wave[end]);assert.equal(wave[first+rate],.75);
    assert.throws(()=>joinCarol({...buffer,length:end+17}),/Incomplete/);
  }
  assert.equal(cycle,fullDuration);
  for(const name of ['first-star','sleigh']){
    const file=await stat(new URL('../public/audio/'+name+'.mp3',import.meta.url));
    assert.ok(file.size>150000&&file.size<2500000);
  }
});

test('editing jumps in the short film do not make extra footsteps',()=>{
  let distance=0;
  for(let i=0;i<=900;i++){
    const t=i/30,n=filmWalk(t);
    assert.ok(n-distance>=-1e-8&&n-distance<.07);
    if(t>=13&&t<=15||t>=18&&t<=20||t>29)assert.equal(n,distance);
    distance=n;
  }
  assert.ok(distance>40&&distance<49);
});

test('sleigh bells mark the first clearing and the final approach once',()=>{
  const cue=chimes(),events=[];
  let before={z:224,high:0,calls:0,side:0};
  for(let i=0;i<30*fullDuration;i++){
    const now={...before,z:zAt(traverse(i/30))};
    if(cue(now,before,i/30))events.push(now.z);
    before=now;
  }
  assert.deepEqual(events.map(Math.floor),[193,20]);
  const tap={...before,calls:1,side:-1};
  assert.ok(cue(tap,before,144).pan<0);
  assert.equal(cue({...tap,calls:2},tap,144.1),undefined);
  assert.equal(cue(tap,tap,145),undefined);
  assert.ok(cue({...tap,high:.9},tap,148));
});
