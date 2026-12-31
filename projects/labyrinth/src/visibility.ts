// SPDX-License-Identifier: GPL-3.0-only
import { CEILING, CLEAR, GATE, DX, DZ, HALF, roomAt, type Plan, type Point } from './maze.ts'

// Clip a horizontal view cone at every doorway. A little margin covers corner
// caps, trims and the camera near plane. Work is proportional to visible rooms.
export function visibleRooms(plan: Plan, eye: Point) {
  const path = new Set<number>()
  type Wedge = {lx:number; lz:number; rx:number; rz:number}
  const spans=new Map<number,Wedge[]>()
  const startRoom=roomAt(plan,eye)
  function visit(id: number, left: number, right: number, steps: number) {
    const entry=spans.get(id)??[]
    if (steps) entry.push({lx:Math.cos(left),lz:Math.sin(left),rx:Math.cos(right),rz:Math.sin(right)})
    spans.set(id,entry)
    if (steps >= 10) return
    path.add(id)
    const r = plan.rooms[id]
    for (let d=0; d<4; d++) {
      const j = r.links[d]
      if (j < 0 || path.has(j)) continue
      const x = r.x - eye.x, z = r.z - eye.z
      const dist = id === plan.entry ? eye.z : x*DX[d]+z*DZ[d]+HALF
      if (dist < -.1 || dist > 24.6) continue
      const across = z*DX[d]-x*DZ[d]
      const near = Math.max(.001,dist)
      const yaw = d * Math.PI / 2
      const jamb=(id===plan.entry||j===plan.entry ? GATE : CLEAR)+.23
      let start = yaw + Math.atan2(across-jamb,near)
      let end = yaw + Math.atan2(across+jamb,near)
      if (steps) {
        const turns = 2*Math.PI*Math.round((left+right-start-end)/(4*Math.PI))
        start = Math.max(left,start+turns)
        end = Math.min(right,end+turns)
      }
      if (end > start) visit(j,start,end,steps+1)
    }
    path.delete(id)
  }
  visit(startRoom,-Infinity,Infinity,0)
  function has(id:number,p:Point,radius:number) {
    if(id===startRoom) return true
    const wedges=spans.get(id)
    if (!wedges) return false
    if (radius>=CEILING*.85) return true
    const x=p.x-eye.x,z=p.z-eye.z
    for(const w of wedges) {
      if (x*w.lx+z*w.lz>=-radius && x*w.rx+z*w.rz<=radius) return true
    }
    return false
  }
  return {has}
}

// Each throw scatters many pieces. Keep the complete trail for the
// chart, but a long walk should only pay for the ones in sight. The nearest
// few metres cover an entire throw, including the bounce into another room.
export function visibleCrumbs<T extends Point>(plan: Plan, eye: Point, piles:T[]) {
  const view=visibleRooms(plan,eye)
  return piles.filter(p=>{
    const d2=(p.x-eye.x)**2+(p.z-eye.z)**2
    return d2<6.8**2 || (d2<24**2 && view.has(roomAt(plan,p),p,.92))
  })
}
