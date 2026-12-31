// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Capture the actual render, advancing only the colony's 60 Hz simulation.
// FPS=4 is useful for a proof. START and END are absolute 60 Hz tick numbers.
// Replaying from tick zero keeps earlier collisions identical across shots.
const { chromium } = require('playwright')
const { mkdirSync, writeFileSync } = require('node:fs')
const path = require('node:path')
const options = process.env
const out = path.resolve(process.argv[2] || 'dist/frames')
const hz = Number(options.FPS || 60)
const mult = Number(options.DPR || 1.25)
const begin = Number(options.START || 0),
  end = Number(options.END || 1800)
if (!Number.isInteger(60 / hz) || hz <= 0 || begin < 0 || end > 1800 || begin >= end)
  throw Error('Invalid frame range or cadence')
mkdirSync(out, { recursive: true })

async function film() {
  const browser = await chromium.launch({
    executablePath: options.CHROME || '/usr/bin/chromium',
    args: [
      '--disable-dev-shm-usage',
      '--enable-unsafe-swiftshader',
      ...(options.MESA === '1' ? ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist'] : []),
      ...(options.CPU === '1' ? ['--use-angle=swiftshader', '--use-gl=angle'] : []),
    ],
  })
  try {
    const p = await browser.newPage({
      viewport: { width: 1200, height: 800 },
      reducedMotion: 'no-preference',
    })
    const errors = []
    p.on('pageerror', (e) => errors.push(e.message))
    p.on('console', (e) => {
      if (e.type() === 'error') errors.push(e.text().slice(0, 180))
    })
    const base = options.URL || 'http://127.0.0.1:5148/'
    await p.goto(base + '?studio&clean&dpr=' + mult, { waitUntil: 'domcontentloaded' })
    await p.waitForSelector('html[data-ready]', { timeout: 90000 })
    await p.evaluate(() => {
      const scene = window.formicarium
      const camera = scene.eye
      const glass = document.getElementById('world')
      const full = camera.full
      const lerp = (a, b, t) => a + (b - a) * t
      const curve = (t, a, b) => {
        const u = Math.max(0, Math.min(1, (t - a) / (b - a)))
        return u * u * (3 - 2 * u)
      }
      const plate = (x, y, h, tx = 0, ty = 0) => {
        camera.switchTo(false)
        camera.inspect({ x, y }, h)
        camera.target.tiltX = tx
        camera.target.tiltY = ty
        camera.snap()
      }
      const feet = (x, y, yaw, pitch) => {
        camera.switchTo(true)
        camera.setFoot(x, y, yaw, pitch)
      }
      // All distances are in the same millimetres used by the live camera.
      let tick = -1
      window.expose = (until, paint) => {
        while (tick < until) {
          tick++
          if (tick) scene.frame(1 / 60, false)
          const t = tick / 60
          if (t < 4.15) {
            const seed = scene.colony.haul.seed
            const u = curve(t, 1.45, 4.6)
            plate(seed.x, seed.y, 12.85 - 3.1 * u, 0.032 * u, -0.065 * u)
          } else if (t < 8.5) {
            const u = curve(t, 3.8, 8.9)
            feet(-61.9, 25.97, lerp(1.44, 0.59, u), lerp(-0.13, -0.21, u))
          } else if (t < 11.25) {
            const u = curve(t, 8, 11.9)
            plate(lerp(-53.5, -50, u), 9.16, lerp(17.4, 13, u), -0.079, 0.047)
          } else if (t < 14.75) {
            const u = 0.72
            plate(
              lerp(-46.8, -39.1, u),
              lerp(-23.91, -22.19, u),
              lerp(19.4, 13.71, u),
              lerp(0.14, -0.09, u),
              -0.087,
            )
          } else if (t < 18) {
            const u = 0.39
            feet(-35.4, -20.1, lerp(-1.71, -1.36, u), lerp(-0.47, -0.27, u))
          } else if (t < 20.5) {
            const u = 0.56
            feet(lerp(63.62, 62.06, u), lerp(16.8, 16.35, u), lerp(-2.83, -2.71, u), lerp(-0.147, -0.015, u))
          } else if (t < 26.25) {
            if (tick === 1230) {
              feet(-26, -6, -0.55, -0.068)
              if (!camera.guide({ x: -11.8, y: -11.5 }, 'queen')) throw Error('Walk unavailable')
            }
          } else {
            const k = curve(t, 26.72, 29.95)
            const h = 13.87 * Math.pow(full / 13.87, k)
            const f = (full - h) / (full - 13.87)
            plate(-0.77 * f, -12.66 * f, h, 0.115 * f, -0.097 * f)
          }
        }
        if (!paint) return
        scene.frame(0)
        const { x, y, z, yaw } = camera.pawn
        const nearest = camera.ant
          ? Math.min(...scene.colony.all.map((w) => Math.hypot(w.x - x, w.y - y)))
          : 0
        return {
          photo: glass.toDataURL('image/jpeg', 0.963).split(',')[1],
          log: [
            tick,
            scene.time,
            camera.ant ? x : camera.current.x,
            camera.ant ? y : camera.current.y,
            camera.ant ? z : camera.current.height,
            camera.ant ? yaw : 0,
            nearest,
            scene.stats.triangles,
            scene.stats.live,
          ].map((n) => Number(n.toFixed(3))),
        }
      }
    })
    const then = Date.now()
    // Keep even skipped camera commands so proof and finish share a timeline.
    for (let n = 0; n < begin; n += 90) await p.evaluate((i) => window.expose(i, false), n)
    for (let i = begin; i < end; i += 60 / hz) {
      const { photo, log } = await p.evaluate((i) => window.expose(i, true), i)
      if (errors.length) throw Error(errors.join('\n'))
      if (!photo || photo.length < 5000) throw Error('Frame could not be read at ' + i)
      if (Math.abs(log[1] - i / 60) > 0.0006) throw Error('Clock drift at ' + i)
      writeFileSync(path.join(out, String(i).padStart(4, '0') + '.jpg'), Buffer.from(photo, 'base64'))
      const elapsed = (Date.now() - then) / 1000
      console.log(...log, Math.round((elapsed * 1000) / (1 + ((i - begin) * hz) / 60)) + ' ms/frame')
    }
  } finally {
    await browser.close()
  }
}
film().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
