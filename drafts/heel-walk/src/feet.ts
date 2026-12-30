// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The shoes and what shows of the feet. Built in code from the same measurements that the solver plants on the floor.
import {BufferAttribute, BufferGeometry, Color, DynamicDrawUsage, Group, Mesh, MeshPhysicalMaterial, Quaternion, Vector3, type Material} from 'three';
import {read, readExtra, type Walk} from './gait.ts';
import {last, shoe, SIZE} from './shoe.ts';
import {clamp, keyed, mix, smooth} from './signal.ts';

/** A ring of a lofted form: height, half width, half depth, then its centre and how square it is. */
export type Ring = readonly [y: number, rx: number, rz: number, cz?: number, square?: number];

/** Skin a stack of rings. The rings are joined by curves, so few of them describe a form. */
export function loft(rings: readonly Ring[], around = 40, between = 7): BufferGeometry {
  const pick = (i: number, k: number): number => rings[clamp(i, 0, rings.length - 1)]![k] ?? (k === 4 ? 2 : 0);
  const curve = (i: number, u: number, k: number): number => {
    const [a, b, c, d] = [pick(i - 1, k), pick(i, k), pick(i + 1, k), pick(i + 2, k)] as const;
    return b + .5 * u * (c - a + u * (2 * a - 5 * b + 4 * c - d + u * (3 * (b - c) + d - a)));
  };
  const points: number[] = [], index: number[] = [], rows = (rings.length - 1) * between;
  for (let r = 0; r <= rows; r++) {
    const i = Math.min(rings.length - 2, Math.floor(r / between)), u = r / between - i;
    const [y, rx, rz, cz, square] = [0, 1, 2, 3, 4].map(k => curve(i, u, k)) as [number, number, number, number, number];
    for (let a = 0; a < around; a++) {
      const angle = a / around * Math.PI * 2, c = Math.cos(angle), s = Math.sin(angle);
      const fit = (Math.abs(c) ** square + Math.abs(s) ** square) ** (-1 / square);
      points.push(Math.max(.0005, rx) * c * fit, y, cz + Math.max(.0005, rz) * s * fit);
      if (r < rows) {
        const next = (a + 1) % around, p = r * around;
        index.push(p + a, p + around + a, p + next, p + next, p + around + a, p + around + next);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(points), 3));
  geometry.setIndex(index); geometry.computeVertexNormals();
  return geometry;
}

/** Half width of the shoe and the line of its instep, from heel to toe. */
const across = (z: number, right: number): [number, number] => {
  const k = clamp((z - last.heelBack - .002) / (last.toe - last.heelBack), 0, 1);
  const wide = .0275 * Math.sin(Math.PI * Math.min(1, .2 + k * .55)) ** .7 + .0085 * smooth((k - .35) / .3);
  const point = Math.sqrt(clamp((1 - k) / .3, 0, 1));
  return [wide * (.12 + .88 * point), right * (.004 * smooth((k - .4) / .4) - .006 * smooth((k - .75) / .25))];
};
/** The sole rises from the ball of the foot to the seat above the heel. */
const under = (z: number): number => {
  const k = clamp((last.ball - .012 - z) / (last.ball - .012 - last.heelBack), 0, 1);
  return z > last.ball ? last.spring * smooth((z - last.ball) / (last.toe - last.ball)) : .094 * (k * k * (1.9 - .9 * k));
};

/** Top of the foot above the floor, from behind the heel over the ankle to the toes. */
const instep = keyed([[-.052, .098], [-.042, .13], [-.024, .152], [.012, .152], [.034, .118], [.06, .073], [.082, .043], [.105, .03], [.135, .021], [.156, .014]]);
/** The edge of the shoe's opening: a cup behind the heel, low sides, and a short cover over the toes. */
const topline = keyed([[-.06, .142], [-.05, .14], [-.03, .114], [0, .083], [.03, .053], [.056, .031], [.074, .0325], [.09, .0345], [.112, .031], [.14, .022], [.158, .013]]);

interface Bend {geometry: BufferGeometry; rest: Float32Array; toe: number}
/** The shoe, drawn once flat. `bendToe` folds the front of it at the ball. */
function makeShoe(right: number): {upper: BufferGeometry; heel: BufferGeometry; foot: BufferGeometry} {
  const rows = 52, around = 36, points: number[] = [], index: number[] = [], skin: number[] = [];
  for (const [list, isFoot] of [[points, false], [skin, true]] as const) for (let r = 0; r <= rows; r++) {
    const k = r / rows, z = mix(last.heelBack - (isFoot ? -.0045 : .003), last.toe - (isFoot ? .006 : 0), k), [wide, shift] = across(z, right), floor = under(z);
    const top = (isFoot ? instep(z) : topline(z)) - floor - .004;
    for (let a = 0; a < around; a++) {
      const angle = a / around * Math.PI * 2, c = Math.cos(angle), s = Math.sin(angle);
      // The foot narrows towards the ankle, the shoe stands up straight around it.
      const slim = isFoot ? (s > 0 ? 1 - .3 * s : 1) : 1, inset = isFoot ? .0022 : 0;
      const w = Math.max(.001, wide - inset) * Math.abs(c) ** (s > 0 ? (isFoot ? .8 : .5) : .35) * Math.sign(c) * slim;
      list.push(w + shift, floor + .004 + (s > 0 ? s ** (isFoot ? .95 : .8) * top : s * (isFoot ? .001 : .004)) - last.ankle, z);
      if (!isFoot && r < rows) { const n = (a + 1) % around, p = r * around; index.push(p + a, p + n, p + around + a, p + n, p + around + n, p + around + a); }
    }
  }
  const surface = (list: number[]): BufferGeometry => {
    const g = new BufferGeometry(), ends = [...list], faces = [...index];
    for (const [row, flip] of [[0, false], [rows, true]] as const) { // Close both ends.
      const centre = [0, 1, 2].map(k => { let sum = 0; for (let a = 0; a < around; a++) sum += list[(row * around + a) * 3 + k]!; return sum / around; });
      const tip = ends.length / 3; ends.push(...centre);
      for (let a = 0; a < around; a++) { const p = row * around + a, n = row * around + (a + 1) % around; faces.push(tip, flip ? p : n, flip ? n : p); }
    }
    g.setAttribute('position', new BufferAttribute(new Float32Array(ends), 3)); g.setIndex(faces); g.computeVertexNormals();
    return g;
  };
  const middle = (last.heelBack + last.heelFront) / 2, seat = under(last.heelBack + .012);
  const heel = loft([[0, 0, 0, middle], [0, .0052, .0051, middle, 2.4], [.012, .005, .005, middle], [.05, .0062, .0068, middle + .002], [.075, .012, .013, middle + .008], [seat + .004, .021, .021, middle + .018], [seat + .006, 0, 0, middle + .018]], 24, 5);
  heel.translate(0, -last.ankle, 0);
  const worn = {upper: surface(points), heel, foot: surface(skin)};
  for (const geometry of Object.values(worn)) geometry.scale(SIZE, SIZE, SIZE);
  return worn;
}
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
  [.058, .021, .046, .018, .5], [.07, .0225, .0475, .0125, .46], [.084, .024, .0475, .0065, .4], [.1, .0252, .0455, .0015, .32], [.115, .0265, .0435, -.0015, .24], [.13, .0277, .0415, -.0036, .17], [.146, .0287, .039, -.005, .11],
  [.165, .029, .0365, -.0056, .07], [.19, .0295, .035, -.006, .05], [.22, .031, .0365, -.0075, .04], [.255, .0335, .04, -.01, .03], [.29, .037, .044, -.013, .02],
];
const AROUND = 32;

