// SPDX-License-Identifier: GPL-3.0-only
// Run with @gltf-transform/{core,extensions,functions} 4.x and meshoptimizer.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer';
import { dequantize, simplify, unpartition } from '@gltf-transform/functions';
import { writeFile } from 'node:fs/promises';
await Promise.all([MeshoptDecoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
for (const name of process.argv.slice(2)) {
  const doc = await io.read(name + '.glb');
  const root = doc.getRoot();
  for (const e of root.listExtensionsUsed()) if (e.extensionName.includes('compression')) e.dispose();
  const part = root.listMeshes()[0].listPrimitives()[0];
  const target =
    {
      compy: 10000,
      raptor: 17000,
      pachy: 21000,
      galli: 15000,
      pteranodon: 20000,
      trike: 52000,
      brachio: 50000,
      anky: 48000,
      stego: 44000,
      spino: 42000,
      diplo: 42000,
    }[name] ?? 32000;
  await doc.transform(
    dequantize(),
    unpartition(),
    simplify({
      simplifier: MeshoptSimplifier,
      ratio: Math.min(1, (target * 3) / part.getIndices().getCount()),
      error: 0.0027,
    }),
  );
  const mat = part.getMaterial();
  for (const [key, arr] of Object.entries({
    pos: part.getAttribute('POSITION').getArray(),
    uv: part.getAttribute('TEXCOORD_0').getArray(),
    idx: new Uint32Array(part.getIndices().getArray()),
    color: mat.getBaseColorTexture().getImage(),
    normal: mat.getNormalTexture()?.getImage(),
    orm: mat.getMetallicRoughnessTexture()?.getImage(),
  }))
    if (arr) await writeFile(name + '.' + key, Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength));
  console.log(
    name,
    part.getAttribute('POSITION').getCount(),
    part.getIndices().getCount() / 3,
    root.listNodes()[0].getRotation(),
  );
}
