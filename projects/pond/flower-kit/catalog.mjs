// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {thumbnail} from './thumbnail.mjs';

const dir = resolve(process.argv[2] ?? 'dist/flowers');
const rows = JSON.parse(await readFile(resolve(dir,'manifest.json'),'utf8'));
const cards = [];
for (const row of rows) {
  const bytes = await readFile(resolve(dir,row.file));
  const gltf = await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'');
  const mesh = gltf.scene.children[0];
  const image = thumbnail(mesh.geometry);
  mesh.geometry.dispose();
  mesh.material.dispose();
  const bank = row.file.endsWith('stillwater-iris.glb');
  const title = bank ? 'Stillwater Iris' : row.name;
  const card = `<article data-tags="${row.name} ${row.habitat}">
    <a download href="${row.file}" title="Download ${title} GLB">
      <img width="448" height="448" loading="lazy" alt="${title}" src="data:image/webp;base64,${image.toString('base64')}">
      <h2>${title}</h2><em>${row.latin}</em>
      <div>${row.triangles.toLocaleString('en-US')} triangles <b>GLB ↓</b></div>
    </a></article>`;
  if(bank) cards.unshift(card);
  else cards.push(card);
}
const source = await readFile(new URL('./template.html',import.meta.url),'utf8');
await writeFile(resolve(dir,'flowers.html'),source.replace('<!-- cards -->',()=>cards.join('\n')));
console.log('Rendered',cards.length,'catalogue entries');