export class Feet extends Group {
  private readonly sides = (['L', 'R'] as const).map((tag, side) => {
    const right = side ? 1 : -1, foot = new Group(), {upper, heel, foot: skin} = makeShoe(right);
    const bends = [upper, skin].map(geometry => ({geometry, rest: (geometry.getAttribute('position').array as Float32Array).slice(), toe: NaN}));
    const points = new Float32Array(ankleRings.length * AROUND * 3), index: number[] = [];
    for (let r = 0; r + 1 < ankleRings.length; r++) for (let a = 0; a < AROUND; a++) { const n = (a + 1) % AROUND, p = r * AROUND; index.push(p + a, p + AROUND + a, p + n, p + n, p + AROUND + a, p + AROUND + n); }
    const geometry = new BufferGeometry(), position = new BufferAttribute(points, 3); position.setUsage(DynamicDrawUsage);
    geometry.setAttribute('position', position); geometry.setIndex(index);
    // The lower end fades into the skin of the foot, so that no edge shows on the instep.
    const veil = new Float32Array(ankleRings.length * AROUND * 4).fill(1);
    ankleRings.forEach(([y], r) => { for (let a = 0; a < AROUND; a++) veil[(r * AROUND + a) * 4 + 3] = smooth((y - .068) / .05); });
    geometry.setAttribute('color', new BufferAttribute(veil, 4));
    return {tag, foot, bends, heel, ankle: geometry};
  });
  private readonly q = new Quaternion();
  private readonly p = new Vector3();

