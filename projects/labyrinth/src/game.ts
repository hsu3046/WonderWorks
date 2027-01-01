// SPDX-License-Identifier: GPL-3.0-only
import { EYE, DX, DZ, LANDING, FIRST_RISER, TREAD, ascent, elevation, clamp, length, roomAt, RISERS, RISE, type Piece, type Plan, type Point, type Solid } from './maze.ts'

import { pillarHit } from './stonefaces.ts'
import { newTreasure, gather, settle } from './treasure.ts'

export const RADIUS = .295, TICK = 1 / 90
export const SPOOL=100, LANTERN=3
export type Mark = Point & { y: number; dir: number; glyph: number; time: number; hand: number; pillar?:Piece; angle?:number }
// What stood around when the bread was thrown stays with it. Otherwise a jar
// broken later would reshuffle crumbs that already lie there.
export type Drop = Point & { from: Point; time: number; id: number; near: readonly Solid[] }
export type Movement = { forward: number; right: number; fast: boolean }
export const symbols = ['×', '→', '←', '○'] as const

// The numbers of a labyrinth fix its walls. What its jars hold is drawn anew.
export function newGame(plan: Plan, luck = plan.seed) {
  const seen = new Set([plan.entry])
  return {
    plan, seen, room: plan.entry, solids: plan.solids, nearby: plan.nearby, ...newTreasure(luck),
    x: 0, z: 6.77, yaw: 0, pitch: .054, vx: 0, vz: 0,
    time: 0, elapsed: 0, arrival: 0, started: false, escaped: false, distance: 0, stride: 0,
    steps: 0, drops: [] as Drop[], marks: [] as Mark[], smudges: [] as Mark[], trails: [] as Point[][],
    threading: false, reeling:false, threadUsed:0, cutLength:0, wound:0,
    tool: LANTERN, previousTool: 0, previousErase: false, glyph: 0, erasing:false, inscriptions: 0, actions: 0,
    lastSound: '', lastAction: -Infinity, foldedAt: -Infinity,
  }
}
export type Game = ReturnType<typeof newGame>

export function look(g: Game, yaw: number, pitch: number) {
  g.yaw = (g.yaw + yaw) % (Math.PI * 2)
  g.pitch = clamp(g.pitch + pitch, -1.36, 1.34)
}

function pushOut(p: Point, box: Solid, radius: number) {
  const x = p.x - box.x, z = p.z - box.z
  if (Math.abs(x) >= box.hx + radius || Math.abs(z) >= box.hz + radius) return
  const dx = x - clamp(x, -box.hx, box.hx), dz = z - clamp(z, -box.hz, box.hz)
  const distance = Math.hypot(dx, dz)
  if (distance >= radius) return
  if (distance > 1e-8) {
    const k = radius / distance - 1
    p.x += dx * k
    p.z += dz * k
  } else if (box.hx - Math.abs(x) < box.hz - Math.abs(z)) {
    p.x = box.x + (x >= 0 ? 1 : -1) * (box.hx + radius)
  } else p.z = box.z + (z >= 0 ? 1 : -1) * (box.hz + radius)
}

// Project the intended motion along rounded corners, then bound each axis
// against all neighbouring solids. A narrow gap between a wall lamp and
// a pier must not push the player through the other obstacle.
function slide(start: number, end: number, half: number, side: number) {
  if (side >= RADIUS - 1e-9 || start * (end-start) >= 0) return end
  const limit = half + (side <= 0 ? RADIUS : Math.sqrt(RADIUS*RADIUS-side*side))
  return start < 0 ? Math.min(end, -limit) : Math.max(end, limit)
}

