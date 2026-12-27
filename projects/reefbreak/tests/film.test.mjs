// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {breaks,filmAt,filmCoordinate,fold,foldCoordinate,sectionAt} from '../src/swell.ts'
import {sections} from '../tools/fold.mjs'

test('The water film rejoins the unchanged face and back at both roots',()=>{
  for(const spot of breaks)for(let i=0;i<320;i++){
    const w=sectionAt(spot,i*.63,i*.049)
    const film=filmAt(w)
    if(!w.throw)assert.equal(film,undefined)
    let prev=-1
    for(let j=0;j<=100;j++){
      const v=filmCoordinate(w,j)
      // A gentle shoulder without a vertical tangent collapses the
      // reserved face columns onto the crown, just as the solver does.
      if(j>20&&j<=28&&foldCoordinate(w,20)===1)assert.equal(v,1)
      else assert.ok(v>prev)
      prev=v
      if(!film||j<=28||j>=56){
        const a=fold(w,v,{},film),b=fold(w,foldCoordinate(w,j),{})
        assert.equal(a.x,b.x)
        assert.equal(a.y,b.y)
      }
    }
  }
})

test('A bigger wave carries more spray without inflating the free edge',()=>{
  for(const spot of breaks.slice(2)){
    const widths=[]
    for(let seed=0;seed<24;seed++)for(let n=0;n<1200;n++){
      const w=sectionAt({...spot,seed},n*.481,.041*n)
      if(w.throw<.94)continue
      const film=filmAt(w)
      assert.ok(film.rim>0&&film.rim<1-w.crest.root)
      const a=fold(w,2,{},film),b=fold(w,3,{},film)
      widths.push(Math.hypot(a.x-b.x,a.y-b.y))
    }
    widths.sort((a,b)=>a-b)
    const q=f=>widths[Math.floor((widths.length-1)*f)]
    assert.ok(widths.length>7000)
    assert.ok(q(0)>0&&q(1)<.08)
    assert.ok(q(.5)>.03&&q(.5)<.05)
    assert.ok(q(.9)-q(.1)>.015)
  }
})

test('The stretched film stays clear of itself on a shallow overturn',()=>{
  // Seed 82 at section 1498 has an exceptionally tight leading radius.
  const report=sections(1500,82,true)
  assert.equal(report.folds,0,JSON.stringify(report.first))
  assert.equal(report.wrong,0)
})
