// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Turn Vite's production build into one file that opens at a file:// URL.
// Keep media encoded until needed, including photographs and sound.
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs'
import { resolve, dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'

const base = fileURLToPath(new URL('../dist', import.meta.url))
const target = resolve(process.argv[2] || 'dist/Formicarium.html')
const bytes = (p) => readFileSync(join(base, p))
const source = (p) => bytes(p).toString('utf8')
const types = {
  webp: 'image/webp',
  png: 'image/png',
  woff2: 'font/woff2',
  jpg: 'image/jpeg',
  bin: 'application/octet-stream',
  json: 'application/json',
  glb: 'model/gltf-binary',
  mp3: 'audio/mpeg',
  m4a: 'audio/mp4',
  txt: 'text/plain;charset=utf-8',
}
const files = {}
function put(name) {
  const ext = name.split('.').pop()
  assert(types[ext], 'Missing MIME type for ' + name)
  files[name] = [types[ext], bytes(name).toString('base64')]
}
for (const dir of ['earth', 'specimens', 'sound', 'licenses', 'type']) {
  for (const name of readdirSync(join(base, dir)).sort()) {
    if (!name.endsWith('.woff2')) put(dir + '/' + name)
  }
}
let doc = source('index.html'),
  bundle = ''
const scriptPattern = /<script type="module"[^>]+src="([^"]+)"[^>]*><\/script>/g
const stylePattern = /<link rel="stylesheet"[^>]+href="([^"]+)"[^>]*>/g
doc = doc.replace(scriptPattern, (_, path) => {
  assert(!bundle, 'Expected a single bundled entry module')
  bundle = source(path).replace(/<\/script/gi, '<\\/script')
  return ''
})
doc = doc.replace(stylePattern, (_, path) => {
  const css = source(path).replace(
    /url\((['"]?)\.\.\/(type\/[^()'"\s]+\.woff2)\1\)/g,
    (_, quote, name) => 'url(data:font/woff2;base64,' + bytes(name).toString('base64') + ')',
  )
  assert.equal((css.match(/data:font\/woff2/g) || []).length, 3)
  return '<style>' + css + '</style>'
})
assert(bundle.includes('formicariumFiles'), 'Entry script did not bundle the media resolver')
assert(
  !/\bimport\s*\(|<link\s+rel="modulepreload"/.test(bundle + doc),
  'Runtime imports cannot be opened from disk',
)

function install(files) {
  const urls = Object.create(null)
  for (const name of Object.keys(files)) {
    Object.defineProperty(urls, name, {
      configurable: true,
      get() {
        const [mime, encoded] = files[name]
        const raw = atob(encoded)
        const data = new Uint8Array(raw.length)
        for (let i = 0; i < raw.length; i++) data[i] = raw.charCodeAt(i)
        const value = URL.createObjectURL(new Blob([data], { type: mime }))
        Object.defineProperty(urls, name, { value })
        delete files[name]
        return value
      },
    })
  }
  window.formicariumFiles = urls
}
const intro =
  '<!-- Formicarium · GPL-3.0-only · © 2026 AIB Inc. See the in-app credits for asset licenses. -->'
const scripts =
  '<script>(' +
  install.toString() +
  ')(' +
  JSON.stringify(files) +
  ')</script>\n<script type="module">' +
  bundle +
  '</script>'
doc = doc.replace('</body>', () => intro + '\n' + scripts + '\n</body>')
mkdirSync(dirname(target), { recursive: true })
writeFileSync(target, doc)
console.log(
  target,
  (Buffer.byteLength(doc) / 1048576).toFixed(2) + ' MiB',
  Object.keys(files).length + ' local assets',
)
