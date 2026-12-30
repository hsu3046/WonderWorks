// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// A jointed studio mannequin. It has no face and no clothes to hide behind, so the walk has to hold up alone.
import {
  BufferAttribute, BufferGeometry, CapsuleGeometry, Group, Mesh, MeshPhysicalMaterial, Quaternion, SphereGeometry, Vector3, type Material,
} from 'three';
import {build, JOINTS, read, readExtra, type Joint, type Walk} from './gait.ts';
import {shoe} from './shoe.ts';
import {clamp, keyed, mix, smooth} from './signal.ts';

/** A ring of a lofted form: height, half width, half depth, then its centre and how square it is. */
type Ring = readonly [y: number, rx: number, rz: number, cz?: number, square?: number];

/** Skin a stack of rings. The rings are joined by curves, so few of them describe a form. */
function loft(rings: readonly Ring[], around = 40, between = 7): BufferGeometry {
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

const forms: Partial<Record<Joint, readonly Ring[]>> = {
  pelvis: [[-.108, .0, .0, -.012], [-.1, .06, .045, -.012], [-.07, .124, .084, -.016], [-.02, .158, .104, -.016], [.03, .152, .099, -.01], [.075, .128, .084, -.003], [.1, .112, .074, 0], [.112, .09, .058, 0], [.114, 0, 0]],
  waist: [[-.05, 0, 0], [-.045, .06, .04], [-.02, .098, .067], [.02, .1, .068, .002], [.055, .1, .068, .003], [.085, .07, .046], [.092, 0, 0]],
  chest: [[-.058, 0, 0], [-.055, .085, .058, .004], [-.035, .108, .078, .006], [.02, .124, .094, .012, 2.2], [.085, .137, .1, .012, 2.3], [.14, .147, .092, .004, 2.4], [.182, .146, .074, -.006, 2.4], [.206, .118, .058, -.012, 2.2], [.226, .07, .047, -.014], [.24, .05, .042, -.013], [.246, 0, 0, -.013]],
  neck: [[-.028, 0, 0], [-.024, .046, .044], [0, .043, .043], [.05, .038, .04], [.1, .039, .043, .004], [.118, .0, .0, .004]],
  head: [[-.036, 0, 0, .05], [-.033, .018, .016, .051], [-.018, .04, .042, .036], [.014, .056, .072, .017], [.06, .068, .087, .005], [.108, .073, .093, -.002], [.15, .066, .085, -.006], [.182, .044, .058, -.008], [.196, .018, .024, -.008], [.199, 0, 0, -.008]],
  upperArmL: [[-.262, 0, 0], [-.258, .026, .026], [-.22, .031, .032], [-.13, .036, .039], [-.06, .04, .042], [-.034, .036, .038], [-.026, 0, 0]],
  forearmL: [[-.226, 0, 0], [-.222, .018, .015], [-.18, .021, .018], [-.1, .03, .028], [-.045, .034, .033], [-.02, .029, .029], [-.012, 0, 0]],
  thighL: [[-.392, 0, 0], [-.388, .042, .043], [-.34, .047, .049, .002], [-.22, .06, .065, .004], [-.1, .073, .077, .002], [-.03, .07, .074, 0], [.0, .05, .055], [.006, 0, 0]],
  shinL: [[-.37, 0, 0, -.003], [-.367, .02, .023, -.003], [-.352, .0235, .0265, -.003], [-.3, .0265, .031, -.005], [-.2, .041, .046, -.011], [-.11, .046, .051, -.014], [-.05, .042, .043, -.006], [-.022, .036, .037, 0], [-.012, 0, 0]],
};
const balls: readonly (readonly [Joint, number, number, number])[] = [
  ['upperArmL', .04, .002, 0], ['forearmL', .031, 0, 0], ['handL', .0195, 0, 0], ['shinL', .044, 0, .002], ['footL', .029, 0, 0],
];

/** Half width of the shoe and the line of its instep, from heel to toe. */
const across = (z: number, right: number): [number, number] => {
  const k = clamp((z - shoe.heelBack - .002) / (shoe.toe - shoe.heelBack), 0, 1);
  const wide = .0275 * Math.sin(Math.PI * Math.min(1, .2 + k * .55)) ** .7 + .0085 * smooth((k - .35) / .3);
  const point = Math.sqrt(clamp((1 - k) / .3, 0, 1));
  return [wide * (.12 + .88 * point), right * (.004 * smooth((k - .4) / .4) - .006 * smooth((k - .75) / .25))];
};
/** The sole rises from the ball of the foot to the seat above the heel. */
const under = (z: number): number => {
  const k = clamp((shoe.ball - .012 - z) / (shoe.ball - .012 - shoe.heelBack), 0, 1);
  return z > shoe.ball ? shoe.spring * smooth((z - shoe.ball) / (shoe.toe - shoe.ball)) : .094 * (k * k * (1.9 - .9 * k));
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
    const k = r / rows, z = mix(shoe.heelBack - (isFoot ? -.0045 : .003), shoe.toe - (isFoot ? .006 : 0), k), [wide, shift] = across(z, right), floor = under(z);
    const top = (isFoot ? instep(z) : topline(z)) - floor - .004;
    for (let a = 0; a < around; a++) {
      const angle = a / around * Math.PI * 2, c = Math.cos(angle), s = Math.sin(angle);
      // The foot narrows towards the ankle, the shoe stands up straight around it.
      const slim = isFoot ? (s > 0 ? 1 - .3 * s : 1) : 1, inset = isFoot ? .0022 : 0;
      const w = Math.max(.001, wide - inset) * Math.abs(c) ** (s > 0 ? (isFoot ? .8 : .5) : .35) * Math.sign(c) * slim;
      list.push(w + shift, floor + .004 + (s > 0 ? s ** (isFoot ? .95 : .8) * top : s * (isFoot ? .001 : .004)) - shoe.ankle, z);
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
  const middle = (shoe.heelBack + shoe.heelFront) / 2, seat = under(shoe.heelBack + .012);
  const heel = loft([[0, 0, 0, middle], [0, .0052, .0051, middle, 2.4], [.012, .005, .005, middle], [.05, .0062, .0068, middle + .002], [.075, .012, .013, middle + .008], [seat + .004, .021, .021, middle + .018], [seat + .006, 0, 0, middle + .018]], 24, 5);
  heel.translate(0, -shoe.ankle, 0);
  return {upper: surface(points), heel, foot: surface(skin)};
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

export interface Look {body: Material; joint: Material; shoe: Material}
export const looks = (): {tuned: Look; early: Look} => {
  const lacquer = (color: number): Material => new MeshPhysicalMaterial({color, roughness: .32, clearcoat: 1, clearcoatRoughness: .08});
  return {
    tuned: {body: new MeshPhysicalMaterial({color: 0xe9e4da, roughness: .55, clearcoat: .25, clearcoatRoughness: .5}), joint: new MeshPhysicalMaterial({color: 0x47505c, roughness: .42, metalness: .35}), shoe: lacquer(0xc8201e)},
    early: {body: new MeshPhysicalMaterial({color: 0xaeb4bb, roughness: .7}), joint: new MeshPhysicalMaterial({color: 0x59616b, roughness: .6}), shoe: lacquer(0x39424d)},
  };
};

export class Figure extends Group {
  readonly parts = new Map<Joint, Group>();
  private readonly shoes: [Bend[], Bend[]] = [[], []];
  private readonly fingers: [Mesh[][], Mesh[][]] = [[], []];

  constructor(look: Look) {
    super();
    const add = (joint: Joint, geometry: BufferGeometry, material: Material): Mesh => {
      const mesh = new Mesh(geometry, material); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
      this.parts.get(joint)!.add(mesh); return mesh;
    };
    for (const name of JOINTS) { const part = new Group(); part.name = name; this.parts.set(name, part); this.add(part); }
    for (const [name, rings] of Object.entries(forms) as [Joint, readonly Ring[]][]) {
      const geometry = loft(rings);
      add(name, geometry, name === 'waist' ? look.joint : look.body);
      if (name.endsWith('L')) add(name.replace(/L$/, 'R') as Joint, geometry, look.body);
    }
    for (const [name, r, y, z] of balls) for (const tag of ['L', 'R']) {
      const mesh = add(name.replace(/L$/, tag) as Joint, new SphereGeometry(r, 32, 20), look.joint); mesh.position.set(0, y, z);
    }
    for (const side of [0, 1] as const) {
      const tag = side ? 'R' : 'L', o = side ? -1 : 1, hand = `hand${tag}` as Joint, foot = `foot${tag}` as Joint;
      // The palm faces the thigh. Fingers hang from its lower edge, the thumb from the front.
      const palm = loft([[-.092, 0, 0], [-.089, .009, .031], [-.07, .0125, .038], [-.035, .0135, .034], [-.01, .013, .021], [.002, .009, .013], [.004, 0, 0]], 28, 5);
      add(hand, palm, look.body);
      const layout = [[.028, .04, .036, .0082, 0], [.0095, .045, .04, .0086, 0], [-.0095, .042, .037, .0082, 0], [-.027, .032, .03, .0072, 0], [.034, .03, .028, .0088, 1]] as const;
      for (const [z, a, b, r, thumb] of layout) {
        const chain: Mesh[] = [];
        let parent: Group | Mesh = this.parts.get(hand)!;
        for (const [n, length] of [a, b].entries()) {
          const geometry = new CapsuleGeometry(r * (n ? .88 : 1), length, 6, 14); geometry.translate(0, -length / 2, 0);
          const mesh: Mesh = new Mesh(geometry, look.body); mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false;
          if (n) mesh.position.y = -a; else mesh.position.set(thumb ? -o * .008 : 0, thumb ? -.03 : -.088, z);
          parent.add(mesh); parent = mesh; chain.push(mesh);
        }
        this.fingers[side].push(chain);
      }
      const {upper, heel, foot: skin} = makeShoe(-o);
      add(foot, heel, look.shoe);
      for (const [geometry, material] of [[upper, look.shoe], [skin, look.body]] as const) {
        add(foot, geometry, material);
        this.shoes[side].push({geometry, rest: (geometry.getAttribute('position').array as Float32Array).slice(), toe: NaN});
      }
    }
  }

  show(walk: Walk, t: number): void {
    for (const [name, part] of this.parts) read(walk, name, t, part.position, part.quaternion);
    for (const side of [0, 1] as const) {
      const toe = readExtra(walk, side ? 'toeR' : 'toeL', t), curl = readExtra(walk, side ? 'curlR' : 'curlL', t), o = side ? -1 : 1;
      for (const bend of this.shoes[side]) if (Math.abs(bend.toe - toe) > 1e-4 || Number.isNaN(bend.toe)) { bendToe(bend, toe); bend.toe = toe; }
      // Fingers close towards the palm, which looks inwards. The little finger is always a bit ahead.
      this.fingers[side].forEach((chain, i) => {
        const thumb = i === 4, base = thumb ? .16 : .13 + i * .055;
        chain[0]!.rotation.set(thumb ? -.42 : (1.5 - i) * -.035, 0, -o * base * curl);
        chain[1]!.rotation.set(thumb ? .18 : 0, 0, -o * (thumb ? .16 : .26 + i * .05) * curl);
      });
    }
  }
}

/** Joints joined into a stick figure, for the overlay. */
export const BONES: readonly (readonly [Joint, Joint])[] = [
  ['pelvis', 'waist'], ['waist', 'chest'], ['chest', 'neck'], ['neck', 'head'],
  ...(['L', 'R'] as const).flatMap(s => [['chest', `upperArm${s}`], [`upperArm${s}`, `forearm${s}`], [`forearm${s}`, `hand${s}`],
    ['pelvis', `thigh${s}`], [`thigh${s}`, `shin${s}`], [`shin${s}`, `foot${s}`]] as [Joint, Joint][]),
];
const spare = new Quaternion();
export function jointAt(walk: Walk, name: Joint, t: number, to: Vector3): Vector3 { read(walk, name, t, to, spare); return to; }
export const crown = build.head + .2;
