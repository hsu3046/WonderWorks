// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {DoubleSide, Mesh, MeshStandardMaterial} from 'three';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {cover} from '../vendor/treegen/catalog.js';
import {createFlowerGeometry, species} from '../vendor/treegen/index.js';
import {createBankIris} from '../src/bank-iris.ts';

// Three's binary exporter needs only this part of the browser FileReader API.
globalThis.FileReader ??= class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer();
    this.onloadend();
  }
};
const out = resolve(process.argv[2] ?? 'dist/flowers');
await mkdir(resolve(out,'models'), {recursive:true});
const license = await readFile(new URL('../public/TreeGen-LICENSE.txt',import.meta.url),'utf8');
await writeFile(resolve(out,'TreeGen-LICENSE.txt'), license);
const material = new MeshStandardMaterial({vertexColors:true,side:DoubleSide,roughness:.8});
const manifest = [];
async function save(name, g, slug) {
  // GLTF COLOR_0 channels must fit the normalized range.
  const colors = g.attributes.color.array;
  for (let i=0; i<colors.length; i++) colors[i] = Math.max(0,Math.min(1,colors[i]));
  const mesh = new Mesh(g,material);
  mesh.name = name;
  const bytes = await new GLTFExporter().parseAsync(mesh, {binary:true,copyright:license});
  const check = await new GLTFLoader().parseAsync(bytes,'');
  const copy = check.scene.children[0];
  if (!copy.isMesh || !copy.material.vertexColors || copy.geometry.index.count !== g.index.count)
    throw new Error('GLB round trip failed for ' + name);
  copy.geometry.dispose();
  copy.material.dispose();
  const file = 'models/' + slug + '.glb';
  await writeFile(resolve(out,file),new Uint8Array(bytes));
  const {latin,habitat} = cover[name];
  manifest.push({name,latin,habitat,file,seed:g.userData.seed,stems:g.userData.stems,
    triangles:g.index.count/3,bytes:bytes.byteLength});
  g.dispose();
}
for (const name of species) {
  await save(name,createFlowerGeometry(name),name.toLowerCase().replaceAll(' ','-'));
}
await save('Blood Iris', createBankIris(), 'stillwater-iris');
material.dispose();
await writeFile(resolve(out,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');
console.log('Exported and reloaded',manifest.length,'meshes in',out);
