// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'

const read = path => readFileSync(new URL(path, import.meta.url))
const html = read('./Coffee-by-the-Window.html').toString()
const source = read('./source/Jiwon-cafe.html').toString()
const takes = page => JSON.parse(page.match(/<script id="cafeAudio"[^>]*>(.*?)<\/script>/s)?.[1] ?? 'null')
const audio = takes(html)
assert.ok(Array.isArray(audio), 'Missing embedded café speech')
assert.deepEqual(audio.map(t => t.cues.length), [3, 4, 3])
const hash = data => createHash('sha256').update(data).digest('hex')
assert.equal(hash(JSON.stringify(audio)), hash(JSON.stringify(takes(source))), 'Speech or motion was altered')
for (const take of audio) {
  assert.equal(take.speech.fps, 60)
  assert.equal(take.speech.keys.length, 14)
  assert.ok(take.mp3.length > 0 && take.speech.values.length > 0)
  console.log(take.file, hash(Buffer.from(take.mp3, 'base64')))
}
for (const asset of ['brisk-cafe-groove.mp3','cafe-room.mp3','arrival.webp','backrest.webp']) {
  const data = read('./source/' + asset)
  assert.ok(data.length && html.includes(data.toString('base64')), 'Missing asset ' + asset)
}
assert.equal(html.match(/<link rel="icon"/g)?.length, 1)
assert.match(html, /<link rel="icon"[^>]*href="data:image\/svg\+xml/)
assert.doesNotMatch(html, /<script\b[^>]*\ssrc=[^>]+>/i)
if (process.argv.includes('--built')) {
  assert.equal(hash(html), hash(read('./dist/index.html')), 'Standalone differs from this local build')
}
console.log('Verified offline package', hash(html))
