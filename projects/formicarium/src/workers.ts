// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { length, breadth, thickness } from './haul'
import { eggShell } from './egg'
import {
  CylinderGeometry,
  Euler,
  Group,
  LatheGeometry,
  Matrix4,
  Quaternion,
  SphereGeometry,
  Vector2,
  Vector3,
  Frustum,
  Sphere,
  type PerspectiveCamera,
} from 'three'
import { Batch, type Tint } from './batch'
import { setae } from './setae'
import { Colony, type Worker } from './colony'
import { cargoLength, grip, type Cargo, type Store } from './delivery'
import type { Library } from './library'
import type { Light, Shadows } from './light'
import { clamp, mix, smooth, TAU, Terrain, wrap } from './world'

const pale: Tint = [1, 0.923, 0.733],
  black: Tint = [0.028, 0.017, 0.012],
  warm: Tint = [0.09, 0.067, 0.049],
  tip: Tint = [0.152, 0.102, 0.063]
const scaleRotation = new Quaternion()
function profile(values: [number, number][], segments: number) {
  return new LatheGeometry(
    values.map(([r, y]) => new Vector2(r, y)),
    segments,
  )
}
function limb() {
  return profile(
    [
      [0.25, -0.5],
      [0.9, -0.45],
      [1, -0.24],
      [0.85, 0.17],
      [0.53, 0.45],
      [0.62, 0.48],
      [0.32, 0.5],
    ],
    12,
  )
}

// The rigid scan pieces turn about the neck and petioles. Each side has
// three articulated legs, with the front and hind in one tripod.
class Level {
  readonly head: Batch
  readonly thorax: Batch
  readonly gaster: Batch
  readonly shell: Batch
  readonly eye: Batch
  readonly leg: Batch
  readonly feeler: Batch
  readonly bead: Batch
  readonly all: Batch[]
  readonly velvet: Batch[] = []
  constructor(lib: Library, root: Group, light: Light, far: boolean, tiny = false) {
    const part = (name: string) => lib.shapes[name + (tiny ? '-tiny' : far ? '-far' : '-near')]
    const ball = new SphereGeometry(0.5, tiny ? 4 : far ? 6 : 16, tiny ? 3 : far ? 4 : 12)
    const rod = new CylinderGeometry(0.66, 1, 1, tiny ? 3 : 5, 1, true)
    this.head = new Batch(root, part('head'), 128, light, 0, undefined, true)
    this.thorax = new Batch(root, part('thorax'), 128, light, 0, undefined, true)
    this.gaster = new Batch(root, part('gaster'), 128, light, 8, undefined, true)
    this.eye = new Batch(root, ball, 256, light, 2, undefined, true)
    this.shell = new Batch(root, ball, 512, light, 0, undefined, true)
    this.leg = new Batch(root, far ? rod : limb(), 3500, light, 1, undefined, true)
    this.feeler = new Batch(
      root,
      far
        ? rod
        : profile(
            [
              [0.61, -0.5],
              [0.87, -0.41],
              [1, 0.2],
              [0.94, 0.39],
              [0.58, 0.5],
            ],
            7,
          ),
      3500,
      light,
      1,
      undefined,
      true,
    )
    this.bead = new Batch(
      root,
      new SphereGeometry(0.5, far ? 7 : 12, far ? 5 : 8),
      3500,
      light,
      1,
      undefined,
      true,
    )
    if (!far) {
      for (const [i, key] of ['head', 'thorax', 'gaster'].entries()) {
        const hairs = setae(part(key), 232812 + i * 31, [490, 345, 621][i])
        this.velvet.push(new Batch(root, hairs, 128, light, 13, undefined, true))
      }
    }
    this.all = [
      ...this.velvet,
      this.head,
      this.thorax,
      this.gaster,
      this.eye,
      this.shell,
      this.leg,
      this.feeler,
      this.bead,
    ]
  }
}
// Longest femur or tibia, in body lengths. A stride on level ground stays below it.
const limbLimit = 0.3
/** Bring b back to at most this distance from a. */
function within(a: Vector3, b: Vector3, reach: number) {
  const d = a.distanceTo(b)
  if (d > reach) b.lerpVectors(a, b, reach / d)
}
interface Foot {
  plant: Vector3
  phase: number
}
const foot = (): Foot => ({ plant: new Vector3(), phase: -1 })

