// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Randomness is addressed by breaker number. Reconstructing an earlier
// position for a splash or a future one for a jump cannot consume a draw.
function noise(seed:number,id:number,channel:number){
  let a=seed^Math.imul(id,0x7f4a7c15)^Math.imul(channel,0x6c8e9cf5)
  a=Math.imul(a^(a>>>16),0x21f0aaad)
  a=Math.imul(a^(a>>>15),0x735a2d97)
  return ((a^(a>>>15))>>>0)/4294967296
}
const smooth=(x:number)=>x*x*(3-2*x)
const cap=(n:number)=>Math.min(1,Math.max(0,n))
function slotAt(seed:number,id:number){
  const group=Math.floor(id/3)
  const order=Math.floor(noise(seed,group,21)*6)
  return ((id-3*group)*(order<3?1:2)+order)%3
}
function openRamp(seed:number,id:number,slot:number){
  return id!==0&&(slot===0||slot===1&&noise(seed,id,20)<=.18)
}
function knot(seed:number,id:number,sunset:boolean){
  const pick=(n:number)=>noise(seed,id,n)
  const slot=slotAt(seed,id)
  // Adjacent groups may otherwise leave four open ramps in a row.
  // Only the first of consecutive small swells rolls across Sunset's
  // outside reef. Look back by address so seeking stays deterministic.
  const outside=sunset&&(!openRamp(seed,id,slot)||openRamp(seed,id-1,slotAt(seed,id-1)))
  const mass=sunset?(outside?1.48+.654*pick(2):.63+.449*pick(2))
    :id===0?.88+.516*pick(2)+.205*Math.sin(2*Math.PI*pick(0))
    :[.54,.845,1.19][slot]+pick(2)*.296
  const kind=pick(3)
  const shoulder=id===0?kind<.193:slot!==2&&kind<.34
  // Shuffle a full set of four envelopes, independently of peak height.
  // Keep the takeoff neutral, then alternate long walls, wedges, twin
  // crests and asymmetric shoulders without consuming a random stream.
  const block=Math.floor((id-1)/4)
  const order=Math.floor(noise(seed,block,22)*8)
  const profile=id===0?-1:((id-1)*(order<4?1:3)+order)&3
  const echo=profile===2?.88+.1*pick(12):(kind>.72?.69:.03)+.22*pick(12)
  const tube=kind>.24&&kind<.54
  return {
    seed,id,sunset,at:id+(id===0?0:.298*(pick(1)-.5)),
    span:profile===0?.82:profile===1?-.72:profile===2?-.32:0,
    skew:profile===3?(pick(23)<.5?-.8:.8):0,
    mass,flat:.112+.14*pick(4),
    // A short wedge, long hollow shoulder, double peak or rolling wall.
    width:sunset?(outside?.798+.223*pick(5):1.15+.448*pick(5)):(shoulder?1.28:tube?.869:.798)+.284*pick(5),
    rate:outside?.812+.162*pick(6):.823+pick(6)*.345,
    breadth:sunset?(outside?1.079+.169*pick(7):.295+.275*pick(7)):shoulder?.304+.311*pick(7):.942+.157*pick(7),
    reach:outside?1.11+.173*pick(8):(tube?1.03:.81)+.238*pick(8),
    depth:outside?.862+.124*pick(9):(tube?.842:.93)+.181*pick(9),
    lip:.693+.598*pick(10),
    bias:(pick(11)-.5)*.47,
    echo:echo*(outside?.69:1),
    double:(pick(13)>.5?1:-1)*(1.86+.41*pick(14)),
    steep:pick(15)*1.51-.71,
    breakAt:.59+.83*pick(16),
    turn:pick(17)>.68?-1:1,
    drift:pick(18)-.5,
    shelf:outside?.105+.101*pick(19):.174+.17*pick(19),
  }
}
type Knot=ReturnType<typeof knot>
const cache: (Knot|undefined)[]=new Array(64)
function wave(seed:number,id:number,sunset:boolean) {
  const slot=id&63, k=cache[slot]
  if(k?.id===id&&k.seed===seed&&k.sunset===sunset)return k
  return cache[slot]=knot(seed,id,sunset)
}

export function train(seed:number,travel:number,sunset=false){
  let id=Math.floor(travel)
  let left=wave(seed,id,sunset)
  if(left.at>travel)left=wave(seed,--id,sunset)
  let right=wave(seed,id+1,sunset)
  if(right.at<travel){left=right;right=wave(seed,id+2,sunset)}
  const span=right.at-left.at, u=(travel-left.at)/span
  // Endpoint slopes belong to the knots, not the interval. This gives
  // the two halves of a peak the same orbital speed even at uneven spacing.
  const a=span*left.rate-1, b=span*right.rate-1
  const phase=(u+u*(1-u)*((1-u)*a-u*b))*Math.PI*2
  const blend=smooth(cap((u-.163)/.674))
  const prev=1-blend
  const echo=(k:Knot)=>k.echo*smooth(cap((Math.cos(phase-k.double)-.48)/.52))
  const twin=prev*echo(left)+blend*echo(right)
  const peak=Math.cos(phase)
  const body=.224*(1+peak)+.552*smooth(cap((peak+.85)/1.71))
  // Modulate only the flanks. Both height and derivative still meet
  // at the common crest and trough, even between unlike neighbours.
  const spanBias=prev*left.span+blend*right.span
  const skew=prev*left.skew+blend*right.skew
  const envelope=body+(sunset?.72:1)*body*(1-body)*(spanBias+skew*Math.sin(phase))
  const set=envelope+(1-envelope)*twin
  return {
    // Both shoulders of a peak share the same identity, including when
    // the train crosses the boundary between two interpolation spans.
    peakId:phase<Math.PI?left.id:right.id,phase,set,twin,
    breakAt:prev*left.turn*left.breakAt+blend*right.turn*right.breakAt,
    mass:prev*left.mass+blend*right.mass,flat:prev*left.flat+blend*right.flat,
    width:prev*left.width+blend*right.width, breadth:prev*left.breadth+blend*right.breadth,
    reach:prev*left.reach+blend*right.reach,depth:prev*left.depth+blend*right.depth,
    lip:prev*left.lip+blend*right.lip,bias:prev*left.bias+blend*right.bias,
    steep:prev*left.steep+blend*right.steep,drift:prev*left.drift+blend*right.drift,
    shelf:prev*left.shelf+blend*right.shelf,
  }
}
export type Packet=ReturnType<typeof train>
