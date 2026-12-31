// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The feet as the solver moves them: shoes that bend at the ball, the skin of the ankle between shoe and trousers,
// and what is buckled round it. The shoes change with her outfit; the last they are made on stays the same.
import {BoxGeometry, BufferAttribute, BufferGeometry, Color, DoubleSide, DynamicDrawUsage, ExtrudeGeometry, Group, Matrix4, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, Path, Quaternion, Shape, Vector3, type Material} from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {read, readExtra, type Walk} from './gait.ts';
import {makeFoot, makePump, under, type Heel, type Part, type ShoeCut} from './pump.ts';
import {dressShoe, paint, type Look, type Shoe} from './looks.ts';
import {last, shoe, SIZE} from './shoe.ts';
import {mix, smooth} from './signal.ts';

interface Bend {geometry: BufferGeometry; rest: Float32Array; toe: number}
/** The same fold for one point of a foot. */
function fold(p: Vector3, angle: number): Vector3 {
  const k = smooth((p.z - shoe.ball + .016) / .032) * angle, y = p.y + shoe.ankle, z = p.z - shoe.ball, c = Math.cos(k), s = Math.sin(k); return p.set(p.x, y * c + z * s - shoe.ankle, shoe.ball + z * c - y * s);
}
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
/** The strap lies this high on the ankle, a little lower at the back, where a loop holds it to the shoe. A second one lies above it. */
const STRAP = {high: .1635, fall: .005, half: .0033, thick: .0014}, SECOND = .0205;
/** The bar of a shoe with a T: from the cover over the toes up the instep, in metres of the last, until the ankle carries it to the strap. */
const BAR = [[.0375, .0915], [.0418, .0855], [.0485, .0785], [.058, .0705], [.0735, .0605], [.0935, .0485], [.115, .037], [.1355, .028], [.153, .024], [.1625, .024]] as const;
/** The shaft of a boot, over the skin of the ankle: height, how far outside it, how much lower in front, and how much fuller behind, over the heel. It comes out of the leather of the foot and ends in a rounded edge. */
const SHAFT = [[.094, .0002, .036, .003], [.101, .002, .035, .0055], [.108, .0035, .032, .0066], [.117, .0043, .025, .0062], [.128, .0044, .015, .0052], [.14, .0042, .006, .0038], [.153, .0042, .001, .0022], [.166, .0046, 0, .0008], [.181, .0052, 0, 0], [.196, .0056, 0, 0], [.2055, .0058, 0, 0], [.2072, .0051, 0, 0], [.2068, .0038, 0, 0], [.2, .003, 0, 0]] as const;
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

/** All the parts of one shoe that move with the foot. */
interface Model {group: Group; bends: Bend[]}
export class Feet extends Group {
  private readonly sides = (['L', 'R'] as const).map((tag, side) => {
    const right = side ? 1 : -1, points = new Float32Array(rings.length * AROUND * 3), index: number[] = [];
    for (let r = 0; r + 1 < rings.length; r++) for (let a = 0; a < AROUND; a++) { const n = (a + 1) % AROUND, p = r * AROUND; index.push(p + a, p + AROUND + a, p + n, p + n, p + AROUND + a, p + AROUND + n); }
    const ankle = new BufferGeometry(), position = new BufferAttribute(points, 3); position.setUsage(DynamicDrawUsage);
    ankle.setAttribute('position', position); ankle.setIndex(index);
    // The lower end fades into the skin of the foot, so that no edge shows on the instep.
    const veil = new Float32Array(rings.length * AROUND * 4).fill(1);
    rings.forEach(([y], r) => { for (let a = 0; a < AROUND; a++) { const i = (r * AROUND + a) * 4; veil[i] = veil[i + 1] = veil[i + 2] = 1 - .97 * smooth((y - .44) / .1); veil[i + 3] = smooth((y - .068) / .05); } });
    ankle.setAttribute('color', new BufferAttribute(veil, 4));
    // The leather of the shaft knows where it lies on the last, like the rest of the boot.
    const shaft = new BufferGeometry(), tube: number[] = [], lay = new Float32Array(SHAFT.length * AROUND * 3), laid = new BufferAttribute(new Float32Array(SHAFT.length * AROUND * 3), 3); laid.setUsage(DynamicDrawUsage);
    SHAFT.forEach(([y], r) => { for (let a = 0; a < AROUND; a++) { const n = (a + 1) % AROUND, p = r * AROUND, w = a / AROUND * Math.PI * 2; lay.set([Math.cos(w) * .027, y, Math.sin(w) * .045], (p + a) * 3); if (r + 1 < SHAFT.length) tube.push(p + a, p + AROUND + a, p + n, p + n, p + AROUND + a, p + AROUND + n); } });
    shaft.setAttribute('position', laid); shaft.setAttribute('normal', new BufferAttribute(new Float32Array(SHAFT.length * AROUND * 3).fill(1), 3)); shaft.setAttribute('lay', new BufferAttribute(lay, 3)); shaft.setIndex(tube);
    const skin = makeFoot(right);
    return {
      tag, right, foot: new Group(), models: new Map<string, Model>(), worn: undefined as Model | undefined, skin: {geometry: skin, rest: (skin.getAttribute('position').array as Float32Array).slice(), toe: NaN} as Bend, sole: new Mesh(), ankle, shaft: new Mesh(shaft),
      straps: [0, 1].map(() => ({strap: new Mesh(band(AROUND, true)), keeper: new Mesh(band(9, false)), buckle: new Mesh()})), loop: new Mesh(band(7, false)), sling: new Mesh(band(31, false)), clasp: new Mesh(), bar: new Mesh(band(25, false)),
    };
  });
  private readonly q = new Quaternion();
  private readonly p = new Vector3();
  private readonly made: Record<Part['of'], MeshStandardMaterial>;
  private readonly band: MeshPhysicalMaterial;
  private readonly leather: (shoe: Shoe) => void;

