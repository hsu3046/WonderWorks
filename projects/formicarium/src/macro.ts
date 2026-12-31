// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import type { Take } from '../runtime/sound'
import type { Colony, Worker } from './colony'
import type { Observer } from './view'
import type { Library } from './library'
import { clamp, smooth, TAU, type Terrain } from './world'

export const clips = { foot: 5, run: 3, brush: 3, jaw: 4, drag: 4, land: 2, silk: 3, leaf: 3 }
type Effect = keyof typeof clips
type Play = (effect: Effect, take: Take) => void

// The acrylic keeps the colony nearly silent even at maximum magnification.
export function perspective(ant: boolean, height: number) {
  return ant ? 1 : 0.075 * (1 - smooth(12, 32, height))
}

export function macroSounds(
  eye: Observer,
  colony: Colony,
  terrain: Terrain,
  items: Library['rest'],
  play: Play,
) {
  const workers = colony.all.map(() => ({
    stride: 0,
    hold: false,
    cargo: null as Worker['cargo'],
    near: false,
  }))
  const larvae = items.filter(([key]) => key === 'larva')
  const { haul } = colony
  let nextRun = 0,
    nextBrush = 0,
    nextSilk = 0,
    nextJaw = 0,
    nextDrag = 0
  let prevX = 0,
    prevY = 0,
    prevLift = 0,
    prevDistance = 0,
    prevContact = eye.surface.contact
  let lastTime = -1,
    lastView = false,
    listening = false
  return (time: number, volume: number, resume: boolean) => {
    const scale = volume * perspective(eye.ant, eye.viewHeight)
    const reset = resume || !listening || lastView !== eye.ant || time < lastTime || time - lastTime > 0.55
    const before = lastTime
    listening = scale > 0.0005
    lastTime = time
    lastView = eye.ant
    if (!listening) return
    const ear = eye.ant ? eye.pawn : eye.current
    const right = eye.camera.matrixWorld.elements
    const z = eye.ant ? eye.pawn.z : 0
    // Use the actual camera's local right axis. It flips on the ceiling.
    function locate(x: number, y: number, height: number, reach: number) {
      const dx = x - ear.x,
        dy = y - ear.y,
        dz = eye.ant ? height - z : 0
      const d = Math.hypot(dx, dy, dz)
      if (d >= reach) return { gain: 0, pan: 0 }
      const pan = clamp((dx * right[0] + dy * right[1] + dz * right[2]) / Math.max(1.2, d), -0.91, 0.91)
      let gain = 1 - smooth(0.5, reach, d)
      // An adjacent gallery can be close in space but separated by a wall.
      if (eye.ant && d > 2.4) {
        for (const u of [0.25, 0.5, 0.75]) {
          if (terrain.clearance(ear.x + dx * u, ear.y + dy * u) < 0) {
            gain *= 0.09
            break
          }
        }
      }
      return { gain, pan }
    }
    function hit(key: Effect, gain: number, pan: number, speed: number, echo = 0.085) {
      const level = scale * gain
      if (level > 0.0005) play(key, { level, pan, speed, echo })
    }
    if (reset) nextRun = nextBrush = nextSilk = nextJaw = nextDrag = time
    const contact = eye.surface.contact
    const stride = Math.floor(eye.steps / 0.96)
    if (eye.ant && !reset) {
      if (stride !== prevDistance && eye.speed > 0.02) {
        const pan = stride % 2 ? 0.19 : -0.19
        const floor = contact === 'floor'
        const pace = smooth(1, 12, eye.speed)
        // One short cluster covers several tarsal contacts of the tripod gait.
        hit('foot', 0.152 + 0.06 * pace, pan, (floor ? 0.78 : 1.03) + 0.19 * Math.random() + 0.07 * pace)
        if (!floor && stride % 3 === 0) hit('jaw', 0.063, -pan, contact === 'ceiling' ? 1.38 : 1.11)
        if (floor && eye.pawn.y > 24 && stride % 4 === 0) hit('leaf', 0.092, -pan, 1.05)
      }
      if (contact !== prevContact) hit('brush', 0.145, 0, 0.81)
    }
    prevDistance = stride
    prevContact = contact

    let closest = 0,
      runnerPan = 0,
      runnerRate = 1
    for (const w of colony.all) {
      const memory = workers[w.id]
      const step = Math.floor(w.travel / (0.355 * w.size))
      const holding = w.bite ? w.bite.weight > 0.74 : !!w.cargo
      const d = Math.hypot(w.x - ear.x, w.y - ear.y)
      const near = d < 1.85
      const release = memory.cargo
      const grips = memory.hold !== holding
      const passing = !memory.near && near
      const walking = step !== memory.stride && w.speed > 0.15
      memory.stride = step
      memory.near = near
      memory.hold = holding
      memory.cargo = w.cargo
      if (reset || w.queen || d > 8 || !(grips || passing || walking)) continue
      const { gain, pan } = locate(w.x, w.y, terrain.floor(w.x, w.y) + 0.33, 8)
      if (grips && gain > 0.05 && time >= nextJaw) {
        const sound = release === 'pearl' || w.cargo === 'pearl' ? 'silk' : release ? 'land' : 'jaw'
        hit(sound, (sound === 'silk' ? 0.09 : 0.176) * gain, pan, holding ? 1.01 : 0.81)
        nextJaw = time + 0.09
      }
      if (passing && gain > 0.16 && time >= nextBrush) {
        hit('brush', 0.22 * gain, pan, 0.8 + Math.random() * 0.31)
        nextBrush = time + 0.52
      }
      if (walking && gain > closest) {
        closest = gain
        runnerPan = pan
        runnerRate = clamp(0.73 + w.speed * 0.031, 0.76, 1.3)
      }
    }
    // A dense crossing should not multiply the volume by the colony size.
    if (closest > 0.035 && time >= nextRun) {
      hit('run', 0.115 * closest, runnerPan, runnerRate)
      nextRun = time + 0.19 + 0.19 * Math.random()
    }

    const seed = haul.seed
    if (seed.visible && !reset) {
      const { gain, pan } = locate(seed.x, seed.y, seed.z, 11)
      const speed = Math.hypot(seed.x - prevX, seed.y - prevY) / Math.max(0.001, time - before)
      if (haul.phase === 'carry' && speed > 0.22 && time >= nextDrag) {
        hit('drag', gain * (0.155 + 0.085 * smooth(0.22, 1.5, speed)), pan, 0.88 + 0.13 * speed)
        nextDrag = time + 0.345 + 0.09 * Math.random()
      }
      if (prevLift > 0.1 && seed.lift <= 0.1 && haul.phase === 'unload')
        hit('land', 0.34 * gain, pan, 0.84, 0.165)
    }
    prevX = seed.x
    prevY = seed.y
    prevLift = seed.lift
    if (!reset && time >= nextSilk) {
      // Match the curl phase in the larval vertex shader.
      let loudest = 0,
        side = 0
      for (const [, x, y, h] of larvae) {
        const phase = 2.1 * x + y
        if (Math.floor((before * 1.57 + phase) / TAU) === Math.floor((time * 1.57 + phase) / TAU)) continue
        const { gain, pan } = locate(x, y, h, 5.8)
        if (gain > loudest) {
          loudest = gain
          side = pan
        }
      }
      if (loudest > 0.09) {
        hit('silk', 0.088 * loudest, side, 0.84 + 0.18 * Math.random())
        nextSilk = time + 0.9 + Math.random() * 0.9
      }
    }
  }
}
