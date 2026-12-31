// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The feet as the solver moves them: shoes that bend at the ball, the skin of the ankle between shoe and trousers,
// and the strap that is buckled round it.
import {BoxGeometry, BufferAttribute, BufferGeometry, Color, DoubleSide, DynamicDrawUsage, ExtrudeGeometry, Group, Matrix4, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, Path, Quaternion, Shape, Vector3, type Material} from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {read, readExtra, type Walk} from './gait.ts';
import {makeFoot, makePump, under, type Part} from './pump.ts';
import {paint, type Look} from './looks.ts';
import {last, shoe, SIZE} from './shoe.ts';
import {smooth} from './signal.ts';

interface Bend {geometry: BufferGeometry; rest: Float32Array; toe: number}
/** Folds the front of the shoe up at the ball. */
function bendToe({geometry, rest}: Bend, angle: number): void {
  const position = geometry.getAttribute('position') as BufferAttribute, out = position.array as Float32Array;
  const y0 = -shoe.ankle, z0 = shoe.ball;
  for (let i = 0; i < rest.length; i += 3) {
    const k = smooth((rest[i + 2]! - z0 + .016) / .032) * angle;
    const y = rest[i + 1]! - y0, z = rest[i + 2]! - z0, c = Math.cos(k), s = Math.sin(k);
    out[i + 1] = y0 + y * c + z * s; out[i + 2] = z0 + z * c - y * s;
  }
  position.needsUpdate = true; geometry.computeVertexNormals();
}

/** From inside the shoe over the ankle and up into the trouser leg: height above the floor, half width, half depth, centre, and how narrow the front is. */
const ankleRings: readonly (readonly [number, number, number, number, number])[] = [
  [.058, .02, .046, .018, .5], [.07, .0205, .0475, .0125, .46], [.084, .0212, .0515, .002, .4], [.1, .0222, .0495, -.003, .32], [.115, .0236, .047, -.0055, .24], [.13, .0248, .0437, -.0063, .17], [.146, .0262, .0398, -.0063, .11],
  [.165, .0268, .0357, -.0058, .07], [.19, .0275, .0338, -.006, .05], [.22, .0295, .0355, -.0075, .04], [.255, .0325, .039, -.01, .03], [.29, .036, .043, -.013, .02],
];
/** What trousers hide: the calf up to the knee, where it is dark under the skirt. */
const legRings: typeof ankleRings = [
  [.325, .0398, .0468, -.0155, .015], [.36, .0432, .05, -.0175, .01], [.395, .0452, .0515, -.018, .005], [.43, .0456, .0512, -.0165, 0], [.465, .044, .0496, -.0135, 0], [.5, .0418, .0478, -.0095, 0], [.535, .0402, .0468, -.0055, 0], [.56, .0398, .0466, -.003, 0],
], rings = [...ankleRings, ...legRings];
const AROUND = 48;
/** The strap lies this high on the ankle, a little lower at the back, where a loop holds it to the shoe. */
const STRAP = {high: .1635, fall: .005, half: .0033, thick: .0014};
/** Its cross-section, rounded at the edges: out from the skin, and up. */
const section = [[-.2, -.7], [.75, -1], [1, -.72], [1.08, 0], [1, .72], [.75, 1], [-.2, .7]] as const;

