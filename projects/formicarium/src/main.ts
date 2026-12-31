// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import './style.css'
import { Library, url } from './library'
import { Terrain, clamp } from './world'
import { Colony } from './colony'
import { Observer } from './view'
import { Painter } from './painter'
import { controls, credits } from './controls'
import { createLoop } from './fixed-step'
import { fillIcons } from './icons'
import { places, type Location } from './routes'

const root = document.documentElement
const gallery = document.body.dataset.wwWork === 'formicarium'
const settings = document.querySelector<HTMLDialogElement>('#ww-guide')
function screening() {
  root.removeAttribute('data-focus')
  document.body.dataset.wwMode = 'recording'
  document.getElementById('scene')!.hidden = true
  settings?.close()
  document.querySelector<HTMLDialogElement>('#guide')?.close()
  const film = document.createElement('div')
  film.className = 'ww-screening'
  const video = document.createElement('video')
  video.controls = video.muted = video.loop = video.playsInline = true
  video.poster = '/media/previews/formicarium.jpg'
  video.src = '/media/previews/formicarium.mp4'
  const note = document.createElement('p')
  note.className = 'ww-film-note'
  const language = document.getElementById('ww-signature')?.lang
  note.textContent =
    language === 'ja'
      ? '録画映像 · 操作にはWebGL 2が必要です。'
      : language === 'ko'
        ? '녹화 영상입니다. 직접 탐색하려면 WebGL 2가 필요합니다.'
        : 'Recorded tour · Live controls require WebGL 2.'
  video.ariaLabel = note.textContent
  film.append(document.createElement('div'), video, note)
  document.body.append(film)
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) void video.play().catch(() => {})
}
const params = new URLSearchParams(location.search)
const canvas = document.querySelector<HTMLCanvasElement>('#world')!
const loading = document.getElementById('loading')!
const progress = loading.querySelector('progress')!
const number = (key: string, fallback: number) => {
  const s = params.get(key)
  return s === null || !Number.isFinite(+s) ? fallback : +s
}
function unavailable(error: unknown) {
  if (root.dataset.unavailable) return
  if (gallery) {
    root.dataset.unavailable = 'true'
    console.warn(error)
    return screening()
  }
  console.error(error)
  loading.hidden = false
  root.dataset.unavailable = 'true'
  document.getElementById('hud')!.inert = true
  canvas.inert = true
  progress.hidden = true

  // Keep unsupported devices on the same revision as the live colony.
  const image = document.createElement('img')
  const switchPhoto = document.createElement('button')
  const message = loading.querySelector('span')!
  const showPhoto = (ground: boolean) => {
    image.src = url(ground ? 'earth/tunnel.webp' : 'earth/poster.webp')
    image.alt = ground ? '개미 시점에서 본 여왕방' : '사람 시점에서 본 아크릴 관찰판 전체'
    switchPhoto.textContent = ground ? '사람 시점 사진' : '개미 시점 사진'
    switchPhoto.onclick = () => showPhoto(!ground)
  }
  image.addEventListener('error', () => {
    image.hidden = switchPhoto.hidden = true
    message.textContent = '관찰판을 불러오지 못했습니다. WebGL 2를 지원하는 브라우저에서 다시 열어 주세요.'
  })
  showPhoto(params.has('ant') || root.dataset.view === 'ant')
  loading.prepend(image)
  message.textContent =
    '지금은 관찰 사진입니다. 개미가 움직이는 모습을 보려면 WebGL 2를 지원하는 브라우저에서 그래픽 가속을 켜고 다시 열어 주세요.'
  const actions = document.createElement('div')
  actions.className = 'fallback-actions'
  const retry = document.createElement('button')
  retry.textContent = '다시 열기'
  retry.addEventListener('click', () => location.reload())
  const notes = document.createElement('button')
  notes.id = 'photo-credits'
  notes.textContent = '작품 정보'
  notes.setAttribute('aria-haspopup', 'dialog')
  const guide = document.querySelector<HTMLDialogElement>('#guide')!
  document.getElementById('close')!.addEventListener('click', () => guide.close())
  notes.addEventListener('click', () => {
    credits()
    document.getElementById('instructions')!.hidden = true
    document.getElementById('credits')!.hidden = false
    document.getElementById('return')!.hidden = true
    document.getElementById('heading')!.textContent = '작품 정보'
    guide.addEventListener('close', () => notes.focus(), { once: true })
    guide.showModal()
    guide.scrollTop = 0
  })
  actions.append(switchPhoto, retry, notes)
  loading.querySelector('.loadsign')!.append(actions)
}

