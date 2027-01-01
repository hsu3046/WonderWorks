// SPDX-License-Identifier: GPL-3.0-only
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {listen} from '../../../projects/shared/tests/mixer.mjs';
import {compose} from '../src/sound.ts';

for(const recorded of [false,true]){
  test('ambience, wet and dry steps and splash with recordings '+(recorded?'on':'unavailable'),()=>{
    const scene=listen(compose,{recorded});
    let count=0,peak=0;
    for(let i=0;i<2800;i++){
      const s=i*.083;
      const water=s<96?0:-16;
      const frame=scene.play({x:Math.sin(s*.312)*10,y:water+2+4*Math.sin(.158*s),s,yaw:s*.112,
        water,walking:true,drop:[1,s,Math.floor(i/39)],touch:[1,s,Math.floor(i/102)]});
      count+=frame.length;
      peak=Math.max(peak,scene.loops[1].loudness);
      if(i===0) assert.equal(frame.length,0);
    }
    assert.ok(count>160 && peak>.4);
    assert.equal(scene.loops.length,3);
  });
}

test('a contact plays once and follows the surface, depth and ceiling',()=>{
  const scene=listen(compose,{recorded:true});
  const here={x:0,s:18,y:.78,yaw:0,water:0,ceiling:17,walking:true,drop:[0,0,0],touch:[0,0,0],footfall:0,wings:[0,0,0]};
  const hits=change=>scene.play(Object.assign({},here,change)).filter(h=>h.kind==='take');
  hits({});
  const wet=hits({footfall:1});
  assert.ok(wet[0].url.endsWith('wade1.m4a') && wet.length===2);
  assert.equal(hits({footfall:1}).length,0);
  const gravel=hits({footfall:2,y:3,s:61,ceiling:3});
  assert.ok(gravel[0].url.endsWith('gravel1.m4a') && gravel[0].echo<wet[0].echo);
  assert.ok(hits({footfall:3,y:6,s:74})[0].url.endsWith('stone1.m4a'));
  assert.equal(hits({footfall:4,y:-1}).length,0);
  const passing={footfall:4,wings:[1,22,4]};
  assert.equal(hits(passing).filter(h=>h.url.endsWith('wing1.m4a')).length,2);
  assert.equal(hits(passing).length,0);
});

test('a waterfall changes sides as the listener turns, with a separate quieter reflection',()=>{
  const scene=listen(compose,{recorded:true});
  const here={x:3,s:30,y:1,yaw:0,water:0,ceiling:16,walking:false,drop:[0,0,0],touch:[0,0,0]};
  scene.play(here);
  const [,direct,reflected]=scene.loops;
  assert.ok(direct.side>.5 && reflected.side<0 && direct.loudness>reflected.loudness);
  const peak=direct.loudness;
  const echo=reflected.loudness;
  scene.play({...here,screen:1});
  assert.ok(direct.loudness<peak*.2 && reflected.loudness===echo);
  scene.play({...here,yaw:Math.PI});
  assert.ok(direct.side<-.5 && reflected.side>0);
  scene.play({...here,s:55});
  assert.ok(direct.loudness<peak*.1 && direct.loudness<reflected.loudness);
});

test('contact weight controls volume and only stronger steps throw a secondary splash',()=>{
  const scene=listen(compose,{recorded:true});
  const here={x:0,s:16,y:.78,yaw:0,water:0,walking:true,drop:[0,0,0],touch:[0,0,0]};
  const step=(footfall,pressure)=>scene.play({...here,footfall,pressure}).filter(h=>h.kind==='take');
  step(0,0);
  const light=step(1,.2),strong=step(2,.93);
  assert.equal(light.length,1);
  assert.equal(strong.length,2);
  assert.ok(light[0].level<strong[0].level*.68);
  assert.ok(strong[1].delay>=.047 && strong[1].delay<=.201);
  assert.equal(step(2,.9).length,0);
});