function lay(g:Game, end=false) {
  const path=g.trails.at(-1)!
  const tip=path.at(-1)!, d=length(tip,g)
  if(d<.00001 || (!end && d<.13 && d<SPOOL-g.threadUsed)) return
  // Walking back along the taut end takes up slack automatically.
  if(!end) for(let i=Math.max(0,path.length-7);i<path.length-1;i++) {
    if(length(path[i],g)>.114) continue
    while(path.length>i+1) {
      const point=path.pop()!
      g.threadUsed=Math.max(g.cutLength,g.threadUsed-length(path.at(-1)!,point))
    }
    if(path.length===1) g.threadUsed=g.cutLength
    g.wound++
    return
  }
  const amount=Math.min(d,SPOOL-g.threadUsed)
  path.push({x:tip.x+(g.x-tip.x)*amount/d,z:tip.z+(g.z-tip.z)*amount/d})
  g.threadUsed+=amount
  if(g.threadUsed>=SPOOL) g.threading=false
}
// Cut strands stay on the floor. Only the last, still attached strand
// can be shortened, even when winding pauses or the spool runs out.
export function canWind(g:Game) {
  return g.threadUsed>g.cutLength
}
export function wind(g:Game) {
  if(g.escaped) return false
  if(g.threading) lay(g,true)
  if(!canWind(g)) return false
  g.threading=false
  g.reeling=!g.reeling
  g.actions++
  g.lastAction=g.time
  g.lastSound=g.reeling?'thread':'cut'
  return true
}
function retrieve(g:Game,meters:number) {
  const path=g.trails.at(-1)!
  while(meters>0 && path.length>=2) {
    const a=path.at(-2)!, b=path.at(-1)!, d=length(a,b)
    const take=Math.min(meters,d)
    if(take>=d) path.pop()
    else {b.x+=(a.x-b.x)*take/d;b.z+=(a.z-b.z)*take/d}
    g.threadUsed=Math.max(g.cutLength,g.threadUsed-take)
    meters-=take
  }
  g.wound++
  if(path.length<2 || g.threadUsed-g.cutLength<.00001) {
    g.threadUsed=g.cutLength
    g.trails.pop()
    g.reeling=false
  }
}

export function step(g: Game, input: Movement, dt = TICK) {
  if (g.escaped) return
  g.time += dt
  gather(g)
  if(g.reeling) retrieve(g,dt*10)
  const { forward, right, fast } = input, amount = Math.hypot(forward, right)
  g.started ||= amount > .01
  if (g.started) g.elapsed += dt
  const speed = (fast ? 5.15 : 2.93) / Math.max(1, amount)
  const sn = Math.sin(g.yaw), cs = Math.cos(g.yaw), ease = 1 - Math.exp(-(amount ? 15 : 24) * dt)
  g.vx += ((sn * forward + cs * right) * speed - g.vx) * ease
  g.vz += ((-cs * forward + sn * right) * speed - g.vz) * ease
  if (Math.abs(g.vx) + Math.abs(g.vz) < .0001) return
  const x0 = g.x, z0 = g.z
  g.x += dt * g.vx
  g.z += dt * g.vz
  const boxes = g.nearby[g.room]
  for (const b of boxes) pushOut(g, b, RADIUS)
  for (const b of boxes) g.x = b.x + slide(x0-b.x,g.x-b.x,b.hx,Math.abs(z0-b.z)-b.hz)
  for (const b of boxes) g.z = b.z + slide(z0-b.z,g.z-b.z,b.hz,Math.abs(g.x-b.x)-b.hx)
  const walked = Math.hypot(g.x - x0, g.z - z0)
  g.distance += walked
  g.stride += walked / (fast ? 1.29 : .93)
  g.steps = Math.floor(g.stride)
  g.room=roomAt(g.plan,g)
  g.seen.add(g.room)
  if(g.threading) lay(g)
  if (ascent(g.plan.gate,g) >= LANDING) {
    if(g.threading) lay(g,true)
    g.reeling=false
    settle(g)
    g.escaped = true
    g.threading = false
    g.actions++
    g.lastSound = 'escape'
  }
}

