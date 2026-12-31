// SPDX-License-Identifier: GPL-3.0-only
import {
  BoxGeometry, BufferGeometry, Color, CylinderGeometry, Euler, Float32BufferAttribute,
  LatheGeometry, Matrix3, Matrix4, Quaternion, SphereGeometry, Vector2, Vector3,
} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

export type V3 = [number, number, number]
export type Pair = [number, number]
export const TAU = 2 * Math.PI
export const white = 0xffffff, trim = 0xc7baa6, charcoal = 0x292623, bronze = 0xa36a35, gilt = 0xfcc67a
export const matrix = (at: V3, rotation: V3 = [0,0,0], scale: V3 = [1,1,1]) =>
  new Matrix4().compose(new Vector3(...at), new Quaternion().setFromEuler(new Euler(...rotation)), new Vector3(...scale))

// Auxiliary attribute data travels with vertices when pieces are joined. Each
// material keeps its own geometry in a single indexed batch per reusable motif.
// RoundedBoxGeometry unrolls the 3-by-3 facet grid on each side. Restore
// its shared indices after bending, before writing it to the batch.
const grid = new BoxGeometry(1,1,1,3,3,3).index!.array
const first = new Uint16Array(96)
grid.forEach((vertex,i)=>{first[vertex]=i})

export class Mason {
  // The same parametric surfaces can be sampled less densely during
  // movement on a software renderer. Keep part positions and texture scale.
  readonly coarse: boolean
  constructor(coarse=false) { this.coarse=coarse }
  private readonly positions: number[] = []
  private readonly normals: number[] = []
  private readonly indices: number[] = []
  private readonly shades: number[] = []
  private readonly uv: number[] = []
  private readonly tint = new Color()

  vertex(p: Vector3, n: Vector3, u: number, v: number, color = white, finish = 0) {
    this.positions.push(p.x, p.y, p.z)
    this.normals.push(n.x, n.y, n.z)
    this.tint.setHex(color)
    this.shades.push(this.tint.r, this.tint.g, this.tint.b, finish)
    this.uv.push(u,v)
    return this.positions.length / 3 - 1
  }

  tri(a: number, b: number, c: number) { this.indices.push(a, b, c) }

  // A parametric patch with shared boundary vertices. u × v points out.
  patch(cols: number, rows: number, at: (u: number, v: number) => Vector3,
    tint: number | ((u: number, v: number) => number), finish = 0, scale: Pair = [1,1], origin: Pair = [0,0]) {
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
      const u = i / cols, v = j / rows
      const p = at(u, v)
      const axis = at(Math.min(1, u + .001), v).sub(at(Math.max(0, u - .001), v))
      const n = axis.cross(at(u, Math.min(1, v + .001)).sub(at(u, Math.max(0, v - .001)))).normalize()
      const color = typeof tint === 'number' ? tint : tint(u, v)
      const k = this.vertex(p, n, u * scale[0] + origin[0], v * scale[1] + origin[1], color, finish)
      if (!i || !j) continue
      const a = k - cols - 2
      this.tri(a, a + 1, k)
      this.tri(a, k, k - 1)
    }
    return this
  }

  add(shape: BufferGeometry, m: Matrix4, color = white, finish = 0, tiling?: Pair, phase = 0) {
    const offset = this.positions.length / 3, p = new Vector3(), n = new Vector3()
    const { position, normal, uv } = shape.attributes, matrixN = new Matrix3().getNormalMatrix(m)
    const shades = shape.getAttribute('pigment')
    const box = shape instanceof RoundedBoxGeometry && position.count===grid.length && !shape.index
    for (let row = 0; row < (box?first.length:position.count); row++) {
      const i=box ? first[row] : row
      p.fromBufferAttribute(position, i).applyMatrix4(m)
      n.fromBufferAttribute(normal, i).applyNormalMatrix(matrixN)
      let u = uv.getX(i), v = uv.getY(i)
      if (tiling) {
        u *= tiling[0]; v *= tiling[1]
      } else if (!shades) {
        // Stone-cut trims keep a consistent grain even on a 2 cm bevel.
        const ax = Math.abs(n.x), ay = Math.abs(n.y), az = Math.abs(n.z)
        u = (ax > az && ax > ay ? -p.z : p.x) * .63 + phase
        v = (ay > az && ay > ax ? -p.z : p.y) * .63
      }
      this.vertex(p, n, u, v, color, finish)
      if (shades) {
        const k = this.shades.length - 4
        this.shades[k] *= shades.getX(i)
        this.shades[k + 1] *= shades.getY(i)
        this.shades[k + 2] *= shades.getZ(i)
        this.shades[k + 3] = shades.getW(i)
      }
    }
    if (box) {
      for(const k of grid) this.indices.push(offset+k)
      return this
    }
    const indices = shape.index
    for (let i = 0; i < (indices?.count ?? position.count); i++) this.indices.push(offset + (indices ? indices.getX(i) : i))
    return this
  }

  block(at: V3, dims: V3, color = trim, bevel = .018, finish = 0, rot?: V3, phase = 0) {
    const shape = !this.coarse && bevel > 0 ? new RoundedBoxGeometry(...dims, 1, bevel) : new BoxGeometry(...dims)
    return this.add(shape, matrix(at, rot), color, finish, undefined, phase)
  }
  cylinder(at: V3, top: number, bottom: number, height: number, color: number, finish = 0, segments = 16, rot?: V3) {
    return this.add(new CylinderGeometry(top, bottom, height, this.coarse?Math.min(segments,12):segments), matrix(at, rot), color, finish)
  }
  lathe(at: V3, profile: Pair[], color: number, finish = 0, segments = 28, rot?: V3) {
    const shape = new LatheGeometry(profile.map(([x,y]) => new Vector2(x,y)), this.coarse?10:segments)
    return this.add(shape, matrix(at, rot), color, finish, [1.5,1])
  }
  oval(at: V3, radii: V3, color: number, finish = 0, rot?: V3, detail = 12) {
    if(this.coarse) detail=6
    return this.add(new SphereGeometry(1,detail,Math.max(this.coarse?3:5, detail >> 1)), matrix(at,rot,radii), color,finish,[.78,.64])
  }
  bar(a: V3, b: V3, width: number, color = bronze, finish = 1, segments = 8) {
    const p = new Vector3(...a), q = new Vector3(...b)
    const axis = q.clone().sub(p), orient = new Quaternion().setFromUnitVectors(new Vector3(0,1,0),axis.clone().normalize())
    const m = new Matrix4().compose(p.lerp(q, .5), orient, new Vector3(1,1,1))
    return this.add(new CylinderGeometry(width,width,axis.length(),this.coarse?3:segments,1,width<.016 || this.coarse),m,color,finish)
  }
  build() {
    const g = new BufferGeometry()
    g.setIndex(this.indices)
    g.setAttribute('position', new Float32BufferAttribute(this.positions, 3))
    g.setAttribute('normal', new Float32BufferAttribute(this.normals, 3))
    g.setAttribute('pigment', new Float32BufferAttribute(this.shades, 4))
    g.setAttribute('uv', new Float32BufferAttribute(this.uv, 2))
    return g
  }
}
