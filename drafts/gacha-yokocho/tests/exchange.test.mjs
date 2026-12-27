// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import test from 'node:test'
import assert from 'node:assert/strict'
import {changer,cash,feed,paperPose,payoutCoin} from '../src/change.ts'
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)
const near=(a,b,tolerance=1e-7)=>assert(Math.abs(a-b)<tolerance,a+' vs '+b)

test('the short edge faces the rollers and the bends preserve the dimensions of the banknote',()=>{
  near(cash.width,.076);near(cash.length,.15);near(cash.paper,.0001)
  near(changer.width,.34);near(changer.depth,.37);near(changer.height,1.37)
  near(changer.inlet.gap-cash.width,.008)
  const seat=paperPose(feed.seat)
  for(const v of [0,1]){
    const edge=seat(1,v,0)
    near(edge.z,changer.inlet.z);near(edge.y,changer.inlet.y);near(Math.abs(edge.x),.038)
  }
  // Sample exactly the cross sections uploaded to WebGL. Edge compression
  // from using 44 chords for the continuous bend must stay under 0.01 mm.
  for(let ms=0;ms<feed.gone*1000;ms+=2){
    const pose=paperPose(ms/1000)
    let previous,length=0
    for(let i=0;i<=44;i++){
      const u=i/44,left=pose(u,0,0),right=pose(u,1,0)
      near(dist(left,right),cash.width)
      near(dist(pose(u,1,1),pose(u,1,-1)),cash.paper)
      if(previous)length+=dist(previous,left)
      previous=left
      for(const p of [left,right]){
        if(p.z>.041)continue
        assert(Math.abs(p.y-changer.inlet.y)<.0029)
        assert(Math.abs(p.x)<changer.inlet.gap/2)
      }
    }
    near(length,cash.length,.00001)
  }
  assert(paperPose(feed.gone)(0,.5,0).z<changer.inlet.z)
})

test('ten full-size 100 yen coins fall in sequence and rest inside the tray without intersecting',()=>{
  near(cash.radius*2,.0226)
  const {cup}=changer,landed=[]
  assert(feed.gone<feed.release)
  for(let i=0;i<10;i++){
    const t=feed.release+i*feed.interval
    assert.equal(payoutCoin(i,t-.001),null)
    const start=payoutCoin(i,t+.001),end=payoutCoin(i,feed.end)
    assert(start.y>end.y+.08)
    assert(end.y>=cup.floor+cash.metal/2)
    assert(end.z-cash.radius>=cup.back&&end.z+cash.radius<=cup.front)
    assert(Math.abs(end.x)+cash.radius<cup.radius)
    near(end.tilt,0)
    const separation=b=>Math.hypot(b.x-end.x,b.z-end.z)
    if(end.y>cup.floor+cash.metal)assert(landed.some(b=>separation(b)<cash.radius*2))
    for(const b of landed)assert(Math.abs(b.y-end.y)>=cash.metal-1e-7||separation(b)>=cash.radius*2)
    landed.push(end)
  }
})
