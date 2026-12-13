// SPDX-License-Identifier: GPL-3.0-only
// Inline both assets so a downloaded book also works over file://.
import { readFile, writeFile } from 'node:fs/promises'
const read = (path) => readFile(path, 'utf8')
const html = await read('dist/index.html')
const js = html.match(/<script type="module"[^>]*src="\.\/([^"]+)"><\/script>/)
const css = html.match(/<link rel="stylesheet"[^>]*href="\.\/([^"]+)">/)
if (!js || !css) throw Error('Expected one Vite entry script and stylesheet')
const [bundle, style, ...licenses] = await Promise.all(
  ['dist/' + js[1], 'dist/' + css[1], 'vendor/LICENSE', 'node_modules/three/LICENSE', 'LICENSE'].map(read),
)
if (/<\/script/i.test(bundle)) throw Error('Cannot inline an unescaped script tag')
const standalone = html
  // Parse the loading sheet before the large embedded soundtrack and Three.js.
  .replace(js[0], '')
  .replace('</body>', () => '<script type="module">' + bundle + '</script></body>')
  .replace(css[0], () => '<style>' + style + '</style>')
await writeFile(
  'dist/The-Night-Before-Christmas.html',
  standalone + '\n<!-- © 2026 AIB Inc. https://www.aib.vote\n' + licenses.join('\n') + '\n-->\n',
)
