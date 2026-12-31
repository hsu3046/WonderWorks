// SPDX-License-Identifier: GPL-3.0-only
import { BoxGeometry, Matrix4, Vector3 } from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { CELL, CEILING as H, GATE as R, HALL, HALF, random } from './maze.ts'
import { Mason, TAU, bronze, gilt, trim, white, type Pair } from './mason.ts'

const stone = 0xb5a797, dark = 0x706455, light = 0xdccdb6
const spring = 2.04

export function flatWall(span: number, variant: number) {
  const height = H + .015
  return new Mason().patch(1, 1, (u,v) => new Vector3((u - .5) * span,v * height - .009,0),
    white, 0, [span / 3.72, height / 3.72], [variant * .243, 0]).build()
}
export function wallTrim(span: number, coarse=false) {
  const b = new Mason(coarse)
  for (const [y,w,h,c] of [[.118,.15,.24,dark],[.272,.17,.075,stone],[3.65,.19,.14,stone],
    [3.76,.24,.08,light],[3.93,.155,.28,dark],[4.12,.3,.135,stone],[4.26,.4,.145,dark]]) {
    b.block([0,y,0],[span,h,w],c,.014)
  }
  return b.build()
}

export function slab(ceiling: boolean, span = CELL, depth = CELL) {
  const sign = ceiling ? 1 : -1
  const repeat = ceiling ? 3.7 : 5.3
  return new Mason().patch(1, 1, (u,v) => new Vector3((u - .5) * span,ceiling ? H : 0,(v - .5) * depth * sign),
    ceiling ? dark : white,0,[span / repeat,depth / repeat]).build()
}

export function pier(coarse=false) {
  const b = new Mason(coarse)
  for (const [y,w,h,c] of [[.145,1.04,.29,dark],[.342,.994,.108,light],[.468,.928,.145,stone],
    [3.49,.92,.104,stone],[3.614,.97,.136,dark],[3.795,1.081,.229,stone],[4.029,1.217,.24,light],[4.42,1.05,.54,dark]]) {
    b.block([0,y,0],[w,h,w],c,.023)
  }
  const rng = random(14)
  for (let i = 0; i < 5; ++i) {
    const size = .856 + rng() * .024
    b.block([0,.83 + i * .58,0],[size,.577,size],i % 2 ? stone : trim,.023,0,[0,(rng()-.5) * .018,0], rng())
  }
  return b.build()
}

function fluted(b: Mason, x: number, z: number, h: number, radius: number, tint: number) {
  b.patch(b.coarse?32:112, b.coarse?2:6, (u,v) => {
    const phi = u * TAU, flute = Math.sqrt(.5 + .5 * Math.cos(phi * 16))
    const r = radius * (1.01 - v * .132 + Math.sin(Math.PI * v) * .044 - flute * .099)
    return new Vector3(x + Math.sin(phi) * r, .34 + h * v, z + Math.cos(phi) * r)
  }, tint, 0, [radius * 3.5, h * .67])
}

export function column(coarse=false) {
  const b = new Mason(coarse)
  b.block([0,.125,0],[.97,.25,.92],dark,.028)
  b.lathe([0,0,0],[[.49,.235],[.47,.284],[.405,.311],[.442,.352],[.44,.405],[.4,.444],[.38,.51]],stone)
  fluted(b,0,0,3.21,.388,trim)
  b.lathe([0,0,0],[[.335,3.35],[.376,3.385],[.38,3.459],[.36,3.494],
    [.37,3.59],[.46,3.644],[.482,3.73],[.478,3.78],[.45,3.8]],stone)
  for (const y of [3.405,3.48,.47]) b.cylinder([0,y,0],y < 1 ? .425 : .38, y < 1 ? .418 : .381,.04,bronze,1,36)
  b.block([0,3.884,0],[1.06,.188,1.06],trim)
  b.block([0,4.05,0],[1.18,.17,1.18],stone)
  b.block([0,4.399,0],[1.12,.54,1.12],dark)
  return b.build()
}

// Bend a bevelled stone around the centre of the arch. The inner reveal and
// outer fascia are continuous solids that can be seen from either side.
function voussoir(b: Mason, a: number, d: number, inner: number, outer: number,
  depth: number, z: number, color: number, bevel: number, finish = 0) {
  const mid = (outer + inner) / 2, w = d * mid
  const g = b.coarse ? new BoxGeometry(w,outer-inner,depth) : new RoundedBoxGeometry(w,outer-inner,depth,1,bevel)
  const p = g.attributes.position, n = g.attributes.normal
  for (let i = 0; i < p.count; i++) {
    const theta = a - p.getX(i) / mid, r = mid + p.getY(i)
    const sn = Math.sin(theta), cs = Math.cos(theta)
    p.setXYZ(i,cs*r, spring + sn*r, z + p.getZ(i))
    const nx = n.getX(i), ny = n.getY(i)
    n.setXYZ(i,nx*sn+ny*cs,ny*sn-nx*cs,n.getZ(i))
  }
  b.add(g,new Matrix4(),color,finish,undefined,a)
}

