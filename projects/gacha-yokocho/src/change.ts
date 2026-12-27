// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Metres. The front of the closed steel door is z = 0. The visitor is at +z.
// Sources for measured sizes, and the inferred clearances, are in DISPLAY.md.
export const changer={
  width:.34,depth:.37,height:1.37,base:.02,footprint:[.46,.43],
  distance:.74,rise:.12,span:.79,
  inlet:{y:1.11,z:.022,gap:.084,width:.127,height:.058},
  cup:{floor:.875,back:.008,front:.086,radius:.077},
  held:{x:.012,y:.975,z:.286}
} as const
export const cash={length:.15,width:.076,paper:.0001,radius:.0113,metal:.0017} as const
export const feed={seat:.711,draw:.775,gone:1.154,release:1.235,interval:.062,end:2.297} as const
const {inlet,held,cup}=changer
function ramp(v:number,a:number,b:number){
  const t=Math.min(1,Math.max(0,(v-a)/(b-a)))
  return t*t*(3-2*t)
}

// A bend parameterized by arc length. Each cross-section remains 76 mm wide.
// The short leading edge stays horizontal inside the bill validator while
// the unsupported paper curves down outside the rollers.
export function paperPose(t:number){
  const align=ramp(t,.18,feed.seat),twist=ramp(t,.053,.626)
  const roll=-.063+(Math.PI/2+.063)*twist
  const pitch=.253+(Math.PI/2-.253)*align
  const cr=Math.cos(roll),sr=Math.sin(roll),cp=Math.cos(pitch),sp=Math.sin(pitch)
  const lift=Math.sin(Math.PI*align)
  const x=(held.x+cr*cash.length/2)*(1-align)
  const y=(held.y+sr*cp*cash.length/2)*(1-align)+inlet.y*align+.038*lift
  const z=(held.z-sr*sp*cash.length/2)*(1-align)+inlet.z*align
  const radius=1/(.94+6.61*align)
  const entered=(cash.length+.002)*ramp(t,feed.draw,feed.gone)
  return (u:number,v:number,side:number)=>{
    const d=cash.length*(1-u)-entered
    const angle=Math.max(0,d-.007)/radius
    const thickness=side*cash.paper/2
    const reach=Math.min(.007,d)+(radius+thickness)*Math.sin(angle)
    const dip=radius-(radius+thickness)*Math.cos(angle)
    const across=(v-.5)*cash.width
    const run=across*cr-reach*sr
    return {x:x-reach*cr-across*sr,y:y+cp*run-sp*dip,z:z-sp*run-cp*dip}
  }
}

// Offsets in millimetres on two levels of the same shallow tray. A second
// coin cannot float above the cup without a supporting coin at the first level.
const payout=[
  [-22,56,0],[31,31,0],[-47,33,0],[6,46,0],[46,56,0],
  [-17,30,0],[23,61,0],[-50,59,0],[9,30,1],[-36,47,1]
]
export function payoutCoin(i:number,t:number){
  const age=t-feed.release-i*feed.interval
  if(age<0)return null
  const [x,z,level]=payout[i]
  const fall=.083,impact=Math.sqrt(2*fall/9.81),after=Math.max(0,age-impact)
  const fly=Math.min(1,age/impact)
  const r=ramp(age,0,impact+.064),wobble=1-ramp(after,0,.144)
  const tilt=(1-fly)*(1.02+.36*Math.sin(i*4))+.28*Math.sin(after*59)*wobble
  const bounce=Math.max(0,.46*after-4.905*after*after)
  const hub=Math.abs(Math.sin(tilt))*cash.radius+Math.abs(Math.cos(tilt))*cash.metal/2
  return {
    x:x*(.42+.58*r)/1000,
    y:cup.floor+level*cash.metal+fall*(1-fly*fly)+bounce+hub,
    z:.021+(z/1000-.021)*r,
    tilt,spin:i*2.379+fly*2.42+wobble*.62
  }
}
