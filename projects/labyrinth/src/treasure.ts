// SPDX-License-Identifier: GPL-3.0-only
// What a blow does to the stores standing in the corridors, and what was in them.
// Positions, amounts and times live here. Shards and glints are drawn elsewhere.
import { length, offset, random, roomAt, type Kind, type Piece, type Point, type Pose, type Solid } from './maze.ts'
import { rayBox, straightAhead, type Aim, type Game } from './game.ts'

export const REACH=2.55, PICKUP=1.8, FLIGHT=.36, HATCH=.55
const stores:ReadonlySet<Kind>=new Set(['urn','jars','pithos','crate'])
export const breakable=(p:Piece)=>stores.has(p.kind)

export type Break={piece:Piece; time:number; dx:number; dz:number; id:number}
export type Coin=Point & {
  from:Point & {y:number}; born:number; air:number; value:number; id:number
  /** Hoard coins come to the finder from any distance. */
  free:boolean; taken:number
}
export type Chest=Pose & {piece:Piece; born:number; opened:number; gold:number}
export function newTreasure(seed:number) {
  return {
    luck:random(seed), smashed:new Map<Piece,Break>(), breaks:[] as Break[],
    coins:[] as Coin[], chests:[] as Chest[], gold:0, picked:0, dry:0, minted:0,
  }
}

export type Prize={piece:Piece;chest?:undefined}|{chest:Chest;piece?:undefined}
// The first store or chest under the pointer, unless masonry stands before it.
export function prizeAt(g:Game,ray:Aim=straightAhead(g)):Prize|null {
  const ix=1/(ray.dx||1e-9), iz=1/(ray.dz||1e-9)
  let range=REACH, found:Solid|undefined
  const rooms=[g.room,...g.plan.rooms[g.room].links]
  for(const id of rooms) for(const b of id<0?[]:g.nearby[id]) {
    const store=breakable(b.owner) || b.owner.kind==='chest', grow=store?.07:0
    const t=rayBox(ray,ix,iz,b,grow)
    if(t>=range) continue
    // Coming down on the open mouth of a jar counts as much as its side.
    const far=Math.min((b.x-ray.x)*ix+(b.hx+grow)*Math.abs(ix),(b.z-ray.z)*iz+(b.hz+grow)*Math.abs(iz))
    const low=ray.eye+Math.min(t*ray.slope,far*ray.slope)
    if(low>b.height+grow || ray.eye+Math.max(t*ray.slope,far*ray.slope)<0) continue
    range=t;found=b
  }
  const owner=found?.owner
  if(!owner) return null
  if(breakable(owner)) return {piece:owner}
  const chest=g.chests.find(c=>c.piece===owner)
  return chest && chest.opened<0 && g.time-chest.born>HATCH?{chest}:null
}

// Solids change only when something breaks, so walking and aiming read plain lists.
function rebuild(g:Game) {
  const gone=(b:Solid)=>!g.smashed.has(b.owner)
  const boxes=g.chests.map(chest=>{
    const side=chest.dir%2===1
    return {x:chest.x,z:chest.z,hx:side?.25:.36,hz:side?.36:.25,height:.56,owner:chest.piece}
  })
  g.solids=[...g.plan.solids.filter(gone),...boxes]
  g.nearby=g.plan.nearby.map((row,id)=>{
    const room=g.plan.rooms[id]
    const local=boxes.filter(b=>Math.abs(b.x-room.x)<3.5 && Math.abs(b.z-room.z)<(id===g.plan.entry?5:3.5))
    return local.length || row.some(b=>!gone(b)) ? [...row.filter(gone),...local] : row
  })
}

function spill(g:Game,at:Point,y:number,amount:number,pieces:number,toward:number,free=false) {
  const share=Math.floor(amount/pieces), more=amount-share*pieces
  for(let i=0;i<pieces;i++) {
    const angle=toward+(g.luck()-.5)*(free?2.1:3.4), dx=Math.sin(angle), dz=-Math.cos(angle)
    let d=.3+g.luck()*(free?.86:.79)
    for(const b of g.nearby[roomAt(g.plan,at)]) if(b.owner.kind!=='chest' && b.owner.kind!=='torch') d=Math.min(d,Math.max(.05,rayBox(at,1/(dx||1e-9),1/(dz||1e-9),b)-.09))
    g.coins.push({
      x:at.x+dx*d,z:at.z+dz*d,from:{x:at.x,z:at.z,y},born:g.time+(free?.22+i*.035:.02+g.luck()*.06),
      air:.46+g.luck()*.24,value:share+(i<more?1:0),id:g.minted++,free,taken:-1,
    })
  }
}

// An empty jar is the usual find. Each one without a chest makes the next a
// little more likely, so a long search is never fruitless.
export function strike(g:Game,ray?:Aim) {
  if(g.escaped) return ''
  const prize=prizeAt(g,ray)
  if(!prize) return ''
  let result:string
  if(prize.chest) {
    const {chest}=prize
    chest.opened=g.time
    spill(g,offset(chest,chest.dir,-.05),.34,chest.gold,20,Math.atan2(g.x-chest.x,chest.z-g.z),true)
    result='chest'
  } else {
    const {piece}=prize
    const d=Math.max(.01,length(piece,g)), hit={piece,time:g.time,dx:(piece.x-g.x)/d,dz:(piece.z-g.z)/d,id:g.breaks.length}
    g.smashed.set(piece,hit)
    g.breaks.push(hit)
    const roll=g.luck(), toward=Math.atan2(-hit.dx,hit.dz)
    if(roll<.035+.006*g.dry) {
      g.dry=0
      g.chests.push({
        x:piece.x,z:piece.z,dir:piece.dir,born:g.time,opened:-1,gold:40+Math.floor(g.luck()**2*111),
        piece:{...piece,kind:'chest'},
      })
      result='found'
    } else {
      g.dry++
      result=piece.kind==='crate'?'splinter':'smash'
    }
    rebuild(g)
    if(result!=='found' && roll>.52) {
      const n=roll>.965?14+Math.floor(g.luck()*9):2+Math.floor(g.luck()*(piece.kind==='pithos'?8:5))
      spill(g,piece,.3,n,Math.min(n,12),toward)
    }
  }
  g.actions++
  g.started=true
  g.lastAction=g.time
  g.lastSound=result
  return result
}

// Coins on the floor wait for someone to come by, then fly to the purse.
export function gather(g:Game) {
  if(!g.coins.length) return
  const left:Coin[]=[]
  for(const c of g.coins) {
    if(c.taken>=0) {
      if(g.time-c.taken>=FLIGHT) {g.gold+=c.value;g.picked++;continue}
    } else if(g.time>c.born+c.air+(c.free?.34:.18)) {
      const room=roomAt(g.plan,c)
      if(c.free || (length(g,c)<PICKUP && (room===g.room || g.plan.rooms[g.room].links.includes(room)))) c.taken=g.time
    }
    left.push(c)
  }
  g.coins=left
}
// Nothing already won is lost by stepping out into the daylight.
export function settle(g:Game) {
  for(const c of g.coins) if(c.taken>=0 || c.free) {g.gold+=c.value;g.picked++}
  g.coins=g.coins.filter(c=>c.taken<0 && !c.free)
}
