// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {BufferGeometry, Color, DynamicDrawUsage, Float32BufferAttribute, InstancedMesh, Matrix4, Mesh, MeshPhysicalMaterial, SphereGeometry, Vector3} from 'three';
import {upright} from './deform.ts';
import type {Point} from './field.ts';
import {LAID_TALL, LAID_WIDE, MAX, STRIDE, fill, type Pile} from './pile.ts';
import {SIDES, type Strand} from './strand.ts';

type Run = {x: number; y: number; z: number; volume: number; width: number; color: readonly [number, number, number]; age: number; still: number};
const ROWS = 26, ROUND = 12, PUDDLES = 90;

/**
 * Liquid on ice cream. A stream leaves drops where it lands. Each one creeps downhill, keeps
 * to the grooves because that is the way down, and leaves a film until it runs out.
 */
export class Sauce {
  readonly stream: Mesh<BufferGeometry, MeshPhysicalMaterial>;
  readonly puddles: InstancedMesh;
  /** Set while liquid is reaching the ice cream, for the sound. */
  landing = false;
  poured = 0;
  private readonly pile: Pile;
  private readonly strand: Strand;
  /** Every point of the landed surface, worked out once. */
  private readonly skin = new Float32Array(MAX * SIDES * 3);
  private readonly hidden = new Uint8Array(MAX * SIDES);
  private ready = 0;
  private readonly runs: Run[] = [];
  private readonly last = new Vector3();
  private front = 0;
  private flowing = false;
  private through = 0;
  private spots = 0;

  constructor(pile: Pile, strand: Strand) {
    this.pile = pile;
    this.strand = strand;
    const g = new BufferGeometry(), index: number[] = [];
    g.setAttribute('position', new Float32BufferAttribute(new Float32Array(ROWS * (ROUND + 1) * 3), 3).setUsage(DynamicDrawUsage));
    g.setAttribute('normal', new Float32BufferAttribute(new Float32Array(ROWS * (ROUND + 1) * 3), 3).setUsage(DynamicDrawUsage));
    for (let i = 0; i < ROWS - 1; i++) for (let j = 0; j < ROUND; j++) { const a = i * (ROUND + 1) + j, b = a + ROUND + 1; index.push(a, a + 1, b, b, a + 1, b + 1); }
    g.setIndex(index);
    const material = new MeshPhysicalMaterial({roughness: .18, clearcoat: 1, clearcoatRoughness: .05});
    this.stream = new Mesh(g, material);
    this.stream.frustumCulled = false;
    this.stream.castShadow = true;
    this.stream.visible = false;
    this.puddles = new InstancedMesh(new SphereGeometry(1, 24, 12), new MeshPhysicalMaterial({roughness: .16, clearcoat: 1, clearcoatRoughness: .05}), PUDDLES);
    this.puddles.count = 0;
    this.puddles.frustumCulled = false;
    this.puddles.receiveShadow = true;
    this.puddles.setColorAt(0, new Color());
  }

  clear(): void {
    this.ready = this.poured = 0;
    this.runs.length = 0;
    this.strand.coat.fill(0);
    this.strand.coatTexture.needsUpdate = true;
    this.stop();
    this.sweep();
  }
  sweep(): void { this.spots = this.puddles.count = 0; }
  stop(): void { this.flowing = false; this.front = 0; this.stream.visible = false; this.landing = false; }

  /** The same outline as the vertex shader, for rings that have landed. */
  private prepare(limit: number): void {
    const {rings, count, field, wall} = this.pile, {skin, hidden} = this, end = Math.min(count, this.ready + limit);
    const star = this.strand.uniforms.uStar.value as {x: number; y: number; z: number};
    const T = new Vector3(), side = new Vector3(), N = new Vector3();
    for (let i = this.ready; i < end; i++) {
      const o = i * STRIDE, a = Math.max(0, i - 1) * STRIDE, b = Math.min(count - 1, i + 1) * STRIDE;
      T.set(rings[b] - rings[a], rings[b + 1] - rings[a + 1], rings[b + 2] - rings[a + 2]);
      if (T.lengthSq() < 1e-10) T.set(0, 1, 0); else T.normalize();
      const heading = rings[o + 4], laid = rings[o + 5], roll = rings[o + 6], length = rings[o + 7], r0 = rings[o + 3], far = Math.hypot(rings[o], rings[o + 2]);
      side.set(-Math.sin(heading), 0, Math.cos(heading));
      N.crossVectors(side, T);
      if (N.lengthSq() < 1e-8) N.set(-Math.cos(heading), 0, -Math.sin(heading)); else N.normalize();
      side.crossVectors(T, N);
      for (let j = 0; j < SIDES; j++) {
        const m = (j + .5) / SIDES * Math.PI * 2, angle = m - heading - Math.PI / 2 + roll;
        const r = r0 * (1 - star.y * (1 - Math.pow(.5 + .5 * Math.cos(m * star.x), star.z))) * (1 + .022 * Math.sin(length * 3.1 + m * 2) + .016 * Math.sin(length * 6.7 - m * 3 + 1.3));
        const u = Math.cos(angle) * r * (1 + (LAID_WIDE - 1) * laid), v = Math.sin(angle) * r * (1 + (LAID_TALL - 1) * laid), k = (i * SIDES + j) * 3;
        const y = rings[o + 1] + side.y * u + N.y * v, wider = 1 + (fill(wall, far, y, r0) - 1) * laid;
        skin[k] = (rings[o] + side.x * u + N.x * v) * wider; skin[k + 1] = y; skin[k + 2] = (rings[o + 2] + side.z * u + N.z * v) * wider;
        hidden[i * SIDES + j] = r0 < .02 || field.at(skin[k], skin[k + 1], skin[k + 2], field.ice) < -.55 ? 1 : 0;
      }
    }
    this.ready = end;
  }

