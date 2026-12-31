// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import type { Selection } from './catalog'
import type { Colony, Worker } from './colony'
import { dragGain } from './intents'
import type { Observer } from './view'
import { clamp, distance, type Point } from './world'

type Touch = Point & { start: Point; dragged: boolean; time: number; tilt: boolean }

export function gestures(
  canvas: HTMLCanvasElement,
  stick: HTMLElement,
  eye: Observer,
  colony: Colony,
  pick: (p: Point) => Selection | undefined,
  disabled: () => boolean,
  act: (id: string) => void,
  changed: () => void,
) {
  const contacts = new Map<number, Touch>()
  let joystick = -1,
    tapTime = 0,
    thumb = -1,
    pending = 0
  let pair: { x: number; y: number; span: number; mode: 'undecided' | 'tilt' | 'zoom' } | undefined
  const midpoint = () => {
    const [a, b] = contacts.values()
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, span: Math.max(3, distance(a, b)) }
  }
  function flushPair() {
    if (pending) cancelAnimationFrame(pending)
    pending = 0
    if (!pair || contacts.size !== 2 || eye.ant) return
    // Sample after both pointer events. Applying the first half immediately
    // mistakes a parallel two-finger drag for a succession of pinches.
    const next = midpoint()
    const delta = Math.abs(next.span - pair.span)
    if (pair.mode === 'undecided') {
      if (delta > Math.max(4, pair.span * 0.024)) pair.mode = 'zoom'
      else if (distance(pair, next) > 4) pair.mode = 'tilt'
      else return
    }
    const dx = next.x - pair.x,
      dy = next.y - pair.y
    if (pair.mode === 'tilt') eye.pan(dx * 1.37, dy * 1.37, true)
    else {
      eye.zoom(clamp(next.span / pair.span, 0.12, 9), pair.x, pair.y)
      eye.pan(dx, dy)
    }
    Object.assign(pair, next)
    changed()
  }
  let previousTap: Point = { x: 0, y: 0 }
  const nub = stick.querySelector('span')!
  const down = new Map<string, string>()
  const captured = (id: number) => canvas.hasPointerCapture(id)
  const retreat = () => {
    joystick = -1
    thumb = -1
    nub.style.translate = ''
    eye.input.push(0, 0)
  }
  const reset = () => {
    retreat()
    if (pending) cancelAnimationFrame(pending)
    pending = 0
    pair = undefined
    for (const id of contacts.keys()) if (captured(id)) canvas.releasePointerCapture(id)
    contacts.clear()
    down.clear()
    eye.input.releaseAll()
  }
  const lens = (e: PointerEvent) => ({ x: e.clientX, y: e.clientY })
  function hit(p: Point) {
    let delta = Infinity,
      best: Worker | undefined
    for (const w of colony.all) {
      const mouse = eye.ground(p.x, p.y, w.queen ? -3.1 : -4.5)
      const c = Math.cos(w.heading),
        s = Math.sin(w.heading)
      const dx = mouse.x - w.x,
        dy = mouse.y - w.y
      const width = (eye.current.height / eye.height) * 7
      const d =
        ((dx * c + dy * s + 0.075 * w.size) / (0.57 * w.size + width)) ** 2 +
        ((dy * c - dx * s) / (0.19 * w.size + width)) ** 2
      if (d < 1 && d < delta) {
        delta = d
        best = w
      }
    }
    if (!best) {
      const load = colony.haul.seed
      if (load.visible) {
        const at = eye.ground(p.x, p.y, load.z),
          dx = at.x - load.x,
          dy = at.y - load.y
        const c = Math.cos(load.yaw),
          s = Math.sin(load.yaw)
        if (((dx * c + dy * s) / 1.89) ** 2 + ((dy * c - dx * s) / 1.1) ** 2 < 1) return colony.haul.team[2]
      }
    }
    return best
  }
  function tap(at: Point, t: number) {
    if (eye.ant) return
    const w = hit(at)
    const sample = !w && pick(at)
    const again = t > tapTime && t - tapTime < 370 && distance(previousTap, at) < 22
    if (w) {
      if (eye.follow === w && !again) eye.follow = undefined
      else eye.track(w)
    } else if (sample) {
      eye.select(sample)
    } else {
      eye.deselect()
      if (again) {
        eye.mark = null
        if (eye.viewHeight < 20) eye.reset()
        else eye.inspect(eye.ground(at.x, at.y), Math.min(39, eye.viewHeight * 0.365))
      }
      eye.follow = undefined
    }
    previousTap = at
    tapTime = t
    changed()
  }
  canvas.addEventListener('contextmenu', (e) => e.preventDefault())
  canvas.addEventListener('pointerdown', (e) => {
    if (disabled() || e.button > 2) return
    const at = lens(e)
    canvas.focus({ preventScroll: true })
    if (contacts.size >= 2) return
    canvas.setPointerCapture(e.pointerId)
    const next = { ...at, start: at, dragged: false, time: e.timeStamp, tilt: e.shiftKey || e.button === 2 }
    contacts.set(e.pointerId, next)
    if (
      eye.ant &&
      e.pointerType === 'touch' &&
      at.x < eye.width * 0.42 &&
      document.documentElement.hasAttribute('data-focus') &&
      thumb === -1
    )
      thumb = e.pointerId
    if (contacts.size > 1) {
      for (const pos of contacts.values()) pos.dragged = true
      if (!eye.ant) pair = { ...midpoint(), mode: 'undecided' }
    }
    changed()
  })
  canvas.addEventListener('pointermove', (e) => {
    if (disabled()) return
    const contact = contacts.get(e.pointerId),
      at = lens(e)
    if (!contact) {
      if (!eye.ant && e.pointerType === 'mouse') canvas.toggleAttribute('data-hit', !!hit(at) || !!pick(at))
      return
    }
    if (!contact.dragged && distance(contact.start, at) < 3) return
    contact.dragged = true
    const dx = at.x - contact.x,
      dy = at.y - contact.y
    if (e.pointerId === thumb) {
      const x = at.x - contact.start.x,
        y = contact.start.y - at.y
      const scale = 1 / Math.max(43, Math.hypot(x, y))
      eye.input.push(x * scale, y * scale)
    } else if (eye.ant) {
      const gain = dragGain((Math.hypot(dx, dy) * 1000) / Math.max(5, e.timeStamp - contact.time))
      eye.turn(-dx * gain, -dy * gain)
    } else if (contacts.size > 1) {
      Object.assign(contact, at, { time: e.timeStamp })
      if (!pending) pending = requestAnimationFrame(flushPair)
      return
    } else eye.pan(dx, dy, contact.tilt)
    Object.assign(contact, at, { time: e.timeStamp })
    changed()
  })
  const up = (e: PointerEvent) => {
    const c = contacts.get(e.pointerId)
    if (c && pair) {
      flushPair()
      pair = undefined
    }
    if (e.pointerId === thumb) {
      thumb = -1
      eye.input.push(0, 0)
      changed()
    }
    contacts.delete(e.pointerId)
    if (e.type === 'pointerup' && c && !c.dragged && !c.tilt) tap(lens(e), e.timeStamp)
  }
  for (const kind of ['pointerup', 'pointercancel', 'lostpointercapture'] as const)
    canvas.addEventListener(kind, up)
  canvas.addEventListener(
    'wheel',
    (e) => {
      if (disabled() || eye.ant) return
      e.preventDefault()
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? eye.height : 1
      eye.zoom(Math.exp(-clamp(e.deltaY * unit * (e.ctrlKey ? 0.0095 : 0.0021), -1, 1)), e.clientX, e.clientY)
      changed()
    },
    { passive: false },
  )
  const push = (e: PointerEvent) => {
    if (e.pointerId !== joystick) return
    const r = stick.getBoundingClientRect()
    const dx = e.clientX - r.x - r.width * 0.5,
      dy = e.clientY - r.y - r.height * 0.5
    const length = Math.max(0.001, Math.hypot(dx, dy))
    const radius = r.width * 0.35
    const scale = Math.min(1, radius / length)
    const gain = clamp((length / radius - 0.13) / 0.87, 0, 1) / length
    nub.style.translate = dx * scale + 'px ' + dy * scale + 'px'
    eye.input.push(dx * gain, -dy * gain)
    changed()
  }
  stick.addEventListener('pointerdown', (e) => {
    if (joystick !== -1 || !eye.ant || disabled()) return
    joystick = e.pointerId
    stick.setPointerCapture(joystick)
    push(e)
  })
  stick.addEventListener('pointermove', push)
  for (const k of ['lostpointercapture', 'pointerup', 'pointercancel'] as const) {
    stick.addEventListener(k, (e) => {
      if (joystick === e.pointerId) retreat()
    })
  }

  const keys: Record<string, string> = {
    Space: 'pause',
    KeyP: 'pause',
    KeyV: 'view',
    KeyH: 'hide',
    KeyM: 'sound',
    KeyF: 'expand',
    KeyC: 'capture',
    BracketLeft: 'prev',
    BracketRight: 'next',
    KeyR: 'reset',
    Digit0: 'reset',
    Slash: 'help',
    KeyG: 'tour',
    KeyE: 'climb',
    KeyL: 'toggle-map',
    KeyT: 'carrier',
    KeyB: 'haul',
    Digit1: 'granary',
    Digit2: 'brood',
    Digit3: 'queen',
    Digit4: 'pantry',
  }
  const alternative: Record<string, string> = {
    ArrowLeft: 'KeyA',
    ArrowRight: 'KeyD',
    ArrowUp: 'KeyW',
    ArrowDown: 'KeyS',
  }
  const move = /^(Key[WASD]|Arrow(Up|Down|Left|Right)|Equal|Minus|Numpad(Add|Subtract)|Shift(Left|Right))$/
  window.addEventListener('keydown', (e) => {
    if (disabled() || e.defaultPrevented || e.metaKey || e.altKey || e.ctrlKey || e.isComposing) return
    if (e.target instanceof HTMLElement && e.target.closest('textarea,input,select,[contenteditable]')) return
    if (e.code === 'Space' && e.target instanceof HTMLButtonElement && e.target.matches(':focus-visible'))
      return
    const id = keys[e.code]
    if (id || e.code === 'Escape') {
      if (e.repeat) return
      e.preventDefault()
      act(id || 'escape')
    } else if (move.test(e.code)) {
      e.preventDefault()
      const code = (!eye.ant && alternative[e.code]) || e.code
      if (!down.has(e.code)) {
        down.set(e.code, code)
        eye.input.press(code)
        changed()
      }
    }
  })
  window.addEventListener('keyup', (e) => {
    const code = down.get(e.code)
    if (code) {
      down.delete(e.code)
      if (![...down.values()].includes(code)) eye.input.release(code)
      changed()
    }
  })
  window.addEventListener('blur', reset)
  document.addEventListener('visibilitychange', reset)
  return { reset, active: () => down.size > 0 || joystick !== -1 || thumb !== -1 }
}