// A frame-local pool avoids allocating thousands of small vectors per draw.
const vectors = Array.from({ length: 200 }, () => new Vector3())
let index = 0
function vec() {
  return vectors[index++]
}
const identity = new Quaternion()
const attitude = new Quaternion(),
  headPose = new Quaternion(),
  bellyPose = new Quaternion()
const eyes = new Quaternion(),
  orient = new Euler()
const landed = new Quaternion(),
  point = new Vector3()
const seedTint: Tint = [1.026, 1.063, 1.125]

export class Workers {
  readonly root = new Group()
  private tiny: Level
  private near: Level
  private far: Level
  readonly parcels: Record<Cargo, Batch>
  private husks: Batch
  private overHusk = false
  private underfoot: Store[] = []
  private feet: Foot[][]
  private frustum = new Frustum()
  private clipMatrix = new Matrix4()
  private sphere = new Sphere()
  private abscissa = new Float32Array(13)
  private clearance = new Float32Array(13)
  private supporting = new Float32Array(11)
  private angles = new Float32Array(128)
  private heights = new Float32Array(128).fill(-10)
  private instants = new Float32Array(128).fill(-1)
  constructor(
    lib: Library,
    private world: Terrain,
    light: Light,
    private shadows: Shadows,
    readonly colony: Colony,
  ) {
    this.tiny = new Level(lib, this.root, light, true, true)
    this.near = new Level(lib, this.root, light, false)
    this.far = new Level(lib, this.root, light, true)
    this.husks = new Batch(this.root, lib.shapes.sunflower, 2, light, 3, lib.textures.sunflower, true)
    this.parcels = {
      wheat: new Batch(this.root, lib.shapes.wheat, 128, light, 3, lib.textures.wheat, true),
      fennel: new Batch(this.root, lib.shapes.fennel, 128, light, 3, lib.textures.fennel, true),
      pearl: new Batch(this.root, eggShell(), 128, light, 10, undefined, true),
    }
    this.feet = colony.all.map(() => Array.from({ length: 6 }, foot))
  }
  private hidden(w: Worker, eye: Vector3, dist: number) {
    if (dist < 10) return false
    const normalX = (w.y - eye.y) / dist,
      normalY = (eye.x - w.x) / dist
    for (const k of [0, -0.48, 0.48]) {
      const dx = w.x - eye.x + k * normalX * w.size
      const dy = w.y - eye.y + k * normalY * w.size
      let clear = true
      for (let j = 1; j < dist - w.size * 0.4; j += 0.64) {
        if (this.world.clearance(eye.x + (dx * j) / dist, eye.y + (dy * j) / dist) < -0.2) {
          clear = false
          break
        }
      }
      if (clear) return false
    }
    return true
  }
  draw(time: number, camera: PerspectiveCamera, walk: boolean, transit = false) {
    const batches = [
      ...this.near.all,
      ...this.far.all,
      ...this.tiny.all,
      ...Object.values(this.parcels),
      this.husks,
    ]
    for (const b of batches) b.clear()
    camera.updateMatrixWorld()
    this.frustum.setFromProjectionMatrix(
      this.clipMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    )
    for (const seed of [this.colony.haul.seed, this.colony.haul.deposit]) {
      if (!seed.visible) continue
      const { x, y, z, yaw, pitch, roll, lift } = seed
      const depth = this.world.floor(x, y) - z
      if (depth > 0.83 && y < this.world.top(x)) continue
      landed.setFromEuler(orient.set(roll, pitch, yaw, 'ZYX'))
      this.husks.push(point.set(x, y, z), landed, length, breadth, thickness, [1.28, 1.1, 0.98])
      const shade = 1 - smooth(0.13, 0.72, depth)
      this.shadows.drop(x + 0.16, y - 0.19, 2.04, 1.29, yaw, 0.81 * shade)
      this.shadows.drop(x, y, 1.52, 0.87, yaw, (0.85 - 0.38 * lift) * shade)
    }
    for (const drop of this.colony.stores.loose) {
      point.set(drop.x, drop.y, drop.z)
      this.sphere.center.copy(point)
      this.sphere.radius = drop.length * 0.65
      if (!this.frustum.intersectsSphere(this.sphere)) continue
      landed.setFromEuler(orient.set(0, drop.pitch, drop.yaw, 'ZYX'))
      this.package(drop.kind, point, landed, drop.length)
      this.shadows.drop(
        drop.x,
        drop.y,
        drop.length * 0.72,
        drop.breadth * 0.94,
        drop.yaw,
        0.72 * (1 - smooth(32, 59, drop.age)),
      )
    }
    for (const w of this.colony.all) {
      const z = this.world.floor(w.x, w.y)
      this.sphere.center.set(w.x, w.y, z + w.size * 0.15)
      this.sphere.radius = w.size * 0.86
      if (!this.frustum.intersectsSphere(this.sphere)) continue
      const d = camera.position.distanceTo(this.sphere.center)
      if (walk && (d > 35 || d < w.size * 0.115 || this.hidden(w, camera.position, d))) continue
      const fraction = w.size / (d * 2 * Math.tan((camera.fov * Math.PI) / 360))
      const close = fraction > (transit ? 0.53 : 0.214) || (w.queen && fraction > 0.125)
      this.overHusk = w.x < -53 && w.y > 21 && (!w.bite || this.colony.haul.phase === 'return')
      this.underfoot.length = 0
      for (const grain of this.colony.stores.loose) {
        const reach = 0.64 * w.size + 1.36
        if (Math.abs(grain.x - w.x) < reach && Math.abs(grain.y - w.y) < reach) this.underfoot.push(grain)
      }
      this.pose(
        w,
        close ? this.near : fraction < 0.062 ? this.tiny : this.far,
        time,
        z,
        close,
        walk && d < w.size * 1.08 ? camera.position : null,
      )
    }
    for (const b of batches) b.done()
  }
  private package(kind: Cargo, p: Vector3, q: Quaternion, length: number) {
    const egg = kind === 'pearl'
    this.parcels[kind].push(
      p,
      q,
      length,
      length * (egg ? 0.53 : 1),
      length * (egg ? 0.54 : 1),
      egg ? pale : seedTint,
    )
  }
  private support(x: number, y: number, base = this.world.support(x, y)) {
    if (this.overHusk) base = this.colony.haul.support(x, y, base)
    return this.underfoot.length ? this.colony.stores.support(x, y, base, this.underfoot) : base
  }

