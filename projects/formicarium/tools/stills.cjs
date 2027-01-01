// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Render the opening image, portrait locator and a set of full-resolution
// photographs. The canvas itself never contains the buttons or map.
const { chromium } = require('playwright')
const { mkdirSync, writeFileSync } = require('node:fs')
const path = require('node:path')
const sharp = require('sharp')
const out = path.resolve(process.argv[2] || 'dist/photos')
mkdirSync(out, { recursive: true })
const list = [
  ['01-Formicarium'],
  ['02-The-queen', 'ground', 'queen'],
  ['03-Granary', 'glass', -51, 9.2, 18.4, -0.061, 0.094],
  ['04-Nursery', 'glass', -40.6, -22.3, 16.6, -0.059, -0.087],
  ['05-Housefly', 'glass', 55.5, 13.54, 10.55, 0.075, -0.064],
  ['06-Acorn-weevil', 'glass', 66.84, -14.3, 11.91, -0.123, 0.02],
  ['07-From-the-tunnel', 'ground', 'granary'],
  ['08-Under-glass', 'glass', 0.58, -12.84, 14.54, 0.075, -0.094],
  ['09-Ladybird', 'glass', 44.2, 34.17, 10.8, -0.12, 0.13],
  ['10-Above-the-nest', 'glass', -38, 37.6, 14.6, -0.06, 0.18],
  ['11-From-the-ceiling', 'roof', 'queen'],
  ['12-Above-the-granary', 'roof', 'granary'],
  ['13-Team-haul', 'haul'],
  ['14-Nursery-macro', 'eggs'],
  ['15-At-the-bend', 'beside'],
]
async function render() {
  const b = await chromium.launch({
    executablePath: process.env.CHROME || '/usr/bin/chromium',
    args: [
      '--disable-dev-shm-usage',
      '--enable-unsafe-swiftshader',
      '--use-angle=swiftshader',
      '--use-gl=angle',
    ],
  })
  try {
    const page = await b.newPage({ viewport: { width: 1334, height: 750 } })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (e) => {
      if (e.type() === 'error') errors.push(e.text().slice(0, 190))
    })
    await page.goto((process.env.URL || 'http://127.0.0.1:5148/') + '?studio&clean&dpr=2', {
      waitUntil: 'domcontentloaded',
    })
    await page.waitForSelector('html[data-ready]', { timeout: 120000 })
    const selected = process.argv.slice(3)
    for (const shot of list) {
      if (selected.length && !selected.includes(shot[0])) continue
      if (shot[1] === 'haul' || shot[1] === 'eggs' || shot[1] === 'beside') {
        await page.reload({ waitUntil: 'domcontentloaded' })
        await page.waitForSelector('html[data-ready]', { timeout: 120000 })
      }
      const encoded = await page.evaluate(([, kind, x, y, h, ax, ay]) => {
        const a = window.formicarium,
          e = a.eye
        e.switchTo(kind === 'ground' || kind === 'roof')
        if (kind === 'eggs') e.broodCloseup()
        if (kind === 'beside') {
          e.switchTo(true)
          e.setFoot(-61.9, 25.97, 1.44, -0.13)
          a.frame(3.7, false)
        }
        if (kind === 'haul') {
          e.track(a.colony.haul.team[2])
          e.snap()
          a.frame(3.55, false)
        }
        if (kind === 'roof') {
          e.visit(x)
          if (!e.ascend()) throw Error('No approach to wall')
          a.frame(6.5, false)
          if (e.surface.contact !== 'ceiling') throw Error('No ceiling contact')
        }
        if (kind === 'ground') e.visit(x)
        else if (kind === 'glass') {
          e.inspect({ x, y }, h)
          e.target.tiltX = ax
          e.target.tiltY = ay
          e.snap()
        }
        a.frame()
        return document.querySelector('#world').toDataURL('image/png').split(',')[1]
      }, shot)
      if (errors.length) throw Error(errors.join('\n'))
      const data = Buffer.from(encoded, 'base64')
      if (data.length < 20000) throw Error('Canvas readback was empty')
      const jpg = await sharp(data).jpeg({ quality: 95, chromaSubsampling: '4:4:4' }).toBuffer()
      writeFileSync(path.join(out, shot[0] + '.jpg'), jpg)
      if (shot === list[1]) {
        const tunnel = path.resolve(__dirname, '../public/earth/tunnel.webp')
        await sharp(jpg).resize(1280, 720).webp({ quality: 88 }).toFile(tunnel)
      }
      if (shot === list[0]) {
        writeFileSync(path.join(out, 'Formicarium.png'), data)
        const earth = path.resolve(__dirname, '../public/earth')
        await sharp(data).resize(1280, 720).webp({ quality: 82 }).toFile(path.join(earth, 'poster.webp'))
        await sharp(data)
          .extract({ left: 220, top: 168, width: 2228, height: 1164 })
          .resize(384)
          .webp({ quality: 89 })
          .toFile(path.join(earth, 'overview.webp'))
      }
      console.log(shot[0], jpg.length)
    }
  } finally {
    await b.close()
  }
}
render().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
