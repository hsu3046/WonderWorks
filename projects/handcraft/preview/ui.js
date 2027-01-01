import { createCue } from '../runtime/sound';
import { pairable } from './contact.js'
import { menu, dismissMenu } from './choice.js'
import { surfaceFinish } from './finish.js'
import { createStage, T, v } from './studio.js'
import { interaction } from './interaction.js'
import { newPlayer } from './player.js'
import { keyframes, view } from './views.js'
import cards from './stills.json'
import clips from '../library/catalog.json'
import objects from '../library/objects.json'
import { unpack, motions } from '../retarget/glb.js'
const by = (id) => document.getElementById(id)
const image = new Map()
const icons = {
  turnleft: 'M20 12H4l6-6M4 12l6 6',
  turnright: 'M4 12h16l-6-6m6 6-6 6',
  turnup: 'M12 20V4l-6 6m6-6 6 6',
  turndown: 'M12 4v16l6-6m-6 6-6-6',
  turnout: 'M5 12h14',
  turnin: 'M5 12h14M12 5v14',
  list: 'M3 5h18M3 12h18M3 19h18',
  play: 'M6 3l14 9-14 9z',
  pause: 'M6 4h4v16H6zM14 4h4v16h-4z',
  next: 'M5 5l10 7-10 7zM19 5v14',
  prev: 'M19 5L9 12l10 7zM5 5v14',
  save: 'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4',
  rig: 'M12 4 4 9v9l8 4 8-4V9zM4 9l8 4 8-4m-8 4v9M12 4v-2M4 18l-2 1m18-1 2 1',
  search: 'M17 10.5a6.75 6.75 0 1 1-13.5 0A6.75 6.75 0 1 1 17 10.5zM15.5 15.5 21 21',
  reset: 'M4 10a8 8 0 1 1 .9 6M4 4v6h6',
  full: 'M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5',
  repeat:
    'M5 17H4a2 2 0 0 1-2-2v-5a3 3 0 0 1 3-3h12m-3-3 3 3-3 3m5-3h1a2 2 0 0 1 2 2v5a3 3 0 0 1-3 3H7m3 3-3-3 3-3',
  settings: 'M10 2h4l.6 2.5 1.8 1 2.5-.7 2 3.4-1.9 1.9v3.8l1.9 1.9-2 3.4-2.5-.7-1.8 1L14 22h-4l-.6-2.5-1.8-1-2.5.7-2-3.4L5 13.9v-3.8L3.1 8.2l2-3.4 2.5.7 1.8-1Z M15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0',
  close: 'M5 5l14 14M19 5 5 19'
}
function icon(k) {
  if (!image.has(k))
    image.set(
      k,
      '<svg aria-hidden="true" viewBox="0 0 24 24" fill="' +
        (['play', 'pause'].includes(k) ? 'currentColor' : 'none') +
        '" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.75"><path d="' +
        icons[k] +
        '"/></svg>'
    )
  return image.get(k)
}
document
  .querySelectorAll('[data-icon]')
  .forEach((b) => b.insertAdjacentHTML('afterbegin', icon(b.dataset.icon)))
const on = (el, what, fn) => (typeof el === 'string' ? by(el) : el).addEventListener(what, fn)
const click = (id, fn) => on(id, 'click', fn)
const pressed = (id, b) => by(id).setAttribute('aria-pressed', String(!!b))
const mobile = matchMedia('(max-width:880px)')
const narrow = matchMedia('(max-width:620px)')
const { min, max, round, floor, abs } = Math
const clamp = T.MathUtils.clamp
const frameLabel = (f) => (f / 60).toFixed(2) + ' s'
const nextTick = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
function download(name, bytes, type = 'application/octet-stream') {
  const a = document.createElement('a')
  a.download = name
  a.href = URL.createObjectURL(new Blob([bytes], { type }))
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 10000)
}
const win = by('dialog'),
  content = by('content')
