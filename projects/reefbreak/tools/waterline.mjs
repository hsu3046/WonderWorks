// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Independent checks at 19 stations and up to nine points across the deck.
import {begin,step} from '../src/ride.ts'
import {heightAt,smooth} from '../src/swell.ts'
const added=typeof begin().wet==='number'?0:.021
export function measure(b) {
  const cy=Math.cos(b.yaw), sy=Math.sin(b.yaw),cp=Math.cos(b.pitch),sp=Math.sin(b.pitch),cr=Math.cos(b.roll),sr=Math.sin(b.roll)
  let deck=Infinity,bottom=Infinity,tail=Infinity,nose=Infinity,count=0,total=0
  for(let station=0;station<19;station++) {
    const z=-1.102+station*2.04/18
    const round=Math.max(0,1-Math.abs(z/1.106)**2.33)
    const width=.273*round**(z<0?.8:.52)*(.995-.15*smooth(.82,.947,z))
    for(const f of [-.985,-.83,-.66,-.35,0,.35,.66,.83,.985]){
      const x=f*width
      const h=(1-f*f)**.29*(.011+.022*round)
      const rock=.014+Math.max(0,-z)**3*.093+Math.max(0,z)**3*.043
      for(const top of [-1,1]){
        const y=rock+top*h
        const dx=cr*x-sr*y,dy=sr*x+cr*y
        const ds=-sp*dy-cp*z
        const level=heightAt(b.spot,b.x+cy*dx+sy*ds,b.s+cy*ds-sy*dx,b.time)
        const gap=b.y+added+cp*dy-sp*z-level
        if(top<0)bottom=Math.min(bottom,gap)
        else {
          total++
          if(gap<0)count++
          if(z<-.56)nose=Math.min(nose,gap)
          if(z>.46)tail=Math.min(tail,gap)
          deck=Math.min(deck,gap)
        }
      }
    }
  }
  return {deck,bottom,tail,nose,below:count/total}
}
export function trial(i,scenario='weave',length=27) {
  const b=begin(i,true),times=[],a=[]
  let sign=1
  for(let frame=0;frame<length*30;frame++){
    if(b.u>.66)sign=-1
    if(b.u<.20)sign=1
    for(let n=0;n<4;n++)step(b,{steer:scenario==='weave'?sign*.71:0,tuck:b.inside||!!b.airtime,pump:true,air:scenario==='air'&&frame%118===8&&n===0})
    if(b.wipe||b.airtime)continue
    a.push(measure(b));times.push(b.time)
  }
  const values=k=>a.map(s=>s[k]).sort((a,b)=>a-b)
  const rate=fn=>Math.round(1000*a.filter(fn).length/a.length)/10
  const worst=values('deck')[0]
  const cm=v=>+(v*100).toFixed(2)
  return {course:i,style:scenario,shots:a.length,falls:b.falls,deckUnder:rate(s=>s.deck<-.005),noseUnder:rate(s=>s.nose<-.005),gap:rate(s=>s.bottom>.02),median:cm(values('bottom')[a.length>>1]),min:cm(worst),time:+times[a.findIndex(v=>v.deck===worst)].toFixed(2)}
}
if(import.meta.main){
 const report=[]
 for(let i=0;i<4;i++)for(const style of ['coast','weave','air'])report.push(trial(i,style))
 console.table(report)
}