  private splat(x: number, y: number, z: number, radius: number, amount: number, color: readonly [number, number, number]): void {
    const {rings} = this.pile, {skin, hidden} = this, {coat} = this.strand, wide = radius * 1.45;
    for (let i = 0; i < this.ready; i++) {
      const o = i * STRIDE, reach = rings[o + 3] * 1.12 + wide, dx = rings[o] - x, dy = rings[o + 1] - y, dz = rings[o + 2] - z;
      if (dx * dx + dy * dy + dz * dz > reach * reach) continue;
      for (let j = 0; j < SIDES; j++) {
        const n = i * SIDES + j;
        if (hidden[n]) continue;
        const k = n * 3, d2 = (skin[k] - x) ** 2 + (skin[k + 1] - y) ** 2 + (skin[k + 2] - z) ** 2;
        if (d2 > wide * wide) continue;
        const c = n * 4, fall = Math.max(0, 1 - d2 / (radius * radius)), old = coat[c + 3];
        // Color reaches a little farther than thickness, so filtered edges never turn black.
        const blend = old < 6 ? 1 : fall * fall * .5;
        for (let v = 0; v < 3; v++) coat[c + v] += (color[v] - coat[c + v]) * blend;
        coat[c + 3] = Math.min(255, old + Math.max(0, 255 * fall * amount * (1 - old / 330)));
      }
    }
    this.strand.coatTexture.needsUpdate = true;
  }

  /**
   * Squeeze from a point relative to the rim. `angle` is how far the cone has turned, `at` is
   * where the rim is in the room, and `floor` is the counter below, relative to the rim.
   */
  pour(dt: number, spout: Point, angle: number, at: Vector3, floor: number, color: readonly [number, number, number], tint: Color, time: number): void {
    this.prepare(400);
    const c = Math.cos(angle), s = Math.sin(angle), from = {x: spout.x * c - spout.z * s, y: spout.y, z: spout.x * s + spout.z * c};
    const {field} = this.pile, {uLean, uMelt} = this.strand.uniforms, spot = {x: from.x, y: from.y, z: from.z};
    let y = from.y, hit = false;
    for (let i = 0; i < 160; i++) {
      // The stream falls straight in the room, while the ice cream may lean under it.
      upright({x: from.x, y, z: from.z}, uLean.value as {x: number; y: number}, uMelt.value as number, spot);
      const d = field.at(spot.x, spot.y, spot.z, field.ice);
      if (d < .04) { hit = true; break; }
      y -= Math.max(.06, d * .8);
      if (y < floor) { y = floor; break; }
    }
    this.front = Math.min(this.front + dt * 150, from.y - y);
    const arrived = this.front >= from.y - y - .01, end = from.y - this.front;
    this.draw(spout, end, tint, time);
    this.landing = arrived;
    if (!arrived) { this.flowing = false; return; }
    if (!hit) { this.flowing = false; if (y <= floor) this.puddle(at.x + spout.x, at.y + y, at.z + spout.z, tint, dt); return; }
    this.poured += dt;
    if (!this.flowing) this.last.set(spot.x, spot.y, spot.z);
    // Fill the path since the last frame, so a fast hand still draws a line.
    const moved = Math.hypot(spot.x - this.last.x, spot.z - this.last.z), steps = Math.min(40, Math.max(1, Math.ceil(moved / .12)));
    const to = {x: 0, y: 0, z: 0};
    for (let i = 1; i <= steps; i++) {
      const u = i / steps;
      to.x = this.last.x + (spot.x - this.last.x) * u; to.z = this.last.z + (spot.z - this.last.z) * u;
      to.y = Math.max(spot.y, this.last.y) + .4;
      for (let g = 0; g < 40; g++) { const d = field.at(to.x, to.y, to.z, field.ice); if (d < .05) break; to.y -= Math.max(.05, d * .8); }
      this.splat(to.x, to.y, to.z, .43, Math.min(.75, .3 + dt * 7 / steps), color);
      this.through += Math.max(moved / steps, dt / steps * 2.6);
      if (this.through > .52 && this.runs.length < 170) {
        this.through = 0;
        this.runs.push({...to, volume: .7 + Math.random() ** 2 * 5, width: .27 + Math.random() * .2, color, age: 0, still: 0});
      }
    }
    this.last.set(spot.x, spot.y, spot.z);
    this.flowing = true;
  }

