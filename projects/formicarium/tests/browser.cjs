// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Exercise production files through Chromium. With HTML=/path/to/file.html,
// only that document is delivered. It has an opaque origin and every other
// network request fails, including relative requests to the same directory.
const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const { readFileSync, existsSync } = require('node:fs')
const path = require('node:path')
const env = process.env
const file = env.HTML && path.resolve(env.HTML)
const base = env.BASE || 'http://127.0.0.1:5148/'
const dist = path.resolve('dist')
const suites =
  process.argv.length > 2 ? process.argv.slice(2) : ['interaction', 'touch', 'climbing', 'hauling', 'basic']
const executablePath = env.CHROME || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined)
let browser
async function open({ name, w, h, touch = false, reduced = false, query = 'inspect', fallback = false }) {
  const page = await browser.newPage({
    viewport: { width: w, height: h },
    hasTouch: touch,
    deviceScaleFactor: 1,
    acceptDownloads: true,
    reducedMotion: reduced ? 'reduce' : 'no-preference',
  })
  page.setDefaultTimeout(75000)
  const issues = []
  page.on('pageerror', (e) => {
    issues.push(e.message)
    console.error(e.message.slice(0, 190))
  })
  page.on('console', (m) => {
    const s = m.text()
    if (fallback && s.includes('WebGL 2 unavailable')) return
    if (
      m.type() === 'error' ||
      /INVALID_(OPERATION|VALUE|ENUM|FRAMEBUFFER)|GL_INVALID|shader error/i.test(s)
    ) {
      issues.push(s.slice(0, 340))
      console.error(s.slice(0, 150))
    }
  })
  if (file || !env.BASE)
    await page.route(/^https?:/, (route) => {
      const request = route.request(),
        url = new URL(request.url())
      if (file && request.resourceType() === 'document') {
        return route.fulfill({
          path: file,
          contentType: 'text/html; charset=utf-8',
          headers: { 'Content-Security-Policy': 'sandbox allow-scripts allow-downloads' },
        })
      }
      const target = path.resolve(dist, '.' + url.pathname)
      if (
        !file &&
        url.origin === new URL(base).origin &&
        target.startsWith(dist + path.sep) &&
        existsSync(target)
      ) {
        return route.fulfill({ path: target })
      }
      if (!file && url.pathname === '/') return route.fulfill({ path: path.join(dist, 'index.html') })
      issues.push('Unexpected request ' + url.pathname)
      return route.abort()
    })
  await page.addInitScript((noWebGL) => {
    if (noWebGL) {
      const obtain = HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext = function (kind, ...rest) {
        if (kind === 'webgl2') return null
        return obtain.call(this, kind, ...rest)
      }
    }
    window.decoded = []
    window.shots = []
    const start = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.buffer && !this.loop) window.shots.push(this.buffer.duration)
      return start.apply(this, args)
    }
    const decode = AudioContext.prototype.decodeAudioData
    AudioContext.prototype.decodeAudioData = function (...args) {
      const promise = decode.apply(this, args)
      promise.then(
        (result) => window.decoded.push(result.duration),
        () => window.decoded.push(-1),
      )
      return promise
    }
  }, fallback)
  const start = Date.now()
  await page.goto(base + '?' + query, { waitUntil: 'domcontentloaded' })
  await page.waitForSelector(fallback ? 'html[data-unavailable]' : 'html[data-ready]')
  const state = () =>
    page.evaluate(() => {
      const a = window.formicarium,
        e = a.eye
      return {
        paused: a.ui.paused,
        focus: a.ui.focused,
        time: a.time,
        frames: a.stats.frames,
        follow: e.follow?.id,
        ant: e.ant,
        auto: e.auto,
        x: e.current.x,
        y: e.current.y,
        h: e.current.height,
        target: e.target.height,
        selected: e.selection?.item.key,
        mark: e.mark,
        tilt: e.target.tiltX,
        calm: e.calm,
        pawn: { ...e.pawn },
        w: e.width,
        walked: e.steps,
        full: e.full,
      }
    })
  console.log(name, 'loaded in', ((Date.now() - start) / 1000).toFixed(1), 's')
  const done = async () => {
    assert.deepEqual(issues, [])
    await page.close()
    console.log(name, 'passed')
  }
  return { page, state, done }
}

