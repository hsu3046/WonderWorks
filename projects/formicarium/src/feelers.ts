// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {
  BufferGeometry,
  DoubleSide,
  DynamicDrawUsage,
  Float32BufferAttribute,
  Group,
  Mesh,
  ShaderMaterial,
  Vector3,
} from 'three'
import type { Observer } from './view'
import type { Light } from './light'

const sides = 14,
  count = 72
const mid = new Vector3(),
  before = new Vector3(),
  after = new Vector3()
const tangent = new Vector3(),
  lateral = new Vector3(),
  normal = new Vector3()
const eyeAxis = new Vector3(0, 0, 1)

/** Curving scape, bent elbow and flagellum. The rings share vertices.
 * This keeps a continuous cuticle even as the antenna sweeps into view.
 */
export class Feelers {
  readonly group = new Group()
  private pos = new Float32BufferAttribute(new Float32Array((count + 1) * sides * 6), 3)
  private turn = 0
  private last = 0
  constructor(light: Light) {
    this.pos.setUsage(DynamicDrawUsage)
    const uv = [],
      faces = []
    for (let k = 0; k < 2; k++)
      for (let i = 0; i <= count; i++)
        for (let j = 0; j < sides; j++) {
          uv.push(i / count, j / sides)
          if (i === 0) continue
          const a = (k * (count + 1) + i) * sides + j,
            b = a - j + ((j + 1) % sides)
          faces.push(a, b, a - sides, a - sides, b, b - sides)
        }
    const geo = new BufferGeometry()
    geo.setAttribute('position', this.pos)
    geo.setAttribute('uv', new Float32BufferAttribute(uv, 2))
    geo.setIndex(faces)
    const mat = new ShaderMaterial({
      side: DoubleSide,
      depthTest: true,
      depthWrite: true,
      transparent: true,
      uniforms: light,
      vertexShader: `
        varying vec2 coord;
        varying vec3 normalV;
        void main(){
          coord=uv;
          normalV=vec3(cos(uv.y*6.283185),sin(uv.y*6.283185),1.);
          gl_Position=projectionMatrix*vec4(position,1.);
        }`,
      fragmentShader: `
        varying vec2 coord;
        varying vec3 normalV;
        void main(){
          float u=coord.x;
          vec2 band=normalize(normalV.xy);
          float ring=clamp((u-.25)*14.67,0.,11.);
          float line=smoothstep(.28,.48,abs(fract(ring)-.5))*smoothstep(.24,.28,u);
          vec3 base=mix(vec3(.045,.039,.034),vec3(.073,.057,.043),smoothstep(.08,1.,u));
          base+=vec3(.05,.036,.021)*smoothstep(.74,.96,u);
          float facing=max(.0,.7*band.y+.36*band.x);
          base*=.77+.51*facing;
          base+=vec3(.19,.148,.106)*pow(max(.0,.84*band.y+.542*band.x),14.);
          float polish=pow(max(0.,dot(band,normalize(vec2(.28,.96)))),24.);
          float detail=sin(u*763.+band.x*37.)*sin(u*89.+band.y*51.);
          base+=vec3(.095,.092,.085)*polish*(.88+.12*detail);
          base*=1.-.34*line+.043*detail;
          gl_FragColor=vec4(base,.89);
        }`,
    })
    const mesh = new Mesh(geo, mat)
    mesh.frustumCulled = false
    mesh.renderOrder = 7
    this.group.add(mesh)
  }
  draw(eye: Observer, time: number) {
    this.group.visible = eye.ant
    if (!eye.ant) return
    const c = eye.camera,
      wiggle = eye.calm ? 0 : 1
    const lens = Math.tan((c.fov * Math.PI) / 360),
      wide = Math.min(1.73, c.aspect)
    const yaw = eye.pawn.yaw - this.last
    const change = eye.surface.active ? eye.turning / 32 : Math.atan2(Math.sin(yaw), Math.cos(yaw))
    this.last = eye.pawn.yaw
    this.turn = 0.8 * this.turn + 0.2 * Math.max(-0.8, Math.min(0.8, change * 2))
    for (let k = 0; k < 2; k++) {
      const side = k * 2 - 1,
        t = time * 1.61 + side * 1.19
      const sweep =
        wiggle * (0.042 * Math.sin(t) + 0.041 * Math.sin(t * 0.69) + 0.022 * Math.sin(eye.steps * 2.04))
      const x = side * (0.767 + sweep) + this.turn * 0.104
      const y = -0.722 + wiggle * (0.041 * Math.sin(t * 1.43) + 0.032 * Math.sin(t * 0.31))
      const curve = (target: Vector3, i: number) => {
        const v = i / 12,
          u = (i - 12) / 36
        const a = side * 0.515
        let xx = x,
          yy = y,
          d = 0.48
        if (i < 12) {
          xx = a + v * (x - a) + side * 0.022 * v * (1 - v)
          yy = -1.24 + v * (y + 1.24) + 0.1 * v * (1 - v)
          d = 0.19 + 0.29 * v
        } else {
          xx -= side * (0.201 * u + 0.052 * wiggle * u * Math.sin(t * 0.89) - 0.071 * Math.sin(Math.PI * u))
          yy += u * 0.174 + 0.094 * Math.sin(u * Math.PI) + 0.051 * u * wiggle * Math.cos(t * 1.16)
          d += 0.541 * u
        }
        const bend = Math.max(0, 1 - Math.abs(i - 12) * 0.4) ** 2
        return target.set((xx - side * 0.012 * bend) * d * lens * wide, (yy - 0.018 * bend) * d * lens, -d)
      }
      for (let i = 0; i <= count; i++) {
        curve(mid, i)
        tangent.subVectors(curve(after, i + 1), curve(before, i - 1)).normalize()
        lateral.crossVectors(tangent, eyeAxis).normalize()
        normal.crossVectors(tangent, lateral).normalize()
        const f = (i - 12) / (count - 12)
        const ring = 0.91 - 0.077 * Math.cos(f * 11 * Math.PI * 2)
        const thickness = 0.00422 * Math.min(1.65, Math.max(0.67, wide))
        const r =
          thickness *
          (i <= 12 ? 1.17 - (0.15 * i) / 12 : ring * (1 + f * 0.18)) *
          (i === count ? 0.18 : i === count - 1 ? 0.81 : 1)
        for (let j = 0; j < sides; j++) {
          const theta = (j / sides) * Math.PI * 2
          const a = r * Math.cos(theta),
            b = r * Math.sin(theta)
          this.pos.setXYZ(
            (k * (count + 1) + i) * sides + j,
            mid.x + a * lateral.x + b * normal.x,
            mid.y + a * lateral.y + b * normal.y,
            mid.z + a * lateral.z + b * normal.z,
          )
        }
      }
    }
    this.pos.needsUpdate = true
  }
}