/** A band of points along which `section` is carried. */
function band(count: number, round: boolean): BufferGeometry {
  const n = section.length, index: number[] = [];
  for (let i = 0; i < (round ? count : count - 1); i++) for (let e = 0; e + 1 < n; e++) { const a = i * n + e, b = (i + 1) % count * n + e; index.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new BufferGeometry(), p = new BufferAttribute(new Float32Array(count * n * 3), 3); p.setUsage(DynamicDrawUsage); g.setAttribute('position', p); g.setIndex(index); return g;
}
const lay = (g: BufferGeometry, i: number, p: Vector3, out: Vector3, up: Vector3): void => {
  const a = g.getAttribute('position').array as Float32Array;
  section.forEach(([o, u], e) => { const k = (i * section.length + e) * 3, t = o * STRAP.thick * SIZE, h = u * STRAP.half * SIZE; a[k] = p.x + out.x * t + up.x * h; a[k + 1] = p.y + out.y * t + up.y * h; a[k + 2] = p.z + out.z * t + up.z * h; });
};
/** A rounded frame with its pin, lying in the plane of the strap. */
function makeBuckle(): BufferGeometry {
  const box = (w: number, h: number, r: number, to: Shape | Path): void => { to.moveTo(-w + r, -h); to.lineTo(w - r, -h); to.quadraticCurveTo(w, -h, w, -h + r); to.lineTo(w, h - r); to.quadraticCurveTo(w, h, w - r, h); to.lineTo(-w + r, h); to.quadraticCurveTo(-w, h, -w, h - r); to.lineTo(-w, -h + r); to.quadraticCurveTo(-w, -h, -w + r, -h); };
  const frame = new Shape(), hole = new Path(); box(.0056, .0062, .0018, frame); box(.0041, .0046, .001, hole); frame.holes.push(hole);
  const rim = new ExtrudeGeometry(frame, {depth: .0007, bevelEnabled: true, bevelThickness: .0004, bevelSize: .0004, bevelSegments: 3, curveSegments: 6}), pin = new BoxGeometry(.0104, .0011, .0011).translate(.0004, 0, .0012).toNonIndexed();
  const g = mergeGeometries([rim, pin]); g.scale(SIZE, SIZE, SIZE); return g;
}

export class Feet extends Group {
  private readonly sides = (['L', 'R'] as const).map((tag, side) => {
    const right = side ? 1 : -1, foot = new Group(), parts = makePump(right);
    const points = new Float32Array(rings.length * AROUND * 3), index: number[] = [];
    for (let r = 0; r + 1 < rings.length; r++) for (let a = 0; a < AROUND; a++) { const n = (a + 1) % AROUND, p = r * AROUND; index.push(p + a, p + AROUND + a, p + n, p + n, p + AROUND + a, p + AROUND + n); }
    const ankle = new BufferGeometry(), position = new BufferAttribute(points, 3); position.setUsage(DynamicDrawUsage);
    ankle.setAttribute('position', position); ankle.setIndex(index);
    // The lower end fades into the skin of the foot, so that no edge shows on the instep.
    const veil = new Float32Array(rings.length * AROUND * 4).fill(1);
    rings.forEach(([y], r) => { for (let a = 0; a < AROUND; a++) { const i = (r * AROUND + a) * 4; veil[i] = veil[i + 1] = veil[i + 2] = 1 - .97 * smooth((y - .44) / .1); veil[i + 3] = smooth((y - .068) / .05); } });
    ankle.setAttribute('color', new BufferAttribute(veil, 4));
    return {tag, right, foot, parts, skin: makeFoot(right), bends: [] as Bend[], ankle, strap: band(AROUND, true), loop: band(7, false), keeper: band(9, false), buckle: new Mesh()};
  });
  private readonly q = new Quaternion();
  private readonly p = new Vector3();
  private readonly upper: MeshPhysicalMaterial[];
  private readonly thread: MeshStandardMaterial;

  constructor() {
    super();
    const nylon = new MeshPhysicalMaterial({color: 0x5d423a, roughness: .62, sheen: .5, sheenColor: new Color(0x2b1d1a), sheenRoughness: .4});
    // Seen edge on, one looks through more of the thread: the stocking darkens towards its outline.
    nylon.onBeforeCompile = shader => { shader.fragmentShader = shader.fragmentShader.replace('#include <lights_fragment_begin>', 'material.diffuseColor *= mix(.5, 1., pow(saturate(dot(normal, normalize(vViewPosition))), .7));\n#include <lights_fragment_begin>'); };
    const fading = nylon.clone(); fading.onBeforeCompile = nylon.onBeforeCompile; fading.vertexColors = fading.transparent = true;
    const made: Record<Part['of'], Material> = {
      // Patent leather: a deep red under a clear, hard gloss.
      leather: new MeshPhysicalMaterial({color: 0x9c0c12, roughness: .34, clearcoat: 1, clearcoatRoughness: .045, envMapIntensity: 1.25}),
      lining: new MeshStandardMaterial({color: 0xb98f74, roughness: .7}), sole: new MeshPhysicalMaterial({color: 0x17100f, roughness: .42, clearcoat: .35, clearcoatRoughness: .3}),
      metal: new MeshStandardMaterial({color: 0xf2c56e, metalness: .92, roughness: .27, envMapIntensity: 3.2}), rubber: new MeshStandardMaterial({color: 0x0d0b0b, roughness: .8}), thread: new MeshStandardMaterial({color: 0x5e0a0d, roughness: .75}),
    };
    const band = (made.leather as MeshPhysicalMaterial).clone(); band.side = DoubleSide; this.upper = [made.leather as MeshPhysicalMaterial, band]; this.thread = made.thread as MeshStandardMaterial;
    const add = (to: Group, geometry: BufferGeometry, material: Material, shadow = true): Mesh => { const m = new Mesh(geometry, material); m.castShadow = shadow; m.receiveShadow = true; m.frustumCulled = false; to.add(m); return m; };
    for (const side of this.sides) {
      const {foot, parts, skin, ankle, strap, loop, keeper, bends} = side;
      // Everything of one material that bends is one mesh, and so is everything that does not.
      for (const of of Object.keys(made) as Part['of'][]) for (const soft of [true, false]) {
        const mine = parts.filter(p => p.of === of && p.bends === soft).map(p => p.geometry); if (!mine.length) continue;
        const whole = mergeGeometries(mine); add(foot, whole, made[of], of !== 'thread');
        if (soft) bends.push({geometry: whole, rest: (whole.getAttribute('position').array as Float32Array).slice(), toe: NaN});
      }
      add(foot, skin, nylon); bends.push({geometry: skin, rest: (skin.getAttribute('position').array as Float32Array).slice(), toe: NaN});
      add(this, ankle, fading); add(this, strap, band); add(this, loop, band); add(this, keeper, band);
      side.buckle = add(this, makeBuckle(), made.metal); this.add(foot);
    }
  }
  /** How far up the legs are drawn. */
  bare(on: boolean): void { for (const {ankle} of this.sides) ankle.setDrawRange(0, ((on ? rings : ankleRings).length - 1) * AROUND * 6); }
  paint({shoe: finish, thread, skirt}: Look): void { this.bare(!!skirt); for (const m of this.upper) paint(m, finish); this.thread.color.set(thread); }
  show(walk: Walk, t: number): void {
    const {p, q} = this, v = new Vector3(), low = new Vector3(), up = new Vector3(), out = new Vector3(), way = new Vector3(), basis = new Matrix4();
    for (const {tag, right, foot, bends, ankle, strap, loop, keeper, buckle} of this.sides) {
      read(walk, `foot${tag}`, t, foot.position, foot.quaternion);
      const toe = readExtra(walk, `toe${tag}`, t);
      for (const bend of bends) if (!(Math.abs(bend.toe - toe) < 1e-4)) { bendToe(bend, toe); bend.toe = toe; }
      // The skin over the ankle joint turns with the foot below it and with the shin above it.
      read(walk, `shin${tag}`, t, p, q);
      const position = ankle.getAttribute('position') as BufferAttribute, skin = position.array as Float32Array;
      rings.forEach(([y, rx, rz, cz, slim], r) => {
        const share = smooth((y - .1) / .1);
        for (let a = 0; a < AROUND; a++) {
          const angle = a / AROUND * Math.PI * 2, s = Math.sin(angle), x = Math.cos(angle) * rx * SIZE * (s > 0 ? 1 - slim * s * s : 1), deep = cz + s * rz, z = deep * SIZE;
          // Inside the shoe the skin never comes out through the sole.
          const high = (Math.max(y, under(deep) + .016) - last.ankle) * SIZE;
          low.set(x, high, z).applyQuaternion(foot.quaternion); v.set(x, high, z).applyQuaternion(q);
          v.lerp(low, 1 - share).add(foot.position).toArray(skin, (r * AROUND + a) * 3);
        }
      });
      position.needsUpdate = true; ankle.computeVertexNormals();

      // The strap is laid on that skin, so it goes wherever the ankle goes.
      const facing = ankle.getAttribute('normal');
      const on = (a: number, high: number, to: Vector3): Vector3 => { // a point on the skin, and where the skin faces there
        const i = ((Math.floor(a) % AROUND) + AROUND) % AROUND, n = (i + 1) % AROUND, k = a - Math.floor(a); let r = 0; while (r + 2 < rings.length && rings[r + 1]![0] < high) r++;
        const h = (high - rings[r]![0]) / (rings[r + 1]![0] - rings[r]![0]), pick = (from: {getX(i: number): number; getY(i: number): number; getZ(i: number): number}, d: Vector3): Vector3 => {
          const c = (row: number, col: number, w: number): void => { const j = (r + row) * AROUND + col; d.x += w * from.getX(j); d.y += w * from.getY(j); d.z += w * from.getZ(j); };
          d.set(0, 0, 0); c(0, i, (1 - h) * (1 - k)); c(0, n, (1 - h) * k); c(1, i, h * (1 - k)); c(1, n, h * k); return d;
        };
        pick(facing, out).normalize(); return pick(position, to);
      };
      const heightAt = (a: number): number => STRAP.high + STRAP.fall * Math.sin(a / AROUND * Math.PI * 2);
      const rise = (a: number): Vector3 => { on(a, heightAt(a) + .004, up); on(a, heightAt(a) - .004, v); return up.sub(v).normalize(); };
      for (let a = 0; a < AROUND; a++) { rise(a); on(a, heightAt(a), v); lay(strap, a, v.addScaledVector(out, .0004), out, up); }
      // The loop comes up out of the seam at the back of the shoe, goes over the strap and ends behind it.
      const back = AROUND * .75, foothold = new Vector3(0, (.1395 - last.ankle) * SIZE, -.0592 * SIZE).applyQuaternion(foot.quaternion).add(foot.position), face = new Vector3(0, 0, -1).applyQuaternion(foot.quaternion);
      rise(back); const top = on(back, heightAt(back), new Vector3()).addScaledVector(out, .0034), there = out.clone(), over = up.clone(); way.crossVectors(there, over);
      for (let i = 0; i < 7; i++) {
        const k = Math.min(1, i / 4), bow = i > 4 ? (i - 4) * .0024 : 0; v.copy(foothold).lerp(top, k).addScaledVector(over, bow + (k === 1 ? .0012 : 0)).addScaledVector(there, -.55 * bow); low.copy(face).lerp(there, k).normalize(); lay(loop, i, v, low, way);
      }
      // Buckle and keeper sit on the outer side. The left foot's outer side is at +x.
      const outer = right < 0 ? 1.5 : AROUND / 2 - 1.5, dir = right < 0 ? 1 : -1;
      rise(outer); on(outer, heightAt(outer), v).addScaledVector(out, .0019); way.crossVectors(up, out).normalize(); buckle.position.copy(v); buckle.quaternion.setFromRotationMatrix(basis.makeBasis(way, up, out));
      const hold = outer + dir * 2.6; rise(hold); on(hold, heightAt(hold), v).addScaledVector(out, .0016); way.crossVectors(up, out).normalize();
      for (let i = 0; i < 9; i++) { const k = i / 4 - 1, end = Math.abs(k) > .95; low.copy(v).addScaledVector(up, k * .0044 * SIZE).addScaledVector(out, end ? -.0022 : .0003); lay(keeper, i, low, end ? up.clone().multiplyScalar(Math.sign(k)) : out, way.clone().multiplyScalar(-.55)); }
      for (const g of [strap, loop, keeper]) { g.getAttribute('position').needsUpdate = true; g.computeVertexNormals(); }
    }
  }
}
