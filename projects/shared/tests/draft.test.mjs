// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createDraft,draftKey} from '../runtime/draft.ts';
const key=draftKey('study');
function setup({stored,storage,...options}={}){
  const kept=new Map(stored===undefined?[]:[[key,stored]]);let writes=0,state={size:1};const errors=[];
  const draft=createDraft({work:'study',delay:400,read:()=>state,onError:text=>errors.push(text),
    validate:value=>{if(typeof value?.size!=='number')throw new Error('Invalid');return {size:value.size};},
    storage:storage??{getItem:name=>kept.get(name)??null,setItem:(name,value)=>{writes++;kept.set(name,value);},removeItem:name=>kept.delete(name)},...options});
  return {draft,kept,errors,writes:()=>writes,set:value=>{state=value;}};
}
test('changes share one write that stores the latest state, even when they never pause',t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  const {draft,kept,writes,set}=setup();
  for(let i=1;i<=39;i++){set({size:i});draft.save();t.mock.timers.tick(10);}
  assert.equal(writes(),0);
  set({size:40});draft.save();t.mock.timers.tick(10);
  assert.equal(writes(),1);assert.deepEqual(JSON.parse(kept.get(key)),{size:40});
  draft.save();t.mock.timers.tick(400);assert.equal(writes(),2);
});
test('unreadable, invalid and missing drafts open as a new work and are left in place',()=>{
  for(const stored of [undefined,'{','null','{"size":"large"}']){
    const {draft,kept}=setup({stored});assert.equal(draft.load(),null);assert.equal(kept.get(key),stored);
  }
  assert.deepEqual(setup({stored:'{"size":7,"extra":true}'}).draft.load(),{size:7});
});
test('clearing cancels a pending write and later changes are saved again',t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  const {draft,kept}=setup({stored:'{"size":7}'});
  draft.save();draft.clear();t.mock.timers.tick(1000);assert.equal(kept.has(key),false);
  draft.save();t.mock.timers.tick(400);assert.equal(kept.has(key),true);
});
test('a page opened from a shared link never reads, replaces or clears the draft',t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  const {draft,kept}=setup({stored:'{"size":7}'});
  draft.save();draft.stop();draft.save();draft.clear();t.mock.timers.tick(1000);
  assert.equal(kept.get(key),'{"size":7}');assert.equal(draft.load(),null);
});
test('a full or blocked store reports once and reports again only after a save succeeds',t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  let full=true;const storage={getItem(){throw new Error('blocked');},setItem(){if(full)throw new Error('full');},removeItem(){throw new Error('blocked');}};
  const {draft,errors}=setup({storage});const save=()=>{draft.save();t.mock.timers.tick(400);};
  assert.equal(draft.load(),null);draft.clear();
  save();save();assert.equal(errors.length,1);
  full=false;save();full=true;save();assert.equal(errors.length,2);
});
test('a page that leaves the draft alone never opens the kept pictures',async t=>{
  let opened=0;globalThis.indexedDB={open(){opened++;throw new Error('opened');}};t.after(()=>{delete globalThis.indexedDB;});
  const {draft}=setup(),picture=new Blob(['light']);
  await assert.rejects(draft.keepPicture(picture),/opened/);await assert.rejects(draft.forgetPicture(),/opened/);assert.equal(opened,2);
  draft.stop();
  assert.equal(await draft.keepPicture(picture),null);assert.equal(await draft.keptPicture('any'),null);await draft.forgetPicture();
  assert.equal(opened,2);
});