async function interaction() {
  const { page: p, state, done } = await open({ name: 'desktop', w: 1120, h: 672 })
  const key = (k) => p.keyboard.press(k),
    click = (id) => p.click('#' + id)
  await p.waitForFunction(() => window.formicarium.time > 0.35)
  assert.equal(await p.locator('#pause').count(), 0)
  // The first press anywhere turns the sound on. Silence it for the rest of this pass.
  assert.equal(await p.getAttribute('#sound', 'aria-pressed'), 'false')
  await click('human')
  assert.equal(await p.getAttribute('#sound', 'aria-pressed'), 'true')
  await click('sound')
  assert.equal(await p.getAttribute('#sound', 'aria-pressed'), 'false')
  await p.evaluate(() => {
    window.formicarium.ui.paused = true
  })
  const a = await state()
  assert(a.paused)
  await click('help')
  await p.locator('#calm').check()
  const rate = p.locator('#rate')
  assert.equal(await rate.inputValue(), '1')
  for (const [key, value] of [
    ['End', 1.5],
    ['Home', 0.5],
  ]) {
    await rate.press(key)
    assert.equal(await p.evaluate(() => window.formicarium.colony.rate), value)
    assert.equal(await p.locator('#rate-value').textContent(), value.toFixed(1) + '×')
    assert.equal(await rate.getAttribute('aria-valuetext'), value.toFixed(1) + '배')
  }
  await rate.fill('1')
  assert.equal(await p.evaluate(() => window.formicarium.colony.rate), 1)
  console.log('worker speed controls passed')
  await click('about')
  assert((await p.locator('#sources a').count()) > 20)
  await p.locator('#sources summary').last().click()
  await p.waitForFunction(() =>
    document
      .querySelector('#sources details:last-child pre')
      .textContent.includes('GNU GENERAL PUBLIC LICENSE'),
  )
  await key('Escape')
  await p.waitForFunction(() => !document.getElementById('guide').open)
  const b = await state()
  assert(b.calm && b.paused && b.time === a.time)
  await p.waitForTimeout(650)
  assert((await state()).frames <= b.frames + 2)
  console.log('first press sound, guide and held clock passed')
  await p.mouse.move(560, 342)
  await p.mouse.wheel(0, -230)
  await p.waitForFunction((h) => window.formicarium.eye.current.height < h * 0.85, a.h)
  await p.mouse.move(560, 362)
  await p.mouse.down()
  await p.mouse.move(448, 345, { steps: 3 })
  await p.mouse.up()
  await p.waitForFunction(() => window.formicarium.eye.current.x > 1)
  await p.keyboard.down('Shift')
  await p.mouse.down()
  await p.mouse.move(528, 362, { steps: 2 })
  await p.mouse.up()
  await p.keyboard.up('Shift')
  assert((await state()).tilt > 0.05)
  await key('0')
  await p.waitForFunction(() => window.formicarium.eye.current.height === window.formicarium.eye.full)
  const centre = await p.evaluate(() => {
    const a = window.formicarium,
      e = a.eye,
      w = a.colony.all[0]
    return [
      e.width * 0.5 + (w.x * e.height) / e.current.height,
      e.height * 0.5 - (w.y * e.height) / e.current.height,
    ]
  })
  const delta = await p.evaluate(([x, y]) => {
    const e = window.formicarium.eye
    const p = e.ground(x, y, -3.1)
    return Math.hypot(p.x - 1, p.y + 13.05)
  }, centre)
  assert(delta < 0.05, 'The camera and picking ray must reset together')
  await p.mouse.click(...centre)
  await p.waitForFunction(() => !!window.formicarium.eye.follow, null, { timeout: 7500 })
  assert.equal((await state()).follow, 0)
  await click('release')
  await click('help')
  await click('carrier')
  await p.waitForFunction(
    () =>
      window.formicarium.eye.follow?.cargo &&
      document.querySelector('#follow span').textContent.includes('운반'),
  )
  const courier = (await state()).follow
  await key('KeyT')
  await p.waitForFunction(
    (id) => window.formicarium.eye.follow?.cargo && window.formicarium.eye.follow.id !== id,
    courier,
  )
  await click('release')
  await click('pantry')
  await p.waitForFunction(
    () => window.formicarium.eye.mark === 'pantry' && window.formicarium.eye.current.height < 32,
  )
  const fly = await p.evaluate(() => {
    const e = window.formicarium.eye
    return [
      e.width * 0.5 + ((55.8 - e.current.x) * e.height) / e.current.height,
      e.height * 0.5 - ((13.48 - e.current.y) * e.height) / e.current.height,
    ]
  })
  await p.mouse.click(...fly)
  assert.equal((await state()).selected, 'common-housefly')
  await click('next')
  assert.equal((await state()).selected, 'weevil')
  await key('BracketLeft')
  assert.equal((await state()).selected, 'common-housefly')
  await click('deselect')
  assert.equal((await state()).mark, 'pantry')
  console.log('pan, tilt, tracking and specimen picks passed')
  const token = p.waitForEvent('download')
  await click('capture')
  const photo = await token
  const data = readFileSync(await photo.path())
  assert(data.length > 45000)
  assert.equal(data.subarray(1, 4).toString(), 'PNG')
  assert.equal(data.readUInt32BE(16), 1120)
  await key('KeyH')
  assert((await state()).focus)
  assert(!(await p.isVisible('#hud')))
  await key('Escape')
  assert(await p.isVisible('#hud'))
  if (await p.evaluate(() => document.fullscreenEnabled)) {
    await click('expand')
    await p.waitForFunction(() => !!document.fullscreenElement)
    await click('expand')
    await p.waitForFunction(() => !document.fullscreenElement)
  }
  await key('Digit3')
  await key('KeyV')
  await p.waitForFunction(() => window.formicarium.eye.ant)
  assert.equal((await state()).mark, 'queen')
  const old = (await state()).pawn
  await p.keyboard.down('KeyW')
  await p.waitForFunction((x) => window.formicarium.eye.pawn.x > x + 0.25, old.x)
  await p.keyboard.up('KeyW')
  await p.keyboard.down('ArrowRight')
  await p.waitForFunction((yaw) => Math.abs(window.formicarium.eye.pawn.yaw - yaw) > 0.04, old.yaw)
  await p.keyboard.up('ArrowRight')
  assert.equal((await state()).time, a.time)
  await click('tour')
  assert((await state()).auto)
  await key('KeyS')
  await p.waitForFunction(() => !window.formicarium.eye.auto)
  await click('toggle-map')
  assert(!(await p.isVisible('#chart')))
  await click('toggle-map')
  assert(await p.isVisible('#chart'))
  await key('KeyV')
  await key('Digit0')
  await p.evaluate(() => {
    window.formicarium.ui.paused = false
  })
  await key('Digit0')
  await p.waitForFunction((t) => window.formicarium.time > t + 0.2, a.time)
  console.log('photograph, fullscreen, view change, walk and map passed')
  await click('sound')
  await p.waitForFunction(() => window.decoded.length >= 31)
  const audio = await p.evaluate(() => window.decoded)
  assert(audio.every((d) => d > 0))
  assert.equal(await p.getAttribute('#sound', 'aria-pressed'), 'true')
  await click('ant')
  await p.waitForFunction(() => window.formicarium.eye.ant)
  assert.equal(await p.locator('#walkhint').count(), 0)
  assert(!(await p.isVisible('#hint')) || !(await p.textContent('#hint')).includes('W A S D'))
  await p.keyboard.down('KeyW')
  await p.waitForFunction(() => window.shots.some((d) => d < 0.21))
  await p.keyboard.up('KeyW')
  await click('help')
  assert(await p.isVisible('#effects'))
  await p.locator('#effects').fill('0')
  assert.equal(await p.inputValue('#volume'), '0.58')
  await click('close')
  await p.evaluate(() => {
    window.shots = []
  })
  const startTime = (await state()).time
  await p.waitForFunction((t) => window.formicarium.time > t + 0.6, startTime)
  assert.equal(await p.evaluate(() => window.shots.length), 0)
  await click('sound')
  assert.equal(await p.getAttribute('#sound', 'aria-pressed'), 'false')
  console.log('decoded seconds', audio.map((x) => x.toFixed(2)).join(' '))
  await done()
}
async function touch() {
  const {
    page: p,
    state,
    done,
  } = await open({ name: 'touch', w: 390, h: 844, touch: true, reduced: true, query: 'inspect&paused' })
  const session = await p.context().newCDPSession(p)
  const send = (type, points) =>
    session.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: points.map(([x, y], id) => ({ x, y, id })),
    })
  const box = (selector) => p.locator(selector).boundingBox()
  const tap = (selector) => p.tap(selector)
  const a = await state()
  assert(a.calm && a.paused)
  assert(await p.isVisible('#locator'))
  const r = await box('#locator')
  await p.touchscreen.tap(r.x + r.width * 0.86, r.y + r.height * 0.37)
  await p.waitForFunction(() => window.formicarium.eye.current.x > 30)
  await send('touchStart', [
    [100, 372],
    [224, 372],
  ])
  await send('touchMove', [
    [60, 372],
    [262, 372],
  ])
  await send('touchEnd', [])
  await p.waitForFunction((h) => window.formicarium.eye.current.height < h * 0.82, a.h)
  await send('touchStart', [
    [96, 334],
    [212, 334],
  ])
  await send('touchMove', [
    [160, 334],
    [276, 334],
  ])
  await send('touchEnd', [])
  await p.waitForFunction(() => window.formicarium.eye.current.tiltX > 0.05)
  console.log('pan, pinch and parallel tilt passed')
  await tap('#reset')
  await p.waitForFunction(() => window.formicarium.eye.current.height === window.formicarium.eye.full)
  await tap('#help')
  await tap('#browse')
  await p.waitForFunction(() => !!window.formicarium.eye.selection)
  assert.equal((await state()).selected, 'sunflower')
  await tap('#prev')
  assert.equal((await state()).selected, 'acorn')
  await tap('#deselect')
  console.log('thumbnail and specimen tour passed')
  await tap('#queen')
  await tap('#ant')
  await p.waitForFunction(() => window.formicarium.eye.ant)
  assert(await p.isVisible('#joystick'))
  const stick = await box('#joystick')
  const centre = [stick.x + stick.width / 2, stick.y + stick.height / 2]
  const forward = [centre[0], centre[1] - stick.height * 0.36]
  const before = await state()
  await send('touchStart', [centre])
  await send('touchMove', [forward])
  await p.waitForFunction((prev) => window.formicarium.eye.steps > prev + 0.4, before.walked)
  await send('touchEnd', [])
  await send('touchStart', [[180, 403]])
  await send('touchMove', [[312, 364]])
  await send('touchEnd', [])
  await p.waitForFunction(
    (angle) => Math.abs(window.formicarium.eye.pawn.yaw - angle) > 0.05,
    before.pawn.yaw,
  )
  console.log('stick and look passed')
  await tap('#help')
  await tap('#hide')
  assert((await state()).focus)
  const clean = await state()
  await send('touchStart', [[68, 573]])
  // Back away. On a slow renderer the previous held-stick gesture
  // can already have walked us all the way up to the queen's mandibles.
  await send('touchMove', [[67, 645]])
  await p.waitForFunction((prev) => window.formicarium.eye.steps > prev + 0.22, clean.walked, {
    timeout: 15000,
  })
  await send('touchEnd', [])
  console.log('hidden joystick passed')
  await tap('#reveal')
  const map = await box('#chart')
  await p.touchscreen.tap(map.x + map.width * 0.23, map.y + map.height * 0.34)
  await p.waitForFunction(() => window.formicarium.eye.auto)
  await tap('#tour')
  assert(!(await state()).auto)
  assert.equal((await state()).time, a.time)
  console.log('pinch, two views, thumbstick, turn and map passed')
  for (const [width, height] of [
    [320, 568],
    [480, 320],
    [568, 320],
    [844, 390],
    [720, 1024],
    [768, 1024],
    [1180, 820],
  ]) {
    await p.setViewportSize({ width, height })
    await p.waitForFunction((w) => window.formicarium.eye.width === w, width)
    const bounds = await p.evaluate(() => {
      const nodes = ['.views', '.tools', '#map', '#joystick', '#tour', '#places']
      const rects = nodes.map((q) => document.querySelector(q).getBoundingClientRect())
      const bad = []
      for (let i = 0; i < nodes.length; ++i) {
        const r = rects[i]
        if (r.left < -0.5 || r.top < -0.5 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5)
          bad.push('off screen ' + nodes[i])
        for (let j = 0; j < i; j++) {
          const s = rects[j]
          const w = Math.min(s.right, r.right) - Math.max(s.left, r.left)
          const h = Math.min(s.bottom, r.bottom) - Math.max(s.top, r.top)
          if (w > 3 && h > 3) bad.push(nodes[i] + ' covers ' + nodes[j])
        }
      }
      return bad
    })
    assert.deepEqual(bounds, [], width + 'x' + height + ' ' + bounds.join(', '))
  }
  await done()
}
async function hauling() {
  const {
    page: p,
    state,
    done,
  } = await open({ name: 'shared food and macro view', w: 390, h: 844, touch: true, query: 'studio&haul' })
  const time = async (seconds) => p.evaluate((seconds) => window.formicarium.frame(seconds), seconds)
  const label = () => p.textContent('#follow span')
  assert.match(await label(), /모이는 중/)
  await time(3.55)
  assert.match(await label(), /세 마리/)
  await time(5)
  assert.match(await label(), /내려놓는 중/)
  await time(2)
  assert.match(await label(), /돌아가는 중/)
  await time(8)
  assert.match(await label(), /대기 중/)
  await p.tap('#help')
  await p.tap('#eggs')
  await time(0.05)
  const e = await state()
  assert(e.ant && !e.follow && e.mark === 'brood')
  assert(Math.abs(e.pawn.x + 35.4) < 0.01 && e.pawn.pitch < -0.4)
  await p.tap('#help')
  await p.tap('#haul')
  await time(4.2)
  assert(!(await state()).ant)
  assert.match(await label(), /세 마리/)
  await p.tap('#release')
  await time(0.03)
  assert(!(await state()).follow)
  await p.keyboard.press('KeyB')
  await time(0.03)
  assert((await state()).follow)
  await done()
}
async function climbing() {
  const { page: p, done } = await open({
    name: 'wall and ceiling',
    w: 390,
    h: 844,
    touch: true,
    query: 'studio&ant&room=queen&climb',
  })
  const time = async (seconds) => p.evaluate((seconds) => window.formicarium.frame(seconds), seconds)
  const check = async (level, action) => {
    assert.equal(await p.textContent('#contact'), level)
    assert.equal(await p.textContent('#climb span'), action)
    assert(await p.isVisible('#climb'))
  }
  const aim = () =>
    p.evaluate(() => {
      const e = window.formicarium.eye
      e.stop()
      e.setFoot(-7.85, -11.79, -Math.PI / 2, 0)
    })
  await check('바닥', '오르기 멈춤')
  await time(3.1)
  await check('벽면', '오르기 멈춤')
  await time(3.2)
  await check('천장', '바닥으로')
  await p.tap('#climb')
  await time(0.1)
  await check('바닥', '벽 타고 오르기')
  await p.tap('#queen')
  await p.keyboard.press('KeyE')
  await time(3.1)
  await p.tap('#climb')
  await time(0.1)
  await check('벽면', '바닥으로')
  await p.keyboard.press('KeyE')
  await time(0.1)
  await check('바닥', '벽 타고 오르기')
  await aim()
  await p.keyboard.down('KeyW')
  await time(2.3)
  await check('벽면', '바닥으로')
  await time(1.4)
  await p.keyboard.up('KeyW')
  await check('천장', '바닥으로')
  await p.tap('#tour')
  await time(0.2)
  await check('바닥', '벽 타고 오르기')
  assert(await p.evaluate(() => window.formicarium.eye.auto))
  await p.tap('#tour')
  await p.tap('#help')
  await p.tap('#adhere')
  await p.tap('#close')
  await aim()
  await p.keyboard.down('KeyW')
  await time(3.7)
  await p.keyboard.up('KeyW')
  await check('바닥', '벽 타고 오르기')
  await p.tap('#toggle-map')
  assert(!(await p.isVisible('#climb')))
  await done()
}

