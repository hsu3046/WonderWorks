// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import './style.css'
import { clamp, cuts, duration, fadeSeconds, names, shotAt, smooth } from './flight.ts'
import { Pacing, startTime } from './playback.ts'
import { createScore } from './score.ts'
import { createRenderer } from './render.ts'

const canvas = document.querySelector('canvas')!
const status = document.querySelector<HTMLElement>('#status')!
const nav = document.querySelector('nav')!
const slider = document.querySelector<HTMLInputElement>('#time')!
const elapsed = document.querySelector('output')!
const query = new URLSearchParams(location.search)
const pacing = new Pacing()
const music = button('music')
const score = createScore(document.querySelector<HTMLAudioElement>('#score')!, music)
const view = { yaw: 0, tilt: 0, zoom: 1 }
const pointers = new Map<number, { x: number; y: number }>()
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
let renderer: Awaited<ReturnType<typeof createRenderer>> | undefined
let time = startTime(query.get('t') ?? (document.body.dataset.wwWork ? '0' : null))
let previous: { time: number; look: typeof view; elapsed: number; weight: number } | undefined
let playing = !document.body.dataset.wwWork && !query.has('still') && !reduced.matches
let request = 0,
  rate = 1,
  lastShot = -1,
  lastSecond = -1
let resizeNeeded = true,
  changed = true,
  scrubbing = false,
  hideTimer = 0,
  generation = 0
let pointerDistance = 0,
  moved = false

function button(id: string) {
  return document.querySelector<HTMLButtonElement>('#' + id)!
}
function resize() {
  const factor = Math.min(devicePixelRatio, 2, Math.sqrt(2073600 / (innerWidth * innerHeight))) * pacing.scale
  const w = Math.max(1, Math.round(innerWidth * factor)),
    h = Math.max(1, Math.round(innerHeight * factor))
  if (canvas.width !== w) canvas.width = w
  if (canvas.height !== h) canvas.height = h
  resizeNeeded = false
}
function schedule() {
  if (renderer && !request && !document.hidden) request = requestAnimationFrame(render)
}
function invalidate() {
  changed = true
  schedule()
}
function syncMusic() {
  score.sync(time, rate, !!renderer && playing && !scrubbing && !document.hidden)
}
function suspend() {
  score.pause()
  cancelAnimationFrame(request)
  request = 0
  pacing.reset()
}
function render(now: number) {
  request = 0
  if (!renderer || document.hidden) return
  const running = playing && !scrubbing
  const resolution = pacing.scale
  const dt = pacing.frame(now, changed)
  if (dt !== null) {
    const advance = running ? dt * rate * 0.001 : 0
    time = (time + advance) % duration
    // Direct shot selection also dissolves when paused. Only the blend
    // advances in that case, leaving the selected frame exactly at its mark.
    if (previous) {
      previous.elapsed += dt * 0.001
      previous.time = (previous.time + advance) % duration
      previous.weight = smooth(0, fadeSeconds, previous.elapsed)
      if (previous.weight >= 1) previous = undefined
    }
    if (resizeNeeded || resolution !== pacing.scale) resize()
    try {
      renderer.draw(time, view, previous)
    } catch (error) {
      release()
      nav.hidden = true
      status.hidden = false
      status.textContent = 'The graphics device could not draw this frame. Reload to try again.'
      console.error(error)
      return
    }
    changed = false
    const i = shotAt(time)
    if (lastShot !== i) {
      document.querySelector('#name')!.textContent = names[i]
      document.querySelector('#scene')!.textContent = '0' + (i + 1) + ' / 08'
      lastShot = i
    }
    if (lastSecond !== Math.floor(time)) {
      lastSecond = Math.floor(time)
      elapsed.value = '00:' + String(lastSecond).padStart(2, '0')
    }
    if (running) score.check(now, time)
    if (!scrubbing) slider.value = String(time)
  }
  if (running || previous) schedule()
}
function show() {
  clearTimeout(hideTimer)
  document.body.classList.remove('quiet')
  if (playing && !scrubbing && !pointers.size) {
    hideTimer = window.setTimeout(() => document.body.classList.add('quiet'), 2250)
  }
}
function resetView() {
  view.yaw = view.tilt = 0
  view.zoom = 1
  button('reset').hidden = true
  invalidate()
}
function seek(t: number) {
  previous = undefined
  time = clamp(t, 0, duration - 0.001)
  syncMusic()
  pacing.reset()
  invalidate()
}
function updateToggle() {
  syncMusic()
  const label = playing ? 'Pause' : 'Play'
  button('toggle').title = label + ' (Space)'
  button('toggle').setAttribute('aria-label', label)
  document
    .querySelector('#symbol')!
    .setAttribute('d', playing ? 'M6 4h4v16H6zm8 0h4v16h-4z' : 'M6 3l15 9-15 9Z')
  pacing.reset()
  invalidate()
}
function toggle() {
  playing = !playing
  updateToggle()
  show()
}
function go(i: number) {
  const from = { time, look: { ...view }, elapsed: 0, weight: 0 }
  resetView()
  seek(cuts[(i + 8) % 8] / 60)
  if (!reduced.matches && from.time !== time) previous = from
}
async function fullscreen() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  } catch {
    status.hidden = false
    status.textContent = 'Fullscreen is unavailable here.'
    setTimeout(() => {
      if (renderer) status.hidden = true
    }, 2300)
  }
}
for (const at of cuts.slice(1, -1)) {
  const b = document.createElement('b')
  b.style.left = at / 24 + '%'
  document.querySelector('#cuts')!.append(b)
}
music.onclick = () => {
  score.toggle()
  syncMusic()
  music.blur()
  show()
}
button('toggle').onclick = toggle
button('prev').onclick = () => go(shotAt(time) - 1)
button('next').onclick = () => go(shotAt(time) + 1)
button('speed').onclick = () => {
  rate = rate === 1 ? 0.5 : rate === 0.5 ? 0.25 : rate === 0.25 ? 2 : 1
  syncMusic()
  button('speed').textContent = rate + '×'
}
button('reset').onclick = resetView
button('expand').hidden = !document.fullscreenEnabled
button('expand').onclick = fullscreen
document.onfullscreenchange = () => {
  const action = document.fullscreenElement ? 'Exit fullscreen' : 'Fullscreen'
  button('expand').setAttribute('aria-label', action)
  button('expand').title = action + ' (F)'
}

