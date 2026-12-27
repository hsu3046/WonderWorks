// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import test from 'node:test'
import assert from 'node:assert/strict'
import {Shuffle} from '../src/shuffle.ts'

test('All four openers are possible. A known previous track is skipped on reload',()=>{
  const first=last=>[.01,.29,.58,.99].map(value=>new Shuffle(4).next(last,()=>value))
  assert.deepEqual(first(-1),[0,1,2,3])
  for(let i=0;i<4;i++)assert.ok(!first(i).includes(i))
})

test('Each round plays every track once and changes its opener without repeating across the boundary',()=>{
  for(const value of [0,.24,.5,.95]){
    const shuffle=new Shuffle(4)
    let previous=-1,opener=-1
    for(let i=0;i<12;i++){
      const round=[]
      for(let j=0;j<4;j++){
        const current=shuffle.next(previous,()=>value)
        assert.notEqual(previous,current)
        round.push(current)
        previous=current
      }
      assert.notEqual(round[0],opener)
      opener=round[0]
      assert.deepEqual(round.sort(),[0,1,2,3])
    }
  }
})

test('Manual selections, including repeats, leave unplayed tracks in the queue',()=>{
  const shuffle=new Shuffle(4)
  assert.equal(shuffle.next(-1,()=>0),0)
  shuffle.take(3);shuffle.take(3)
  assert.equal(shuffle.next(3,()=>.99),2)
  shuffle.take(0)
  assert.equal(shuffle.next(0),1)
  assert.equal(new Shuffle(1).next(0),0)
  assert.throws(()=>new Shuffle(0),RangeError)
})
