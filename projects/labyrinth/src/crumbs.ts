// SPDX-License-Identifier: GPL-3.0-only
import { elevation, random, roomAt, type Plan, type Point } from './maze.ts'
import type { Drop } from './game.ts'

export type Crumb = Point & { width:number; height:number; depth:number; angle:number }

// A throw has its own random stream so revisiting a room, changing the
// visible set or replaying the same actions never reshuffles old crumbs.
export function crumbsFor(plan:Plan, drop:Drop):Crumb[] {
  const rng=random(plan.seed ^ Math.imul(drop.id+1,0x9e3779b1))
  const count=51+Math.floor(rng()*23)
  const angle=rng()*Math.PI, c=Math.cos(angle), s=Math.sin(angle)
  const wide=.23+.13*rng(), narrow=.135+.08*rng()
  const nearby=plan.nearby[roomAt(plan,drop)].filter(b=>
    Math.abs(b.x-drop.x)<b.hx+.4 && Math.abs(b.z-drop.z)<b.hz+.4)
  const level=elevation(plan.gate,drop,false)
  const pieces:Crumb[]=[]
  for(let i=0;i<count;i++) {
    // A few torn flakes among finer flecks, with gaps between their edges.
    const width=i<6?.013+.005*rng():.0035+.0105*rng()**1.7
    const height=width*(.35+.47*rng()), depth=width*(.45+.54*rng())
    for(let attempt=0;attempt<15;attempt++) {
      const a=rng()*Math.PI*2, r=rng()**.78
      const u=wide*r*Math.cos(a), v=narrow*r*Math.sin(a)
      const x=drop.x+c*u-s*v, z=drop.z+s*u+c*v
      if(elevation(plan.gate,{x,z},false)!==level) continue
      if(nearby.some(b=>Math.abs(x-b.x)<b.hx+width && Math.abs(z-b.z)<b.hz+width)) continue
      if(pieces.some(p=>(x-p.x)**2+(z-p.z)**2<(width+p.width)**2)) continue
      pieces.push({x,z,width,height,depth,angle:rng()*Math.PI*2})
      break
    }
  }
  return pieces
}
