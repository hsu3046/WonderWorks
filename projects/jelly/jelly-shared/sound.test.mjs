// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {test} from 'node:test';
import assert from 'node:assert/strict';
globalThis.location={search:'?native=1'};
globalThis.document={documentElement:{dataset:{}}};
const {compose,jellySound,stir}=await import('./sound.js');
const {SoftBody,STEP}=await import('../citrus/physics.js');
const {listen}=await import('../../shared/tests/mixer.mjs');

function visit(){
 const body=new SoftBody(),ear=listen(compose),state={held:0,pieces:1,bounces:0,resets:0};
 return {body,state,frame(){for(let i=0;i<2;i++)body.step(STEP);return ear.play({...stir([body]),...state});},ear};
}
const slaps=hits=>hits.filter(hit=>hit.kind==='burst'&&hit.to===210).length;

test('a bounce lifts off once and lands on the plate a few times, then all is quiet',()=>{
 const {body,state,frame,ear}=visit();let landed=0;
 for(let i=0;i<30;i++)assert.equal(slaps(frame()),0,'Resting jelly is silent');
 body.nudge();state.bounces++;
 assert.ok(frame().some(hit=>hit.to===520));
 for(let i=0;i<600;i++)landed+=slaps(frame());
 assert.ok(landed>=1&&landed<=4,String(landed));
 assert.ok(ear.layers.every(layer=>layer.loudness<.01));
});
test('a hand is heard to take hold and to let go, and a reset is not a landing',()=>{
 const {body,state,frame}=visit();frame();
 assert.ok(body.beginGrab([1.2,.3,0],1));state.held=1;
 assert.ok(frame().length>=2);
 body.moveGrab([2.2,2.4,0],1);for(let i=0;i<90;i++)frame();
 body.endGrab(1);state.held=0;
 assert.ok(frame().some(hit=>hit.kind==='strike'&&hit.to===150));
 body.reset();state.resets++;
 assert.equal(frame().length,1);
});
test('each cut is heard once, and clearing the pieces is not a cut',()=>{
 const {state,frame}=visit();frame();
 state.pieces=3;assert.equal(frame().length,4);assert.equal(frame().length,0);
 state.pieces=1;state.resets++;assert.equal(frame().length,1);
});
test('the native shell gets no web sound',()=>assert.doesNotThrow(()=>jellySound(null).update(()=>assert.fail('Read'))));