// First hit of a ray with a rectangular footprint. Also used to bake the
// angular profiles of the static lamps. No allocations on the hot path.
export function rayBox(p: Point, ix: number, iz: number, b: Solid, expand = 0) {
  const ax = (b.x - p.x) * ix, rx = (b.hx + expand) * Math.abs(ix)
  const az = (b.z - p.z) * iz, rz = (b.hz + expand) * Math.abs(iz)
  const near = Math.max(0, ax - rx, az - rz)
  return near < Math.min(ax + rx, az + rz) ? near : Infinity
}


// Horizontal directions are unit length. Distances use metres on the ground.
export type Aim = Point & {eye:number; dx:number; dz:number; slope:number}

export function straightAhead(g:Game):Aim {
  return {x:g.x,z:g.z,eye:EYE+elevation(g.plan.gate,g),
    dx:Math.sin(g.yaw),dz:-Math.cos(g.yaw),slope:Math.tan(g.pitch)}
}

// Bread and chalk work on whatever is clearly in sight, a few rooms away too.
// Nobody can click a far wall to the centimetre, so a near miss moves to the
// closest stone that can be written on.
const SIGHT=12, SLIP=.3, LOW=.62, HIGH=2.48
export function chalkTarget(g: Game, ray = straightAhead(g)):Mark|null {
  const {dx,dz,eye,slope}=ray
  const ix = 1 / (dx || 1e-9), iz = 1 / (dz || 1e-9)
  let range = SIGHT, hit: Solid | undefined
  let pillar:Mark|null=null
  const plate={glyph:g.glyph,time:g.time,hand:g.inscriptions}
  for (const b of g.solids) {
    const p=b.owner
    const upright=p.kind==='post' || p.kind==='column' || p.kind==='arch' ||
      p.kind==='entrance' || (p.kind==='exit' && Math.max(b.hx,b.hz)<2)
    if(upright) {
      if(rayBox(ray,ix,iz,b,.42)>=range) continue
      const face=pillarHit(p,ray,range)
      if(!face || face.range>=range) continue
      const {x,y,z,angle,dir}=face
      range=face.range
      hit=undefined
      pillar=face.writable ? {x,y,z,angle,dir,pillar:p,...plate} : null
      if(!pillar && y>0) {
        // Too high or too low on the same support.
        const level=clamp(y,.7,p.kind==='post' || p.kind==='column' ? 2.48 : 1.78)
        const near=pillarHit(p,{...ray,slope:(level-eye)/range},range+.4)
        if(near?.writable && Math.abs(near.range-range)<.4)
          pillar={x:near.x,y:near.y,z:near.z,angle:near.angle,dir:near.dir,pillar:p,...plate}
      }
      continue
    }
    const t = rayBox(ray, ix, iz, b)
    if (t >= range || eye + t * slope > b.height) continue
    range = t; hit = b; pillar=null
  }
  if (!hit || hit.owner.kind !== 'wall') return pillar
  const w = hit.owner, dir = w.dir, x = ray.x + dx * range, z = ray.z + dz * range
  const seen = eye + range * slope, y = clamp(seen, LOW, HIGH)
  if (DX[dir] * dx + DZ[dir] * dz < .1 || seen < 0) return null
  const along = (x - w.x) * DZ[dir] - (z - w.z) * DX[dir]
  const fixed = g.plan.pieces.filter(p => p.room === w.room && p.dir === dir)
  const free = (s: number) => Math.abs(s) <= w.span / 2 - .29 && !fixed.some(p => {
    const gap = Math.abs(s - (p.x - w.x) * DZ[dir] + (p.z - w.z) * DX[dir])
    return (p.kind === 'banner' && gap < .87 && y > .67) ||
      (p.kind === 'torch' && gap < .49 && y > .81) ||
      ((p.kind === 'tablet' || p.kind === 'relief') && gap < 1.1)
  })
  for (let slip = 0; slip <= SLIP + 1e-9; slip += .05) for (const s of [along - slip, along + slip])
    if (free(s)) return { x: x + (s-along)*DZ[dir], y, z: z - (s-along)*DX[dir], dir, ...plate }
  return null
}