  private puddle(x: number, y: number, z: number, tint: Color, dt: number): void {
    const m = new Matrix4();
    if (this.spots) {
      const i = this.spots - 1, e = m.elements;
      this.puddles.getMatrixAt(i, m);
      if (Math.hypot(e[12] - x, e[14] - z) < .5) {
        const r = Math.min(2.6, e[0] + dt * 1.1);
        m.makeScale(r, .16, r).setPosition(e[12], e[13], e[14]);
        this.puddles.setMatrixAt(i, m);
        this.puddles.instanceMatrix.needsUpdate = true;
        return;
      }
    }
    if (this.spots >= PUDDLES) return;
    this.puddles.setMatrixAt(this.spots, m.makeScale(.45, .16, .45).setPosition(x, y + .02, z));
    this.puddles.setColorAt(this.spots, tint);
    this.puddles.count = ++this.spots;
    this.puddles.instanceMatrix.needsUpdate = this.puddles.instanceColor!.needsUpdate = true;
  }

  private draw(from: Point, end: number, tint: Color, time: number): void {
    const at = this.stream.geometry.attributes.position, normal = this.stream.geometry.attributes.normal, length = from.y - end;
    this.stream.visible = length > .05;
    this.stream.material.color.copy(tint);
    for (let i = 0; i < ROWS; i++) {
      const u = i / (ROWS - 1), y = from.y - length * u, r = (.2 - .09 * Math.min(1, length * u / 5)) * (1 + .1 * Math.sin(y * 3 + time * 30)) * (i === ROWS - 1 ? 1.7 : 1);
      const sway = Math.sin(time * 9 + u * 3) * .05 * u;
      for (let j = 0; j <= ROUND; j++) {
        const a = j / ROUND * Math.PI * 2, n = i * (ROUND + 1) + j;
        at.setXYZ(n, from.x + sway + Math.cos(a) * r, y, from.z + Math.sin(a) * r);
        normal.setXYZ(n, Math.cos(a), 0, Math.sin(a));
      }
    }
    at.needsUpdate = normal.needsUpdate = true;
  }

  /** Let the film creep downhill. */
  update(dt: number): void {
    const {field} = this.pile, slope = {x: 0, y: 1, z: 0};
    if (this.ready < this.pile.count && !this.pile.busy) this.prepare(60);
    for (let r = this.runs.length - 1; r >= 0; r--) {
      const run = this.runs[r];
      run.age += dt;
      let left = (2.2 + run.volume * 1.9) * dt;
      while (left > 0 && run.volume > 0) {
        const step = Math.min(.11, left);
        left -= step;
        field.slope(run, slope, field.ice);
        const down = Math.sqrt(Math.max(0, 1 - slope.y * slope.y));
        // Downhill along the surface, with a slight wander.
        const bend = Math.sin(run.y * 2.3 + run.width * 40) * .16;
        const tx = slope.x * slope.y - slope.z * bend, ty = slope.y * slope.y - 1, tz = slope.z * slope.y + slope.x * bend, l = Math.hypot(tx, ty, tz) || 1;
        const go = step * Math.max(.12, down);
        run.x += tx / l * go; run.y += ty / l * go; run.z += tz / l * go;
        const off = field.at(run.x, run.y, run.z, field.ice) - .02;
        run.x -= slope.x * off; run.y -= slope.y * off; run.z -= slope.z * off;
        run.volume -= go * .62 + step * .1;
        run.still = down < .16 ? run.still + step : 0;
        this.splat(run.x, run.y, run.z, run.width * Math.min(1.25, .8 + run.volume * .3), .32, run.color);
        if (run.y < -.05 || run.still > .8) run.volume = 0;
      }
      if (run.volume <= 0) {
        // The end of a run gathers into a bead.
        this.splat(run.x, run.y, run.z, run.width * 1.35, .85, run.color);
        this.runs.splice(r, 1);
      }
    }
  }
  get busy(): boolean { return this.runs.length > 0; }
}