export function arch(grand: boolean, coarse=false) {
  const b = new Mason(coarse), width = grand ? HALL : HALF
  const rng = random(451)
  for (const s of [-1,1]) {
    b.block([s * (width + R) * .5,spring * .5,0],[width-R,spring,.76],dark,.008)
    b.block([s * (width + R + .4) * .5, (H+spring)*.5,0],[width-R-.4,H-spring,.74],dark,.01)
    for (let i = 0; i < 4; i++)
      b.block([s * (R + .22),.253+i*.51,0],[.43,.505,.936],stone,.017,0,undefined,rng())
    if (!grand) {
      b.block([s*(R+.235),.126,0],[.52,.25,1.09],light)
      b.block([s*(R+.25),spring-.056,0],[.56,.19,1.105],light)
    } else {
      for (const face of [-1,1]) {
        const x = s * (R+.315), z = face * .485
        b.block([x,.122,z],[.708,.244,.664],dark)
        b.lathe([x,0,z],[[.346,.235],[.33,.304],[.284,.32],[.307,.38],[.294,.409],[.26,.448]],stone)
        fluted(b,x,z,1.415,.282,trim)
        b.lathe([x,0,z],[[.235,1.685],[.26,1.731],[.266,1.783],[.24,1.828],[.315,1.864],[.34,1.952]],light)
        b.cylinder([x,.44,z],.287,.295,.048,bronze,1,30)
        b.cylinder([x,1.752,z],.271,.271,.047,bronze,1,30)
        b.block([x,1.99,z],[.774,.168,.769],light,.016)
      }
      // Fill each spandrel between the extrados and the horizontal cornice.
      for (let i = 0; i < 5; ++i)
        b.block([s * (width + R+.41) * .5,(i+.5)*.825,0],[width-R-.41,.818,.83],stone,.021,0,undefined,rng())
    }
    b.patch(32,1,(u,v)=>{
      const x = (u-.5) * 3.54 * s
      const h = spring + Math.sqrt(Math.max(0,1.71**2 - x*x))
      return new Vector3(x,h+(H-h)*v,s*.366)
    },dark,0,[1.92,1.06])
  }
  const count = grand ? 17 : 13
  for (let i = 0; i < count; ++i) {
    const d = Math.PI / count, a = (i + .5) * d, key = i === (count >> 1)
    const shade = key ? light : [trim,stone,0xac9b85,0xc4b6a3][i%4]
    voussoir(b,a,d - .001,R-(key ? .075 : 0),1.77+(key ? .123 : 0),key?1.21:1.02+rng()*.045,0,shade,.018)
    if (grand) {
      voussoir(b,a,d,1.339,1.417,1.142,0,light,.012)
      voussoir(b,a,d,1.68,1.77,1.162,0,light,.013)
      voussoir(b,a,d,1.773,1.838,.99,0,bronze,.008,1)
      for (const f of [-1,1]) {
        const x = Math.cos(a)*1.551, y = spring + Math.sin(a)*1.551
        b.block([x,y,f*.541],[.127,.127,.046],dark,.009,0,[0,0,a+.785])
        b.block([x,y,f*.56],[.076,.076,.032],gilt,.009,1,[0,0,a+.785])
      }
    }
  }
  if (grand) {
    b.block([0,4.146,0],[width*2,.464,.995],stone,.031)
    for (const y of [3.962,4.33]) b.block([0,y,0],[width*2,.094,1.132],light,.017)
    b.block([0,4.521,0],[width*2,.312,1.249],dark,.024)
  }
  return b.build()
}

export function bowl(free: boolean, coarse=false) {
  const b = new Mason(coarse), iron = 0x473428
  const y = free ? .96 : 1.79, z = free ? 0 : .478, r = free ? .32 : .174
  if (free) {
    b.block([0,.09,0],[.69,.18,.69],dark)
    b.lathe([0,0,0],[[.32,.165],[.285,.223],[.19,.286],[.146,.698],[.2,.773],[.282,.86],[.243,.935]],trim)
  } else {
    b.block([0,1.515,.055],[.178,.572,.105],iron,.02,1)
    b.bar([0,1.29,0],[0,1.49,z],.04,bronze)
    b.bar([0,1.64,0],[0,1.56,z],.03,iron)
    b.cylinder([0,1.44,z],.086,.057,.738,iron,1)
    for (const h of [1.14,1.47,1.53,1.604,1.728]) b.cylinder([0,h,z],.097,.096,.043,bronze,1)
  }
  const profile: Pair[] = [[.17,-.76],[.39,-.62],[.55,-.35],[.924,-.12],[1,.06],[1,.23],[.91,.23],[.8,.14],[.03,.11]]
  b.lathe([0,y,z],profile.map(([x,h]) => [x*r,h*r]),bronze,1,24)
  for (let i = 0; i < 8; i++) {
    const a = i*TAU/8, x = Math.cos(a), u = Math.sin(a)
    b.bar([x*r*.51,y-r*.18,z+u*r*.51],[x*r*1.115,y+r*.875,z+u*r*1.115],.017,iron,1,6)
  }
  b.oval([0,y+.027,z],[r*.948,.068,r*.948],0x281a10,1)
  return b.build()
}

export function tileKey(meander = 0, coarse=false) {
  const b = new Mason(coarse)
  const pts: Pair[] = [[0,0],[5,0],[5,4],[2,4],[2,2],[3,2],[3,3],[4,3],[4,1],[1,1],[1,5],[6,5],[6,0]]
  for (let i = 1;i < pts.length;i++) {
    const [x,y] = pts[i-1], [a,c] = pts[i]
    const unit = .04
    b.block([((x+a)*.5-3)*unit,((y+c)*.5-2.5)*unit,0],
      [Math.abs(a-x)*unit+.021,Math.abs(c-y)*unit+.021,.021],meander?bronze:gilt,0,1)
  }
  return b.build()
}
