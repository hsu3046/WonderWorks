// SPDX-License-Identifier: GPL-3.0-only
import { CylinderGeometry, IcosahedronGeometry, Vector3 } from 'three'
import { Mason, TAU, matrix } from './mason'
import { random, type Piece } from './maze.ts'

// Amber, cool green fluorite, or a sconce which accepts an amber stone when
// the visitor extinguishes the remaining flames.
export function mineral(p: Piece) {
  if (p.kind === 'vein') return 1
  if (p.kind === 'brazier' || p.kind === 'torch') return p.variant
  return 0
}

export function geode(kind: number, floor: boolean, free: boolean, coarse=false) {
  const b = new Mason(coarse), rng = random(457*kind+(floor?17:641))
  const radius = floor ? .139 : free ? .242 : .181
  const y = floor ? .038 : free ? .975 : 1.824, z = free || floor ? 0 : .478
  const finish = kind===1 ? 7 : kind===2 ? 8 : 9
  const core = new IcosahedronGeometry(radius,coarse?1:3)
  const p = core.attributes.position, n = new Vector3()
  for(let i=0;i<p.count;i++) {
    n.fromBufferAttribute(p,i).normalize()
    const bump = 1+.07*Math.sin(n.x*6.2+n.y*5.1)*Math.cos(n.z*7.5+n.x*1.22)+.035*Math.sin(n.z*13.9+n.y*15)
    p.setXYZ(i,n.x*radius*bump,n.y*radius*bump*1.082,n.z*radius*bump*.958)
  }
  core.computeVertexNormals()
  b.add(core,matrix([0,y+radius*.86,z]),0xffefdb,finish,[.51,.51])
  for (let i=0;i<(floor ? 18 : 10);i++) {
    const a = i*2.39996, h = radius*(.66+rng()*1.39), r = radius*(.157+rng()*.224)
    const gap = radius*(floor ? .75+rng()*1.26 : .841)
    const tilt = .21+rng()*.58
    const axis = new Vector3(Math.sin(a)*Math.sin(tilt),Math.cos(tilt),Math.cos(a)*Math.sin(tilt))
    const origin = new Vector3(Math.sin(a)*gap,y-.037,z+Math.cos(a)*gap)
    const rot: [number,number,number] = [tilt,0,0]
    const crystal = new CylinderGeometry(r*.84,r,h,6,1,true,TAU*rng())
    const cap = new CylinderGeometry(.001,r*.84,r*1.29,6,1,false,crystal.parameters.thetaStart)
    for (const [part,at] of [[crystal,h*.5],[cap,h+r*.645]] as const) {
      const m = matrix(origin.clone().addScaledVector(axis,at).toArray(),rot)
      m.makeRotationY(a).multiply(matrix([0,0,0],rot)).setPosition(origin.clone().addScaledVector(axis,at))
      b.add(part,m,i%3 ? 0x96caba : 0x697b6b,finish,[.42,.62])
    }
  }
  return b.build()
}