  constructor() {
    super();
    const lacquer = new MeshPhysicalMaterial({color: 0xb5171a, roughness: .3, clearcoat: 1, clearcoatRoughness: .07});
    const nylon = new MeshPhysicalMaterial({color: 0x5d423a, roughness: .62, sheen: .5, sheenColor: new Color(0x2b1d1a), sheenRoughness: .4});
    // Seen edge on, one looks through more of the thread: the stocking darkens towards its outline.
    nylon.onBeforeCompile = shader => { shader.fragmentShader = shader.fragmentShader.replace('#include <lights_fragment_begin>', 'material.diffuseColor *= mix(.5, 1., pow(saturate(dot(normal, normalize(vViewPosition))), .7));\n#include <lights_fragment_begin>'); };
    const fading = nylon.clone(); fading.onBeforeCompile = nylon.onBeforeCompile; fading.vertexColors = fading.transparent = true;
    const add = (to: Group, geometry: BufferGeometry, material: Material): void => { const m = new Mesh(geometry, material); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; to.add(m); };
    for (const {foot, bends: [upper, skin], heel, ankle} of this.sides) {
      add(foot, heel, lacquer); add(foot, upper!.geometry, lacquer); add(foot, skin!.geometry, nylon); add(this, ankle, fading); this.add(foot);
    }
  }
  show(walk: Walk, t: number): void {
    const {p, q} = this;
    for (const {tag, foot, bends, ankle} of this.sides) {
      read(walk, `foot${tag}`, t, foot.position, foot.quaternion);
      const toe = readExtra(walk, `toe${tag}`, t);
      for (const bend of bends) if (!(Math.abs(bend.toe - toe) < 1e-4)) { bendToe(bend, toe); bend.toe = toe; }
      // The skin over the ankle joint turns with the foot below it and with the shin above it.
      read(walk, `shin${tag}`, t, p, q);
      const position = ankle.getAttribute('position') as BufferAttribute, out = position.array as Float32Array, v = new Vector3(), low = new Vector3();
      ankleRings.forEach(([y, rx, rz, cz, slim], r) => {
        const share = smooth((y - .1) / .1);
        for (let a = 0; a < AROUND; a++) {
          const angle = a / AROUND * Math.PI * 2, s = Math.sin(angle), x = Math.cos(angle) * rx * SIZE * (s > 0 ? 1 - slim * s * s : 1), deep = cz + s * rz, z = deep * SIZE;
          // Inside the shoe the skin never comes out through the sole.
          const high = (Math.max(y, under(deep) + .016) - last.ankle) * SIZE;
          low.set(x, high, z).applyQuaternion(foot.quaternion); v.set(x, high, z).applyQuaternion(q);
          v.lerp(low, 1 - share).add(foot.position).toArray(out, (r * AROUND + a) * 3);
        }
      });
      position.needsUpdate = true; ankle.computeVertexNormals();
    }
  }
}
