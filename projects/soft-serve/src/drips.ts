// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {BufferGeometry, DynamicDrawUsage, Float32BufferAttribute, Mesh, MeshPhysicalMaterial} from 'three';
import type {Container} from './container.ts';
import {STRIDE, type Pile} from './pile.ts';

const COUNT = 13, ROWS = 26, ROUND = 14;
type Drip = {angle: number; reach: number; wide: number; start: number; pace: number; color: [number, number, number]};

/** Melted ice cream that finds its way over the rim and down the outside of the cone. */
export class Drips {
  readonly mesh: Mesh<BufferGeometry, MeshPhysicalMaterial>;
  private drips: Drip[] = [];

  constructor() {
    const g = new BufferGeometry(), size = COUNT * ROWS * (ROUND + 1) * 3, index: number[] = [];
    for (const name of ['position', 'color']) g.setAttribute(name, new Float32BufferAttribute(new Float32Array(size), 3).setUsage(DynamicDrawUsage));
    for (let d = 0; d < COUNT; d++) for (let i = 0; i < ROWS - 1; i++) for (let j = 0; j < ROUND; j++) {
      const a = d * ROWS * (ROUND + 1) + i * (ROUND + 1) + j, b = a + ROUND + 1;
      index.push(a, b, a + 1, b, b + 1, a + 1);
    }
    g.setIndex(index);
    this.mesh = new Mesh(g, new MeshPhysicalMaterial({vertexColors: true, roughness: .24, clearcoat: .8, clearcoatRoughness: .1}));
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.visible = false;
  }

  /** Choose where the drips will run, with the color of the ice cream above each one. */
  prepare(pile: Pile): void {
    this.drips = [];
    const {rings, tints, count} = pile, row = tints.length / 2;
    for (let i = 0; i < COUNT; i++) {
      const angle = (i + Math.random() * .7) / COUNT * Math.PI * 2, x = Math.cos(angle) * 2.7, z = Math.sin(angle) * 2.7;
      let best = Infinity, ring = 0;
      for (let n = 0; n < count; n++) { const o = n * STRIDE, d = (rings[o] - x) ** 2 + (rings[o + 1] - .4) ** 2 + (rings[o + 2] - z) ** 2; if (d < best) { best = d; ring = n; } }
      const o = ring * STRIDE, h = rings[o + 4], side = (x - rings[o]) * -Math.sin(h) + (z - rings[o + 2]) * Math.cos(h);
      const other = Math.sin(Math.atan2(-.3, side) + h + Math.PI / 2 - rings[o + 6] - Math.PI / 8) > 0 ? row : 0;
      const color = [0, 1, 2].map(k => Math.pow(tints[other + ring * 4 + k] / 255, 2.2)) as [number, number, number];
      this.drips.push({angle, reach: 1.4 + Math.random() ** 1.6 * 6, wide: .15 + Math.random() * .13, start: Math.random() * .4, pace: .8 + Math.random() * .7, color});
    }
  }

  update(melt: number, {height, outside, rim}: Container): void {
    this.mesh.visible = melt > .03 && this.drips.length > 0;
    if (!this.mesh.visible) return;
    const at = this.mesh.geometry.attributes.position, color = this.mesh.geometry.attributes.color;
    this.drips.forEach((d, n) => {
      const t = Math.min(1, Math.max(0, (melt - d.start) * d.pace * 1.5)), long = Math.min(height * .86, .5 + d.reach * (1 - (1 - t) ** 2)), fat = d.wide * Math.min(1, t * 6);
      for (let i = 0; i < ROWS; i++) {
        const u = i / (ROWS - 1), y = .5 - (long + .5) * u;
        // Thin where it has run through, round at the end where it collects.
        const bulb = Math.exp(-(((u - .88) / .13) ** 2)), end = Math.sqrt(Math.max(0, 1 - Math.max(0, (u - .86) / .14) ** 2));
        const w = fat * (.75 + .95 * bulb + 1.5 * Math.exp(-u * 11)) * end + 1e-4;
        const wall = y > 0 ? rim + .05 + (.5 - y) * .2 : outside(height + y), a0 = d.angle + Math.sin(y * 1.7 + n) * .035;
        for (let j = 0; j <= ROUND; j++) {
          const b = j / ROUND * Math.PI * 2, a = a0 + Math.cos(b) * w / wall, r = wall + .1 + Math.sin(b) * Math.min(w, .34) * .72, k = n * ROWS * (ROUND + 1) + i * (ROUND + 1) + j;
          at.setXYZ(k, Math.cos(a) * r, y, Math.sin(a) * r);
          color.setXYZ(k, ...d.color);
        }
      }
    });
    at.needsUpdate = color.needsUpdate = true;
    this.mesh.geometry.computeVertexNormals();
  }
  clear(): void { this.drips = []; this.mesh.visible = false; }
}
