// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// A skirt that closes all round, drawn through the points that src/soft.ts has worked out, and its waistband.
import {CanvasTexture, Group, MeshStandardMaterial, Vector3} from 'three';
import {Band, Living} from './living.ts';
import {dressRound, paint, type Look} from './looks.ts';
import type {Rig} from './rig.ts';
import {boneIndex} from './rig.ts';
import {sheets, type Cut, type Sheet} from './sheets.ts';
import {START} from './soft.ts';

const FINE = 3, GORES = 8, THICK = .0012;
/** Weights of the four points around a place between two of them (Catmull–Rom). */
const curve = Array.from({length: FINE}, (_, i) => { const u = i / FINE; return [u * (-.5 + u * (1 - .5 * u)), 1 + u * u * (-2.5 + 1.5 * u), u * (.5 + u * (2 - 1.5 * u)), u * u * (-.5 + .5 * u)] as const; });

/** The surface for one sheet. */
class Round {
  readonly mesh: Living;
  readonly wide: number; readonly high: number;
  private readonly rows: Float64Array; private readonly fine: Float64Array;
  constructor(readonly sheet: Sheet, materials: [MeshStandardMaterial, MeshStandardMaterial]) {
    const wide = this.wide = sheet.across * FINE, high = this.high = (sheet.down - 1) * FINE + 1, n = (wide + 1) * high, outer: number[] = [], inner: number[] = [], uv = new Float32Array(n * 4);
    for (let r = 0; r < high; r++) for (let c = 0; c <= wide; c++) {
      const i = r * (wide + 1) + c; for (const k of [i, i + n]) uv.set([c / wide, 1 - r / (high - 1)], k * 2);
      if (r && c) { const [a, b, d, e] = [i - wide - 2, i - wide - 1, i - 1, i]; outer.push(a, d, b, b, d, e); inner.push(n + a, n + b, n + d, n + b, n + e, n + d); }
    }
    for (let c = 1; c <= wide; c++) { const a = (high - 1) * (wide + 1) + c - 1, b = a + 1; outer.push(a, n + a, b, b, n + a, n + b); }
    this.mesh = new Living(n * 2, [...outer, ...inner], uv, materials[0]); this.mesh.geometry.addGroup(0, outer.length, 0); this.mesh.geometry.addGroup(outer.length, inner.length, 1);
    (this.mesh as {material: unknown}).material = materials; this.rows = new Float64Array(sheet.down * wide * 3); this.fine = new Float64Array(high * wide * 3);
  }
  show(x: Float32Array): void {
    const {wide, high, rows, fine, sheet: {across, down}} = this;
    for (let r = 0; r < down; r++) for (let c = 0; c < wide; c++) {
      const k = Math.floor(c / FINE), w = curve[c % FINE]!, o = (r * wide + c) * 3;
      for (let e = 0; e < 3; e++) { let sum = 0; for (let i = 0; i < 4; i++) sum += w[i]! * x[(START.sheet + r * across + (k + i - 1 + across) % across) * 3 + e]!; rows[o + e] = sum; }
    }
    for (let r = 0; r < high; r++) { const k = Math.floor(r / FINE), w = curve[r % FINE]!; for (let c = 0; c < wide * 3; c++) { let sum = 0; for (let i = 0; i < 4; i++) sum += w[i]! * rows[Math.min(down - 1, Math.max(0, k + i - 1)) * wide * 3 + c]!; fine[r * wide * 3 + c] = sum; } }
    const {at: out, facing} = this.mesh, n = (wide + 1) * high;
    for (let r = 0; r < high; r++) for (let c = 0; c <= wide; c++) {
      const row = r * wide, k = (row + c % wide) * 3, l = (row + (c - 1 + wide) % wide) * 3, m = (row + (c + 1) % wide) * 3, u = r ? k - wide * 3 : k, d = r < high - 1 ? k + wide * 3 : k;
      const ax = fine[m]! - fine[l]!, ay = fine[m + 1]! - fine[l + 1]!, az = fine[m + 2]! - fine[l + 2]!, bx = fine[d]! - fine[u]!, by = fine[d + 1]! - fine[u + 1]!, bz = fine[d + 2]! - fine[u + 2]!;
      let nx = by * az - bz * ay, ny = bz * ax - bx * az, nz = bx * ay - by * ax; const size = Math.hypot(nx, ny, nz) + 1e-12; nx /= size; ny /= size; nz /= size;
      const th = THICK * (r > high - 4 ? 1.7 : 1), i = (r * (wide + 1) + c) * 3, j = i + n * 3;
      out[i] = fine[k]! + nx * th; out[i + 1] = fine[k + 1]! + ny * th; out[i + 2] = fine[k + 2]! + nz * th; facing[i] = nx; facing[i + 1] = ny; facing[i + 2] = nz;
      out[j] = fine[k]! - nx * th; out[j + 1] = fine[k + 1]! - ny * th; out[j + 2] = fine[k + 2]! - nz * th; facing[j] = -nx; facing[j + 1] = -ny; facing[j + 2] = -nz;
    }
    this.mesh.written();
  }
}

