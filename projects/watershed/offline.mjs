// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { readFile, writeFile } from 'node:fs/promises'

const folder = new URL('./dist/', import.meta.url)
const read = (name) => readFile(new URL(name, folder), 'utf8')
let html = await read('index.html')
for (const [pattern, tag] of [
  [/<script type="module" crossorigin src="(.+?\.js)"><\/script>/, 'script'],
  [/<link rel="stylesheet" crossorigin href="(.+?\.css)">/, 'style'],
]) {
  const match = html.match(pattern)
  if (!match) throw Error('Missing ' + tag + ' in built entry point')
  const code = await read(match[1])
  html = html.replace(pattern, () =>
    tag === 'style'
      ? '<style>' + code + '</style>'
      : '<script type="module">' + code.replace(/<\/script/gi, () => '<\\/script') + '</script>',
  )
}
// Keep normal web builds streamable and the standalone build self-contained.
const music = html.match(/<audio[^>]* src="([^"]+\.mp3)"/)
if (!music) throw Error('Missing music in built entry point')
const bytes = await readFile(new URL(music[1], folder))
html = html.replace(music[1], () => 'data:audio/mpeg;base64,' + bytes.toString('base64'))
const notice =
  '<!-- WebGL study © 2026 AIB Inc. https://www.aib.vote · GPL-3.0-only. Visual reference: Watershed, Leon Lin, https://github.com/Leonxlnx/watershed -->'
await writeFile(
  new URL('Watershed.html', folder),
  html.replace('<html', () => notice + '\n<html'),
)