async function start() {
  if (gallery && params.get('renderer') === 'recording') return screening()
  fillIcons()
  loading.style.backgroundImage =
    'linear-gradient(#0d1209b5,#0c0f09de),url("' + url('earth/poster.webp') + '")'
  root.dataset.view = 'human'
  const scratch = document.createElement('canvas')
  const gpu = scratch.getContext('webgl2', { powerPreference: 'high-performance' })
  const info = gpu?.getExtension('WEBGL_debug_renderer_info')
  const cpu =
    !!info && /swiftshader|llvmpipe|software|softpipe/i.test(gpu!.getParameter(info.UNMASKED_RENDERER_WEBGL))
  gpu?.getExtension('WEBGL_lose_context')?.loseContext()
  if (
    !canvas.getContext('webgl2', {
      alpha: false,
      antialias: !cpu || params.has('aa'),
      powerPreference: 'high-performance',
    })
  )
    throw Error('WebGL 2 unavailable')
  const lib = new Library()
  await lib.load((f) => (progress.value = f * 0.69))
  const terrain = new Terrain(lib),
    colony = new Colony(terrain)
  const painter = new Painter(canvas, lib, terrain, colony),
    eye = new Observer(terrain, colony)
  const studio = params.has('studio')
  const stopped = params.has('paused')
  let time = 0,
    ready = false,
    dirty = true,
    awake = false,
    modal = false,
    stepped = false
  function size() {
    const w = Math.max(1, canvas.clientWidth),
      h = Math.max(1, canvas.clientHeight)
    eye.resize(w, h)
    eye.pose()
    painter.resize(w, h, studio ? clamp(number('dpr', 1), 0.25, 3) : undefined)
    wake()
  }
  function wake() {
    dirty = true
    if (!ready || modal) return
    awake = true
    if (!studio) loop.let('stationary')
    else {
      if (queued) return
      queued = requestAnimationFrame(() => {
        queued = 0
        if (modal || document.hidden) return
        eye.update(1 / 60)
        if (!eye.ant) eye.snap()
        eye.pose()
        display()
      })
    }
  }
  let queued = 0
  function guide(open: boolean) {
    modal = open || !!settings?.open || !!document.querySelector('#guide[open]')
    if (modal) {
      loop.hold('guide')
      ui.reset()
      ui.quiet()
    } else {
      loop.let('guide')
      wake()
    }
  }
  async function save() {
    painter.photo(eye, time)
    const pic = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('PNG unavailable'))), 'image/png')
    })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(pic)
    a.download =
      'Formicarium-' +
      (eye.ant ? 'ant' : 'glass') +
      '-' +
      new Date().toISOString().replace(/[:.]/g, '-') +
      '.png'
    document.body.append(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(a.href), 30000)
  }
  const ui = controls(canvas, eye, colony, terrain, {
    specimens: lib.rest,
    wake,
    modal: guide,
    save,
    pick: (p) => painter.content.pick(eye.camera, p.x / eye.width, p.y / eye.height),
  })
  function display() {
    eye.pose()
    painter.draw(eye, time)
    ui.ui(time, !document.hidden)
    dirty = false
  }
  function simulate(dt: number) {
    stepped = true
    // Submit the last settled camera too, restoring the full-sized buffer
    // when the colony itself is paused and only the observer has moved.
    if (ui.state.paused && (awake || eye.moving || ui.active())) dirty = true
    if (!ui.state.paused) {
      time += dt
      colony.visitor = eye.groundVisitor
      colony.step(dt)
    }
    eye.update(dt)
  }
  const loop = createLoop({
    step: 1 / 60,
    longest: painter.software ? 0.275 : 0.125,
    simulate,
    draw: (_alpha, dt) => {
      if (document.hidden || modal || !ready) return
      if (dt <= 0 && !dirty) return
      if (!ui.state.paused || awake || eye.moving || ui.active() || dirty) {
        painter.adapt(performance.now(), eye, ui.state.paused)
        display()
      }
      if (ui.state.paused && !eye.moving && !ui.active() && !awake) loop.hold('stationary')
      if (stepped) {
        awake = false
        stepped = false
      }
    },
  })
  size()
  if (params.has('haul')) eye.track(colony.haul.team[2])
  if (params.has('ant')) eye.switchTo(true)
  if (params.has('eggs')) eye.broodCloseup()
  if (places.includes(params.get('room') as Location)) eye.visit(params.get('room') as Location)
  if (eye.ant && (params.has('x') || params.has('dir'))) {
    eye.setFoot(number('x', -11.8), number('y', -11.5), number('dir', 0), number('pitch', -0.04))
  } else if (!eye.ant && (params.has('z') || params.has('x'))) {
    eye.inspect({ x: number('x', 0), y: number('y', 0) }, 116 / Math.max(0.2, number('z', 1)))
  }
  if (stopped) document.getElementById('pause')!.click()
  if (params.has('clean')) document.getElementById('hide')!.click()
  ui.syncView()
  if (eye.ant && params.has('climb')) document.getElementById('climb')!.click()
  eye.snap()
  eye.pose()
  progress.value = 0.81
  loading.querySelector('span')!.textContent = '관찰판에 빛을 비추고 있습니다'
  await painter.prepare(eye, time)
  progress.value = 1
  display()
  ready = true
  loading.hidden = true
  root.dataset.ready = 'true'
  window.addEventListener('resize', size)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) ui.quiet()
    else wake()
  })
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault()
    loop.hold('graphics')
    ui.quiet()
    unavailable(Error('WebGL context lost'))
  })
  canvas.addEventListener('webglcontextrestored', () => location.reload())
  if (studio || params.has('inspect')) {
    // Frame-accurate local recording and input regression tests.
    Object.assign(window, {
      formicarium: {
        eye,
        terrain,
        colony,
        stats: painter.stats,
        software: painter.software,
        ui: ui.state,
        get time() {
          return time
        },
        frame: (seconds: number = 0, render = true) => {
          const n = clamp(Math.round(seconds * 60), 0, 3600)
          for (let i = 0; i < n; i++) simulate(1 / 60)
          if (!render) return
          eye.pose()
          display()
        },
      },
    })
  }
  if (settings) {
    document.addEventListener('study-visibility', () => guide(settings.open))
    if (settings.open) guide(true)
  }
  if (!studio) loop.start()
}

start().catch(unavailable)
