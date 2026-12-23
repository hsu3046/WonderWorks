// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { readFile, writeFile } from 'node:fs/promises';

const read = (file) => readFile(new URL(file, import.meta.url), 'utf8');
const html = await read('dist/index.html');
const script = /<script type="module" crossorigin src="\.\/(assets\/[^"]+\.js)"><\/script>/;
const style = /<link rel="stylesheet" crossorigin href="\.\/(assets\/[^"]+\.css)">/;
const js = await read('dist/' + html.match(script)[1]);
const css = await read('dist/' + html.match(style)[1]);
const license = await read('node_modules/three/LICENSE');
const bundled = html
  .replace(script, '')
  .replace(style, () => `<style>${css}</style>`)
  .replace(
    '</body>',
    () => `<!-- 3D © 2026 AIB Inc. https://www.aib.vote · GPL-3.0-only
Three.js
${license}
-->
<script type="module">${js.replace(/<\/script/gi, () => '<\\/script')}</script>
</body>`,
  );
await writeFile(new URL('dist/Studio-8277.html', import.meta.url), bundled);
await writeFile(
  new URL('dist/Studio-8277-Heating.html', import.meta.url),
  bundled.replace('<body>', '<body data-start="heat">').replace('v4 · 공간 시뮬레이션', '· 겨울 난방 배치'),
);