const blank = (): CanvasTexture => { const canvas = document.createElement('canvas'); canvas.width = canvas.height = 4; const c = canvas.getContext('2d')!; c.fillStyle = '#fff'; c.fillRect(0, 0, 4, 4); return new CanvasTexture(canvas); };
export class Skirt extends Group {
  private readonly cloth = [new MeshStandardMaterial({map: blank()}), new MeshStandardMaterial({map: blank()})] as [MeshStandardMaterial, MeshStandardMaterial];
  /** Where the middle of the waist and of the hem are now. */
  private readonly middle = {waist: new Vector3(), hem: new Vector3()};
  private readonly paints = this.cloth.map((m, i) => dressRound(m, !!i, GORES, this.middle));
  private readonly waist: Band; private readonly girdle = new MeshStandardMaterial();
  private readonly made = new Map<Cut, Round>(); private now: {sheet: Sheet; round?: Round; held: (readonly (readonly [number, number])[])[]} | undefined;
  constructor() {
    super(); this.waist = new Band(sheets.midi.across + 1, .036, .003, 0, this.girdle); this.add(this.waist.mesh); this.visible = false;
    // Made at once, or the picture would stop for a moment when she first comes out in a skirt.
    for (const cut of ['midi', 'long', 'slip', 'column'] as const) { const round = new Round(sheets[cut], this.cloth); this.made.set(cut, round); this.add(round.mesh); }
  }
  /** A skirt has a waistband of its own cloth. On the plain top there is a belt in its place, over trousers as well. */
  dress({skirt, plain, belt}: Look): void {
    this.visible = !!skirt || !!plain; const cut: Cut = skirt?.cut ?? 'none'; for (const [key, {mesh}] of this.made) mesh.visible = key === cut;
    if (!this.visible) { this.now = undefined; return; }
    const sheet = sheets[cut], {pins, across, down, drop, flare} = sheet; let long = 0; for (let c = 0; c < across; c++) long += pins[c]!.p.distanceTo(pins[(c + 1) % across]!.p);
    if (skirt) for (const lay of this.paints) lay(skirt, long, drop * (down - 1), flare(down - 1));
    paint(this.girdle, plain || !skirt ? belt : skirt); this.now = {sheet, round: this.made.get(cut), held: pins.map(pin => pin.w.map(([name, w]) => [boneIndex.get(name)!, w] as const))};
  }
  show(rig: Rig, x: Float32Array): void {
    if (!this.now) return; this.now.round?.show(x);
    const {held, sheet: {pins, across, down}} = this.now, a = [0, 0, 0], b = [0, 0, 0], p = new Vector3(), up = new Vector3(), out = new Vector3();
    for (const [to, r] of [[this.middle.waist, 1], [this.middle.hem, down - 1]] as const) { to.set(0, 0, 0); for (let c = 0; c < across; c++) { p.fromArray(x, (START.sheet + r * across + c) * 3); to.addScaledVector(p, 1 / across); } }
    for (let c = 0; c <= across; c++) {
      const k = c % across; rig.blend(pins[k]!.p, held[k]!, a, 0); rig.blend(pins[k + across]!.p, held[k + across]!, b, 0); p.fromArray(a); up.fromArray(b).sub(p).negate().normalize();
      rig.blend(pins[k]!.n, held[k]!, b, 0, true); out.fromArray(b).normalize(); this.waist.put(c, p.addScaledVector(up, -.012).addScaledVector(out, .0022), up, out);
    }
    this.waist.mesh.written();
  }
}
