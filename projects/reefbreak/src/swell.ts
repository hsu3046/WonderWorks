// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { breaker, flurry } from './breaker.ts'
import { train } from './sets.ts'

// Metres, seconds. X is shoreward, s is distance down the line (world -Z).
export const clamp = (x: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, x))
export const mix = (a: number, b: number, u: number) => a + (b - a) * u
export function smooth(a: number, b: number, x: number) {
  const u = clamp((x - a) / (b - a))
  return u * u * (3 - 2 * u)
}
export const tau = Math.PI * 2
export const defaultBeach=1

export const breaks = [
  { name: 'Waikīkī', label: '와이키키', type: '완만한 너울', height: 2.2, width: 2.9, curl: .12, pace: 7.9, peel: 4.1, goal: 2500 },
  { name: 'Sunset Beach', label: '선셋 비치', type: '롱 배럴', height: 4.1, width: 2.08, curl: .976, pace: 9.6, peel: 5.6, goal: 4800 },
  { name: 'Pipeline', label: '파이프라인', type: '튜브 라이딩', height: 5.6, width: 1.44, curl: 1, pace: 11.2, peel: 6.4, goal: 8500 },
  { name: 'Waimea Bay', label: '와이메아 베이', type: '괴물 파도', height: 10.8, width: 1.31, curl: .92, pace: 15.2, peel: 8.2, goal: 12000 },
] as const
export type Break = typeof breaks[number]&{readonly seed?:number}
export interface Section {
  s: number
  time: number
  base: number
  height: number
  width: number
  curl: number
  impact: number
  white: number
  swell: number
  chop: number
  shape: number
  rack: number
  cross: number
  lift: number
  innerX: number
  innerHeight: number
  run: number
  set: number
  peakId: number
  bend: number
  throw: number
  steep: number
  crest: ReturnType<typeof breaker>
}

