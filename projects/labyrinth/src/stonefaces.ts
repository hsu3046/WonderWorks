// SPDX-License-Identifier: GPL-3.0-only
import { Mesh, Raycaster, Vector3, type BufferGeometry } from 'three'
import { arch, column, pier } from './architecture.ts'
import { erode } from './weather.ts'
import type { Piece } from './maze.ts'
import type { Aim } from './game.ts'

// One local-space mesh per shape for picking. The walking collision boxes
// enclose mouldings and are too wide to position chalk on the stone itself.
const shapes=new Map<string,Mesh>()
export function stoneMesh(p:Piece) {
  const kind=p.kind
  let mesh=shapes.get(kind)
  if(!mesh) {
    const geo:BufferGeometry=kind==='post'?pier():kind==='column'?column():arch(kind!=='arch')
    erode(geo,kind)
    mesh=new Mesh(geo)
    shapes.set(kind,mesh)
  }
  mesh.matrixWorld.makeRotationY(-p.dir*Math.PI/2).setPosition(p.x,0,p.z)
  return mesh
}

const caster=new Raycaster()
const normal=new Vector3()
export function pillarHit(p:Piece, ray:Aim, range:number) {
  const mesh=stoneMesh(p)
  caster.ray.origin.set(ray.x,ray.eye,ray.z)
  caster.ray.direction.set(ray.dx,ray.slope,ray.dz).normalize()
  caster.far=range*Math.hypot(1,ray.slope)
  const hit=caster.intersectObject(mesh,false)[0]
  if(!hit?.face) return
  const {x,y,z}=hit.point
  normal.copy(hit.face.normal).transformDirection(mesh.matrixWorld)
  // Use the radial direction on a round shaft. Adjacent grooves face
  // different ways but a stroke spanning them has one consistent bearing.
  const angle=p.kind==='column'?Math.atan2(p.x-x,z-p.z):Math.atan2(-normal.x,normal.z)
  const dir=(4+Math.round(angle*2/Math.PI))%4
  const upright=Math.abs(normal.y)<.52 && -normal.x*ray.dx-normal.z*ray.dz>.16
  const column=p.kind==='column', post=p.kind==='post'
  const writable=upright && y>=(post || column ? .64 : .56) && y<=(post||column?2.56:1.85)
  return {x,y,z,dir,angle,writable,range:Math.hypot(x-ray.x,z-ray.z)}
}
