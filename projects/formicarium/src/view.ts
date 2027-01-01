// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { PerspectiveCamera, Vector3 } from 'three'
import { SurfaceWalker } from './surface'
import { Intents, LOOK } from './intents'
import { clamp, distance, mix, nodes, nearest, pointOn, smooth, Terrain, wrap, type Point } from './world'
import { Routes, visits, type Location } from './routes'
import { pageOf, type Selection } from './catalog'
import type { Worker, Colony } from './colony'

interface Frame extends Point {
  height: number
  tiltX: number
  tiltY: number
}
interface Ascent {
  yaw: number
  time: number
  over: number
  stuck: number
  focus?: Point
  settle: number
}
const fresh = (): Frame => ({ x: 0, y: 0, height: 126, tiltX: 0, tiltY: 0 })
const outward = 19.5
const focal = 0.5 / Math.tan((outward * Math.PI) / 360)
const v = new Vector3()
const fast = (a: number, b: number, t: number, tolerance = 0.0001) =>
  Math.abs(a - b) < tolerance ? b : mix(a, b, t)

export class Observer {
  readonly camera = new PerspectiveCamera(outward, 1, 0.04, 1400)
  readonly input = new Intents({
    curve: LOOK,
    bindings: { zoomIn: ['Equal', 'NumpadAdd'], zoomOut: ['Minus', 'NumpadSubtract'] },
  })
  readonly routes: Routes
  readonly surface: SurfaceWalker
  allowClimbing = true
  private ascent?: Ascent
  get ascending() {
    return !!this.ascent
  }
  ascend() {
    if (!this.ant || this.surface.active) return false
    this.stop()
    const p = this.pawn
    const yaw = this.surface.approach(p.x, p.y, p.yaw)
    if (yaw === undefined) return false
    const focus = this.mark ? nodes[this.mark] : undefined
    this.mark = null
    this.ascent = { yaw, time: 0, over: 0, stuck: 0, focus, settle: 0 }
    return true
  }
  private viewDirection = new Vector3()
  private viewTarget = new Vector3()
  get groundVisitor() {
    return this.ant && (!this.surface.active || this.surface.up.z > 0.5) ? this.pawn : undefined
  }
  get turning() {
    return this.gazing
  }
  readonly pawn = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 }
  readonly current = fresh()
  readonly target = fresh()
  width = 0
  height = 0
  portrait = false
  ant = false
  calm = false
  follow?: Worker
  selection?: Selection
  private previous?: { frame: Frame; place: Location | null; home: boolean }
  route: Point[] = []
  destination: Location | null = null
  mark: Location | null = null
  sensitivity = 1
  steps = 0
  speed = 0
  private vX = 0
  private vY = 0
  private ease = 13
  private keyTime = 0
  private noProgress = 0
  private usedAnt = false
  private home = true
  private routeBase = 0
  private gazing = 0
  private touched = false
  private fromRoom: Location | null = null
  private arrivedYaw?: number
  constructor(
    private terrain: Terrain,
    private colony?: Colony,
  ) {
    this.routes = new Routes(terrain)
    this.surface = new SurfaceWalker(terrain)
    this.input.runMode = 'hold'
  }
  get viewHeight() {
    return this.ant ? 7 : this.current.height
  }
  get full() {
    const short = this.height < 510
    const inset = Math.min(this.height * 0.175, short ? 52 : 79)
    return Math.max(210 / this.camera.aspect, (106 * this.height) / (this.height - 2 * inset))
  }
  get initial() {
    return this.portrait ? Math.min(this.full, 128) : this.full
  }
  get minimum() {
    return Math.max(4.16, 7.25 / this.camera.aspect)
  }
  get scale() {
    return 116 / this.current.height
  }
  get moving() {
    if (this.ant)
      return (
        this.ascending ||
        this.route.length > 0 ||
        this.arrivedYaw !== undefined ||
        this.speed > 0.02 ||
        Math.abs(this.gazing) > 0.008 ||
        Math.abs(this.pawn.z - this.eyeHeight()) > 0.0003
      )
    return (Object.keys(this.current) as (keyof Frame)[]).some((k) => this.current[k] !== this.target[k])
  }
  get auto() {
    return !!this.route.length
  }
  resize(w: number, h: number) {
    const old = this.full
    const resizeOverview = this.home || !this.width
    this.width = w
    this.height = h
    this.camera.aspect = w / h
    this.portrait = w / h < 1.06
    if (resizeOverview || this.target.height === old) {
      this.target.height = resizeOverview ? this.initial : this.full
    }
    this.bound()
    this.snap()
  }
  bound() {
    const t = this.target
    t.height = clamp(t.height, this.minimum, this.full)
    const a = t.height * this.camera.aspect
    const maxX = Math.max(0, 103 - 0.46 * a),
      maxY = Math.max(0, 54 - 0.39 * t.height)
    t.x = clamp(t.x, -maxX, maxX)
    t.y = clamp(t.y, -maxY, maxY)
    t.tiltX = clamp(t.tiltX, -0.224, 0.224)
    t.tiltY = clamp(t.tiltY, -0.19, 0.19)
  }
  snap() {
    Object.assign(this.current, this.target)
    // A pointer event can follow the reset key before the next animation frame.
    // Keep picking and the projection in the same coordinate system.
    this.pose()
  }
  reset(full = false) {
    this.deselect()
    this.stop()
    this.mark = null
    this.follow = undefined
    if (this.ant) {
      this.visit('queen')
      return
    }
    this.ease = 8
    this.home = !full
    Object.assign(this.target, fresh(), { height: full ? this.full : this.initial })
    if (this.calm) this.snap()
  }
  /** Zoom about a physical point on the plate. */
  zoom(multiplier: number, x = this.width * 0.5, y = this.height * 0.5) {
    if (this.ant) return
    const t = this.target
    const h = clamp(t.height / multiplier, this.minimum, this.full)
    if (!this.follow) {
      t.x += ((t.height - h) * (x - this.width * 0.5)) / this.height
      t.y -= ((t.height - h) * (y - this.height * 0.5)) / this.height
    }
    this.ease = 18
    t.height = h
    this.home = false
    if (h === this.full) {
      this.deselect()
      t.x = t.y = t.tiltX = t.tiltY = 0
      this.mark = null
      this.follow = undefined
    }
    this.bound()
    if (this.calm) this.snap()
  }
  pan(dx: number, dy: number, tilt = false) {
    this.home = false
    this.ease = 24
    if (tilt) {
      this.target.tiltX += dx * 0.0015
      this.target.tiltY -= dy * 0.0015
    } else {
      this.deselect()
      this.follow = undefined
      this.mark = null
      this.target.x -= (dx * this.target.height) / this.height
      this.target.y += (dy * this.target.height) / this.height
    }
    this.bound()
    if (this.calm) this.snap()
  }
  /** Unproject the pointer at the near surface, then at the tunnel floor. */
  ground(x: number, y: number, z = -4.2) {
    const origin = this.camera.position
    v.set((2 * x) / this.width - 1, 1 - (2 * y) / this.height, 0.3)
      .unproject(this.camera)
      .sub(origin)
    const k = (z - origin.z) / v.z
    return { x: origin.x + k * v.x, y: origin.y + k * v.y }
  }
  inspect(p: Point, h: number) {
    this.home = false
    this.ease = 8.05
    Object.assign(this.target, { x: p.x, y: p.y, height: h, tiltX: 0, tiltY: 0 })
    this.bound()
    if (this.calm) this.snap()
  }
  recenter(p: Point) {
    this.deselect()
    this.follow = undefined
    this.mark = null
    this.inspect(p, this.target.height >= this.full - 0.001 ? this.initial : this.target.height)
    this.ease = 24
  }
  select(selection: Selection) {
    if (this.ant) return
    if (!this.selection) this.previous = { frame: { ...this.target }, place: this.mark, home: this.home }
    const far = distance(selection, this.target) > this.target.height * 2
    this.follow = undefined
    this.selection = selection
    this.mark = null
    const h = selection.item.h
    this.inspect(selection, Math.max(h, (h * 0.94) / this.camera.aspect))
    if (this.calm || far) this.snap()
  }
  browse(step: number) {
    this.select(pageOf(this.selection?.item, step))
  }
  deselect(restore = false) {
    this.selection = undefined
    const previous = this.previous
    this.previous = undefined
    if (restore && previous) {
      this.mark = previous.place
      this.home = previous.home
      const far =
        distance(previous.frame, this.target) > Math.max(this.target.height, previous.frame.height) * 2
      Object.assign(this.target, previous.frame)
      if (this.home) this.target.height = this.initial
      this.bound()
      if (this.calm || far) this.snap()
    }
  }
  track(w: Worker) {
    this.deselect()
    this.mark = null
    this.follow = w
    if (w.bite && this.colony) {
      this.inspect(this.colony.haul.focus, Math.max(11.7, 11.6 / this.camera.aspect))
      return
    }
    this.inspect(w, Math.max(w.size * (w.queen ? 1.87 : 3.41), (w.size * 2.1) / this.camera.aspect))
  }
  visit(id: Location) {
    this.deselect()
    this.stop()
    this.mark = id
    this.follow = undefined
    if (this.ant) {
      this.touched = true
      const { x, y, yaw, pitch } = visits[id]
      this.setFoot(x, y, yaw, pitch)
    } else {
      this.inspect(nodes[id], Math.max(24, 34 / this.camera.aspect))
    }
  }
  broodCloseup() {
    this.switchTo(true)
    this.visit('brood')
    this.setFoot(-35.4, -20.1, -1.56, -0.47)
  }
  setFoot(x: number, y: number, yaw: number, pitch: number) {
    this.ascent = undefined
    this.surface.reset()
    const loc = this.routes.legal(x, y) ? { x, y } : this.routes.resolve({ x, y })
    Object.assign(this.pawn, loc, { z: this.elevation(loc.x, loc.y), yaw, pitch })
    this.vX = this.vY = this.speed = this.gazing = 0
    this.usedAnt = true
    if (this.ant) this.pose()
  }
  switchTo(ant: boolean) {
    if (ant === this.ant) return
    this.input.releaseAll()
    this.deselect()
    this.ant = ant
    this.stop()
    if (ant) {
      this.fromRoom = this.mark ?? null
      if (this.follow) {
        const w = this.follow
        if (w.queen) this.visit('queen')
        else if (w.bite && this.colony) {
          // Watch the shared load from beside the bend, clear of all three heads.
          const focus = this.colony.haul.focus
          const x = -61.9,
            y = 25.97
          this.setFoot(x, y, Math.atan2(focus.y - y, focus.x - x) - 0.08, -0.13)
        } else this.setFoot(w.x, w.y, w.heading, 0)
      } else if (this.mark) this.visit(this.mark)
      else if (this.current.height < 85 || this.touched) {
        const loc = this.routes.resolve(this.current),
          { trail, s } = nearest(loc)
        const a = pointOn(trail, s - 0.9),
          b = pointOn(trail, s + 0.9)
        this.setFoot(loc.x, loc.y, Math.atan2(b.y - a.y, b.x - a.x), -0.066)
      } else if (!this.usedAnt) this.visit('queen')
      this.follow = undefined
    } else if (this.touched) {
      if (this.mark) this.inspect(nodes[this.mark], Math.max(24, 34 / this.camera.aspect))
      else this.inspect(this.pawn, Math.min(53, Math.max(this.target.height, 34)))
      this.snap()
    } else this.mark = this.fromRoom
    this.touched = false
    this.pose()
  }
  floor() {
    if (!this.surface.active) return
    this.stop()
    const p = this.pawn
    this.setFoot(p.x, p.y, p.yaw, -0.07)
    this.touched = true
  }
  stop() {
    this.ascent = undefined
    this.surface.stop()
    this.route = []
    this.arrivedYaw = undefined
    this.destination = null
    this.noProgress = 0
    this.vX = this.vY = this.speed = 0
    this.input.releaseAll()
  }
  guide(to: Point, id: Location | null = null) {
    this.floor()
    this.stop()
    const path = this.routes.find(this.pawn, to)
    if (path.length < 2) return false
    this.destination = id
    this.mark = null
    this.route = path.slice(1)
    this.routeBase = distance(this.pawn, this.route[0])
    return true
  }
  turn(dx: number, dy: number) {
    this.input.turn(dx * this.sensitivity, dy * this.sensitivity)
  }
  private elevation(x: number, y: number) {
    const z = this.terrain.floor(x, y, 0.48)
    let height = Math.max(
      z + 0.785,
      this.terrain.perch(x, y, 0.22) + 0.69,
      this.terrain.foothold(x, y) + 0.93,
    )
    if (this.colony) height = this.colony.stores.support(x, y, height - 0.67) + 0.67
    if (this.colony) height = this.colony.haul.support(x, y, height - 0.67) + 0.67
    // In a tight branch two ants sometimes have to climb over one another.
    // Add the nearby abdomen or head to the same support profile as a seed.
    // This also works when the colony is frozen for a photograph.
    if (this.colony)
      for (const w of this.colony.all) {
        const dx = x - w.x,
          dy = y - w.y,
          L = w.size
        if (w.queen || Math.abs(dx) > 6 || Math.abs(dy) > 6) continue
        const c = Math.cos(w.heading),
          s = Math.sin(w.heading)
        const u = clamp(dx * c + dy * s, -0.414 * L, (w.cargo ? 0.488 : 0.293) * L)
        const gap = Math.hypot(dx - u * c, dy - u * s) - 0.134 * L
        if (gap >= 0.684) continue
        const soil = this.terrain.floor(w.x, w.y)
        const perch = this.terrain.perch(w.x + u * c, w.y + u * s, 0.21)
        const back = clamp(perch, soil, soil + 0.218 * L) + 0.318 * L
        height = Math.max(height, mix(height, back + 0.586, 1 - smooth(0.052, 0.684, gap)))
      }
    return Math.min(-1.06, height)
  }
  private eyeHeight() {
    const floor = this.elevation(this.pawn.x, this.pawn.y)
    return this.surface.active ? this.surface.height(floor) : floor
  }
  private crawl(x: number, y: number, turn: number, pace: number, dt: number) {
    const s = this.surface,
      p = this.pawn
    const path = s.advance(x, y, turn, pace, dt, this.calm)
    this.touched = true
    this.steps += path
    this.speed = dt ? path / dt : 0
    p.x = s.centre.x
    p.y = s.centre.y
    p.yaw = s.azimuth(p.yaw)
    const z = this.eyeHeight()
    p.z = clamp(
      fast(p.z, z, 1 - Math.exp(-dt * 18), 0.00025),
      z - 0.18,
      this.terrain.ceiling(p.x, p.y) - 0.32,
    )
    if (s.backOnFloor) {
      this.vX = (Math.cos(p.yaw) * y + Math.sin(p.yaw) * x) * s.speed
      this.vY = (Math.sin(p.yaw) * y - Math.cos(p.yaw) * x) * s.speed
      s.reset()
    }
  }
  private climbInput(ascent: Ascent, dt: number) {
    const p = this.pawn,
      climb = this.surface
    const rate = this.calm ? 1.52 : 2.32
    const settleTime = this.calm ? 0.88 : 0.62
    ascent.time += dt
    if (climb.active && climb.up.z < -0.99) ascent.over += dt * this.speed
    const arrived = ascent.over > 0.85
    const delta = climb.active ? climb.uphill : wrap(ascent.yaw - p.yaw)
    let turn = clamp(delta, -dt * rate, dt * rate)
    // Level a steep gaze before entering the curve, with the same bounded
    // rate as a heading change. A close wall should never snap the view.
    const level = fast(p.pitch, 0, 1 - Math.exp(-dt * 7))
    p.pitch += clamp(level - p.pitch, -dt * rate, dt * rate)
    let forward = climb.active || (Math.abs(delta) < 0.03 && Math.abs(p.pitch) < 0.09) ? 1 : 0
    ascent.stuck = forward && this.speed < 0.05 ? ascent.stuck + dt : 0
    // From a saved viewpoint, finish looking into its chamber. A manual
    // climb always keeps the direction the user chose.
    if (arrived && ascent.focus) {
      const desired = Math.atan2(ascent.focus.y - p.y, ascent.focus.x - p.x)
      const angle = wrap(p.yaw - desired) // local up points down on the ceiling
      ascent.settle += dt
      forward = 0
      turn = clamp(angle * (1 - Math.exp(-dt * 8)), -dt * rate * 0.86, dt * rate * 0.86)
      const dip = clamp(Math.atan2(4.1, distance(p, ascent.focus)) + 0.17, 0.46, 0.85)
      p.pitch = (dip - climb.incline) * smooth(0, settleTime, ascent.settle)
    }
    if (
      (arrived && (!ascent.focus || ascent.settle >= settleTime)) ||
      ascent.stuck > 0.48 ||
      ascent.time > 12
    ) {
      this.stop()
      turn = forward = 0
    }
    return { forward, turn }
  }
  private walking(dt: number) {
    const p = this.pawn,
      input = this.input
    const go = input.move(),
      look = input.look(dt)
    let x = go.x,
      y = go.y,
      turn = look.x
    if (look.x || look.y || x || y) {
      this.ascent = undefined
      this.route = []
      this.arrivedYaw = undefined
      this.destination = null
      this.mark = null
    }
    if (this.ascent) {
      const guided = this.climbInput(this.ascent, dt)
      y = guided.forward
      turn = guided.turn
    }
    this.gazing = fast(this.gazing, dt ? clamp(turn / dt, -3, 3) : 0, 1 - Math.exp(-dt * 9))
    if (this.arrivedYaw !== undefined) {
      const angle = wrap(this.arrivedYaw - p.yaw)
      p.yaw = wrap(p.yaw + clamp(angle * (1 - Math.exp(-dt * 6.8)), -dt * 2.1, dt * 2.1))
      if (Math.abs(angle) < 0.004) this.arrivedYaw = undefined
    }
    const incline = this.surface.active ? this.surface.incline : 0
    p.pitch = clamp(p.pitch + look.y, -1.47 - incline, 1.47 - incline)
    const speed = input.run ? 12 : 5.4
    if (this.surface.active) {
      this.crawl(x, y, turn, speed, dt)
      return
    }
    p.yaw = wrap(p.yaw + turn)
    let u = (Math.cos(p.yaw) * y + Math.sin(p.yaw) * x) * speed
    let v = (Math.sin(p.yaw) * y - Math.cos(p.yaw) * x) * speed
    if (this.route.length) {
      const finish = this.route.length === 1
      const target = this.route[0],
        d = distance(p, target)
      const close = d < (finish ? 0.16 : 0.44)
      // When turning next to a high grain, take the corner itself instead
      // of cutting across it under the influence of the previous velocity.
      const corner = close && !finish && !this.routes.clear(p, this.route[1], 0.96)
      if (close && (!corner || d < 0.065)) {
        if (d < 0.12) {
          this.vX = 0
          this.vY = 0
        }
        this.route.shift()
        this.noProgress = 0
        if (!this.route.length) {
          if (this.destination) {
            const a = visits[this.destination]
            this.mark = this.destination
            this.destination = null
            this.arrivedYaw = a.yaw
            p.pitch = a.pitch
          }
          this.vX = this.vY = 0
        } else this.routeBase = distance(p, this.route[0])
      } else {
        const yaw = Math.atan2(target.y - p.y, target.x - p.x)
        const next = this.route[1]
        let aim = yaw
        if (next && d < 3.6)
          aim +=
            wrap(Math.atan2(next.y - target.y, next.x - target.x) - yaw) * 0.795 * (1 - smooth(0.23, 3.6, d))
        if (finish && this.destination)
          aim += wrap(visits[this.destination].yaw - yaw) * (1 - smooth(0.07, 3.24, d))
        const delta = wrap(aim - p.yaw)
        p.yaw += clamp(delta * (1 - Math.exp(-dt * 8.8)), -dt * 2.45, dt * 2.45)
        const pitch =
          finish && this.destination
            ? mix(visits[this.destination].pitch, -0.061, smooth(0.18, 3.8, d))
            : -0.061
        p.pitch = fast(p.pitch, pitch, 1 - Math.exp(-dt * 6.5))
        const pace =
          (finish ? Math.min(d * 5.4, 5.25) : corner ? Math.min(d * 12, 4.2) : 5.25) *
          clamp(1.3 - Math.abs(delta) * 0.54, 0.15, 1)
        u = Math.cos(yaw) * pace
        v = Math.sin(yaw) * pace
        if (d >= this.routeBase - 0.025) this.noProgress += dt
        else {
          this.noProgress = 0
          this.routeBase = d
        }
        if (this.noProgress > 1.25) this.stop()
      }
    }
    const k = 1 - Math.exp(-dt * (this.route.length ? 28 : 14))
    this.vX = fast(this.vX, u, k)
    this.vY = fast(this.vY, v, k)
    if (
      (this.allowClimbing || this.ascending) &&
      (x || y) &&
      this.surface.enter(p.x, p.y, p.yaw, this.vX, this.vY, dt)
    ) {
      this.crawl(x, y, 0, speed, dt)
      return
    }
    const ox = p.x,
      oy = p.y
    const n = Math.max(1, Math.ceil((dt * Math.hypot(this.vX, this.vY)) / 0.09))
    for (let i = 0; i < n; i++) {
      const dx = (dt * this.vX) / n,
        dy = (dt * this.vY) / n
      if (!dx && !dy) break
      const q = { x: p.x, y: p.y }
      this.terrain.slide(q, dx, dy, 1.04)
      if (this.routes.legal(q.x, q.y)) {
        p.x = q.x
        p.y = q.y
      } else if (this.routes.legal(q.x, p.y)) p.x = q.x
      else if (this.routes.legal(p.x, q.y)) p.y = q.y
    }
    const passed = Math.hypot(p.x - ox, p.y - oy)
    if (passed > 0.0001) this.touched = true
    this.steps += passed
    this.speed = dt ? passed / dt : 0
    const ground = this.elevation(p.x, p.y)
    p.z = Math.max(ground - 0.205, fast(p.z, ground, 1 - Math.exp(-dt * 16), 0.001))
  }
  update(dt: number) {
    if (this.ant) this.walking(dt)
    else {
      const move = this.input.move()
      const direction = Number(this.input.held('zoomIn')) - Number(this.input.held('zoomOut'))
      if (move.x || move.y) {
        this.keyTime = Math.min(1, this.keyTime + 4 * dt)
        const d = this.height * dt * (this.input.run ? 1.38 : 0.647) * (0.6 + 0.4 * this.keyTime)
        this.pan(-move.x * d, move.y * d)
      } else this.keyTime = 0
      if (direction) this.zoom(Math.exp(dt * direction * 1.5))
      if (this.follow) {
        const target = this.follow.bite && this.colony ? this.colony.haul.focus : this.follow
        this.target.x = target.x
        this.target.y = target.y
        this.bound()
      }
      const k = this.calm ? 1 : 1 - Math.exp(-dt * this.ease)
      for (const key of Object.keys(this.current) as (keyof Frame)[]) {
        const threshold = key.startsWith('tilt') ? 0.0001 : this.current.height * 0.00017
        this.current[key] = fast(this.current[key], this.target[key], k, threshold)
      }
    }
    this.input.tick(dt)
    this.pose()
  }
  pose() {
    const c = this.camera
    if (this.ant) {
      const p = this.pawn
      const bob = this.calm ? 0 : Math.min(1, this.speed / 7) * 0.026 * Math.sin(this.steps * 6.1)
      const s = this.surface
      if (s.active) c.up.copy(s.up)
      else c.up.set(0, 0, 1)
      c.position.set(p.x, p.y, p.z).addScaledVector(c.up, bob)
      c.fov = this.portrait ? 92 : 73
      c.near = 0.038
      c.far = 41
      const direction = this.viewDirection
      if (s.active) direction.copy(s.forward)
      else direction.set(Math.cos(p.yaw), Math.sin(p.yaw), 0)
      const pitch = clamp(p.pitch + (s.active ? s.incline : 0), -1.475, 1.475)
      direction.multiplyScalar(Math.cos(pitch)).addScaledVector(c.up, Math.sin(pitch))
      c.lookAt(this.viewTarget.copy(c.position).add(direction))
    } else {
      const t = this.current
      const d = t.height * focal
      c.position.set(t.x + d * t.tiltX, t.y + d * t.tiltY, d - 3)
      c.up.set(0, 1, 0)
      c.fov = outward
      c.near = Math.max(0.12, d * 0.1)
      c.far = d + 172
      c.lookAt(t.x, t.y, -3)
    }
    c.updateProjectionMatrix()
    c.updateMatrixWorld()
  }
}