  /** Find the lowest tilted chassis that clears both ends, the petioles
   * and the mandibles. Three lateral samples at each station protect a flank
   * sloping across the edge of a seed. The lower envelope is convex in tilt,
   * so interpolating feasible pitch/height pairs always remains feasible.
   */
  private back(w: Worker, c: number, s: number, z: number, t: number) {
    const L = w.size,
      end = w.queen ? -0.65 : -0.55
    const heights = this.clearance,
      xs = this.abscissa
    const sense = (u: number, v: number) => {
      const x = w.x + c * u - s * v,
        y = w.y + s * u + c * v
      const bank = Math.min(this.world.height(x, y), z + 0.21 * L)
      return this.support(x, y, bank + this.world.pile(x, y))
    }
    for (let i = 0; i < 13; i++) {
      const u = mix(end, w.queen ? 0.345 : 0.404, i / 12)
      const bulb = u < -0.245,
        face = u > 0.145
      const b = bulb ? (w.queen ? 0.108 : 0.079) : face ? 0.079 : 0.053
      const lower = face ? 0.132 : bulb ? (w.queen ? 0.11 : 0.101) : 0.105
      const x = u * L,
        y = b * L
      xs[i] = x
      const support = Math.max(sense(x, 0), sense(x, y) - L * 0.012, sense(x, -y) - L * 0.012)
      heights[i] = support + L * lower
    }
    let lowest = Infinity
    for (let j = 0; j <= 10; j++) {
      const pitch = (j - 5) * 0.088
      let h = z + L * (w.queen ? 0.124 : 0.132)
      for (let i = 0; i < 13; i++) h = Math.max(h, heights[i] + pitch * xs[i])
      this.supporting[j] = h + L * 0.112 * pitch * pitch
      lowest = Math.min(lowest, this.supporting[j])
    }
    let target = 0,
      sum = 0
    for (let j = 0; j <= 10; j++) {
      const weight = Math.exp(((lowest - this.supporting[j]) * 67) / L)
      target += weight * ((j - 5) * 0.088)
      sum += weight
    }
    const id = w.id,
      dt = t - this.instants[id],
      first = dt < -0.0001 || dt > 0.27 || this.instants[id] < 0
    const pitch = first ? target / sum : mix(this.angles[id], target / sum, 1 - Math.exp(-dt * 17.5))
    this.angles[id] = pitch
    this.instants[id] = t
    let wanted = z + L * (w.queen ? 0.124 : 0.132)
    for (let i = 0; i < 13; i++) wanted = Math.max(wanted, heights[i] + pitch * xs[i])
    const h = first
      ? wanted
      : Math.max(
          wanted - 0.007 * L,
          mix(this.heights[id], wanted, 1 - Math.exp(-dt * (wanted > this.heights[id] ? 33 : 14))),
        )
    this.heights[id] = h
    return h
  }

