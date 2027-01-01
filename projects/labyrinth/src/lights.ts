// SPDX-License-Identifier: GPL-3.0-only
import { DataTexture, LinearFilter, RepeatWrapping, Vector3, type Sphere } from 'three'
import { CELL, offset, type Plan, type Point, type Solid } from './maze.ts'
import { floorLighting, footing, encode } from './paving'
import { mineral } from './minerals'
import { rayBox, type Game } from './game.ts'

export type Lamp = Point & { y: number; fire: number; gem: number; id: number; power: number; room: number }
export const RANGE = 7.4, SAMPLES = 512

// One radial depth profile per fixed source. Store the distance to a high wall
// separately from a low obstacle, so light can travel over pots and braziers.
function depth(b: Solid[], p: Point, data: Uint8Array, row: number) {
  for (let i = 0; i < SAMPLES; i++) {
    const angle = (i + .5) * Math.PI * 2 / SAMPLES
    const ix = 1 / Math.cos(angle), iz = 1 / Math.sin(angle)
    let far = RANGE, near = RANGE, top = 0
    for (const s of b) {
      const d = rayBox(p,ix,iz,s)
      if (s.height > 2.6) far = Math.min(far,d)
      else if (d < near) { near = d; top = s.height }
    }
    const k = 4 * (i + SAMPLES * row)
    data[k] = Math.round(far / RANGE * 255)
    data[k + 1] = Math.round(near / RANGE * 255)
    data[k + 2] = Math.round(top * 100)
  }
  // Integrate the soft edge of low silhouettes across the width of a flame.
  const start = 4*SAMPLES*row
  const copy = data.slice(start,start+4*SAMPLES)
  for(let i=0;i<SAMPLES;i++) {
    let fill = 0, sum = 0, min = 255, height = 0
    for (let j=-8;j<=8;j++) {
      const k = ((i+j+SAMPLES)%SAMPLES)*4, w = 9-Math.abs(j)
      sum += w
      if(copy[k+2]) {
        fill += w
        min = Math.min(min,copy[k+1])
        height = Math.max(height,copy[k+2])
      }
    }
    data[start+4*i+1] = min
    data[start+4*i+2] = height
    data[start+4*i+3] = 255*fill/sum
  }
}

export function lighting(plan: Plan) {
  const lamps: Lamp[] = []
  function place(room: number, p: Point, y: number, power: number, fire = 0, gem = 0) {
    lamps.push({room, x:p.x, z:p.z, y, power, fire, gem, id: lamps.length + 1})
  }
  for (const p of plan.pieces) {
    const {dir, room, kind} = p
    const gem = mineral(p)
    if (kind === 'torch') place(room,offset(p,dir,-.54),2.038,gem===1 ? -4.12:4.38,.9,gem)
    if (kind === 'vein') place(room,p,.288,-1.375,.56,1)
    if (kind === 'brazier') place(room,p,1.227,gem===1 ? -3.5:5.9,1.18,gem)
    if (kind === 'well') place(room,{x:p.x+.144,z:p.z+.041},3.97,-15.2)
    if (kind === 'exit') place(room,offset(p,dir,.56),2.35,-1.8)
  }
  // Reflected firelight on the carved vault. A little cold light from the entry grille.
  place(plan.entry,{x:-.48,z:2.95},3.52,.92)
  place(plan.entry,{x:.59,z:6.55},3.88,-3.2)
  const shadow = new Uint8Array(SAMPLES * 4 * (lamps.length+1))
  // The collision boundary includes the capitals and their overhang. Direct
  // light should reach the recessed panels above them, at the wall depth.
  const silhouette=(s:Solid)=>{
    const {dir,kind}=s.owner
    if(!['arch','entrance','exit'].includes(kind)) return s
    return dir%2 ? {...s,hx:Math.min(s.hx,.34)} : {...s,hz:Math.min(s.hz,.34)}
  }
  const casters=plan.solids.map(silhouette)
  function cast(l:Lamp, casters:Solid[]) {
    const close = casters.filter(s =>
      Math.abs(s.x-l.x) < RANGE+s.hx && Math.abs(s.z-l.z) < RANGE+s.hz &&
      (Math.abs(s.x-l.x) > s.hx || Math.abs(s.z-l.z) > s.hz))
    depth(close,l,shadow,l.id)
  }
  for (const l of lamps) cast(l,casters)
  const map = new DataTexture(shadow,SAMPLES,lamps.length+1)
  map.magFilter = map.minFilter = LinearFilter
  map.wrapS = RepeatWrapping
  map.needsUpdate = true
  // Four local lights are carried by each instance. The integer in w points
  // to the shadow row, the fractional part packs intensity and the sign selects hue.
  const pos = new Vector3()
  function nearest(bounds: Sphere) {
    const rank = lamps.map(l => {
      const len = bounds.center.distanceTo(pos.set(l.x, l.y, l.z))
      const sensitivity = Math.min(bounds.radius, CELL*.52)
      return {l, score: (len-sensitivity*.15) / Math.pow(Math.abs(l.power),.15), len}
    }).filter(x => x.len <= RANGE + bounds.radius)
    rank.sort((a,b) => a.score - b.score)
    const values = new Float32Array(16)
    for (let i = 0; i < Math.min(rank.length,4); i++) {
      const l = rank[i].l
      values.set(encode(l),i*4)
    }
    return values
  }
  const foot=footing(plan), lifted=new Set<Solid>()
  // A broken jar stops casting its shadow and no longer darkens the floor.
  function clear(g:Game) {
    const standing=g.solids.filter(s=>s.owner.kind!=='chest')
    for(const s of plan.solids) {
      if(!g.smashed.has(s.owner) || lifted.has(s)) continue
      lifted.add(s)
      foot.clear(s,standing)
      const near=standing.filter(b=>Math.abs(b.x-s.x)<RANGE*2+3 && Math.abs(b.z-s.z)<RANGE*2+3).map(silhouette)
      for(const l of lamps) if(Math.hypot(l.x-s.x,l.z-s.z)<RANGE) cast(l,near)
      map.needsUpdate=true
    }
  }
  return { lamps, map, nearest, clear, foot, floor:floorLighting(plan,lamps,shadow,SAMPLES,RANGE) }
}
