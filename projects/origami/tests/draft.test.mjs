// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import test from 'node:test';
import assert from 'node:assert/strict';
import {validateDraft} from '../src/models.ts';
test('a fold in progress restores its paper and position',()=>{
 const fold={color:'#304d65',pattern:'seigaiha',value:.42};
 assert.deepEqual(validateDraft({...fold,extra:1}),fold);
 assert.equal(validateDraft({...fold,value:7}).value,1);assert.equal(validateDraft({...fold,value:-1}).value,0);
});
test('edited storage never reaches the paper',()=>{
 const fold={color:'#304d65',pattern:'plain',value:0};
 for(const bad of [null,{...fold,color:'url(x)'},{...fold,pattern:'stripes'},{...fold,value:null}])assert.throws(()=>validateDraft(bad));
});
