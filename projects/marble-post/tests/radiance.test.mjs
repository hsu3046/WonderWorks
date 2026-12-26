// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LinearMipmapLinearFilter, Mesh, MeshStandardMaterial, Scene, Texture, ShaderLib } from 'three';
import { lattice, illuminate } from '../src/radiance.ts';
import { bookcloth } from '../src/fabric.ts';
import { rand } from '../src/kit.ts';

test('The packed light volume covers the workshop, with skylight occluded under the desk', () => {
  const bytes = readFileSync(new URL('../public/materials/daylight.bin', import.meta.url));
  const { width, height, depth, pitch, origin } = lattice;
  assert.equal(bytes.length, width * height * depth * 2);
  assert.ok(Math.max(width, height, depth) <= 256);
  function probe(point) {
    const [x, y, z] = point.map((v, i) => Math.floor((v - origin[i]) / pitch));
    const i = 2 * (x + width * (y + height * z));
    return { sky: bytes[i] / 255, bounce: bytes[i + 1] / 255 };
  }
  const window = probe([-146, 112, 139]),
    desk = probe([0, 4, 65]),
    under = probe([0, -69, 4]);
  assert.ok(window.sky > 0.55 && window.sky > desk.sky && desk.sky > under.sky);
  assert.ok(probe([247, -70, 258]).bounce < window.bounce);
});

test('The actual Three.js lighting chunk still receives the aperture and probe terms', () => {
  const scene = new Scene();
  const m = new MeshStandardMaterial();
  scene.add(new Mesh(undefined, m));
  const probes = new Texture(),
    sky = new Texture();
  illuminate(scene, probes, sky);
  const shader = { fragmentShader: ShaderLib.standard.fragmentShader, uniforms: {} };
  m.onBeforeCompile(shader);
  assert.equal(shader.uniforms.workshopLight.value, probes);
  assert.equal(shader.uniforms.leaves.value, sky);
  assert.match(shader.fragmentShader, /directLight\.color \*= sunWindow\(workshopPoint\)/);
  assert.match(shader.fragmentShader, /texture\(workshopLight,cell\)/);
});

test('The weave is deterministic, filtered and confined to its own random sequence', () => {
  const input = rand(36),
    reference = rand(36);
  const m = bookcloth(input);
  for (let i = 0; i < 128; i++) reference();
  assert.equal(input(), reference(), 'Weave moved the grain on later pieces of timber');
  for (const t of [m.map, m.normalMap]) {
    assert.ok(t.generateMipmaps && t.anisotropy >= 4);
    assert.equal(t.minFilter, LinearMipmapLinearFilter);
  }
  const normals = m.normalMap.image.data;
  for (let i = 0; i < normals.length; i += 4 * 157) {
    const n = Math.hypot(normals[i] - 128, normals[i + 1] - 128, normals[i + 2] - 128);
    assert.ok(n >= 125 && n <= 129);
    assert.ok(normals[i + 2] > 128);
  }
});
