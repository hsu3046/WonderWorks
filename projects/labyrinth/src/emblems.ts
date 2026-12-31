// SPDX-License-Identifier: GPL-3.0-only
import { CatmullRomCurve3, TorusGeometry, Vector3 } from 'three'
import { Mason, TAU, gilt, matrix, type V3 } from './mason'

const gold = 0xe2a555, honey = 0xc79048, patina = 0x574e3e, black = 0x121617

export function sweep(b: Mason, path: V3[], radius: (t: number) => number, color: number | ((t: number) => number),
  finish = 1, rings = 16, segments = 9, flatten = 1) {
  if(b.coarse) {
    rings=Math.max(3,Math.round(rings*.36))
    segments=Math.max(3,Math.round(segments*.41))
  }
  const curve = new CatmullRomCurve3(path.map(p=>new Vector3(...p)))
  const frames = curve.computeFrenetFrames(rings,false)
  const surface = (u: number, v: number) => {
    const i = Math.min(rings-1,Math.floor(v*rings)), t = v*rings-i
    const a = u*TAU, r = radius(v)
    const n = frames.normals[i].clone().lerp(frames.normals[i+1],t)
    const bin = frames.binormals[i].clone().lerp(frames.binormals[i+1],t)
    return curve.getPointAt(v).addScaledVector(n,Math.cos(a)*r).addScaledVector(bin,Math.sin(a)*r*flatten)
  }
  const tint = typeof color === 'number' ? color : (_:number,v:number)=>color(v)
  b.patch(segments,rings,surface,tint,finish,[.4,.8])
}
function torus(b: Mason, at: V3, r: number, w: number, tint: number, detail=44) {
  b.add(new TorusGeometry(r,w,b.coarse?3:8,b.coarse?16:detail),matrix(at),tint,1,[r*4,.23])
}

function roundel(b: Mason, radius: number) {
  b.cylinder([0,0,.048],radius,radius*.945,.14,black,1,48,[Math.PI/2,0,0])
  b.cylinder([0,0,.121],radius*.895,radius*.935,.041,patina,1,48,[Math.PI/2,0,0])
  for (const r of [.75,.89,.965]) torus(b,[0,0,.138],r*radius,.01+(r > .95 ? .013 : 0),honey)
  for (let i=0;i<32;i++) {
    const a = i*TAU/32
    b.block([radius*.819*Math.cos(a),radius*.819*Math.sin(a),.15],[radius*.1,radius*.069,.031],
      i%4 ? honey : gilt,.0,1,[0,0,a+Math.PI/4])
  }
}

