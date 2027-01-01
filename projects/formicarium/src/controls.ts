// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { soundscape } from './audio'
import type { Selection } from './catalog'
import type { Colony } from './colony'
import { gestures } from './gestures'
import { icon } from './icons'
import { url } from './library'
import { Atlas } from './map'
import { type Location, names, places, visits } from './routes'
import type { Observer } from './view'
import { millimetresPerUnit, clamp, distance, type Point, type Terrain } from './world'
import notes from '../SOURCE_NOTICE.md?raw'

const byId = <T extends HTMLElement = HTMLElement>(key: string) => document.getElementById(key) as T
const btn = (key: string) => byId<HTMLButtonElement>(key)
const root = document.documentElement
const setIcon = (b: HTMLElement, name: string) => {
  let i = b.querySelector('i')
  if (!i) {
    i = document.createElement('i')
    b.prepend(i)
  }
  if (i.dataset.icon !== name) {
    i.dataset.icon = name
    i.innerHTML = icon(name)
  }
}
function tip(key: string, text?: string, name?: string) {
  const b = btn(key)
  if (name) setIcon(b, name)
  if (text) b.setAttribute('aria-label', text)
  b.dataset.tip = b.getAttribute('aria-label')!
}

export function credits() {
  const body = byId('sources')
  if (body.childElementCount) return
  const escape = (s: string) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
  // All markup in this panel comes from the notice bundled with the work.
  for (const row of notes.split('\n')) {
    if (!row || row.startsWith('# ')) continue
    const item = document.createElement(row.startsWith('## ') ? 'h3' : 'p')
    item.innerHTML = escape(row.replace(/^(- |## )/, ''))
      .replace(
        /\[([^\]]+)\]\((https:\/\/[^)]+)\)/g,
        '<a target="_blank" rel="noreferrer noopener" href="$2">$1</a>',
      )
      .replaceAll(String.fromCharCode(96), '')
    body.append(item)
  }
  for (const [name, path] of [
    ['Newsreader · SIL Open Font License 1.1', 'type/Newsreader-OFL.txt'],
    ['Pretendard · SIL Open Font License 1.1', 'type/Pretendard-OFL.txt'],
    ['Three.js · MIT', 'licenses/three-MIT.txt'],
    ['Formicarium · GNU GPL v3', 'licenses/GPL-3.0.txt'],
  ]) {
    const details = document.createElement('details')
    const summary = document.createElement('summary')
    summary.textContent = name
    const pre = document.createElement('pre')
    details.append(summary, pre)
    body.append(details)
    details.addEventListener('toggle', async () => {
      if (!details.open || pre.textContent) return
      try {
        const r = await fetch(url(path))
        if (!r.ok) throw Error(path)
        pre.textContent = await r.text()
      } catch {
        pre.textContent = '원문을 불러오지 못했습니다. ' + path
      }
    })
  }
}

interface Hooks {
  specimens: import('./library').Library['rest']
  pick: (point: Point) => Selection | undefined
  wake: () => void
  modal: (active: boolean) => void
  save: () => Promise<void>
}
export function controls(
  world: HTMLCanvasElement,
  eye: Observer,
  colony: Colony,
  terrain: Terrain,
  hooks: Hooks,
) {
  const guide = byId<HTMLDialogElement>('guide'),
    monitor = byId('hint'),
    chart = btn('chart')
  const atlas = new Atlas(chart, terrain, byId('room'))
  const stick = byId('joystick')
  const sounds = btn('sound'),
    volume = byId<HTMLInputElement>('volume')
  const ambience = soundscape(
    sounds,
    eye,
    colony,
    terrain,
    hooks.specimens,
    volume,
    byId<HTMLInputElement>('effects'),
    byId<HTMLInputElement>('music'),
  )
  const nav = byId('places')
  const calm = byId<HTMLInputElement>('calm')
  const mq = matchMedia('(prefers-reduced-motion: reduce)')
  const mobile = matchMedia('(pointer:coarse)')
  const bind = (id: string) => btn(id).addEventListener('click', () => action(id))
  const state = { paused: false, focused: false }
  const tourOrder: Location[] = ['queen', 'brood', 'granary', 'pantry']
  let hiding = 0,
    hintTime = 0,
    context = '',
    firstPersonHint = false,
    returnTo: HTMLElement | null = null
  function notice(text: string, ms = 2600) {
    clearTimeout(hintTime)
    monitor.textContent = text
    monitor.hidden = false
    hintTime = window.setTimeout(() => {
      monitor.hidden = true
    }, ms)
  }
  const syncAudio = () => {
    const active = sounds.getAttribute('aria-pressed') === 'true'
    tip('sound', active ? '소리 끄기' : '소리 켜기', active ? 'sound' : 'muted')
  }
  sounds.addEventListener('click', () => {
    syncAudio()
    hooks.wake()
  })
  // Any first press starts the ambience. The speaker keeps its own click, and
  // a visitor who has turned the sound off is never overruled.
  if (!new URLSearchParams(location.search).has('studio')) {
    const first = new AbortController()
    const enable = (e: Event) => {
      if (!e.isTrusted || root.dataset.unavailable) return
      const key = e instanceof KeyboardEvent ? e : null
      if (key && (key.ctrlKey || key.metaKey || key.altKey || key.isComposing || key.key === 'Escape')) return
      const speaker = [sounds, document.getElementById('ww-sound')].some((b) => b?.contains(e.target as Node))
      if (key && speaker && (key.code === 'Enter' || key.code === 'Space')) return
      first.abort()
      if (speaker || key?.code === 'KeyM') return
      if (sounds.getAttribute('aria-pressed') !== 'true') sounds.click()
    }
    for (const type of ['pointerup', 'click', 'keydown'])
      window.addEventListener(type, enable, { capture: true, signal: first.signal })
  }
  new MutationObserver(syncAudio).observe(sounds, { attributes: true, attributeFilter: ['aria-pressed'] })
  function motion() {
    eye.calm = calm.checked
    hooks.wake()
  }
  eye.calm = calm.checked = mq.matches
  mq.addEventListener('change', (e) => {
    calm.checked = e.matches
    motion()
  })
  calm.addEventListener('change', motion)
  const adhere = byId<HTMLInputElement>('adhere')
  eye.allowClimbing = adhere.checked
  adhere.addEventListener('change', () => {
    eye.allowClimbing = adhere.checked
    hooks.wake()
  })
  const rate = byId<HTMLInputElement>('rate')
  function setRate() {
    colony.rate = rate.valueAsNumber
    const value = colony.rate.toFixed(1)
    byId('rate-value').textContent = value + '×'
    rate.setAttribute('aria-valuetext', value + '배')
  }
  rate.addEventListener('input', setRate)
  setRate()
  const gain = byId<HTMLInputElement>('gain')
  gain.addEventListener('input', () => {
    eye.sensitivity = gain.valueAsNumber
  })
  // The gallery shows the same guide inside its own settings window.
  const sheet = document.querySelector<HTMLDialogElement>('#ww-guide')
  const shut = () => {
    for (const dialog of [guide, sheet]) if (dialog?.open) dialog.close()
  }
  function enterModal() {
    if (sheet) {
      document.dispatchEvent(new CustomEvent('ww-menu', { detail: 'help' }))
      return
    }
    returnTo = document.activeElement as HTMLElement
    hands.reset()
    hooks.modal(true)
    guide.showModal()
    byId('close').focus({ preventScroll: true })
  }
  function page(about: boolean) {
    byId('instructions').hidden = about
    byId('heading').textContent = about ? '작품 정보' : '관찰 안내'
    byId('credits').hidden = !about
    guide.scrollTop = 0
  }
  guide.addEventListener('close', () => {
    hooks.modal(false)
    page(false)
    ;(returnTo ?? world).focus({ preventScroll: true })
    hooks.wake()
  })
  guide.addEventListener('click', (e) => {
    if (e.target !== guide) return
    const r = guide.getBoundingClientRect()
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) guide.close()
  })
  function syncView() {
    root.dataset.view = eye.ant ? 'ant' : 'human'
    for (const id of ['human', 'ant']) btn(id).setAttribute('aria-pressed', String(id === root.dataset.view))
    world.removeAttribute('data-hit')
    world.setAttribute('aria-label', eye.ant ? '개미 높이에서 걷는 굴' : '아크릴 너머 수확개미의 굴')
    context = ''
    if (eye.ant && mobile.matches && !firstPersonHint) {
      firstPersonHint = true
      notice('왼쪽 스틱으로 이동 · 오른쪽 화면으로 둘러보기', 4800)
    } else monitor.hidden = true
  }
  function dip() {
    if (!eye.calm)
      byId('veil').animate([{ opacity: 0.74 }, { opacity: 0 }], { duration: 340, easing: 'ease-out' })
  }
  function transition(ant: boolean) {
    if (eye.ant === ant) return
    hands.reset()
    dip()
    eye.switchTo(ant)
    syncView()
  }
  function guideTo(id: Location) {
    if (eye.surface.active) dip()
    if (eye.guide(visits[id], id)) notice(names[id] + '까지 걸어갑니다')
    else notice('목적지와 가깝습니다. 지도에서 다른 곳을 골라 보세요.')
  }
  function clean(on: boolean) {
    state.focused = on
    root.toggleAttribute('data-focus', on)
    btn('reveal').hidden = !on
    if (on) {
      world.focus({ preventScroll: true })
      wakeReveal()
    }
  }
  function wakeReveal() {
    if (!state.focused) return
    const button = btn('reveal')
    clearTimeout(hiding)
    button.style.opacity = ''
    hiding = window.setTimeout(() => {
      button.style.opacity = '0'
    }, 1800)
  }
  world.addEventListener('pointermove', wakeReveal)
  world.addEventListener('pointerdown', wakeReveal)
  btn('reveal').addEventListener('focus', wakeReveal)
  function takePhoto() {
    hooks
      .save()
      .then(() => notice('관찰 사진을 PNG로 저장했습니다'))
      .catch(() => notice('사진을 저장하지 못했습니다. 브라우저의 다운로드 설정을 확인해 주세요.'))
  }
  async function fullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await root.requestFullscreen()
    } catch {
      notice('이 환경에서는 전체 화면을 사용할 수 없습니다.')
    }
  }
  document.addEventListener('fullscreenchange', () => {
    tip(
      'expand',
      document.fullscreenElement ? '전체 화면 해제' : '전체 화면',
      document.fullscreenElement ? 'collapse' : 'expand',
    )
  })
  if (!document.fullscreenEnabled) btn('expand').hidden = true
  function action(id: string) {
    if (
      guide.open &&
      !['close', 'about', 'return', 'hide', 'download', 'browse', 'carrier', 'haul', 'eggs'].includes(id)
    )
      return
    const focus = document.activeElement
    const mouseFocus = focus instanceof HTMLButtonElement && !focus.matches(':focus-visible')
    if (places.includes(id as Location)) {
      if (eye.ant) dip()
      hands.reset()
      eye.visit(id as Location)
      monitor.hidden = true
    } else
      switch (id) {
        case 'view':
          transition(!eye.ant)
          break
        case 'ant':
          transition(true)
          break
        case 'human':
          transition(false)
          break
        case 'sound':
          sounds.click()
          break
        case 'capture':
          takePhoto()
          break
        case 'expand':
          void fullscreen()
          break
        case 'help':
          enterModal()
          return
        case 'close':
          guide.close()
          return
        case 'about':
          page(true)
          return
        case 'return':
          page(false)
          return
        case 'download':
          shut()
          takePhoto()
          break
        case 'hide':
        case 'reveal':
          shut()
          clean(!state.focused)
          break
        case 'escape':
          if (state.focused) clean(false)
          else if (eye.auto || eye.ascending) eye.stop()
          else if (eye.ant) transition(false)
          else if (eye.selection) eye.deselect(true)
          else if (eye.follow) eye.follow = undefined
          else eye.reset()
          break
        case 'release':
          eye.follow = undefined
          break
        case 'eggs': {
          shut()
          if (eye.ant) dip()
          else transition(true)
          eye.broodCloseup()
          break
        }
        case 'haul': {
          shut()
          if (eye.ant) transition(false)
          colony.haul.call()
          eye.track(colony.haul.team[2])
          dip()
          eye.snap()
          break
        }
        case 'carrier': {
          shut()
          if (eye.ant) transition(false)
          const after = eye.follow?.id ?? 0
          const carriers = colony.all.filter((w) => w.cargo && !w.dropping)
          const next = carriers.find((w) => w.id > after) ?? carriers[0]
          if (!next) {
            notice('지금은 짐을 나르는 개미가 없습니다.')
            break
          }
          const far = distance(next, eye.current) > eye.current.height * 1.75
          eye.track(next)
          if (far) {
            dip()
            eye.snap()
          }
          break
        }
        case 'deselect':
          eye.deselect(true)
          break
        case 'prev':
        case 'next':
        case 'browse':
          if (id === 'browse') {
            shut()
            if (eye.ant) transition(false)
          }
          if (!eye.ant) {
            if (eye.selection) dip()
            eye.browse(id === 'prev' ? -1 : 1)
          }
          break
        case 'more':
          eye.zoom(1.48)
          break
        case 'less':
          eye.zoom(1 / 1.48)
          break
        case 'reset':
          eye.reset(true)
          break
        case 'toggle-map':
          if (eye.ant) {
            const open = !!chart.hidden
            atlas.toggle(open)
            btn(id).setAttribute('aria-expanded', String(open))
            btn(id).setAttribute('aria-label', open ? '지도 접기' : '지도 펼치기')
          }
          break
        case 'climb':
          if (!eye.ant) break
          hands.reset()
          monitor.hidden = true
          if (eye.ascending) {
            eye.stop()
          } else if (eye.surface.active && eye.surface.contact !== 'floor') {
            dip()
            eye.floor()
          } else {
            if (eye.surface.active) eye.floor()
            if (!eye.ascend()) notice('근처에 오를 만한 벽이 없습니다. 조금 이동해 보세요.')
          }
          break
        case 'tour':
          if (!eye.ant) break
          if (eye.auto) {
            eye.stop()
            monitor.hidden = true
          } else {
            const closest = tourOrder.reduce((a, b) =>
              distance(visits[a], eye.pawn) <= distance(visits[b], eye.pawn) ? a : b,
            )
            guideTo(tourOrder[(tourOrder.indexOf(closest) + 1) % tourOrder.length])
          }
          break
      }
    if (mouseFocus) world.focus({ preventScroll: true })
    hooks.wake()
  }
  const hands = gestures(world, stick, eye, colony, hooks.pick, () => guide.open, action, hooks.wake)
  for (const id of places) {
    const choice = document.createElement('button')
    choice.id = id
    choice.innerHTML = icon(id) + '<span>' + names[id] + '</span>'
    nav.append(choice)
    bind(id)
  }
  for (const id of ['sound', 'capture', 'expand', 'help', 'less', 'reset', 'more']) tip(id)
  for (const id of [
    'human',
    'ant',
    'help',
    'expand',
    'capture',
    'less',
    'reset',
    'more',
    'close',
    'toggle-map',
    'about',
    'return',
    'prev',
    'next',
    'browse',
    'carrier',
    'haul',
    'eggs',
    'deselect',
    'hide',
    'download',
    'release',
    'tour',
    'climb',
    'reveal',
  ])
    bind(id)
  chart.addEventListener('click', (e) => {
    if (!e.detail) {
      action('tour')
      return
    }
    const { p, at } = atlas.locate(e)
    if (at) guideTo(at)
    else {
      if (eye.surface.active) dip()
      if (!eye.guide(p)) notice('더 멀리 있는 통로를 선택해 보세요.')
      else notice('선택한 지점까지 걸어갑니다')
    }
    hooks.wake()
  })
  const locator = btn('locator'),
    windowBox = locator.querySelector('span')!
  locator.style.backgroundImage = 'url("' + url('earth/overview.webp') + '")'
  function locate(e: PointerEvent) {
    if (!locator.hasPointerCapture(e.pointerId)) return
    const r = locator.getBoundingClientRect()
    const x = 198.4 * ((e.clientX - r.x) / r.width - 0.5)
    const y = 103.7 * (0.5 - (e.clientY - r.y) / r.height)
    eye.recenter({ x, y })
    hooks.wake()
  }
  locator.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || !e.isPrimary) return
    locator.setPointerCapture(e.pointerId)
    locate(e)
  })
  locator.addEventListener('pointermove', locate)
  locator.addEventListener('click', (e) => {
    if (!e.detail) {
      eye.reset(eye.target.height !== eye.full)
      hooks.wake()
    }
  })
  let prior = ''
  function locatorBox() {
    if (!eye.portrait) return
    const { height: h, x, y } = eye.current,
      w = h * eye.camera.aspect
    const x0 = clamp(0.5 + (x - w * 0.5) / 198.4, 0, 1),
      x1 = clamp(0.5 + (x + w * 0.5) / 198.4, 0, 1)
    const y0 = clamp(0.5 - (y + h * 0.5) / 103.7, 0, 1),
      y1 = clamp(0.5 - (y - h * 0.5) / 103.7, 0, 1)
    const bounds = [y0, 1 - x1, 1 - y1, x0].map((v) => (100 * v).toFixed(2) + '%').join(' ')
    if (bounds === prior) return
    windowBox.style.inset = bounds
    prior = bounds
  }
  function setLens() {
    locatorBox()
    const px = eye.height / (eye.current.height * millimetresPerUnit)
    const width = eye.width < 810 ? 62 : 82
    const unit = [50, 20, 10, 5, 2, 1, 0.5, 0.2, 0.1].find((x) => x * px <= width * 1.26) || 0.1
    const ruler = byId('ruler')
    const w = (px * unit).toFixed(2) + 'px'
    if (ruler.style.width !== w) ruler.style.width = w
    const text = unit + ' mm'
    if (byId('units').textContent !== text) byId('units').textContent = text
    btn('less').disabled = eye.target.height >= eye.full - 0.0001
    btn('more').disabled = eye.target.height <= eye.minimum + 0.0001
  }
  function ui(time: number, active: boolean) {
    const key = [
      eye.ant,
      eye.mark,
      eye.auto,
      eye.ascending,
      eye.surface.contact,
      eye.follow?.id,
      eye.follow?.cargo,
      eye.follow?.bite && colony.haul.phase,
      eye.follow?.dropping,
      eye.selection?.item.key,
    ].join('/')
    if (context !== key) {
      context = key
      const selected = eye.selection?.item
      byId('specimen').hidden = !selected
      if (selected) {
        setIcon(byId('subject'), selected.icon)
        byId('subject').querySelector('span')!.textContent = selected.name
      }
      byId('follow').hidden = !eye.follow
      if (eye.follow) {
        const ant = eye.follow
        const kind = ant.cargo && { wheat: '밀알', fennel: '회향 씨앗', pearl: '알' }[ant.cargo]
        const label = ant.bite
          ? {
              gather: '협동 운반 · 모이는 중',
              carry: '세 마리가 해바라기씨 운반 중',
              unload: '협동 운반 · 내려놓는 중',
              return: '협동 운반 · 입구로 돌아가는 중',
              rest: '협동 운반 · 다음 먹이 대기 중',
            }[colony.haul.phase]
          : kind
            ? '일개미 · ' + kind + (ant.dropping ? ' 내려놓는 중' : ' 운반 중')
            : ant.queen
              ? '여왕개미 따라가기'
              : '일개미 따라가기'
        byId('follow').querySelector('span')!.textContent = label
      }
      for (const id of places) {
        if (id === eye.mark) btn(id).setAttribute('aria-current', 'location')
        else btn(id).removeAttribute('aria-current')
      }
      const level = eye.surface.contact
      byId('contact').textContent = { floor: '바닥', wall: '벽면', ceiling: '천장' }[level]
      byId('map').dataset.contact = level
      const climb = btn('climb')
      const back = level !== 'floor'
      climb.querySelector('span')!.textContent = eye.ascending
        ? '오르기 멈춤'
        : back
          ? '바닥으로'
          : '벽 타고 오르기'
      setIcon(climb, eye.ascending ? 'pause' : back ? 'floor' : 'climb')
      const t = btn('tour')
      t.querySelector('span')!.textContent = eye.auto ? '걷기 멈춤' : '굴 따라 걷기'
      t.setAttribute('aria-pressed', String(eye.auto))
      setIcon(t, eye.auto ? 'pause' : 'route')
    }
    if (eye.ant) atlas.draw(eye)
    else setLens()
    ambience(active && !state.paused && !guide.open, time)
  }
  credits()
  syncView()
  return { ui, state, notice, active: hands.active, reset: hands.reset, syncView, quiet: () => ambience(false, 0) }
}
