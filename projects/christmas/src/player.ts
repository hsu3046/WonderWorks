// SPDX-License-Identifier: GPL-3.0-only
import { Music } from './music.ts'
import { caption, captions } from './story.ts'
import { clamp, closedAt, duration, stops, travelTime, turnFrame, adjacent } from './time.ts'

const get = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
export function player(canvas: HTMLCanvasElement, paint: (t: number) => void, resize: () => void) {
  const layer = get<HTMLCanvasElement>('captions')
  const g = layer.getContext('2d')!
  const music = new Music()
  const slider = get<HTMLInputElement>('progress')
  slider.max = String(duration)
  const tools = get('tools'),
    narration = get('narration')
  const button = (id: string) => get<HTMLButtonElement>(id)
  const play = button('play'),
    next = button('next'),
    prev = button('prev'),
    sound = button('sound')
  let t = 0,
    english = true,
    lastTime = 0,
    hideId = 0
  let running = false
  let motion: { start: number; end: number; at: number; ms: number } | undefined
  const label = (el: HTMLElement, ko: string, en: string) => {
    el.title = english ? en : ko
    el.ariaLabel = el.title
  }
  function update() {
    play.setAttribute('aria-pressed', String(running))
    label(
      play,
      running ? '일시 정지' : t === duration ? '다시 보기' : '재생',
      running ? 'Pause' : t === duration ? 'Replay' : 'Play',
    )
    sound.setAttribute('aria-pressed', String(music.enabled))
    label(sound, music.enabled ? '소리 끄기' : '소리 켜기', music.enabled ? 'Mute' : 'Enable sound')
    label(next, '다음 장면', 'Next scene')
    label(prev, '이전 장면', 'Previous scene')
    label(slider, '재생 위치', 'Playback time')
    label(button('restart'), '처음부터', 'Restart')
    next.disabled = t >= closedAt
    prev.disabled = t <= 0
  }
  function text() {
    g.clearRect(0, 0, layer.width, layer.height)
    caption(g, t, english, !tools.classList.contains('quiet'))
    const cue = captions.find(([a, b]) => a <= t && t < b)
    const words = cue?.[english ? 3 : 2] ?? ''
    if (narration.textContent !== words) narration.textContent = words
  }
  function draw(time: number) {
    t = duration * clamp(time / duration)
    paint(t)
    text()
    slider.value = String(t)
    slider.style.setProperty('--p', (100 * t) / duration + '%')
    get('clock').textContent = '0:' + String(Math.floor(t)).padStart(2, '0')
    prev.disabled = t <= 0
    next.disabled = t >= closedAt
  }
  canvas.addEventListener('ww-redraw', () => paint(t))
  function resetSize() {
    resize()
    layer.width = canvas.width
    layer.height = canvas.height
    draw(t)
  }
  function reveal() {
    clearTimeout(hideId)
    if (tools.classList.contains('quiet')) {
      tools.classList.remove('quiet')
      text()
    }
    if (running)
      hideId = window.setTimeout(() => {
        if (tools.matches(':focus-within')) return
        tools.classList.add('quiet')
        text()
      }, 2350)
  }
  function sync(revealStar = false) {
    update()
    reveal()
    music
      .sync(() => t, running && !motion, motion && motion.ms > 1 ? motion.end : undefined, revealStar)
      .catch(() => {
        music.enabled = false
        update()
        get('message').textContent = english ? 'Sound unavailable' : '소리를 재생할 수 없습니다.'
      })
  }
  let frameId = 0
  function tick(now: number) {
    frameId = 0
    if (motion) {
      const u = clamp((now - motion.at) / motion.ms)
      draw(turnFrame(motion.start, motion.end, u))
      if (u === 1) {
        // Finish the last chime on the uncompressed song clock even on a manual turn.
        if (motion.end === closedAt) {
          running = true
        }
        // A paused reader still hears the star as the tree spread opens.
        const revealStar = !running && motion.end === stops[4] && motion.start < motion.end
        motion = undefined
        sync(revealStar)
      }
    } else if (running) {
      draw(music.time() ?? t + Math.min(0.1, Math.max(0, (now - lastTime) / 1000)))
    }
    if (t >= duration && !motion) {
      running = false
      sync()
    }
    lastTime = now
    if (motion || running) frameId = requestAnimationFrame(tick)
  }
  function schedule() {
    cancelAnimationFrame(frameId)
    lastTime = performance.now()
    if (motion || running) frameId = requestAnimationFrame(tick)
  }
  function setPlaying(start: boolean) {
    motion = undefined
    if (start && t >= duration) draw(0)
    running = start
    sync()
    schedule()
  }
  function turn(delta: number) {
    const at = motion?.end ?? t
    const end = Math.min(closedAt, adjacent(at, delta))
    if (end === at || (delta > 0 && end < at)) return
    motion = {
      start: t,
      end,
      at: performance.now(),
      ms: matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 1
        : Math.max(1, 1000 * Math.abs(travelTime(end) - travelTime(t))),
    }
    sync()
    schedule()
  }
  play.onclick = () => setPlaying(!running)
  next.onclick = () => turn(1)
  prev.onclick = () => turn(-1)
  button('restart').onclick = () => {
    draw(0)
    setPlaying(true)
  }
  sound.onclick = () => {
    get('message').textContent = ''
    music.enabled = !music.enabled
    sync()
  }
  button('language').onclick = () => {
    english = !english
    document.documentElement.lang = english ? 'en' : 'ko'
    button('language').querySelector('span')!.textContent = english ? 'KO' : 'EN'
    button('language').ariaLabel = english ? 'Switch to Korean' : 'Switch to English'
    canvas.ariaLabel = english
      ? 'The Night Before Christmas, a pop-up book'
      : '크리스마스 전날 밤 팝업 동화책'
    update()
    text()
  }
  let resume = false
  slider.onpointerdown = () => {
    resume = running
    setPlaying(false)
  }
  slider.oninput = () => {
    if (running || motion) setPlaying(false)
    draw(+slider.value)
    update()
  }
  function finishDrag() {
    if (resume && t < duration) setPlaying(true)
    resume = false
  }
  slider.onchange = finishDrag
  slider.onpointerup = () => requestAnimationFrame(finishDrag)
  slider.onpointercancel = () => {
    resume = false
  }
  let startX = 0
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId)
    startX = e.clientX
  }
  canvas.onpointerup = (e) => {
    if (!canvas.hasPointerCapture(e.pointerId)) return
    const dx = e.clientX - startX
    if (Math.abs(dx) > 45) turn(dx < 0 ? 1 : -1)
    else if (tools.classList.contains('quiet') && e.pointerType === 'touch') reveal()
    else setPlaying(!running)
  }
  window.addEventListener('keydown', (e) => {
    if (e.target === slider) return
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') turn(e.key === 'ArrowLeft' ? -1 : 1)
    else if (e.code === 'Space' && !(e.target instanceof HTMLButtonElement)) {
      e.preventDefault()
      setPlaying(!running)
    } else if (e.key === 'Home') {
      e.preventDefault()
      draw(0)
      setPlaying(false)
    } else if (e.key === 'm') sound.click()
    reveal()
  })
  window.addEventListener('resize', resetSize)
  window.addEventListener('pointermove', reveal)
  tools.addEventListener('click', (e) => {
    if (e.detail > 0 && document.activeElement instanceof HTMLButtonElement) document.activeElement.blur()
  })
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) setPlaying(false)
  })
  resetSize()
  update()
  reveal()
  schedule()
  return (time: number) => {
    setPlaying(false)
    draw(time)
    update()
  }
}
