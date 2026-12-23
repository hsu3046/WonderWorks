// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {defaults,validateDraft} from '../src/settings.ts';
const stored=(settings={},rest={})=>JSON.parse(JSON.stringify({settings:{...defaults(),...settings},card:'nerissa',picture:null,name:'NERISSA',...rest}));
test('a study reopens with its finish, sliders, region and card',()=>{
  const settings={finish:5,intensity:.3,scale:1.6,tint:'#aabbcc',tilt:30,zone:'art',top:.2,bottom:.5,left:.1,right:.8};
  assert.deepEqual(validateDraft(stored(settings)),{settings:{...defaults(),...settings},card:'nerissa',picture:null,name:'NERISSA'});
});
test('motion and comparison always start switched off',()=>{
  const {settings}=validateDraft(stored({motion:true,compare:true}));assert.equal(settings.motion,false);assert.equal(settings.compare,false);
});
test('edited storage is clamped or refused',()=>{
  assert.equal(validateDraft(stored({tilt:900})).settings.tilt,32);
  const {settings}=validateDraft(stored({top:.9,bottom:.1}));assert.ok(settings.bottom>settings.top);
  for(const bad of [{finish:9},{finish:-1},{finish:.5},{tint:'red'},{zone:'back'},{glare:null},{scale:'1'}])assert.throws(()=>validateDraft(stored(bad)));
  for(const bad of [null,{},[]])assert.throws(()=>validateDraft(bad));
});