// Indexing an inscription by its current position in the list would cause
// other marks on the walk back to change handwriting whenever one is erased.
export function markAt(g: Game, target: Mark) {
  let best=Infinity, index=-1
  g.marks.forEach((m,i)=>{
    if(!samePatch(m,target)) return
    const d=Math.hypot(length(m,target),m.y-target.y)
    if(d<best) {index=i;best=d}
  })
  return index
}
function samePatch(m:Mark,target:Mark) {
  if(m.pillar!==target.pillar || Math.abs(m.y-target.y)>=.45) return false
  if(m.pillar) return Math.cos(m.angle!-target.angle!)>.38 && length(m,target)<.37
  return m.dir===target.dir && length(m,target)<.49
}

// Match the first visible tread instead of snapping clicks to step centres.
// A blocked or distant click must never silently turn into a forward throw.
function floorTarget(g:Game, ray:Aim):Point|null {
  const {eye,dx,dz,slope}=ray
  if(slope>=0) return null
  const ix=1/(dx||1e-9), iz=1/(dz||1e-9)
  let limit=5.19
  for(const b of g.solids) limit=Math.min(limit,rayBox(ray,ix,iz,b))
  for(let step=RISERS;step>=0;step--) {
    const height=step*RISE, d=(height-eye)/slope
    if(d<0) continue
    if(d>=limit) return null
    const p={x:ray.x+dx*d,z:ray.z+dz*d}
    const depth=ascent(g.plan.gate,p)
    if(depth>LANDING) continue
    const floor=elevation(g.plan.gate,p,false)
    if(floor===height) return p
    if(floor>height) return null
  }
  return null
}

// Bread flies over low things. Thrown at a wall, a jar or beyond reach, it
// lands on the last clear flagstone on the way there.
function breadTarget(g:Game, ray:Aim):Point|null {
  const {eye,dx,dz,slope}=ray
  if(slope>=0) return null
  const ix=1/(dx||1e-9), iz=1/(dz||1e-9)
  let limit=SIGHT
  for(const b of g.solids) {
    const t=rayBox(ray,ix,iz,b)
    if(t>=limit) continue
    const far=Math.min((b.x-ray.x)*ix+b.hx*Math.abs(ix),(b.z-ray.z)*iz+b.hz*Math.abs(iz))
    if(eye+far*slope<=b.height) limit=t
  }
  for(let step=RISERS;step>=0;step--) {
    const height=step*RISE, d=(height-eye)/slope
    if(d<0) continue
    if(d>=limit) break
    const p={x:ray.x+dx*d,z:ray.z+dz*d}
    if(ascent(g.plan.gate,p)>LANDING) continue
    const floor=elevation(g.plan.gate,p,false)
    if(floor===height) return p
    if(floor>height) break
  }
  // Step back from the obstacle, and from any jar the bread has flown over.
  for(let d=limit-.24;d>.2;d-=.12) {
    const p={x:ray.x+dx*d,z:ray.z+dz*d}
    if(ascent(g.plan.gate,p)>LANDING) continue
    if(g.solids.every(b=>Math.abs(p.x-b.x)>=b.hx || Math.abs(p.z-b.z)>=b.hz)) return p
  }
  return null
}

