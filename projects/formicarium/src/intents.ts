// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Keyboard and thumb-stick state adapted from the Wonderworks Three.js controls.

/** How a held arrow key turns the view. Angles are radians. */
export interface AimCurve {
  /** What every press turns at once, however short it is. */
  tap: number
  /** Speed at first, for a small correction. */
  slow: number
  /** Speed of a key that has been down for `wait` + `rise` seconds. */
  fast: number
  wait: number
  rise: number
  /** Share of that when the view moves up or down. */
  nod: number
}
/** For aiming at things: a tap moves a quarter of a degree, a held key turns half round in about 1.5 s. */
export const AIM: AimCurve = { tap: 0.0044, slow: 0.1, fast: 2.4, wait: 0.05, rise: 0.35, nod: 0.65 }
/** For looking around a place: almost full speed at once. */
export const LOOK: AimCurve = { tap: 0.012, slow: 0.7, fast: 1.4, wait: 0, rise: 0.12, nod: 0.72 }

/** Radians a second for an arrow key that has been down for `held` seconds. */
export function turnSpeed({ slow, fast, wait, rise }: AimCurve, held: number): number {
  const u = Math.min(1, Math.max(0, (held - wait) / rise))
  return slow + (fast - slow) * u * u * (3 - 2 * u)
}

/** Radians a pixel for a dragged view: slow drags are precise, quick ones carry the view round. */
export function dragGain(pixelsPerSecond: number): number {
  const u = Math.min(1, Math.max(0, (pixelsPerSecond - 90) / 1010))
  return 0.0019 + 0.0029 * u * u * (3 - 2 * u)
}

/** Physical key positions, `Mouse0`–`Mouse2`, or any name that an on-screen button passes to `press`. */
export type Bindings = Record<string, string[]>
export const BINDINGS: Bindings = {
  ahead: ['KeyW'],
  back: ['KeyS'],
  left: ['KeyA'],
  right: ['KeyD'],
  lookLeft: ['ArrowLeft'],
  lookRight: ['ArrowRight'],
  lookUp: ['ArrowUp'],
  lookDown: ['ArrowDown'],
  run: ['ShiftLeft', 'ShiftRight'],
  main: ['Space', 'Mouse0'],
  aim: ['Mouse2'],
  use: ['KeyE'],
  reload: ['KeyR'],
  pause: ['Escape', 'KeyP'],
}

interface Point {
  x: number
  y: number
}

export class Intents {
  bindings: Bindings
  curve: AimCurve
  /** Shift turns the faster pace on and off. With `hold` it lasts as long as the key. */
  runMode: 'toggle' | 'hold' = 'toggle'
  /** Called when the pace changes, so that the page can say so. */
  onRun?: (fast: boolean) => void
  private down = new Set<string>()
  /** Keys that no step has seen yet, and those of them that are already up again. */
  private fresh = new Set<string>()
  private late = new Set<string>()
  private clock = 0
  private presses = new Map<string, number[]>()
  private turns = [
    { more: 'lookLeft', less: 'lookRight', taps: 0, way: 0, time: 0 },
    { more: 'lookUp', less: 'lookDown', taps: 0, way: 0, time: 0 },
  ]
  private swing: Point = { x: 0, y: 0 }
  private stick: Point = { x: 0, y: 0 }
  private goes: Point = { x: 0, y: 0 }
  private turned: Point = { x: 0, y: 0 }
  private fast = false

  constructor(options: { bindings?: Partial<Bindings>; curve?: AimCurve } = {}) {
    this.bindings = { ...BINDINGS, ...(options.bindings as Bindings) }
    this.curve = options.curve ?? AIM
  }

  /** Actions that a key belongs to. */
  actions(code: string): string[] {
    return Object.keys(this.bindings).filter((name) => this.bindings[name]!.includes(code))
  }

  press(code: string): void {
    if (this.down.has(code) && !this.late.has(code)) return
    this.down.add(code)
    this.fresh.add(code)
    this.late.delete(code)
    for (const name of this.actions(code)) {
      const queue = this.presses.get(name) ?? []
      queue.push(this.clock)
      this.presses.set(name, queue.slice(-4))
      // A tap can be over before the next frame asks, so the press itself is counted.
      for (const turn of this.turns) turn.taps += Number(name === turn.more) - Number(name === turn.less)
      if (name === 'run' && this.runMode === 'toggle') this.setRun(!this.fast)
    }
  }

  release(code: string): void {
    // Keep a very short press until one step has seen it.
    if (this.fresh.has(code)) this.late.add(code)
    else this.down.delete(code)
  }

  /** Focus lost, menu opened, tab hidden: nothing is held any more. The pace stays as it was. */
  releaseAll(): void {
    this.down.clear()
    this.fresh.clear()
    this.late.clear()
    this.presses.clear()
    for (const turn of this.turns) turn.taps = turn.way = turn.time = 0
    this.swing.x = this.swing.y = this.stick.x = this.stick.y = 0
  }

  setRun(fast: boolean): void {
    if (fast === this.fast) return
    this.fast = fast
    this.onRun?.(fast)
  }

  /** Radians from a mouse or a finger, added to what the keys turn. */
  turn(left: number, up: number): void {
    this.swing.x += left
    this.swing.y += up
  }

  /** The touch stick: right and ahead, −1 to 1. */
  push(x: number, y: number): void {
    this.stick.x = x
    this.stick.y = y
  }

  held(action: string): boolean {
    return (this.bindings[action] ?? []).some((code) => this.down.has(code))
  }

  get run(): boolean {
    return this.runMode === 'hold' ? this.held('run') : this.fast
  }

  /**
   * True once for every press. `within` accepts a press that came up to that many seconds too early,
   * such as a jump asked for just before landing. Older presses are thrown away.
   */
  pressed(action: string, within = Infinity): boolean {
    const queue = this.presses.get(action)
    if (!queue) return false
    while (queue.length && this.clock - queue[0]! > within) queue.shift()
    return queue.shift() !== undefined
  }

  /** The way to go: `x` to the right, `y` ahead, never longer than 1. The same object every time. */
  move(): Readonly<Point> {
    const x = Number(this.held('right')) - Number(this.held('left')) + this.stick.x,
      y = Number(this.held('ahead')) - Number(this.held('back')) + this.stick.y,
      length = Math.max(1, Math.hypot(x, y))
    this.goes.x = x / length
    this.goes.y = y / length
    return this.goes
  }

  /** Radians to turn left (`x`) and up (`y`) since the last call. Call it once a drawn frame. `zoom` slows it. */
  look(seconds: number, zoom = 1): Readonly<Point> {
    const [side, height] = this.turns
    this.turned.x = (this.swing.x + this.gather(side!, seconds)) / zoom
    this.turned.y = (this.swing.y + this.gather(height!, seconds) * this.curve.nod) / zoom
    this.swing.x = this.swing.y = 0
    return this.turned
  }

  private gather(
    turn: { more: string; less: string; taps: number; way: number; time: number },
    seconds: number,
  ): number {
    const way = Number(this.held(turn.more)) - Number(this.held(turn.less)),
      tapped = turn.taps * this.curve.tap
    turn.taps = 0
    if (way !== turn.way) turn.time = 0
    turn.way = way
    if (!way) return tapped
    const speed = turnSpeed(this.curve, turn.time + seconds / 2)
    turn.time += seconds
    return tapped + way * seconds * speed
  }

  /** Call at the end of every simulation step. */
  tick(seconds: number): void {
    this.clock += seconds
    for (const code of this.late) this.down.delete(code)
    this.late.clear()
    this.fresh.clear()
  }
}
