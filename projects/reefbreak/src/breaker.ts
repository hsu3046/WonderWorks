// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import type { Packet } from './sets.ts'
// Wind and crossing swell transport energy at different velocities. A point
// on the crest gets the same history no matter where the camera is looking.
function random(x:number,t:number) {
  let n=Math.imul(x,0x235578a7)^Math.imul(t,0x517ad3d9)
  n=Math.imul(n^(n>>>16),0x7feb352d)
  n=Math.imul(n^(n>>>15),0x846ca68b)
  return ((n^(n>>>16))>>>0)/2147483648-1
}
const ease=(x:number)=>x*x*(3-2*x)
export function flurry(s:number,t:number){
  const i=Math.floor(s),j=Math.floor(t)
  const u=ease(s-i),v=ease(t-j)
  const a=random(i,j),b=random(i+1,j),c=random(i,j+1),d=random(i+1,j+1)
  return (a+(b-a)*u)*(1-v)+(c+(d-c)*u)*v
}
const cap=(q:number)=>Math.min(1,Math.max(0,q))
const calm={surge:0,tip:0,bulk:0,drop:0,reach:0,rim:0,root:1,spill:0,vent:0,tuck:0,gust:0,
  angle:0,depth:0,breakup:0}
export function breaker(s:number,t:number,white:number,throwing:number,curl:number,impact:number,packet:Packet) {
  if(white<=0&&throwing<=0)return calm
  // A lump of swell arrives first. A faster small line of chop riding on
  // that lump then either stretches the lip or causes it to shed early.
  const current=s-1.36*t
  const push=flurry(.247*current-.38*t+15.37,.57*t+.28)
  const slide=flurry(.514*current+.097*t+.38*push,1.11*t+8.53)
  const surge=.74*push+.46*slide
  const detail=flurry(current*1.123+.49*t+25.83+push*.317,1.57*t+2.73)
  const tip=detail*.83+slide*.36
  const gust=ease(cap(.41+.75*tip+.39*push))
  const bulk=(.136*surge+.053*detail)*(.47*white+.56*Math.sqrt(white)+.17*throwing)
  if(throwing===0)return {...calm,bulk,surge,tip,gust}
  const cross=flurry(current*.91-.51*t+.324*slide,1.82*t+17.13)
  const fine=flurry(current*2.22+1.97*t+.61*cross,2.34*t+18.67)
  const lane=.55*slide+.76*cross+.17*fine
  const vent=ease(cap(.41+.785*lane-.27*push))
  const tuck=.063*surge+.02*tip
  // A second, oblique peak catches the moving crest in patches. A long
  // ridge builds, pitches, rolls under, then sheds a *local* pocket of air.
  // The large scale drives the bend. Short chop shreds only the last roll.
  const peel=flurry(.155*s-.577*t+.24*push, .43*t+9.43)
  const spill=cap(.252+.455*impact+.57*peel+.43*slide+.36*push+.187*cross+packet.bias)
  // As a pocket closes the tip accelerates *past* the vertical. Its
  // neighbouring shoulder can remain a glassy, almost horizontal shelf.
  const roll=.914+1.63*spill+.329*ease(cap((spill-.31)/.55))
  const angle=Math.min(2.948,roll+.083*tip+.063*cross+.047*fine)*(.74+.26*throwing)
  const breakup=ease(cap((angle-1.84)*1.27+.39*lane+.17*fine+.32*impact-.17))
  const reach=(.459+.072*curl+.078*surge+.038*tip+.029*cross-.047*vent)*throwing*packet.reach
  const depth=(.321+.029*surge+.024*tip+.017*cross+.022*breakup)*throwing*packet.depth
  const drop=depth*(1-Math.cos(angle))
  const rim=(.088+.022*surge-.033*vent+.022*fine+.043*breakup)*throwing*packet.lip
  const root=1-(.117+.025*surge+.017*slide)*throwing*packet.lip
  return {surge,tip,bulk,drop,reach,rim,root,spill,vent,tuck,gust,angle,depth,breakup}
}
