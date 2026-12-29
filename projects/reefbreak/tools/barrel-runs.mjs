// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Compare the same 60-second Sunset rides with the crouch key held.
// A deep tube must cover the rider's centre with a real overhead sheet.
import { begin, neutral, step, tick } from '../src/ride.ts'
import { ceiling } from '../src/swell.ts'
import { overhang } from '../src/current.ts'

export const tides=[0,1,3,13,35,40,66,151,902,1401,65537,86567,3940011,86302009,202556027,1817030522,3092017781,4294967295]
const round=n=>+n.toFixed(2)
export function run(seed,spot=1) {
  const b=begin(spot,true,seed),controls={...neutral(),tuck:true}
  const peaks=new Set()
  let first=null,roof=0,deep=0,longest=0,curl=0,height=0,thrown=0,spits=0,sky=0
  while(b.time<60-1e-8) {
    const count=b.eventCount
    step(b,controls)
    const w=b.wave
    if(b.eventCount!==count&&b.event==='스핏 아웃')spits++
    height=Math.max(height,w.height)
    curl=Math.max(curl,w.curl)
    thrown=Math.max(thrown,w.throw)
    if(w.throw<.025)sky+=tick
    if(b.inside&&overhang(w)>b.x+.32&&w.throw>.65&&Number.isFinite(ceiling(w,b.x,0))){
      peaks.add(w.peakId)
      first??=b.time
      roof+=tick
      deep+=tick
      longest=Math.max(longest,deep)
    }else deep=0
  }
  return {seed,height:round(height),curl:round(curl),thrown:round(thrown),first:first===null?null:round(first),
    peaks:peaks.size,roof:round(roof),longest:round(longest),tube:round(b.tube),best:round(b.bestTube),sky:round(sky),
    spits,falls:b.falls,fever:b.fever.count}
}
if(import.meta.main){
  const count=Number(process.argv[2]??tides.length),spot=Number(process.argv[3]??1)
  const results=Array.from({length:count},(_,n)=>run(tides[n]??Math.imul(n,0x9e3779b1)>>>0,spot))
  if(count<=24)console.table(results)
  const metrics=Object.keys(results[0]).slice(1).map(key=>{
    const values=results.map(row=>row[key]).filter(n=>n!==null)
    return values.length?[key,Math.min(...values),round(values.reduce((sum,n)=>sum+n)/values.length),Math.max(...values)]:[key,null,null,null]
  })
  console.log(JSON.stringify({count,spot,never:results.filter(row=>!row.peaks).length,metrics}))
}