  private pose(w: Worker, set: Level, t: number, z: number, fine: boolean, visitor: Vector3 | null) {
    index = 0
    const L = w.size,
      q = w.queen,
      a = w.heading,
      v = w.seed
    const tiny = set === this.tiny
    const large = q ? 0 : clamp((L - 2.3) * 1.08, 0, 1)
    const c = Math.cos(a),
      s = Math.sin(a)
    const moving = clamp(w.speed / 1.53, 0, 1)
    // Phase is distance driven. On a pivot the feet on opposite sides
    // describe opposing arcs. Backing up reverses the sweep of the legs.
    const stride = 0.355
    const step = w.travel / (L * stride)
    const forward = w.motion.drive
    const rotation = w.motion.pivot
    const nod = Math.sin(step * TAU * 2) * moving
    const centreHeight = q ? z + L * 0.126 : this.back(w, c, s, z, t)
    const center = vec().set(w.x, w.y, Math.min(0.08, centreHeight + L * (nod * 0.0037)))
    const tilt = this.angles[w.id]
    attitude.setFromEuler(orient.set(0.035 * Math.sin(step * TAU) * moving, tilt, a, 'ZYX'))
    const body = (x: number, y: number, h: number) =>
      vec()
        .set(x * L, y * L, h * L)
        .applyQuaternion(attitude)
        .add(center)
    // The head and feelers lead a change of bearing. A worker gripping a
    // grain keeps its mandibles closer to the axis of its body.
    const scanning = 0.118 * Math.sin(t * 3.1 + v) + 0.051 * Math.sin(t * 6.8 + v)
    let yaw = (w.cargo ? 0.52 : 0.83) * w.motion.gaze + scanning * (1 - 0.58 * moving) + nod * 0.021
    const hold = grip(w)
    let headPitch =
      (q ? 0.32 : 0.37) - 0.09 * Math.cos(t * 2.49 + v) + (w.cargo ? 0.402 - 0.642 * hold : 0.045)
    const bite = w.bite
    if (bite && bite.weight > 0) {
      const dx = bite.x - center.x - 0.112 * L * c,
        dy = bite.y - center.y - 0.112 * L * s
      const aim = wrap(Math.atan2(dy, dx) - a)
      yaw = mix(yaw, clamp(aim, -0.78, 0.78), bite.weight)
      const jawPitch = Math.atan2(center.z + 0.05 * L - bite.z, Math.hypot(dx, dy)) - tilt
      headPitch = mix(headPitch, clamp(jawPitch, -0.58, 0.64), bite.weight)
    }
    // A cool black cuticle with a faint brown undertone. Shape comes
    // from the reflected window, with warmer, more translucent joints.
    const honey = large * 0.017 + 0.004 * Math.sin(v)
    const headTint: Tint = q
      ? [0.047, 0.041, 0.038]
      : [0.045 + honey, 0.039 + honey * 0.51, 0.038 + honey * 0.19]
    const chest: Tint = q
      ? [0.041, 0.038, 0.039]
      : [0.038 + honey * 0.52, 0.035 + honey * 0.26, 0.036 + honey * 0.16]
    const legs: Tint = [0.074 + honey, 0.054 + honey * 0.6, 0.04 + honey * 0.2]
    const carapace: Tint = [0.034, 0.032, 0.036]
    const thoraxScale = q ? 1.34 : 1
    set.thorax.push(
      body(0, 0, q ? 0.019 : 0),
      attitude,
      L * 0.272,
      L * 0.162 * thoraxScale,
      L * 0.156 * thoraxScale,
      chest,
    )
    set.shell.push(body(0.126, 0, -0.016), attitude, L * 0.081, L * 0.084, L * 0.081, chest)
    const root = body(0.112, 0, 0.004)
    headPose.copy(attitude).multiply(scaleRotation.setFromEuler(orient.set(0, headPitch, yaw, 'ZYX')))
    const head = (x: number, y: number, h: number) =>
      vec()
        .set(x * L, y * L, h * L)
        .applyQuaternion(headPose)
        .add(root)
    const hs = q ? 0.81 : 0.9 + 0.23 * large
    const headX = 0.275 * hs,
      headY = 0.224 * hs,
      headZ = 0.179 * hs
    const headPoint = head(headX * 0.49, 0, 0.055)
    set.head.push(headPoint, headPose, L * headX, L * headY, L * headZ, headTint)
    const butt = q ? 0.47 : 0.345
    const breathing = Math.sin(t * 2.69 + v)
    const tailYaw = 0.039 * Math.sin(step * TAU) + 0.023 * breathing
    bellyPose
      .copy(attitude)
      .multiply(scaleRotation.setFromEuler(orient.set(0, 0.185 + 0.027 * breathing, tailYaw, 'ZYX')))
    const end = body(-0.192 - butt * 0.45, tailYaw * -0.22, 0.034 + 0.008 * breathing)
    set.gaster.push(
      end,
      bellyPose,
      L * butt,
      L * (q ? 0.285 : 0.218),
      L * (q ? 0.26 : 0.207) * (1 + 0.013 * breathing),
      carapace,
    )
    if (fine) {
      const amber: Tint = [0.35, 0.288, 0.191]
      set.velvet[0].push(headPoint, headPose, L * headX, L * headY, L * headZ, amber)
      set.velvet[1].push(
        body(0, 0, q ? 0.019 : 0),
        attitude,
        L * 0.272,
        L * 0.162 * thoraxScale,
        L * 0.156 * thoraxScale,
        amber,
      )
      set.velvet[2].push(
        end,
        bellyPose,
        L * butt,
        L * (q ? 0.285 : 0.218),
        L * (q ? 0.26 : 0.207) * (1 + 0.013 * breathing),
        [0.37, 0.241, 0.134],
      )
    }
    set.shell.push(body(-0.143, 0, -0.019), attitude, 0.089 * L, 0.074 * L, 0.088 * L, chest)
    set.shell.push(body(-0.198, 0, 0.002), attitude, 0.077 * L, 0.084 * L, 0.071 * L, chest)
    const shadow = (p: Vector3, rx: number, ry: number, alpha: number) => {
      this.shadows.drop(p.x + L * 0.043, p.y - L * 0.039, L * rx, L * ry, a, alpha)
    }
    shadow(end, butt * 0.89, 0.216, 0.91)
    shadow(headPoint, 0.223, 0.185, 0.94)
    shadow(center, 0.28, 0.186, 0.84)
    shadow(end, butt * 0.6, 0.127, 0.54)
    shadow(center, 0.5, 0.26, 0.36)

    const contact = (a: Vector3, b: Vector3, opacity: number, radius: number) => {
      const az = Math.max(0, a.z - z),
        bz = Math.max(0, b.z - z)
      const x = a.x + 0.19 * az,
        y = a.y - 0.29 * az
      const dx = b.x + 0.19 * bz - x,
        dy = b.y - 0.29 * bz - y
      const width = radius + 0.083 * (az + bz)
      const span = Math.sqrt(dx * dx + dy * dy) * 0.5
      this.shadows.drop(
        x + dx * 0.5,
        y + dy * 0.5,
        span + width,
        width,
        Math.atan2(dy, dx),
        opacity,
        span / (span + width),
      )
    }

    if (w.cargo) {
      const p = head(headX + 0.056, 0, 0.051)
      const length = cargoLength(w)
      eyes
        .copy(headPose)
        .multiply(scaleRotation.setFromEuler(orient.set(0.3, -0.43, 1.11 + 0.25 * Math.sin(v))))
      if (w.parcel) {
        const parcel = w.parcel
        p.lerp(point.set(parcel.x, parcel.y, parcel.z), 1 - hold)
        eyes.slerp(landed.setFromEuler(orient.set(0, parcel.pitch, parcel.yaw, 'ZYX')), 1 - hold)
      }
      this.package(w.cargo, p, eyes, length)
      shadow(p, 0.23, 0.21, 0.55)
    }
    // Fold a near-side limb at its joints as another ant passes. This
    // also keeps a sweeping antenna from crossing through the camera.
    // Tuck near-side toes and feelers during a close pass. Shorten the
    // reach progressively, before a foot could meet a neighbour's body.
    const tuck = [0, 0]
    if (!q)
      for (const other of this.colony.all) {
        if (other === w) continue
        const dx = other.x - w.x,
          dy = other.y - w.y,
          range = L + other.size
        if (dx * dx + dy * dy > range * range) continue
        const fwd = dx * c + dy * s,
          across = dy * c - dx * s
        const k =
          (1 - smooth(0.24, 0.486, Math.abs(across) / range)) *
          (1 - smooth(0.23, 0.58, Math.abs(fwd) / range))
        const i = across > 0 ? 1 : 0
        tuck[i] = Math.max(tuck[i], k)
      }
    const deflect = (point: Vector3, reach: number, feeler = false) => {
      if (feeler && bite && bite.weight > 0) {
        const h = this.colony.haul.support(point.x, point.y, point.z - 0.045)
        point.z = mix(point.z, h + 0.045, bite.weight)
      }
      if (!visitor) return
      const d = visitor.distanceTo(point)
      if (d > reach) return
      const toBody = vec().subVectors(center, visitor).normalize()
      const normal = vec().subVectors(point, visitor)
      normal.addScaledVector(toBody, 0.36 * reach)
      if (normal.lengthSq() < 0.006) normal.copy(toBody)
      point.addScaledVector(normal.normalize(), (reach - d) * 0.86)
    }
    for (const side of [-1, 1]) {
      if (fine || bite) {
        const jaw = head(headX * 0.79, side * 0.049, 0.037)
        const tip = head(headX + 0.054, side * 0.014, 0.023)
        if (bite && bite.weight > 0)
          tip.lerp(vec().set(bite.x - side * s * 0.029, bite.y + side * c * 0.029, bite.z), bite.weight)
        const elbow = vec().lerpVectors(jaw, tip, 0.54)
        elbow.x -= s * 0.027 * L * side
        elbow.y += c * 0.027 * L * side
        elbow.z += L * 0.009
        set.leg.segment(jaw, elbow, L * 0.026, legs)
        set.feeler.segment(elbow, tip, L * 0.018, black)
      }
      const eyepoint = head(0.349 * headX, side * 0.452 * headY, 0.055 + 0.149 * headZ)
      if (!tiny) set.eye.push(eyepoint, headPose, 0.045 * L * hs, 0.023 * L * hs, 0.04 * L * hs, black)
      // The scape and the jointed flagellum sweep independently on each side.
      const phase = t * (q ? 1.73 : 4.2) + v * 8 + side * 0.81
      const sweep =
        0.54 - tuck[side > 0 ? 1 : 0] * 0.27 + 0.28 * Math.sin(phase) + 0.16 * Math.cos(phase * 1.73)
      const sensitivity = 0.03 * Math.sin(phase * 1.1)
      const x = 0.682 * headX,
        y = 0.224 * headY
      const base = head(x, side * y, 0.113)
      const ax = x + 0.155 * Math.cos(sweep + 0.24 + (bite?.weight ?? 0) * 0.26)
      const ay = y + 0.155 * Math.sin(sweep + 0.24 + (bite?.weight ?? 0) * 0.26)
      const elbow = head(ax, side * ay, 0.214 + sensitivity)
      deflect(elbow, 0.75, true)
      within(base, elbow, 0.21 * L)
      set.feeler.segment(base, elbow, L * (fine ? 0.007 : 0.011), legs)
      let prev = elbow
      const segments = fine ? 10 : tiny ? 1 : 3
      for (let k = 1; k <= segments; k++) {
        const u = k / segments
        const point = head(
          ax + u * 0.183,
          side * (ay + u * (0.038 + 0.057 * Math.sin(phase * 0.83)) - 0.054 * u * u),
          0.214 + 0.09 * u - 0.057 * u * u + sensitivity + 0.024 * u * Math.sin(phase * 1.37),
        )
        deflect(point, 0.66, true)
        within(prev, point, (0.25 / segments) * L)
        if (fine) set.bead.push(point, identity, 0.012 * L, 0.012 * L, 0.012 * L, tip)
        set.feeler.segment(prev, point, (fine ? 0.007 : 0.011) * L * (0.9 + 0.33 * u), u < 0.6 ? legs : tip)
        prev = point
      }
      for (let j = 0; j < 3; j++) {
        const footState = this.feet[w.id][j + (side > 0 ? 3 : 0)]
        const offset = j === 1 ? 0.5 : 0
        const stroke = (step + offset + (side < 0 ? 0.5 : 0)) % 1
        const height = stroke > 0.57 ? Math.sin(((stroke - 0.57) / 0.43) * Math.PI) : 0
        const stance = stroke <= 0.57 ? 0.285 - stroke : -0.285 + 0.57 * smooth(0.57, 1, stroke)
        const baseX = [0.356, -0.038, -0.447][j],
          baseY = [0.29, 0.384, 0.31][j] * side * (1 - 0.45 * tuck[side > 0 ? 1 : 0])
        const bend = rotation * stance
        const ca = Math.cos(bend),
          sa = Math.sin(bend)
        const localX = baseX * ca - baseY * sa + stride * stance * forward
        const localY = baseX * sa + baseY * ca
        const target = vec().set(w.x + L * (localX * c - localY * s), w.y + L * (localX * s + localY * c), 0)
        if (visitor) {
          const dx = target.x - visitor.x,
            dy = target.y - visitor.y
          const r = Math.hypot(dx, dy)
          if (r < 1.34) {
            const k = 0.49 * (1 - smooth(0.25, 1.34, r))
            target.x = mix(target.x, w.x, k)
            target.y = mix(target.y, w.y, k)
          }
        }
        // Land once per stance. Keep planted toes fixed in world space,
        // even when the body pivots above them. If the leg was beyond
        // reach (a culled animal or a sudden turn), correct just the excess.
        const diff = target.distanceToSquared(footState.plant)
        if (footState.phase < 0 || stroke < footState.phase || stroke > 0.57 || diff > (L * 0.4) ** 2) {
          footState.plant.copy(target)
        } else if (diff > (L * 0.091) ** 2) {
          footState.plant.lerp(target, 1 - (L * 0.091) / Math.sqrt(diff))
        }
        footState.phase = stroke
        const toe = vec().copy(footState.plant)
        toe.z = this.support(toe.x, toe.y)
        const jointX = [0.084, 0.0, -0.079][j]
        const coxa = body(jointX + 0.015 * (1 - j), side * 0.083, -0.055)
        // A foot hitting a steep wall lands on the bank instead of passing through it.
        for (
          let k = 0;
          k < 6 && toe.z > center.z + 0.087 * L && this.world.clearance(toe.x, toe.y) < 0.7;
          k++
        ) {
          toe.x = mix(toe.x, w.x, 0.13)
          toe.y = mix(toe.y, w.y, 0.13)
          toe.z = this.support(toe.x, toe.y)
        }
        // An ant astride a beetle or a fly stands higher than its legs are long.
        // Draw the foot in until it finds a hold on the shell. With none in
        // reach the leg hangs free, at the length it has on level ground.
        const span = (q ? 0.68 : 0.6) * L
        for (let k = 0; k < 9 && toe.distanceTo(coxa) > span; k++) {
          toe.x = mix(toe.x, coxa.x, 0.14)
          toe.y = mix(toe.y, coxa.y, 0.14)
          toe.z = this.support(toe.x, toe.y)
        }
        within(coxa, toe, span)
        toe.z += L * (0.008 + height * 0.071 * moving)
        const hip = body(jointX, 0.043 * side, -0.027)
        const ankle = vec().lerpVectors(coxa, toe, 0.83)
        ankle.z = toe.z + L * 0.036
        const knee = vec().lerpVectors(coxa, ankle, 0.48)
        const lean = ([0.029, -0.031, -0.092][j] - 0.28 * (localX - baseX)) * L
        knee.x += c * lean - s * side * L * 0.022
        knee.y += s * lean + c * side * L * 0.022
        const reach = coxa.distanceTo(ankle) / L
        const radius = j === 2 ? 0.22 : 0.18
        knee.z += L * Math.sqrt(Math.max(0.008, radius ** 2 - reach ** 2 * 0.25))
        deflect(knee, 0.79)
        deflect(ankle, 0.71)
        // Folding a limb away from the camera turns its joints. It never
        // stretches the parts between them.
        within(coxa, knee, limbLimit * L)
        within(knee, ankle, limbLimit * L)
        within(ankle, toe, 0.13 * L)
        if (!tiny) set.leg.segment(hip, coxa, 0.019 * L, legs)
        set.leg.segment(tiny ? hip : coxa, knee, (tiny ? 0.019 : 0.015) * L, legs)
        set.leg.segment(knee, tiny ? toe : ankle, (tiny ? 0.014 : 0.0115) * L, legs)
        if (!tiny) set.feeler.segment(ankle, toe, (fine ? 0.0068 : 0.01) * L, warm)
        if (fine) {
          set.bead.push(knee, identity, 0.023 * L, 0.023 * L, 0.023 * L, legs)
          set.bead.push(coxa, identity, 0.03 * L, 0.03 * L, 0.03 * L, legs)
          const claw = vec().lerpVectors(ankle, toe, 1.21)
          claw.z = toe.z - 0.003 * L
          set.feeler.segment(toe, claw, 0.0052 * L, tip)
        }
        if (fine || q) {
          contact(coxa, knee, 0.27, 0.026 * L)
          contact(knee, ankle, 0.35, 0.02 * L)
          contact(ankle, toe, 0.56, 0.018 * L)
        }
        if (!tiny)
          this.shadows.drop(
            toe.x,
            toe.y,
            0.08 * L,
            0.029 * L,
            Math.atan2(toe.y - ankle.y, toe.x - ankle.x),
            0.62 - height * 0.35,
          )
      }
    }
  }
}