function toss(g: Game) {
  const dx = Math.sin(g.yaw), dz = -Math.cos(g.yaw)
  // A low toss clears the tool belt when looking ahead. Aim down for a drop
  // at a particular flagstone, including one immediately underfoot.
  let dist = g.pitch < -.3 ? Math.min(5.19, EYE / Math.tan(-g.pitch)) : 5.19
  for (const b of g.solids) dist = Math.min(dist, rayBox(g, 1 / (dx || 1e-9), 1 / (dz || 1e-9), b, .19))
  const {gate} = g.plan
  const depth = ascent(gate,{x:g.x + dx * dist,z:g.z + dz * dist})
  if (depth > LANDING) dist -= (depth-LANDING) / (dx*DX[gate.dir] + dz*DZ[gate.dir])
  let x = g.x + dx * dist, z = g.z + dz * dist
  const a = ascent(gate,{x,z})
  if(a > FIRST_RISER - .2) {
    const shift = (Math.floor((a-FIRST_RISER)/TREAD)+.5)*TREAD + FIRST_RISER - a
    x += shift*DX[gate.dir]; z += shift*DZ[gate.dir]
  }
  return {x,z}
}

function drop(g:Game,{x,z}:Point) {
  const existing = g.drops.findIndex(p => length(p, { x, z }) < .28)
  if (existing !== -1) g.drops.splice(existing, 1)
  g.drops.push({ x, z, time: g.time, from: { x: g.x, z: g.z }, id: g.actions, near: g.nearby[roomAt(g.plan, { x, z })] })
  return 'bread'
}

function mark(g: Game, ray?:Aim) {
  const target = chalkTarget(g,ray)
  if (!target) return g.erasing?'no-mark':'no-wall'
  const old = markAt(g,target)
  if (g.erasing) {
    if(old<0) return 'no-mark'
    const [prev]=g.marks.splice(old,1)
    // Keep the original hand and strokes on the stone, off the exploration map.
    g.smudges.push({...prev,time:g.time})
    return 'erase'
  }
  if(old>=0) g.marks.splice(old,1)
  g.smudges=g.smudges.filter(m=>!samePatch(m,target))
  g.marks.push(target)
  g.inscriptions++
  return 'chalk'
}

// Sample a clicked span like a walked one so that backtracking, reeling and
// the mesh on stairs all use the same spacing and length accounting.
function spanTo(g:Game,end:Point) {
  const path=g.trails.at(-1)!, start=path.at(-1)!
  const d=length(start,end), n=Math.ceil(d/.13)
  for(let i=1;i<=n;i++) path.push({
    x:start.x+(end.x-start.x)*i/n,z:start.z+(end.z-start.z)*i/n
  })
  g.threadUsed=Math.min(SPOOL,g.threadUsed+d)
}

export function useTool(g: Game, index = g.tool, ray?:Aim) {
  if (g.escaped) return ''
  if(index!==1) g.erasing=false
  g.tool = index
  // The lantern shines continuously. A click with it never cuts a live thread.
  if(index===LANTERN) return ''
  let result: string
  if(index===1) result=mark(g,ray)
  else if(index===0) {
    const point=ray ? breadTarget(g,ray) : toss(g)
    if(!point) return 'no-floor'
    result=drop(g,point)
  } else {
    const cutting=g.threading || canWind(g)
    if(!cutting && g.threadUsed>=SPOOL) return 'empty'
    // A paused reel has a free end elsewhere. Cutting it never extends it.
    const point=ray && (!cutting || g.threading) ? floorTarget(g,ray) : undefined
    if(point===null) return 'no-floor'
    if(point) {
      const pending=g.threading ? length(g.trails.at(-1)!.at(-1)!,g) : 0
      if(g.threadUsed+pending+length(g,point)>SPOOL) return 'short'
    }
    if(cutting) {
      if(g.threading) lay(g,true)
      if(point) spanTo(g,point)
      if(g.trails.at(-1)!.length<2) {g.trails.pop();g.wound++}
      g.cutLength=g.threadUsed
      g.reeling=false
      g.threading=false
    } else {
      g.trails.push([point ?? {x:g.x,z:g.z}])
      if(point) spanTo(g,g)
      g.threading=g.threadUsed<SPOOL
    }
    result = cutting ? 'cut' : 'thread'
  }
  if (result !== 'no-wall' && result !== 'no-mark') {
    g.actions++
    g.started = true
    g.lastAction = g.time
    g.lastSound = result
  }
  return result
}