// A packet has a moving peak, two tapered shoulders and an interval of open
// sea before the next set. The crest advances shoreward as its peak passes.
// The direction of the secondary swell is independent of the breaking peak.
export function sectionAt(spot: Break, s: number, time: number): Section {
  const seed=spot.seed??0
  const wind=(seed&65535)*.078125
  const tide=(seed>>>16)*.00009587
  const travel=s-spot.peel*(.88+.079*Math.sin(tide))*time
  const scale=spot.height, big=scale>9, sunset=spot.name==='Sunset Beach'
  const ledge=Math.sin(.058*s+.48*time+tide)
  const short=Math.sin(s*.183-1.38*time+wind)
  // A new tide has its own dominant wavelength. Put the takeoff on
  // either shoulder so two different rides need not crest together.
  const arrival=(Math.imul(seed,0x9e3779b1)>>>0)/4294967296
  // Start just up the line from the first pitching section at Sunset.
  // Keep the other reefs' random left/right takeoffs.
  const offset=sunset?.251+.049*arrival:arrival<.74?arrival*.318:(arrival-1)*.611
  const period=(big?84:scale>5?63:sunset?59:53)*(1+.163*Math.sin(wind*.248+tide))
  const station=travel/period-offset+.032*Math.sin(.036*s+.35*time+tide)
    +.012*Math.sin(.091*s-1.14*time+wind)
  const packet=train(seed,station,sunset)
  const {phase,set,twin,steep}=packet
  const height=scale*mix(packet.flat,packet.mass,set)*(1+.092*ledge+.042*short+
    (big?.071*Math.sin(.072*s-1.75*time+tide):.056*Math.cos(.061*s-1.57*time+tide)))
  // Let the shoulders steepen over a long fetch before any sheet can
  // overturn. One shared phase controls the run-up, throw and collapse.
  const steepening=smooth(.121,.945,set+.036*short)
  const maturity=mix(.48,1,smooth(2.38,4.12,height))
  const section=clamp(steepening*packet.breadth*maturity)
  const curl=spot.curl*section
  // A long point-break shoulder retains a round crown. Only a pitching
  // reef break is steep enough for the front to turn vertical.
  const shape=smooth(.48,.94,spot.curl)*section
  const nominal=spot.width*scale
  const target=nominal*(1.19+set*(packet.width-1.225)+.055*short)
  const width=.5*(height*.96+target+Math.sqrt((height*.96-target)**2+.84))
  // The long reef limits shoreward motion. At Fever speed a full
  // cross-swell could otherwise carry the crest right through the board
  // before the fin responds and fling it up into the next pitched lip.
  const base=nominal*(sunset?.614:1)*(-(.318+packet.drift*.119)*Math.sin(phase)+.083*Math.sin(.112*s-1.58*time+wind)
    +.102*ledge+.069*Math.sin(.073*travel+.22*time+tide)+.166*twin)
  // Start after the face itself has a forward tangent at its crown.
  const throwing=smooth(.5,.994,shape)
  const white=smooth(.382,.966,set)*(.48+.52*spot.curl)
  const impact=smooth(.481,.983,Math.cos(phase+packet.breakAt))*smooth(.42,.86,curl)
  // A crossing swell can pitch a short section ahead of the main peak.
  // The two fronts pass at different speeds, leaving windows in the tube.
  const wedge=phase-.92*packet.breakAt+.14*Math.sin(.149*s-.73*time+wind)-.066*ledge
  const crossing=smooth(.908,.997,Math.cos(wedge))*smooth(.44,.88,curl)
  const crest=breaker(s+wind,time,white,throwing,curl,impact+(1-impact)*.67*crossing,packet)
  if(crest.bulk)crest.bulk*=Math.min(1,6.1/height)*(.53+.47*throwing)
  const bend=shape*(peakOffset+(packet.shelf+crest.tuck*throwing)*height/width)
  if(throwing>.35&&crest.angle>1.35){
    // The inward roll meets the rising face earlier on a short shoulder.
    // Reserve the entire end cap plus a small cushion for the two meshes.
    // Below this clearance the returning flow is broken water, not a solid
    // continuation of the lip. The trough offset cancels on a vertical ray.
    const {angle,reach,rim,drop,root}=crest
    const u=bend-peakOffset+(reach*Math.sin(angle)-.5*rim)*height/width
    const bed=u>0?face(u,shape,steep):join-1.38*u
    const clearance=mix(.032,1.26/height,smooth(.38,.86,throwing))
    const room=Math.max(.19*throwing,.5*(1+root-rim)-bed-clearance)
    const compression=clamp(.5+(drop-room)/.115)
    const excess=drop-room<.0575?.0575*compression*compression:drop-room
    crest.drop-=excess
    crest.depth*=crest.drop/drop
  }
  if(throwing>0){
    // A shallow ellipse has its tightest bend at the outer turn. Limit
    // the thickness over the *whole* roll to prevent a loop in the inner
    // contour when a long throw meets a rising shoulder.
    const {reach,depth}=crest
    const limit=1.47*Math.min(depth*depth/reach,reach*reach/depth)
    crest.root=1-Math.min(1-crest.root,limit)
    crest.rim=Math.min(crest.rim,limit)
  }
  return {
    s,time,base,width,height,curl,set,peakId:packet.peakId,shape,white,impact,crest,
    bend,steep,
    throw:throwing,
    // Oblique deep-water gravity waves. Each band has its own phase speed.
    // A second reef refracts the swell into a smaller, diagonal line.
    // Its peaks travel separately from the outer barrels.
    innerX:16.4+2.17*Math.sin(.096*s-.89*time+tide)+.83*ledge,
    innerHeight:(1.18+.047*scale)*(.64+.31*Math.cos(.143*s-.81*time+wind)+.17*short),
    rack:-s*.055-1.167*time+tide,
    cross:s*.213-1.857*time+.374+wind,
    lift:(.253+.052*scale)*(1-.52*shape),
    run:.082+.19*smooth(-.75,1,short),
    swell:.121*Math.sin(.084*s+time*.94+tide)+.053*Math.cos(.31*s-1.59*time+wind),
    chop:.006*Math.sin(s*.86-2.45*time),
  }
}

