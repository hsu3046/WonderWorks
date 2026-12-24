// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {listen} from '../../shared/tests/mixer.mjs';
import {compose,hear,movement} from '../src/sound.ts';
import {sequenceDuration} from '../src/sequence.ts';
import {defaults,modes,palettes} from '../src/state.ts';

test('every voice stays in range for every movement and setting',()=>{
 for(const mode of modes)if(mode!=='sequence')for(const amplitude of [0,1,1.8])for(const twist of [0,1,2.5])
  for(let t=0;t<=20;t+=.1)for(const swell of movement(mode,t,{amplitude,twist}))assert.ok(swell>=0&&swell<=1,`${mode} ${swell}`);
});
test('the original mix glides from chord to chord without a jump, and loops',()=>{
 let last=hear(defaults,0,0);
 for(let t=1/60;t<=sequenceDuration+1;t+=1/60){
  const now=hear(defaults,t,0);
  now.notes.forEach((hz,i)=>assert.ok(Math.abs(hz/last.notes[i]-1)<.04,`note at ${t}`));
  now.swell.forEach((swell,i)=>assert.ok(Math.abs(swell-last.swell[i])<.12,`swell at ${t}`));
  last=now;
 }
});
test('a full loop rings its peaks and changing palette plays one phrase',()=>{
 const ear=listen(compose);let rings=0;
 for(let t=0;t<=sequenceDuration;t+=1/60)rings+=ear.play(hear(defaults,t,0)).length;
 assert.ok(rings>10&&rings<140,String(rings));
 for(const palette of Object.keys(palettes).slice(1))assert.ok(ear.play(hear({...defaults,palette},3,0)).length>=3);
});