  constructor() {
    super();
    const nylon = new MeshPhysicalMaterial({color: 0x5d423a, roughness: .62, sheen: .5, sheenColor: new Color(0x2b1d1a), sheenRoughness: .4});
    // Seen edge on, one looks through more of the thread: the stocking darkens towards its outline.
    nylon.onBeforeCompile = shader => { shader.fragmentShader = shader.fragmentShader.replace('#include <lights_fragment_begin>', 'material.diffuseColor *= mix(.5, 1., pow(saturate(dot(normal, normalize(vViewPosition))), .7));\n#include <lights_fragment_begin>'); };
    const fading = nylon.clone(); fading.onBeforeCompile = nylon.onBeforeCompile; fading.vertexColors = fading.transparent = true;
    const glossy = (): MeshPhysicalMaterial => new MeshPhysicalMaterial({clearcoat: 1, clearcoatRoughness: .045, envMapIntensity: 1.25});
    this.made = {
      leather: glossy(), heel: glossy(), lining: new MeshStandardMaterial({color: 0xb98f74, roughness: .7}), sole: new MeshPhysicalMaterial({color: 0x17100f, roughness: .42, clearcoat: .35, clearcoatRoughness: .3}),
      metal: new MeshStandardMaterial({color: 0xf2c56e, metalness: .92, roughness: .27, envMapIntensity: 3.2}), rubber: new MeshStandardMaterial({color: 0x0d0b0b, roughness: .8}), thread: new MeshStandardMaterial({color: 0x5e0a0d, roughness: .75}),
    };
    this.leather = dressShoe(this.made.leather); this.band = glossy(); this.band.side = DoubleSide;
    const add = (to: Group, mesh: Mesh, material: Material): void => { mesh.material = material; mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; to.add(mesh); }, buckle = makeBuckle(), clasp = makeBuckle().scale(.8, .8, .8);
    for (const {foot, skin, sole, ankle, shaft, straps, loop, sling, clasp: small, bar} of this.sides) {
      sole.geometry = skin.geometry; add(foot, sole, nylon); add(this, new Mesh(ankle), fading); add(this, shaft, this.made.leather);
      for (const {strap, keeper, buckle: b} of straps) { add(this, strap, this.band); add(this, keeper, this.band); b.geometry = buckle; add(this, b, this.made.metal); }
      for (const mesh of [loop, sling, bar]) add(this, mesh, this.band); small.geometry = clasp; add(this, small, this.made.metal); this.add(foot);
    }
  }
  /** Makes a shoe that this outfit needs and that is not there yet, one at a time, so that no picture has to wait for two. */
  ready({shoe: {cut, heel = 'slim'}}: Look): void { const side = this.sides.find(s => !s.models.has(`${cut} ${heel}`)); if (side) this.model(side, cut, heel).group.visible = false; }
  /** One shoe of a cut. It is made when it is first worn, or a little before. */
  private model(side: Feet['sides'][number], cut: ShoeCut, heel: Heel): Model {
    const key = `${cut} ${heel}`, old = side.models.get(key); if (old) return old;
    const group = new Group(), bends: Bend[] = [], parts = makePump(side.right, cut, heel);
    // Everything of one material that bends is one mesh, and so is everything that does not.
    for (const of of Object.keys(this.made) as Part['of'][]) for (const soft of [true, false]) {
      const mine = parts.filter(p => p.of === of && p.bends === soft).map(p => p.geometry); if (!mine.length) continue;
      const whole = mergeGeometries(mine), at = whole.getAttribute('position'), mesh = new Mesh(whole, this.made[of]); mesh.castShadow = of !== 'thread'; mesh.receiveShadow = true; mesh.frustumCulled = false; group.add(mesh);
      if (of === 'leather') whole.setAttribute('lay', new BufferAttribute(new Float32Array(at.count * 3).map((_, i) => at.array[i]! / SIZE + (i % 3 === 1 ? last.ankle : 0)), 3));
      if (soft) bends.push({geometry: whole, rest: (at.array as Float32Array).slice(), toe: NaN});
    }
    const made = {group, bends}; side.models.set(key, made); side.foot.add(group); return made;
  }
  /** How far up the legs are drawn. */
  bare(on: boolean): void { for (const {ankle} of this.sides) ankle.setDrawRange(0, ((on ? rings : ankleRings).length - 1) * AROUND * 6); }
  paint({shoe: worn, thread, metal, skirt}: Look): void {
    const {cut, strap, heel = 'slim', heelOf = worn, strapOf = worn} = worn, boot = cut === 'boot';
    this.bare(!!skirt); this.leather(worn); paint(this.made.heel, heelOf); paint(this.band, strapOf); this.made.thread.color.set(thread); this.made.metal.color.set(metal);
    for (const side of this.sides) {
      if (side.worn) side.worn.group.visible = false; side.worn = this.model(side, cut, heel); side.worn.group.visible = true; side.shaft.visible = boot; side.sole.visible = !boot;
      side.straps.forEach((s, n) => { s.strap.visible = s.keeper.visible = s.buckle.visible = !!strap && (n === 0 || strap === 'two'); }); side.loop.visible = !!strap; side.bar.visible = strap === 'bar'; side.sling.visible = side.clasp.visible = cut === 'sling';
    }
  }
  show(walk: Walk, t: number): void {
    const {p, q} = this, v = new Vector3(), low = new Vector3(), up = new Vector3(), out = new Vector3(), way = new Vector3(), basis = new Matrix4();
    for (const {tag, right, foot, worn, skin: under_, ankle, shaft, straps, loop, sling, clasp, bar} of this.sides) {
      read(walk, `foot${tag}`, t, foot.position, foot.quaternion);
      const toe = readExtra(walk, `toe${tag}`, t);
      for (const bend of [under_, ...worn?.bends ?? []]) if (!(Math.abs(bend.toe - toe) < 1e-4)) { bendToe(bend, toe); bend.toe = toe; }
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
      if (shaft.visible) {
        const at = shaft.geometry.getAttribute('position') as BufferAttribute, points = at.array as Float32Array;
        SHAFT.forEach(([y, off, drop, heel], r) => { for (let a = 0; a < AROUND; a++) { const s = Math.sin(a / AROUND * Math.PI * 2); on(a, y - drop * smooth(s), v).addScaledVector(out, (off + heel * smooth(.15 - .95 * s)) * SIZE).toArray(points, (r * AROUND + a) * 3); } }); at.needsUpdate = true; shaft.geometry.computeVertexNormals();
      }
      // A band along a line of heights round the ankle.
      const round = (g: BufferGeometry, i: number, a: number, height: (a: number) => number, off = .0004): void => { on(a, height(a) + .004, up); on(a, height(a) - .004, v); up.sub(v).normalize(); on(a, height(a), v); lay(g, i, v.addScaledVector(out, off), out, up); };
      // Buckle and keeper sit on the outer side. The left foot's outer side is at +x.
      const outer = right < 0 ? 1.5 : AROUND / 2 - 1.5, dir = right < 0 ? 1 : -1, fasten = (mesh: Mesh, a: number, height: (a: number) => number): void => {
        on(a, height(a) + .004, up); on(a, height(a) - .004, v); up.sub(v).normalize(); on(a, height(a), v).addScaledVector(out, .0019); up.addScaledVector(out, -up.dot(out)).normalize(); way.crossVectors(up, out).normalize(); mesh.position.copy(v); mesh.quaternion.setFromRotationMatrix(basis.makeBasis(way, up, out));
      };
      const fresh = (g: BufferGeometry): void => { g.getAttribute('position').needsUpdate = true; g.computeVertexNormals(); }, high = (n: number) => (a: number): number => STRAP.high + n * SECOND + STRAP.fall * Math.sin(a / AROUND * Math.PI * 2);
      straps.forEach(({strap, keeper, buckle}, n) => {
        if (!strap.visible) return; const height = high(n); for (let a = 0; a < AROUND; a++) round(strap.geometry, a, a, height);
        fasten(buckle, outer, height); fasten(keeper, outer + dir * 2.6, height); keeper.position.set(0, 0, 0); keeper.quaternion.identity(); v.addScaledVector(out, -.0003);
        for (let i = 0; i < 9; i++) { const k = i / 4 - 1, end = Math.abs(k) > .95; low.copy(v).addScaledVector(up, k * .0044 * SIZE).addScaledVector(out, end ? -.0022 : .0003); lay(keeper.geometry, i, low, end ? up.clone().multiplyScalar(Math.sign(k)) : out, way.clone().multiplyScalar(-.55)); }
        fresh(strap.geometry); fresh(keeper.geometry);
      });
      if (loop.visible) {
        // The loop comes up out of the seam at the back of the shoe, goes over the strap and ends behind it.
        const back = AROUND * .75, height = high(0), foothold = new Vector3(0, (.1395 - last.ankle) * SIZE, -.0592 * SIZE).applyQuaternion(foot.quaternion).add(foot.position), face = new Vector3(0, 0, -1).applyQuaternion(foot.quaternion);
        on(back, height(back) + .004, up); on(back, height(back) - .004, v); up.sub(v).normalize(); const top = on(back, height(back), new Vector3()).addScaledVector(out, .0034), there = out.clone(), over = up.clone(); way.crossVectors(there, over);
        for (let i = 0; i < 7; i++) {
          const k = Math.min(1, i / 4), bow = i > 4 ? (i - 4) * .0024 : 0; v.copy(foothold).lerp(top, k).addScaledVector(over, bow + (k === 1 ? .0012 : 0)).addScaledVector(there, -.55 * bow); low.copy(face).lerp(there, k).normalize(); lay(loop.geometry, i, v, low, way);
        }
        fresh(loop.geometry);
      }
      if (sling.visible) {
        // From the edge of the shoe on one side it rises behind the heel, above its roundest place, and comes down again on the other.
        const height = (a: number): number => .052 + .08 * smooth((.25 - Math.sin(a / AROUND * Math.PI * 2)) / 1.25); for (let i = 0; i < 31; i++) round(sling.geometry, i, mix(AROUND * .5, AROUND, i / 30), height, .0004 - .0045 * smooth(1 - Math.min(i, 30 - i) / 3));
        fresh(sling.geometry); fasten(clasp, right < 0 ? AROUND * .936 : AROUND * .564, height);
      }
      if (bar.visible) {
        const count = 25, across = new Vector3(1, 0, 0).applyQuaternion(foot.quaternion), line = Array.from({length: count}, (_, i) => {
          const k = i / (count - 1) * (BAR.length - 1), n = Math.min(BAR.length - 2, Math.floor(k)), y = mix(BAR[n]![0], BAR[n + 1]![0], k - n), z = mix(BAR[n]![1], BAR[n + 1]![1], k - n), carried = smooth((y - .085) / .035);
          const p = fold(new Vector3(0, (y + .0012 - last.ankle) * SIZE, z * SIZE), toe).applyQuaternion(foot.quaternion).add(foot.position); return carried ? p.lerp(on(AROUND / 4, y, v).addScaledVector(out, .0012), carried) : p;
        });
        line.forEach((p, i) => { way.copy(line[Math.min(count - 1, i + 1)]!).sub(line[Math.max(0, i - 1)]!).normalize(); low.crossVectors(across, way).negate(); if (low.dot(up.set(0, .4, 1).applyQuaternion(foot.quaternion)) < 0) low.negate(); lay(bar.geometry, i, p, low.normalize(), across); }); fresh(bar.geometry);
      }
    }
  }
}