// Cast bull masks: a continuous tapering face, flared nostrils, a loose nose
// ring, ridged horns in chased cuffs and a small sun disc in the headdress.
export function bull(coarse=false) {
  const b = new Mason(coarse)
  roundel(b,.536)
  const curve = new CatmullRomCurve3([
    [.042,-.405,.415],[.155,-.363,.429],[.142,-.254,.426],
    [.178,-.124,.382],[.238,.017,.331],[.267,.123,.298],
    [.253,.239,.275],[.173,.306,.264],[.004,.34,.265],
  ].map(v=>new Vector3(...v)))
  b.patch(coarse?12:36,coarse?9:24,(u,v) => {
    const ring = curve.getPoint(v), a = u*TAU
    const relief = .83 - .14*v + .066*Math.cos(8*a) + .083*Math.cos(4*a)
    return new Vector3(ring.x*Math.sin(a),ring.y,ring.z+ring.x*Math.cos(a)*relief)
  },0x977041,1)
  b.oval([0,-.372,.442],[.146,.061,.102],patina,1)
  b.oval([0,-.284,.458],[.179,.093,.141],0x8a673f,1,undefined,22)
  for (const s of [-1,1]) {
    const horn: V3[] = [[s*.177,.193,.28],[s*.313,.22,.292],[s*.504,.223,.299],
      [s*.711,.276,.316],[s*.9,.388,.37],[s*1.011,.55,.444],[s*.996,.724,.483]]
    sweep(b,horn,t=>.129*(1-Math.pow(t,1.18))*(1+.044*Math.sin(t*135))+.0015,
      t=> t<.3 ? 0x966636 : t>.825 ? 0xffdc91 : 0xd9a251,1,62,18)
    const spine = new CatmullRomCurve3(horn.map(p=>new Vector3(...p)))
    for (const t of [.075,.125,.16,.278,.302,.321,.57,.75]) {
      const p = spine.getPointAt(t), axis = spine.getTangentAt(t)
      const r = .13*(1-Math.pow(t,1.18))+.004
      const m = new TorusGeometry(r,t < .3 ? .012 : .006,coarse?3:7,coarse?8:22)
      m.lookAt(axis)
      b.add(m,matrix(p.toArray()),t<.3 ? gilt : honey,1,[.6,.4])
    }
    // Ears and raised rim
    b.oval([s*.343,.064,.256],[.195,.068,.077],0x805e35,1,[0,0,-s*.235],18)
    b.oval([s*.362,.073,.298],[.133,.045,.041],black,1,[0,0,-s*.235])
    sweep(b,[[s*.233,.1,.313],[s*.362,.117,.316],[s*.51,.048,.287]],
      t=>.024-.02*t,honey,1,9,7)
    // Cheek ridge, brow, recessed eyes and inlay
    b.oval([s*.177,-.033,.389],[.078,.19,.094],0x775637,1,[.05,0,-s*.36])
    b.oval([s*.173,.043,.454],[.087,.067,.048],black,1,[0,0,s*.3])
    b.oval([s*.165,.027,.483],[.042,.02,.023],0xffbf44,2,[0,0,s*.35])
    sweep(b,[[s*.032,.038,.525],[s*.118,.08,.513],[s*.219,.133,.445],[s*.274,.16,.331]],
      t=>.024+.037*Math.sin(t*3),0xb78443,1)
    sweep(b,[[s*.111,.004,.5],[s*.192,-.02,.473],[s*.246,.027,.425]],
      t=>.008+.012*Math.sin(t*3.14),gold)
    sweep(b,[[s*.096,.241,.45],[s*.043,.069,.53],[s*.064,-.102,.534],[s*.091,-.234,.553]],
      t=>.007+.009*Math.sin(t*3.14),honey)
    b.oval([s*.084,-.288,.573],[.046,.031,.024],black,0,[0,0,s*.64])
    sweep(b,[[s*.037,-.309,.576],[s*.062,-.267,.59],[s*.106,-.251,.572],[s*.137,-.282,.549]],
      ()=>.01,gold)
  }
  torus(b,[0,-.406,.555],.099,.017,gilt,32)
  b.oval([0,.19,.478],[.093,.093,.049],black,1)
  torus(b,[0,.19,.503],.079,.012,gold,28)
  b.block([0,.19,.53],[.065,.065,.019],gilt,.005,1,[0,0,.7854])
  return b.build()
}

export function tablet(coarse=false) {
  const b = new Mason(coarse)
  b.block([0,0,.066],[1.77,2.094,.23],0x504e44,.038)
  roundel(b,.838)
  // A rectangular labyrinth of raised bronze strips.
  const path: [number,number][] = [[-4,-3],[-4,4],[4,4],[4,-4],[-4,-4],[-4,-2],[1,-2],[1,1],
    [-1,1],[-1,0],[0,0],[0,-1],[-2,-1],[-2,2],[2,2],[2,-3],[3,-3],[3,3],[-3,3],[-3,-1]]
  for(let i=1;i<path.length;i++) {
    const [x,y] = path[i-1], [u,v] = path[i]
    b.block([(x+u)*.054,(y+v)*.054,.204],[Math.abs(x-u)*.108+.044,Math.abs(y-v)*.108+.044,.055],gold,.009,1)
  }
  return b.build()
}