slider.onpointerdown = (e) => {
  scrubbing = true
  score.pause()
  slider.setPointerCapture(e.pointerId)
  show()
}
slider.onlostpointercapture = () => {
  scrubbing = false
  seek(slider.valueAsNumber)
  show()
}
slider.oninput = () => {
  seek(slider.valueAsNumber)
  show()
}
nav.onclick = (e) => {
  if (e.detail > 0 && document.activeElement instanceof HTMLElement) document.activeElement.blur()
  show()
}
function zoom(multiplier: number) {
  view.zoom = clamp(view.zoom * multiplier, 1, 2.8)
  button('reset').hidden = false
  invalidate()
}
function separation() {
  const [a, b] = pointers.values()
  return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0
}
canvas.onpointerdown = (e) => {
  if (e.button !== 0) return
  canvas.setPointerCapture(e.pointerId)
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
  moved = pointers.size > 1
  pointerDistance = separation()
  show()
}
canvas.onpointermove = (e) => {
  const p = pointers.get(e.pointerId)
  if (!p) return
  const dx = e.clientX - p.x,
    dy = e.clientY - p.y
  if (!moved && Math.hypot(dx, dy) < 4) return
  moved = true
  p.x = e.clientX
  p.y = e.clientY
  if (pointers.size >= 2) {
    const d = separation()
    if (pointerDistance > 0 && d > 0) zoom(d / pointerDistance)
    pointerDistance = d
  } else {
    const scale = 1.5 / view.zoom / Math.max(innerWidth, innerHeight * 0.71)
    view.yaw = clamp(view.yaw - dx * scale, -0.42, 0.42)
    view.tilt = clamp(view.tilt + dy * scale, -0.24, 0.24)
    button('reset').hidden = false
    invalidate()
  }
}
canvas.onpointerup = (e) => {
  if (!pointers.delete(e.pointerId)) return
  if (!moved && !pointers.size) toggle()
  else show()
}
canvas.onlostpointercapture = (e) => {
  pointers.delete(e.pointerId)
  show()
}
canvas.ondblclick = resetView
canvas.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault()
    zoom(Math.exp(-e.deltaY * 0.001))
    show()
  },
  { passive: false },
)
window.addEventListener('pointermove', show)
window.addEventListener('keydown', (e) => {
  if (e.altKey || e.metaKey || e.ctrlKey) return
  show()
  if (e.target instanceof HTMLButtonElement && (e.key === ' ' || e.key === 'Enter')) return
  const key = e.key.toLowerCase()
  if (key === ' ') toggle()
  else if (/^[1-8]$/.test(key)) go(Number(key) - 1)
  else if (key === 'r' || key === 'home') go(0)
  else if (key === 'f' && document.fullscreenEnabled) void fullscreen()
  else if (key === 'm') music.click()
  else if (key === 'h') document.body.classList.toggle('clean')
  else if (key === 'arrowleft' || key === 'arrowright')
    seek(time + (key === 'arrowright' ? 1 : -1) * (e.shiftKey ? 5 : 1))
  else if (key === ',' || key === '.') {
    if (playing) toggle()
    seek((Math.round(time * 60) + (key === '.' ? 1 : -1)) / 60)
  } else if (key === 'escape') resetView()
  else return
  e.preventDefault()
})
window.onresize = () => {
  resizeNeeded = true
  invalidate()
}
document.onvisibilitychange = () => {
  suspend()
  if (!document.hidden) {
    syncMusic()
    invalidate()
  }
}
reduced.onchange = () => {
  if (reduced.matches && playing) toggle()
}
document.body.classList.toggle('clean', query.has('clean'))

function release() {
  suspend()
  generation++
  music.hidden = true
  renderer?.dispose()
  renderer = undefined
}
canvas.addEventListener('webglcontextlost', (e) => {
  e.preventDefault()
  release()
  nav.hidden = true
  status.hidden = false
  status.textContent = 'Waiting for the graphics device…'
})
canvas.addEventListener('webglcontextrestored', () => {
  void initialize()
})
window.addEventListener('pagehide', (e) => {
  if (!e.persisted) release()
})
async function initialize() {
  const token = ++generation
  try {
    const gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      powerPreference: 'high-performance',
    })
    if (!gl) throw Error('WebGL 2 is required. Enable hardware acceleration and reload.')
    const progress = document.createElement('progress')
    progress.max = 1
    progress.value = 0
    status.replaceChildren('Dreaming of the Amazon', progress)
    const scene = await createRenderer(gl, time, (n) => {
      progress.value = n
    })
    if (token !== generation) {
      scene.dispose()
      return
    }
    renderer = scene
    resizeNeeded = true
    status.hidden = true
    nav.hidden = false
    music.hidden = false
    document.body.classList.toggle('quiet', playing)
    updateToggle()
  } catch (error) {
    if (token !== generation) return
    status.textContent = 'The landscape could not be drawn. ' + (error instanceof Error ? error.message : '')
    console.error(error)
  }
}
void initialize()