async function basic() {
  const { page: p, done } = await open({
    name: 'compatibility photographs',
    w: 390,
    h: 748,
    touch: true,
    reduced: true,
    fallback: true,
  })
  assert((await p.locator('#loading span').innerText()).includes('관찰 사진'))
  assert.equal(await p.locator('video').count(), 0)
  assert.equal(await p.locator('#hud').isVisible(), false)
  const still = p.locator('#loading img')
  const check = async (view) => {
    await still.evaluate((img) => img.decode())
    assert((await still.getAttribute('alt')).startsWith(view))
    assert.equal(await still.evaluate((img) => img.naturalWidth), 1280)
    const box = await still.boundingBox()
    assert(box.width > 300 && box.height > 110)
  }
  await check('사람 시점')
  const src = await still.getAttribute('src')
  await p.getByRole('button', { name: '개미 시점 사진' }).tap()
  await check('개미 시점')
  assert.notEqual(await still.getAttribute('src'), src)
  await p.getByRole('button', { name: '사람 시점 사진' }).tap()
  await check('사람 시점')
  await p.click('#photo-credits')
  assert((await p.locator('#sources a').count()) > 20)
  await p.click('#close')
  assert(await still.isVisible())
  await done()
}

async function run() {
  browser = await chromium.launch({
    executablePath,
    args: [
      '--disable-dev-shm-usage',
      '--enable-unsafe-swiftshader',
      '--use-angle=swiftshader',
      '--use-gl=angle',
    ],
  })
  try {
    for (const key of suites) {
      const fn = { interaction, touch, climbing, hauling, basic }[key]
      if (!fn) throw Error('Unknown test ' + key)
      try {
        await fn()
      } catch (e) {
        console.error('Failed in', key)
        const p = browser.contexts().at(-1)?.pages()?.at(-1)
        if (p) {
          if (env.FAILURE_PNG) await p.screenshot({ path: env.FAILURE_PNG, timeout: 12000 }).catch(() => {})
          console.error(
            await p
              .evaluate(() => {
                const a = window.formicarium,
                  e = a?.eye
                return {
                  focus: document.activeElement.id,
                  ui: a?.ui,
                  mark: e?.mark,
                  ant: e?.ant,
                  auto: e?.auto,
                  sample: e?.selection?.item.key,
                  look: e?.pawn,
                  h: e?.current.height,
                  decoded: window.decoded,
                }
              })
              .catch(() => null),
          )
        }
        throw e
      }
    }
  } finally {
    await browser.close()
  }
}
run().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