// Use the very same travelling water for the ocean, fins and camera. The
// short harmonics steepen the crest and flatten out the back of each swell.
function underlying(w:Section,x:number) {
  const p=w.rack+x*.127
  const q=w.cross+x*.281
  const fade=smooth(30,12,x)
  const deep=w.lift*(Math.sin(p)-.112*Math.cos(2*p))+
    (.103+.46*w.run)*Math.sin(q)+w.swell
  const inner=x>10&&x<25
    ? w.innerHeight*smooth(10,13,x)*smooth(25,21,x)*Math.exp(-.155*(x-w.innerX)**2)
    : 0
  return inner+fade*deep+w.chop+.012*Math.sin(x*.914+w.s*.558-w.time*2.94)
    +.042*Math.sin(.473*x-.159*w.s-2.16*w.time)
}
export const join=.58
export const power=2.38
// In material coordinates, the front rises monotonically from the toe to
// the crest. A quadratic shear advances the upper water faster than the
// foot. Its inverse gives the board the exact same height as the mesh.
export const peakOffset=-2*Math.log(join)/power
const concentration=power/(2*peakOffset)
const gaussian=(delta:number)=>Math.exp(-concentration*delta*delta)
const crown=(w:Section)=>w.bend-peakOffset
// Water piled up behind a breaking crown has a long, convex back. The
// breadth grows along with the forward shear so the two faces never cross.
const back=(w:Section,delta:number)=>gaussian(delta/(1+.535*w.shape))
const toe=(w:Section,t:number)=>t*(w.bend*t-peakOffset)
function rise(w:Section,t:number){
  const free=gaussian(peakOffset*(1-t))
  return free+(w.crest.root-1)*t*t*(3-2*t)
}
function level(w:Section,x:number,u:number,amplitude:number) {
  const trough=.067*smooth(1.52,.49,u)*smooth(-2.22,-.84,u)
  // Apply the same monotone height map on both sides of the sheet.
  // Below the shoulder the fins still ride the unperturbed wave face.
  const variation=amplitude>join?w.crest.bulk*smooth(join,1,amplitude):0
  return w.height*(amplitude+variation-trough)+underlying(w,x)
}
// Alter the concavity of the face without changing height or slope where
// the board crosses into the folded mesh.
function face(u:number,shape:number,steep:number){
  const arc=u+steep*u*u*Math.max(0,1-u)
  return mix(gaussian(arc+peakOffset),join*Math.max(0,1-arc)**power,shape)
}
export function surface(w:Section,x:number) {
  const u=(x-w.base)/w.width
  let amplitude:number
  if(u>=0) {
    amplitude=face(u,w.shape,w.steep)
  } else if(w.bend>0){
    const disc=peakOffset*peakOffset+4*w.bend*u
    const t=disc<0?2:-2*u/(peakOffset+Math.sqrt(disc))
    amplitude=t<=1?rise(w,t):back(w,u-crown(w))
  }else amplitude=gaussian(u+peakOffset)
  return level(w,x,u,amplitude)
}
export function heightAt(spot: Break, x: number, s: number, time: number) {
  return surface(sectionAt(spot, s, time), x)
}

export interface Fold { x: number; y: number; edge: number; sheet: number }

// Reserve one grid line for the exact vertical tangent. Missing that
// turning point would send a vertical ray to the other side of the wave.
export const foldSegments=100
export function foldCoordinate(w:Section,column:number) {
  if(column>=56)return 4+(column-56)/(foldSegments-56)
  if(column>=28)return 1+3*(column-28)/28
  const turn=w.bend>peakOffset*.5?peakOffset/(2*w.bend):1
  return column<=20?turn*column/20:mix(turn,1,(column-20)/8)
}

// The solver keeps the envelope of the whole tumbling mass (including
// air and spray). Only a small fraction is still connected liquid at its
// leading edge. Spend the display mesh on that stretched film instead.
export function filmCoordinate(w:Section,column:number){
  if(column<=28||column>=56)return foldCoordinate(w,column)
  if(column===42)return 2.5
  return column<42?1+(column-28)/13:4-(56-column)/13
}

export function filmAt(w:Section){
  if(!w.throw)return undefined
  const {s,time:t,crest:c}=w
  // Crosswind shears the smaller ripples away from a travelling shoulder.
  // Keep their length scale in metres even on the biggest sets.
  const billow=flurry((s-.92*t)*1.13+.34*c.surge,1.43*t+41.19)
  const ripple=flurry((s-1.31*t)*3.36+.29*billow,t*2.67+8.36)
  const air=clamp(.28+.27*c.vent+.32*c.breakup+.14*c.gust+.34*billow+.18*ripple)
  const width=w.throw*(.014+.041*(1-air)+.009*(1+ripple))/w.height
  const retreat=(.025+.133*air+.025*ripple)*Math.min(1,5.2/w.height)
  // An almost horizontal throw can have a very tight turn. A normal
  // offset beyond its local radius of curvature would invert a triangle.
  // The rim occupies at most .17 of that radius, leaving .58 for motion.
  const room=.58*Math.min(c.depth*c.depth/c.reach,c.reach*c.reach/c.depth)
  const flutter=clamp((.079*billow+.048*ripple)*w.throw/Math.max(3.8,w.height),-room,room)
  return {air,retreat,flutter,rim:Math.min(.23*c.rim,width)}
}
export type Film=ReturnType<typeof filmAt>