function modal(label, html, settings = false) {
  by('rigTools').hidden = !settings
  by('full').hidden = !settings || !!by('ww-guide') || !document.fullscreenEnabled
  const fullscreen = document.fullscreenElement ? 'Exit full screen' : 'Full screen'
  by('full').title = fullscreen
  by('full').setAttribute('aria-label', fullscreen)
  by('dialogTitle').textContent = label
  content.innerHTML = html
  if (win.open) by('close').focus()
  else win.showModal()
}
click('close', () => win.close())
on(win, 'click', (e) => {
  const b = win.getBoundingClientRect()
  if (e.target === win && (e.clientX < b.x || e.clientX > b.right || e.clientY < b.y || e.clientY > b.bottom))
    win.close()
})
let toastTimer
function tell(s, stay = false) {
  clearTimeout(toastTimer)
  const m = by('message')
  m.textContent = s
  m.hidden = false
  if (!stay) toastTimer = setTimeout(() => (m.hidden = true), 2300)
}
function setupImports(play, choose) {
  const state = play.state
  click('fit', () => {
    const target = play.custom()
    modal(
      'Fit a character rig',
      '<p>Choose a skinned, self-contained GLB. The preview shows the hand surface. Processing stays on this device.</p>' +
        (target ? '<p id="loaded"></p>' : '') +
        '<label class="field">Character file<input type="file" id="rigfile" accept=".glb"></label>' +
        '<label class="field">Custom bone map (optional)<input type="file" id="bonefile" accept=".json"></label>' +
        '<label><input type="checkbox" id="fitWidth" checked>Adjust for finger thickness</label>' +
        '<label><input type="checkbox" id="relative">Keep the target’s rest curl</label>' +
        '<p>Each mapped hand needs a wrist and three bones per digit. Check the grip on your own props after export.</p>' +
        '<p class="error" role="status" id="errors"></p><div class="submit">' +
        (target ? '<button id="clearRig">Remove rig</button>' : '') +
        '<button class="accent" id="loadRig">Fit rig</button></div>'
    )
    if (target) {
      by('loaded').textContent = 'Current rig · ' + target.title
      click('clearRig', () => {
        play.remove()
        win.close()
        choose(state.id, true)
      })
    }
    click('loadRig', async () => {
      const file = by('rigfile').files[0],
        map = by('bonefile').files[0],
        submit = by('loadRig'),
        warning = by('errors')
      if (!file) {
        warning.textContent = 'Choose your character file first.'
        return
      }
      if (file.size > 160 * 1024 * 1024) {
        warning.textContent = 'Choose a character file under 160 MB.'
        return
      }
      submit.disabled = true
      submit.textContent = 'Fitting…'
      warning.textContent = ''
      const keepRest = by('relative').checked,
        fit = by('fitWidth').checked
      try {
        const options = { keepRest, fit, map: map ? JSON.parse(await map.text()) : {} }
        const result = await play.importRig(await file.arrayBuffer(), options, file.name)
        if (win.open) win.close()
        choose(state.id, true)
        tell('Loaded ' + result.title)
      } catch (e) {
        warning.textContent = e.message
      } finally {
        submit.disabled = false
        submit.textContent = 'Fit rig'
      }
    })
  })
  click('export', () => {
    const m = play.lookup.get(state.id),
      side = state.hand === 'l' ? 'left' : 'right'
    modal(
      'Export a motion',
      '<p>' +
        m.label +
        ' · ' +
        side +
        ' hand · 60 frames per second</p>' +
        '<div class="field"><label for="destination">Skeleton</label><button id="destination" type="button"></button></div>' +
        '<div class="field"><label for="format">Format</label><button id="format" type="button"></button></div>' +
        '<label id="layerOption"><input type="checkbox" id="wristOption">Include wrist motion</label><p id="advice"></p><p class="error" id="failed" role="alert"></p><div class="submit"><button id="save" class="accent">' +
        icon('save') +
        'Download</button></div>'
    )
    const rigs = [['reference', 'Reference hands']]
    if (play.custom()) rigs.push(['custom', 'My character'])
    menu(by('destination'), 'Skeleton', rigs, state.showTarget ? 'custom' : 'reference')
    const layers = [
      ['clip', 'Finger layer', '.glb'],
      ['keys', 'Local rotations and timing', '.json'],
      ['all', 'All 64 finger layers', '.glb'],
      ['catalog', 'Motion catalog', '.json']
    ]
    const full = [['interaction', 'Full interaction', '.glb'], ...layers]
    const formats = menu(by('format'), 'Format')
    function updateFormats() {
      const custom = by('destination').value === 'custom'
      formats.options(custom ? layers : full, custom ? 'clip' : 'interaction')
    }
    updateFormats()
    on('destination', 'change', updateFormats)
    function guidance() {
      const guide = by('format').value === 'catalog',
        custom = by('destination').value === 'custom'
      by('destination').disabled = guide
      const staged = by('format').value === 'interaction'
      by('layerOption').hidden = guide || staged
      by('advice').textContent = staged
        ? 'Includes forearm travel, wrist motion and fitted fingers.' +
          (objects[m.id] || m.parts ? ' The props move with the grip.' : '') +
          (pairable(m) ? ' Both hands play together.' : '')
        : guide
          ? 'Each action includes frame markers, compatible entry and exit poses, and prop dimensions.'
          : (by('wristOption').checked
              ? 'Sixteen rotation channels include wrist motion.'
              : 'Fifteen finger channels leave the existing arm and wrist motion in place.') +
            (custom ? ' The GLB contains your original skinned model and the selected hand tracks.' : '')
    }
    guidance()
    for (const id of ['format', 'destination', 'wristOption']) on(id, 'change', guidance)
    click('save', async () => {
      const button = by('save'),
        mode = by('format').value,
        wrist = by('wristOption').checked,
        custom = by('destination').value === 'custom'
      button.disabled = true
      button.textContent = 'Preparing…'
      try {
        await nextTick()
        if (mode === 'interaction')
          download('HC_' + m.id + '_' + state.hand + '.glb', interaction(play, objects), 'model/gltf-binary')
        else if (mode === 'catalog')
          download('Handcraft catalog.json', JSON.stringify(clips, null, 2), 'application/json')
        else {
          const keys = mode === 'all' ? clips.takes.map((t) => t.id) : [m.id]
          const raw = play.exportMotion(keys, state.hand, wrist, custom)
          const name = (mode === 'all' ? 'Handcraft' : m.id) + '_' + state.hand + (wrist ? '_with_wrist' : '')
          if (mode === 'keys') {
            const glb = unpack(raw),
              motion = [...motions(glb).values()][0]
            const data = { ...m, side: state.hand, rate: 60, wrist, xyzw: {} }
            for (const k of motion.keys)
              data.xyzw[glb.doc.nodes[k.node].name] = Array.from(k.times, (_, i) =>
                Array.from(k.values.subarray(4 * i, 4 * i + 4))
              )
            download(name + '.json', JSON.stringify(data), 'application/json')
          } else download(name + '.glb', raw, 'model/gltf-binary')
        }
        win.close()
      } catch (e) {
        by('failed').textContent = e.message
      } finally {
        button.disabled = false
        button.innerHTML = icon('save') + 'Download'
      }
    })
  })
}
export async function boot(bytes) {
  const canvas = by('stage'),
    port = by('viewport')
  const stage = createStage(canvas, { shadows: narrow.matches ? 1024 : 2048 })
  const play = await newPlayer(stage, bytes, clips, objects)
  const finish = surfaceFinish(stage.studio, play.actors)
  const x = play.state
  let m,
    playing = false,
    loop = true,
    rate = 1,
    dirty = true,
    last = 0
  let look, pan, zoom
  const show = () => (dirty = true)
  const results = by('takes')
  const buttons = new Map()
  const panel = by('library')
  function drawer(open) {
    dismissMenu()
    const back = panel.classList.contains('open')
    panel.classList.toggle('open', open)
    by('browse').setAttribute('aria-expanded', String(open))
    by('scrim').hidden = !open
    by('player').inert = open
    for (const b of document.querySelectorAll('header,.skip,#ww-signature,#ww-tools')) b.inert = open
    if (open) {
      panel.setAttribute('role', 'dialog')
      panel.setAttribute('aria-modal', 'true')
    } else {
      panel.setAttribute('role', 'complementary')
      panel.removeAttribute('aria-modal')
    }
    if (open) {
      by('search').focus()
      buttons.get(x.id)?.scrollIntoView({ block: 'nearest' })
    } else if (mobile.matches && back) by('browse').focus()
  }
  on(document.querySelector('.skip'), 'click', (e) => {
    e.preventDefault()
    by('player').focus()
  })
  click('browse', () => drawer(by('scrim').hidden))
  click('dismiss', () => drawer(false))
  click('scrim', () => drawer(false))
  mobile.addEventListener('change', () => drawer(false))
  function run(b) {
    playing = b
    last = 0
    by('play').innerHTML = icon(playing ? 'pause' : 'play')
    by('play').setAttribute('aria-label', playing ? 'Pause' : 'Play')
    show()
  }
  function speeds(r) {
    rate = r
    document
      .querySelectorAll('[data-rate]')
      .forEach((el) => el.setAttribute('aria-pressed', String(Number(el.dataset.rate) === r)))
  }
  const events = by('events')
  const jumps = menu(events, 'Jump to event', [], '', 'Jump to event')
  function markers() {
    const last = m.frames - 1
    by('markers').replaceChildren()
    jumps.options(m.events.map((e) => [String(e.frame), e.label, 'Frame ' + e.frame]))
    by('description').textContent = m.events.map((e) => e.label + ' at frame ' + e.frame).join('. ') + '.'
    for (const e of m.events) {
      const b = document.createElement('button')
      b.dataset.f = e.frame
      b.title = e.label + ' · frame ' + e.frame
      b.textContent = e.label
      b.setAttribute('aria-label', b.title)
      b.onclick = () => seek(e.frame)
      by('markers').appendChild(b)
    }
    positionLabels()
  }
  on(events, 'change', () => {
    if (events.value !== '') seek(Number(events.value))
  })
  function positionLabels() {
    const el = by('markers'),
      w = by('timebar').clientWidth
    if (!w) return
    el.hidden = false
    let last = -8,
      compact = w < 492
    for (const b of el.children) {
      const x = (w * Number(b.dataset.f)) / (m.frames - 1)
      const left = clamp(x - b.offsetWidth * 0.5, 0, w - b.offsetWidth)
      if (left < last + 8 || b.offsetHeight > 38) compact = true
      b.style.left = left + 'px'
      b.style.setProperty('--mark', x - left + 'px')
      last = left + b.offsetWidth
    }
    el.hidden = compact
    if (!compact) jumps.close()
    events.hidden = !compact
    by('timebar').classList.toggle('compact', compact)
  }
  function seek(f, pause = true) {
    if (pause) run(false)
    x.frame = clamp(f, 0, m.frames - 1)
    by('time').value = x.frame
    show()
  }
  function controls() {
    const pair = x.pair && pairable(m) && !x.showTarget
    pressed('left', x.hand === 'l' && !pair)
    pressed('right', x.hand === 'r' && !pair)
    pressed('pair', pair)
    pressed('showProp', x.prop)
    pressed('showWrist', x.wrist)
    pressed('custom', x.showTarget)
    by('pair').hidden = !pairable(m) || x.showTarget
    by('showProp').hidden = !m.prop || x.showTarget
    by('custom').hidden = !play.custom()
    for (const s of ['l', 'r'])
      by(s === 'l' ? 'left' : 'right').disabled = !!x.showTarget && !play.custom().variants[s]
  }
  function reset() {
    look = view(m, x.hand, x.pair, x.showTarget)
    zoom = 1
    pan = new T.Vector3()
    show()
  }
  function choose(id, preserve = false) {
    m = play.lookup.get(id)
    const old = x.id
    x.id = id
    if (!preserve) x.frame = keyframes[id] ?? round(m.frames * 0.44)
    x.pair = pairable(m)
    by('family').textContent = m.parts
      ? 'Climbing  /  Sequence'
      : m.group +
        '  /  ' +
        String(clips.takes.filter((k) => k.group === m.group).indexOf(m) + 1).padStart(2, '0')
    by('title').textContent = m.label
    by('note').textContent = m.description
    by('time').max = m.frames - 1
    by('source').textContent = frameLabel(m.frames - 1) + ' · 60 fps'
    buttons.get(old)?.removeAttribute('aria-current')
    buttons.get(id)?.setAttribute('aria-current', 'true')
    controls()
    markers()
    reset()
    show()
    if (!preserve && playing) seek(0, false)
    if (mobile.matches) drawer(false)
    if (!mobile.matches && results.contains(document.activeElement))
      by('player').focus({ preventScroll: true })
    if (location.hash !== '#' + id)
      try {
        history.replaceState(null, '', '#' + id)
      } catch {}
  }
  const order = ['Grips', 'Manipulation', 'Climbing', 'Exchange', 'Touch', 'Signals', 'Presence', 'Dexterity']
  menu(by('category'), 'Filter by category', [
    ['', 'All categories', String(clips.takes.length)],
    ...order.map((section) => [
      section,
      section,
      String(clips.takes.filter((t) => t.group === section).length)
    ])
  ])
  by('category').disabled = false
  function list() {
    const q = by('search').value.trim().toLowerCase(),
      family = by('category').value
    const content = document.createDocumentFragment()
    buttons.clear()
    for (const group of order) {
      if (family && group !== family) continue
      const items = clips.takes.filter(
        (c) =>
          c.group === group &&
          (!q ||
            [c.label, c.id, c.description, c.group, c.prop?.style, c.synchronization?.set]
              .join(' ')
              .toLowerCase()
              .includes(q))
      )
      const recipe = play.sequence
      const showRecipe =
        group === recipe.group &&
        (!q ||
          [recipe.label, recipe.id, recipe.group, 'example sequence'].join(' ').toLowerCase().includes(q))
      if (!items.length && !showRecipe) continue
      const h = content.appendChild(document.createElement('h2'))
      h.innerHTML = group + (items.length ? ' <b>' + items.length + '</b>' : '')
      if (showRecipe) {
        const b = content.appendChild(document.createElement('button'))
        b.id = 'linked'
        b.dataset.key = recipe.id
        b.innerHTML = icon('play') + '<span>' + recipe.label + '</span><em>5 clips</em>'
        b.onclick = () => {
          choose(recipe.id)
          seek(0, false)
          run(!matchMedia('(prefers-reduced-motion: reduce)').matches)
        }
        if (x.id === recipe.id) b.setAttribute('aria-current', 'true')
        buttons.set(recipe.id, b)
      }
      for (const c of items) {
        const b = content.appendChild(document.createElement('button'))
        b.className = 'item'
        b.innerHTML =
          '<img alt="" src="' +
          cards[c.id] +
          '"><span>' +
          c.label +
          '<em>' +
          frameLabel(c.frames - 1) +
          (c.loop ? ' · Cycle' : pairable(c) ? ' · Pair' : '') +
          '</em></span>'
        b.dataset.key = c.id
        buttons.set(c.id, b)
        b.onclick = () => choose(c.id)
        if (c.id === x.id) b.setAttribute('aria-current', 'true')
      }
    }
    results.replaceChildren(content)
    if (!buttons.size)
      results.innerHTML = '<div class="empty">No matches. Try a movement, object or category.</div>'
    by('count').textContent = buttons.size + (buttons.size === 1 ? ' result' : ' results')
    results.scrollTop = 0
  }
  on('category', 'change', list)
  on('search', 'input', list)
  click('play', () => {
    if (!playing && x.frame >= m.frames - 1) seek(0, false)
    run(!playing)
  })
  click('next', () => seek(floor(x.frame + 0.001) + 1))
  click('prev', () => seek(Math.ceil(x.frame - 0.001) - 1))
  on('time', 'input', (e) => seek(Number(e.target.value)))
  on('time', 'pointerdown', () => run(false))
  click('repeat', () => {
    loop = !loop
    pressed('repeat', loop)
  })
  pressed('repeat', loop)
  for (const b of document.querySelectorAll('[data-rate]')) b.onclick = () => speeds(Number(b.dataset.rate))
  function switchHand(h) {
    x.hand = h
    x.pair = false
    controls()
    reset()
  }
  click('left', () => switchHand('l'))
  click('right', () => switchHand('r'))
  click('pair', () => {
    x.pair = true
    controls()
    reset()
  })
  click('showProp', () => {
    x.prop = !x.prop
    controls()
    show()
  })
  click('showWrist', () => {
    x.wrist = !x.wrist
    controls()
    show()
  })
  click('custom', () => {
    x.showTarget = !x.showTarget
    controls()
    reset()
  })
  click('palm', () => {
    reset()
    Object.assign(look, { azimuth: Math.PI - 0.06, pitch: 0.001, roll: 0 })
  })
  click('back', () => {
    reset()
    Object.assign(look, { azimuth: 0, pitch: 0, roll: 0 })
  })
  click('profile', () => {
    reset()
    Object.assign(look, { azimuth: 0, pitch: x.hand === 'r' ? -1.5 : 1.5, roll: 0 })
  })
  click('reset', reset)
  click('full', async () => {
    win.close()
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else if (document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen()
      else throw Error('Full screen is unavailable in this browser.')
    } catch (e) {
      tell(e.message)
    }
  })
  click('help', () =>
    modal(
      'Settings',
      `<p>Drag to orbit. Pinch or scroll to zoom. Use Camera to change the view or R to reset it.</p>
       <p>Press Space to play or pause. Drag the timeline or choose an event to inspect a pose. Use the arrows beside the frame counter to step one frame at a time.</p>
       <p>Choose Left or Right to isolate one hand. Pair shows both hands when available.</p>
       <p>Handcraft © 2026 Kevin Ngo · <a href="./Handcraft-LICENSE.txt" target="_blank" rel="noopener">MIT license</a> · <a href="./NOTICE.txt" target="_blank" rel="noopener">Three.js notice</a><br>
       Wonderworks © 2026 AIB Inc.</p>`,
      true
    )
  )
  setupImports(play, choose)
  const pointers = new Map()
  function scaleZoom(d) {
    zoom = clamp(zoom * d, 0.26, 2.8)
    show()
  }
  function adjust(open) {
    by('adjust').hidden = !open
    by('camera').setAttribute('aria-expanded', String(open))
    if (!open && by('adjust').contains(document.activeElement)) by('camera').focus()
  }
  click('camera', () => {
    adjust(by('adjust').hidden)
    if (!by('adjust').hidden) by('palm').focus()
  })
  click('finish', () => adjust(false))
  on(document, 'click', (e) => {
    if (!by('adjust').hidden && !e.target.closest('#adjust,#camera')) adjust(false)
  })
  on(by('adjust'), 'focusout', (e) => {
    if (e.relatedTarget && !e.relatedTarget.closest('#adjust,#camera')) adjust(false)
  })
  const delta = { left: [-1, 0], up: [0, 1], down: [0, -1], right: [1, 0] }
  function move(type, dir) {
    const [dx, dy] = delta[dir] || [0, 0]
    if (type === 'Zoom') scaleZoom(dir === 'in' ? 0.84 : 1 / 0.84)
    else if (type === 'Pan')
      pan.add(
        v(-dx, dy, 0)
          .multiplyScalar(0.068 * look.span * zoom)
          .applyQuaternion(stage.camera.quaternion)
      )
    else {
      look.azimuth += dx * 0.197
      look.pitch = clamp(look.pitch + 0.17 * dy, -1.558, 1.558)
    }
    show()
  }
  for (const type of ['Orbit', 'Pan', 'Zoom']) {
    const row = by('move').appendChild(document.createElement('div'))
    row.appendChild(document.createElement('span')).textContent = type
    for (const dir of type === 'Zoom' ? ['out', 'in'] : Object.keys(delta)) {
      const b = row.appendChild(document.createElement('button'))
      b.innerHTML = icon('turn' + dir)
      b.setAttribute('aria-label', type + ' ' + dir)
      b.title = type + ' ' + dir
      b.onclick = () => move(type, dir)
    }
  }
  const gap = () => {
    const a = [...pointers.values()]
    return a.length === 2 ? a[0].distanceTo(a[1]) : 0
  }
  on(canvas, 'wheel', (e) => {
    e.preventDefault()
    scaleZoom(Math.exp(e.deltaY * 0.00113))
  })
  on(canvas, 'pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId, new T.Vector2(e.clientX, e.clientY))
    canvas.classList.add('busy')
  })
  on(canvas, 'pointermove', (e) => {
    const p = pointers.get(e.pointerId)
    if (!p) return
    const dist = gap(),
      dx = e.clientX - p.x,
      dy = e.clientY - p.y
    p.set(e.clientX, e.clientY)
    if (pointers.size > 1) {
      if (dist > 1 && gap() > 1) scaleZoom(dist / gap())
      return
    }
    if (e.shiftKey || e.buttons === 2 || e.buttons === 4) {
      const scale = (look.span * zoom) / Math.min(1.45 * canvas.clientHeight, canvas.clientWidth)
      pan.add(v(-dx * scale, dy * scale, 0).applyQuaternion(stage.camera.quaternion))
    } else {
      look.azimuth -= dx * 0.0081
      look.pitch = clamp(look.pitch + dy * 0.0078, -1.558, 1.558)
    }
    show()
  })
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
    on(canvas, type, (e) => {
      pointers.delete(e.pointerId)
      if (!pointers.size) canvas.classList.remove('busy')
    })
  on(canvas, 'contextmenu', (e) => e.preventDefault())
  on(canvas, 'dblclick', reset)
  on(document, 'keydown', (e) => {
    if (win.open || e.altKey || e.ctrlKey || e.metaKey) return
    if (e.code === 'Escape') {
      drawer(false)
      adjust(false)
      return
    }
    if (!by('scrim').hidden) {
      if (e.key === 'Tab') {
        const last = results.querySelector('button:last-of-type') || by('category')
        if (e.shiftKey && e.target === by('dismiss')) {
          e.preventDefault()
          last.focus()
        }
        if (!e.shiftKey && e.target === last) {
          e.preventDefault()
          by('dismiss').focus()
        }
      }
      return
    }
    if (e.target.matches('input,[role=combobox],textarea')) return
    if (e.key === '?') {
      by('help').click()
      return
    }
    if (e.code === 'Space' && e.target.closest('button,a')) return
    if (e.target === canvas) {
      const dir = e.code.replace('Arrow', '').toLowerCase()
      if (Object.hasOwn(delta, dir)) {
        move(e.shiftKey ? 'Pan' : 'Orbit', dir)
        e.preventDefault()
        return
      }
      if (['+', '=', '-'].includes(e.key)) {
        move('Zoom', e.key === '-' ? 'out' : 'in')
        e.preventDefault()
        return
      }
      if (e.code === 'KeyR') {
        reset()
        return
      }
    }
    const act = {
      Space: () => by('play').click(),
      ArrowLeft: () => seek(Math.ceil(x.frame - 0.001) - 1),
      ArrowRight: () => seek(floor(x.frame + 0.001) + 1),
      Home: () => seek(0),
      End: () => seek(m.frames - 1)
    }
    if (act[e.code]) {
      act[e.code]()
      e.preventDefault()
    }
  })
  on(document, 'visibilitychange', () => {
    last = 0
  })
  function resize() {
    const { clientWidth: w, clientHeight: h } = port
    if (!w || !h) return
    const px = min(devicePixelRatio || 1, 2, Math.sqrt(2900000 / (w * h)))
    stage.resize(round(w * px), round(h * px))
    positionLabels()
    show()
  }
  const observer = new ResizeObserver(resize)
  observer.observe(port)
  function draw() {
    play.apply()
    finish()
    const focus = v(...play.focus()).add(pan)
    const k = port.clientWidth
    const size = look.span * zoom * (k < 620 ? (pairable(m) && x.pair ? 1.1 : 0.95) : k < 925 ? 1.13 : 1.065)
    const f = stage.camera.aspect
    const off = k < 620 ? 0.017 : k < 925 ? 0.083 : 0.056
    const axis = v(
      Math.sin(look.azimuth) * Math.cos(look.pitch),
      Math.sin(look.pitch),
      Math.cos(look.azimuth) * Math.cos(look.pitch)
    )
    const up = v()
      .crossVectors(axis, v().crossVectors(v(0, 1, 0), axis))
      .normalize()
      .applyAxisAngle(axis, -look.roll)
    const horizontal = new T.Vector3().crossVectors(up, axis).normalize()
    focus.addScaledVector(horizontal, -size * (k >= 680 && (!pairable(m) || !x.pair) ? 0.052 : 0))
    focus.addScaledVector(up, (size * off) / min(1.45, f))
    stage.frame({ ...look, span: size, focus: focus.toArray() })
    by('time').value = x.frame
    by('timebar').style.setProperty('--at', (100 * x.frame) / (m.frames - 1) + '%')
    const key = round(x.frame)
    by('stamp').innerHTML = 'Frame ' + key + ' <span>/ ' + (m.frames - 1) + '</span>'
    by('time').setAttribute('aria-valuetext', 'Frame ' + key + ' of ' + (m.frames - 1))
    by('prev').setAttribute('aria-disabled', String(key === 0))
    by('next').setAttribute('aria-disabled', String(key === m.frames - 1))
    const eventIndex = m.events.findLastIndex((e) => e.frame <= key)
    const active = m.events[eventIndex]
    jumps.sync(eventIndex)
    for (const b of by('markers').children)
      b.setAttribute('aria-current', String(Number(b.dataset.f) === active?.frame))
    dirty = false
  }
  on(canvas, 'ww-redraw', draw)
  const accent = createCue('#help', (mix, fingers) => {
    mix.burst({hz: fingers ? 1550 : 940, to: 470, level: .18, length: fingers ? .09 : .28})
    if (fingers) mix.strike({hz: 370 - fingers * 22, to: 175, level: .055, length: .075})
  })
  function tick(now) {
    if (playing && !win.open && !document.querySelector('#ww-guide[open]') && !document.hidden && events.getAttribute('aria-expanded') !== 'true') {
      if (last) {
        const previous = x.frame
        x.frame += min((now - last) * 0.06, 5) * rate
        const marker = m.events.find(e => previous < e.frame && e.frame <= x.frame)
        if (marker) accent(marker.digits.length)
        show()
      }
      if (x.frame > m.frames - 1) {
        if (loop && m.entry === m.exit) x.frame %= m.frames - 1
        else {
          x.frame = m.frames - 1
          run(false)
        }
      }
    }
    last = now
    if (dirty) draw()
    requestAnimationFrame(tick)
  }
  list()
  speeds(1)
  const id = location.hash.substring(1)
  choose(play.lookup.has(id) ? id : 'Loop')
  buttons.get(x.id)?.scrollIntoView({ block: 'nearest' })
  run(!matchMedia('(prefers-reduced-motion: reduce)').matches)
  resize()
  draw()
  requestAnimationFrame(tick)
  by('fit').disabled = false
  by('export').disabled = false
  document.body.dataset.ready = 'true'
}
