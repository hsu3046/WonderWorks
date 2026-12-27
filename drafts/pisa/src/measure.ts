// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {colours,airDensity,type Trial,type Track,type Experiment} from './physics.ts'

export function mass(kg:number){
  if(kg>=1000)return Number((kg/1000).toFixed(2))+' t'
  return kg>=1?kg+' kg':Number((kg*1000).toFixed(3))+' g'
}
export function energy(track:Track){
  const joules=.5*track.body.kg*track.impact**2
  const [scale,unit]=joules>=1e6?[1e6,'MJ'] as const:joules>=1e3?[1e3,'kJ'] as const:
    joules>=1?[1,'J'] as const:[.001,'mJ'] as const
  return Number((joules/scale).toPrecision(3))+' '+unit
}
// A range control may round its max to 15 significant digits. Snap only
// numerical round-off at an impact, so End reaches the same sample as play.
export function cursorTime(value:number,run:Experiment,limit=run.duration){
  const t=Math.max(0,Math.min(value,limit))
  if(Math.abs(t-limit)<=Math.max(1,limit)*1e-12)return limit
  return run.tracks.find(track=>Math.abs(track.duration-t)<=Math.max(1,t)*1e-12)?.duration??t
}
export function outcome(trial:Trial){
  const {first,tracks,spread,duration}=trial.run
  const when=duration.toFixed(3)+'초'
  if(tracks.length===1)return {title:tracks[0].body.name+' 착지',note:when+' · '+tracks[0].impact.toFixed(2)+' m/s'}
  if(spread<.0005)return {title:'동시에 도착했어요',note:when+' · '+tracks.length+'개 물체'}
  const winner=tracks.filter(t=>t.duration-first<.0005).map(t=>t.body.name).join(' · ')
  return {title:winner+' 먼저 도착',note:'첫 착지와 마지막 착지 차이 '+spread.toFixed(3)+'초'}
}
export function download(data:Blob,name:string){
  const url=URL.createObjectURL(data)
  const a=document.createElement('a')
  a.href=url;a.download=name
  document.body.append(a);a.click();a.remove()
  window.setTimeout(()=>URL.revokeObjectURL(url),30000)
}
// Only the free-fall measurement, up to and including each first contact.
// A moving ball after a rebound is never misreported as stationary.
export function csv(trial:Trial){
  const {run,setup}=trial
  const times=new Set(run.tracks.map(t=>t.duration))
  for(let i=0;i/50<run.duration;i++)times.add(i/50)
  const lines=['time_s,object,mass_kg,release_m,gravity_m_s2,density_kg_m3,cd,area_m2,clearance_m,speed_m_s,acceleration_m_s2,state']
  for(const t of Array.from(times).sort((a,b)=>a-b)){
    for(const track of run.tracks){
      if(t>track.duration)continue
      const {body}=track
      const at=track.at(t)
      const event=t===track.duration
      const impactA=setup.g*(1-(track.impact/track.terminal)**2)
      lines.push([t.toFixed(9),body.name,body.kg,setup.height,setup.g,setup.air?airDensity:0,
        body.cd,body.area.toPrecision(9),at.height.toFixed(8),(event?track.impact:at.speed).toFixed(8),
        (event?impactA:at.acceleration).toFixed(8),event?'impact':t===0?'release':'fall'].join(','))
    }
  }
  return '\ufeff'+lines.join('\r\n')+'\r\n'
}
export const quantities=['남은 높이','속력','가속도'] as const
const units=['m','m/s','m/s²']
function amount(track:Track,t:number,q:number,g:number){
  const at=track.at(t)
  if(t===track.duration)return [0,track.impact,Math.max(0,g*(1-(track.impact/track.terminal)**2))][q]
  return [at.height,at.speed,at.acceleration][q]
}
const X=45,Y=17,W=465,H=179
export function chart(trial:Trial,q:number){
  const {duration,tracks}=trial.run
  const max=[trial.setup.height,Math.max(...tracks.map(t=>t.impact)),trial.setup.g][q]
  const ceil=max*(q===0?1:1.05)
  const x=(t:number)=>X+t*W/duration
  const y=(v:number)=>Y+H*(1-v/ceil)
  const parts=[`<svg id="chart" viewBox="0 0 532 237" role="img" aria-label="시간에 따른 ${quantities[q]} 그래프">`]
  for(let i=0;i<=4;i++){
    const a=Y+H*i/4,b=X+W*i/4
    parts.push(`<path class="grid" d="M${X} ${a}h${W}M${b} ${Y}v${H}"/><text x="${X-8}" y="${a+5}" text-anchor="end">${(ceil*(1-i/4)).toFixed(1)}</text>
      <text x="${b}" y="${Y+H+22}" text-anchor="middle">${(duration*i/4).toFixed(duration>=10?1:2)}</text>`)
  }
  parts.push(`<text x="3" y="9">${units[q]}</text><text x="${X+W}" y="235" text-anchor="end">초</text>`)
  for(const [i,track] of tracks.entries()){
    // The first samples are closer together so the fast approach to a
    // paper sheet's terminal speed remains visible even on a long time axis.
    let path=''
    for(let j=0;j<=360;j++){
      const t=track.duration*(j/360)**1.5
      path+=(j===0?'M':' L')+x(t).toFixed(2)+' '+y(amount(track,t,q,trial.setup.g)).toFixed(3)
    }
    const dash=trial.setup.air||tracks.length===1?'':` stroke-dasharray="8 ${(tracks.length-1)*8}" stroke-dashoffset="${-i*8}"`
    parts.push(`<path fill="none" stroke="${colours[i]}" d="${path}" stroke-width="3.35"${dash}/>
      <circle cx="${x(track.duration)}" cy="${y(amount(track,track.duration,q,trial.setup.g))}" fill="${colours[i]}" r="4.2"/>`)
  }
  parts.push(`<g id="probes"></g></svg>`)
  return {html:parts.join(''),unit:units[q],at(t:number){
    let lines=`<path d="M${x(t)} ${Y}v${H}" stroke="#233b36" stroke-width="1.35" stroke-dasharray="4 3"/>`
    const readings=tracks.map((track,i)=>{
      const v=amount(track,t,q,trial.setup.g)
      if(t<=track.duration)lines+=`<circle cx="${x(t)}" cy="${y(v)}" fill="${colours[i]}" stroke="white" stroke-width="2" r="5"/>`
      return t>track.duration?'착지':v.toFixed(2)+' '+units[q]
    })
    return {lines,readings}
  }}
}