// Trace both faces around a rolling centreline. Its tangent passes through
// vertical and comes back underneath the crest. The cap rotates with the
// flow, including the part hidden behind an already overturned lip.
export function fold(w:Section,v:number,p:Fold,film?:Film) {
  const h=w.height, amount=w.throw
  const peak=crown(w)
  let u:number, amplitude:number
  if(v<1){
    u=toe(w,v)
    amplitude=rise(w,v)
  }else if(v>=4){
    const t=v-4
    u=peak-(.606*t+.844*t*t+1.48*t**11)
    amplitude=back(w,u-peak)
  }else if(amount===0){
    u=peak
    amplitude=1
  }else{
    const {reach,depth,rim,root,angle}=w.crest
    const progress=Math.min(1,v-1,4-v)
    const u2=progress*progress
    const theta=progress*angle*(film?1-film.retreat*u2:1)
    const sn=Math.sin(theta),cs=Math.cos(theta)
    const tx=reach*cs,ty=-depth*sn
    const tangent=Math.sqrt(tx*tx+ty*ty)
    const blend=u2*(3-2*progress)
    const radius=.5*mix(1-root,film?.rim??rim,blend)
    const scale=radius/tangent
    const cap=(v-2)*Math.PI
    const normal=v<=2?1:v>=3?-1:Math.cos(cap)
    const forward=v<=2||v>=3?0:Math.sin(cap)
    const offset=film?film.flutter*blend/tangent:0
    const dx=reach*sn+scale*(normal*ty+forward*tx)+offset*ty
    amplitude=.5*(1+root)-depth*(1-cs)+scale*(forward*ty-normal*tx)-offset*tx
    u=peak+dx*h/w.width
  }
  p.x=w.base+u*w.width
  p.y=level(w,p.x,u,amplitude)
  const torn=.27+.21*w.crest.vent+.23*w.crest.spill+.62*w.crest.breakup
  p.edge=amount*torn*smooth(.94,2.18,v)*smooth(4.1,2.83,v)+.14*w.white*smooth(.79,1,v)*smooth(4.16,4,v)
  p.sheet=v
  return p
}

// An overturned section can give four intersections with the same ray.
// Include both directions of the nose, but never trace down the far back.
const trace = {x:0,y:0,edge:0,sheet:0}
export function ceiling(w: Section, x: number, reach = .2) {
  if(w.bend<peakOffset*.5||x>w.base+1.18*w.height+reach)return Infinity
  const turn=peakOffset/(2*w.bend)
  const start=fold(w,turn,trace)
  if(x<start.x-.002)return Infinity
  let a=start.x,b=start.y,lowest=Infinity
  for(let i=21;i<=56;i++){
    const p=fold(w,foldCoordinate(w,i),trace)
    if(Math.abs(p.x-a)>.00001){
      const f=clamp((x-a)/(p.x-a))
      const side=Math.max(0,Math.abs(x-mix(a,p.x,f))-reach)
      if(side<1.86)lowest=Math.min(lowest,mix(b,p.y,f)+side*side*3.6)
    }
    a=p.x; b=p.y
  }
  return lowest
}

// Solid water above the board exists only between the lower and upper
// branch of the curling sheet. A rider clearing the crown from the back
// should pass above it, even at the same X as a surfer in the barrel.
export function insideLip(w:Section,x:number,y:number) {
  if(w.bend<=peakOffset*.5||w.throw<.001)return false
  const u=(x-w.base)/w.width
  if(u<toe(w,peakOffset/(2*w.bend))||u>crown(w)+(w.crest.reach+.5*Math.max(w.crest.rim,1-w.crest.root))*w.height/w.width)return false
  const relative=(y-level(w,x,u,0))/w.height
  if(relative>1+w.crest.bulk||relative<.08)return false
  // Follow the overhang from the turning point up to the back. Counting
  // crossings above the chest distinguishes water from an open tube.
  const start=fold(w,foldCoordinate(w,20),trace)
  let a=start.x,b=start.y
  let inside=false
  for(let i=21;i<=foldSegments;i++){
    const p=fold(w,foldCoordinate(w,i),trace)
    if((a>x)!==(p.x>x)&&y<mix(b,p.y,(x-a)/(p.x-a)))inside=!inside
    if(i>=56&&p.x<x)break
    a=p.x;b=p.y
  }
  return inside
}
