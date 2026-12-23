// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {readUnsent} from '../src/model.ts';
const letter={to:'할머니',from:'나',message:'보고 싶어요\n🌷',paper:'rose',stamp:'moon',stuck:true,x:.5,y:.4};
test('an unsent letter reopens with its words, paper and stamp',()=>{
  assert.deepEqual(readUnsent({...letter,extra:1}),letter);
  assert.deepEqual(readUnsent({...letter,to:'',message:''}),{...letter,to:'',message:''});
});
test('edited storage is bounded, and a stamp that no longer exists comes off',()=>{
  assert.equal(readUnsent({...letter,message:'x'.repeat(5000)}).message.length,1200);
  assert.deepEqual((({stamp,stuck})=>({stamp,stuck}))(readUnsent({...letter,stamp:'<img>'})),{stamp:null,stuck:false});
  assert.equal(readUnsent({...letter,x:9}).x,.9);
  for(const bad of [null,{},{...letter,paper:'gold'},{...letter,y:null},{...letter,to:5}])assert.throws(()=>readUnsent(bad));
});
test('a sealed letter leaves the desk as soon as the letterbox has it',()=>{
  const source=readFileSync(new URL('../src/main.ts',import.meta.url),'utf8');
  const stored=source.indexOf('localStorage.setItem(STORAGE_KEY'),cleared=source.indexOf('draft.clear()'),animation=source.indexOf("classList.add('sealing')");
  assert.ok(stored>0&&stored<cleared&&cleared<animation);
});
