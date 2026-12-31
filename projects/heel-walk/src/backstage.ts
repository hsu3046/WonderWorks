// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Behind the gate: a passage across the runway with rails of clothes, mirrors, cases and the bare timber at the back of the wall.
// Its lamps never move, so what they do to every surface is worked out once and kept in the colours of the points.
import {
  BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, Color, CylinderGeometry, Group, LatheGeometry, Mesh, MeshBasicMaterial, MeshStandardMaterial,
  PlaneGeometry, Quaternion, SphereGeometry, SRGBColorSpace, TorusGeometry, Vector2, Vector3, type Material,
} from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {BEGIN} from './show.ts';
import {clamp, mix, smooth} from './signal.ts';

/** The back wall, how far the passage goes to either side, and how high it is. */
export const DEEP = -9.1, SIDE = 8.4, HIGH = 3.5;
/** The opening of the gate: half its width, its height, and how far its frame reaches back. */
export const OPEN = .82, GATE = 2.7, REACH = .6;
/** The bright wall behind the gate, against which she is first seen. Half its width and its height. */
export const PANEL = {half: 1.9, high: HIGH};

const wild = (n: number): number => { const s = Math.sin(n * 91.7) * 43758.5453; return s - Math.floor(s); };
/** Lamps: where, how bright and what colour. */
const cool = new Color(.94, .97, 1), warm = new Color(1, .74, .5), glowing = new Color(1, .84, .68);
const TUBES = [-7.1, -5.1, -3.1, 3.1, 5.1, 7.1].map(x => new Vector3(x, 3.12, -7.7));
const MIRRORS = [3.35, 4.75, 6.15], TABLE = -8.72;
const lamps: {p: Vector3; c: Color}[] = [
  ...TUBES.flatMap(t => [-.45, .45].map(d => ({p: new Vector3(t.x + d, t.y - .06, t.z), c: cool.clone().multiplyScalar(1.05)}))),
  ...MIRRORS.flatMap(x => [1.15, 1.85].map(y => ({p: new Vector3(x, y, TABLE + .34), c: warm.clone().multiplyScalar(.2)}))),
  ...[-1.2, 0, 1.2].flatMap(x => [.7, 1.9].map(y => ({p: new Vector3(x, y, DEEP + .25), c: glowing.clone().multiplyScalar(.5)}))),
];
/** What all the lamps together do to a point that looks along `n`. Near the floor and in corners less light arrives. */
function lit(p: Vector3, n: Vector3, to: Color): Color {
  to.setRGB(.06, .061, .066); const way = new Vector3();
  for (const {p: at, c} of lamps) { way.copy(at).sub(p); const far = way.lengthSq(), k = Math.max(0, n.dot(way) / Math.sqrt(far) * .85 + .15) / (.3 + far); to.r += c.r * k; to.g += c.g * k; to.b += c.b * k; }
  return to.multiplyScalar(mix(.5, 1, smooth(p.y / .5)) * mix(.6, 1, smooth((p.z - DEEP) / .5)));
}

export class Backstage extends Group {
  /** The back of the front wall, which is in the way of a camera that looks in from the runway, and all that stands along the back wall, which is in the way of one behind it. */
  private readonly flats: Mesh;
  private readonly rear = new Group();

  constructor() {
    super(); this.add(this.rear);
    const parts: BufferGeometry[] = [], wood: BufferGeometry[] = [], back: BufferGeometry[] = [], light = new Color(), p = new Vector3(), n = new Vector3();
    const paint = (g: BufferGeometry, colour: number | ((p: Vector3) => Color), list = parts): void => {
      const flat = g.index ? g.toNonIndexed() : g; for (const name of Object.keys(flat.attributes)) if (name !== 'position' && name !== 'normal') flat.deleteAttribute(name);
      const at = flat.getAttribute('position'), face = flat.getAttribute('normal'), out = new Float32Array(at.count * 3), own = typeof colour === 'number' ? new Color(colour) : undefined;
      for (let i = 0; i < at.count; i++) { p.fromBufferAttribute(at, i); n.fromBufferAttribute(face, i); lit(p, n, light).multiply(own ?? (colour as (p: Vector3) => Color)(p)).toArray(out, i * 3); }
      flat.setAttribute('color', new BufferAttribute(out, 3)); flat.computeBoundingBox(); (list === parts && flat.boundingBox!.max.z < -7.7 ? back : list).push(flat);
    };
    const box = (w: number, h: number, d: number, x: number, y: number, z: number, colour: number, list = parts, turn = 0): void => { const g = new BoxGeometry(w, h, d, Math.ceil(w / .5), Math.ceil(h / .5), Math.ceil(d / .5)); g.rotateY(turn); g.translate(x, y, z); paint(g, colour, list); };
    const rod = (a: Vector3, b: Vector3, r: number): void => {
      const way = b.clone().sub(a), g = new CylinderGeometry(r, r, way.length(), 8, 1); g.applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), way.clone().normalize())); g.translate(...a.clone().addScaledVector(way, .5).toArray()); paint(g, 0xb9bcc2);
    };
    const V = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z);

    // The back wall beside the bright panel, and black curtains at both ends.
    const wallWide = SIDE - PANEL.half;
    for (const s of [-1, 1]) {
      const wall = new PlaneGeometry(wallWide, HIGH, 26, 14); wall.translate(s * (PANEL.half + wallWide / 2), HIGH / 2, DEEP); paint(wall, 0x6d6a68);
      const end = new PlaneGeometry(BEGIN - DEEP, HIGH, 60, 8), at = end.getAttribute('position'); for (let i = 0; i < at.count; i++) at.setZ(i, .05 * Math.sin(at.getX(i) * 21) + .02 * Math.sin(at.getX(i) * 47));
      end.computeVertexNormals(); end.rotateY(-s * Math.PI / 2); end.translate(s * SIDE, HIGH / 2, (BEGIN + DEEP) / 2); paint(end, 0x34323a);
      box(wallWide, .12, .02, s * (PANEL.half + wallWide / 2), .06, DEEP + .01, 0x1a1918);
    }

    // The back of the front wall: plywood, studs, rails and a few braces, as such walls are built.
    const flat = (x0: number, x1: number, y0: number, y1: number): void => { const g = new PlaneGeometry(x1 - x0, y1 - y0, Math.ceil((x1 - x0) / .4), Math.ceil((y1 - y0) / .4)); g.rotateY(Math.PI); g.translate((x0 + x1) / 2, (y0 + y1) / 2, BEGIN - .012); paint(g, q => new Color(0x8f6d47).multiplyScalar(.82 + .18 * wild(Math.floor(q.x / 1.22) * 3.1 + 5)), wood); };
    for (const s of [-1, 1]) {
      const [a, b] = s < 0 ? [-SIDE, -OPEN - .08] : [OPEN + .08, SIDE]; flat(a, b, 0, HIGH);
      for (const y of [.05, 1.5, HIGH - .05]) box(b - a, .09, .06, (a + b) / 2, y, BEGIN - .045, 0xa9814f, wood);
      for (let k = 0; k <= 12; k++) { const x = s * (OPEN + .13 + k * .61); if (Math.abs(x) < SIDE) box(.045, HIGH, .075, x, HIGH / 2, BEGIN - .05, 0xb18a58, wood); }
      for (const x of [2.3, 4.74, 7.2]) { const g = new BoxGeometry(.045, 2.5, .06, 1, 5, 1); g.rotateX(-.46); g.translate(s * x, 1.12, BEGIN - .62); paint(g, 0x9c7747, wood); box(.05, .05, 1.2, s * x, .03, BEGIN - .62, 0x9c7747, wood); box(.22, .1, .3, s * x, .1, BEGIN - 1.1, 0x26262a, wood); }
      // The frame of the gate, seen from behind.
      box(.07, GATE + .1, REACH, s * (OPEN + .045), (GATE + .1) / 2, BEGIN - REACH / 2, 0x8f6d47, wood);
    }
    flat(-OPEN - .08, OPEN + .08, GATE, HIGH); box(OPEN * 2 + .16, .07, REACH, 0, GATE + .045, BEGIN - REACH / 2, 0x8f6d47, wood);

    // Rails with clothes.
    const cloths = [0x1d1c20, 0x9a7a55, 0xcfc6b6, 0x5e1b1f, 0x3b3f49, 0x6f6a63, 0x26342f, 0xb7a894, 0x17171a, 0x7a5a48];
    const garment = (x: number, z: number, i: number, turn: number): void => {
      const across = 36, down = 12, long = .8 + .42 * wild(i * 3.7), top = 1.6, wide = .2 + .035 * wild(i + 7), at: number[] = [], index: number[] = [], sleeves = wild(i + 21) > .35;
      for (let r = 0; r <= down; r++) for (let a = 0; a <= across; a++) {
        const v = r / down, w = a / across * Math.PI * 2, open = v < .1 ? mix(.3, 1, Math.sqrt(v / .1)) : 1, folds = 1 + .3 * v * Math.sin(w * 6 + i) * (.6 + .4 * Math.sin(w * 2 + i * 2));
        at.push(Math.cos(w) * wide * open * (.96 + .16 * v), top - v * long + (1 - open) * .045, Math.sin(w) * (.045 + .035 * v) * folds * (.5 + .5 * open));
      }
      for (let r = 0; r < down; r++) for (let a = 0; a < across; a++) { const q = r * (across + 1) + a; index.push(q, q + 1, q + across + 1, q + 1, q + across + 2, q + across + 1); }
      const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(at), 3)); g.setIndex(index); g.computeVertexNormals();
      const all = [g.toNonIndexed()];
      if (sleeves) for (const s of [-1, 1]) { const arm = new CylinderGeometry(.052, .042, .56, 10, 4); arm.scale(1, 1, .7); arm.rotateZ(s * .16); arm.translate(s * (wide + .035), top - .36, 0); const bare = arm.toNonIndexed(); bare.deleteAttribute('uv'); all.push(bare); }
      const whole = mergeGeometries(all); whole.rotateY(turn); whole.translate(x, 0, z); paint(whole, cloths[Math.floor(wild(i * 1.9 + 2) * cloths.length)]!);
      // Its hook over the rail.
      const hook = new TorusGeometry(.022, .003, 5, 10, Math.PI * 1.3); hook.rotateY(turn + Math.PI / 2); hook.translate(x, 1.65, z); paint(hook, 0xb9bcc2);
    };
    const rail = (x: number, z: number, wide: number, seed: number): void => {
      for (const s of [-1, 1]) { rod(V(x + s * wide / 2, .09, z), V(x + s * wide / 2, 1.67, z), .014); rod(V(x + s * wide / 2, .09, z - .24), V(x + s * wide / 2, .09, z + .24), .014); for (const d of [-.24, .24]) { const g = new SphereGeometry(.035, 8, 6); g.translate(x + s * wide / 2, .036, z + d); paint(g, 0x1a1a1c); } }
      rod(V(x - wide / 2, 1.67, z), V(x + wide / 2, 1.67, z), .014); rod(V(x - wide / 2, .13, z), V(x + wide / 2, .13, z), .01);
      const many = Math.floor((wide - .2) / .105); for (let k = 0; k < many; k++) if (wild(seed + k * 1.3) > .1) garment(x - wide / 2 + .13 + k * .105 + .02 * wild(seed + k), z, seed + k, Math.PI / 2 + (wild(seed + k + 40) - .5) * .5);
    };
    rail(-4.45, -8.62, 2.1, 3); rail(-6.85, -8.6, 2, 61); rail(-5.6, -5.5, 1.9, 117); rail(5.9, -5.2, 2, 171);
    // Shoes in a row under the rail nearest to the gate.
    for (let k = 0; k < 9; k++) for (const d of [-.035, .035]) { const g = new SphereGeometry(.05, 8, 6); g.scale(.62, .6, 1.9); g.rotateX(.32); g.translate(-5.35 + k * .22 + d * 1.3, .06, -8.18); paint(g, [0x141416, 0x7c1d1c, 0xb9a78f][k % 3]!); }

    // Mirrors with bulbs round them, on tables.
    const bulbs: BufferGeometry[] = [], glass: BufferGeometry[] = [];
    for (const x of MIRRORS) {
      box(1.28, .045, .52, x, .78, TABLE, 0x3a3836); for (const s of [-1, 1]) for (const d of [-.22, .22]) rod(V(x + s * .6, 0, TABLE + d), V(x + s * .6, .76, TABLE + d), .013);
      box(.96, 1.06, .05, x, 1.42, TABLE - .2, 0x2b2a2a);
      const g = new PlaneGeometry(.7, .8); g.translate(x, 1.42, TABLE - .172); glass.push(g);
      for (let k = 0; k < 14; k++) { const [u, v] = k < 5 ? [-.415, -.4 + k * .2] : k < 10 ? [.415, -.4 + (k - 5) * .2] : [-.25 + (k - 10) * .167, .465], b = new SphereGeometry(.026, 10, 8); b.translate(x + u!, 1.42 + v!, TABLE - .155); bulbs.push(b); }
      // Pots, brushes and a stool.
      for (let k = 0; k < 7; k++) { const h = .05 + .09 * wild(x * 5 + k), g = new CylinderGeometry(.018 + .02 * wild(x + k), .02 + .016 * wild(x + k), h, 10); g.translate(x - .5 + k * .16 + .05 * wild(k), .803 + h / 2, TABLE + .02 + .14 * wild(x + k * 3)); paint(g, [0xd8cfc4, 0x2a2628, 0xb98f6b, 0x8d2b2e][k % 4]!); }
      const seat = new CylinderGeometry(.17, .17, .05, 20); seat.translate(x + .1, .56, TABLE + .56); paint(seat, 0x1f1d1d); rod(V(x + .1, .02, TABLE + .56), V(x + .1, .54, TABLE + .56), .018); const foot = new CylinderGeometry(.19, .2, .025, 20); foot.translate(x + .1, .013, TABLE + .56); paint(foot, 0x8c8f94);
    }

    // Cases for the lamps, two dress forms and the board with the order of the looks.
    const crate = (w: number, h: number, d: number, x: number, y: number, z: number): void => {
      box(w, h, d, x, y + h / 2, z, 0x1c1d20); for (const a of [-1, 1]) for (const b of [-1, 1]) { box(w + .012, .022, .022, x, y + h / 2 + a * h / 2, z + b * d / 2, 0x9b9da2); box(.022, h, .022, x + a * w / 2, y + h / 2, z + b * d / 2, 0x9b9da2); box(.022, .022, d + .012, x + a * w / 2, y + h / 2 + b * h / 2, z, 0x9b9da2); }
    };
    crate(1.1, .62, .6, -2.7, .06, -5.05); crate(.7, .45, .55, -2.62, .68, -5.05); crate(.9, .8, .6, 7.6, .06, -8.6); crate(1.1, .62, .6, 7.5, .06, -5.05);
    const shape = [[.001, 1.52], [.05, 1.515], [.056, 1.43], [.075, 1.4], [.165, 1.36], [.178, 1.26], [.17, 1.16], [.135, 1.03], [.128, .99], [.16, .88], [.178, .8], [.165, .7], [.001, .69]].map(([r, y]) => new Vector2(r, y));
    for (const [x, z, c] of [[-3.75, -5.15, 0xb8a88e], [4.25, -5.1, 0x2c2a2c]] as const) {
      const g = new LatheGeometry(shape, 28); g.scale(1, 1, .74); g.computeVertexNormals(); g.translate(x, 0, z); paint(g, c); rod(V(x, .03, z), V(x, .7, z), .014); const base = new CylinderGeometry(.17, .18, .03, 24); base.translate(x, .016, z); paint(base, 0x1d1c1c);
    }
    box(1.02, 1.3, .03, -2.62, 1.5, DEEP + .03, 0x8b7355);

    const baked = new MeshBasicMaterial({vertexColors: true}), put = (list: BufferGeometry[], material: Material = baked, to: Group = this): Mesh => { const m = new Mesh(mergeGeometries(list), material); to.add(m); return m; };
    put(parts); put(back, baked, this.rear); this.flats = put(wood);
    const white = (r: number, g: number, b: number): MeshBasicMaterial => { const m = new MeshBasicMaterial(); m.color.setRGB(r, g, b); return m; };
    put(TUBES.map(t => { const g = new BoxGeometry(1.5, .045, .06); g.translate(t.x, t.y, t.z); return g; }), white(2.6, 2.7, 2.8)); put(bulbs, white(3.4, 2.5, 1.7), this.rear);
    put(glass, new MeshStandardMaterial({color: 0x9aa0a6, metalness: 1, roughness: .12, envMapIntensity: 1.3}), this.rear);
    const board = new Mesh(new PlaneGeometry(.94, 1.22), new MeshBasicMaterial({map: looks()})); board.position.set(-2.62, 1.5, DEEP + .047); this.rear.add(board);
  }
  /** Take out of the way what stands between a camera at `z` and the passage. */
  seen(z: number): void { this.flats.visible = z < BEGIN; this.rear.visible = z > DEEP; }
}

/** The cards on the board: one small drawing for every look, in the order in which they go out. */
function looks(): CanvasTexture {
  const canvas = document.createElement('canvas'); canvas.width = 470; canvas.height = 610; const c = canvas.getContext('2d')!;
  c.fillStyle = '#564634'; c.fillRect(0, 0, 470, 610);
  const cloths = ['#26252b', '#8a6a48', '#a39c8f', '#6a2024', '#3f4552', '#6b665f'];
  for (let k = 0; k < 20; k++) {
    const x = 14 + (k % 5) * 90, y = 14 + Math.floor(k / 5) * 148, tone = cloths[Math.floor(wild(k + 3) * cloths.length)]!, long = 34 + 34 * wild(k * 2.3), wide = 11 + 5 * wild(k + 9), m = x + 41;
    c.save(); c.translate(m, y + 67); c.rotate((wild(k + 17) - .5) * .05); c.translate(-m, -y - 67);
    c.fillStyle = '#8f8b84'; c.fillRect(x, y, 82, 134); c.fillStyle = '#77736d'; c.fillRect(x + 5, y + 5, 72, 108);
    c.fillStyle = '#5b4336'; c.beginPath(); c.ellipse(m, y + 19, 4.4, 6, 0, 0, 7); c.fill(); c.fillRect(m - 5, y + 40 + long - 6, 4, 104 - 40 - long + 6); c.fillRect(m + 1.5, y + 40 + long - 6, 4, 104 - 40 - long + 6);
    c.fillStyle = tone; c.beginPath(); c.moveTo(m - 9, y + 28); c.lineTo(m + 9, y + 28); c.lineTo(m + 13, y + 62); c.lineTo(m + wide, y + 40 + long); c.lineTo(m - wide, y + 40 + long); c.lineTo(m - 13, y + 62); c.fill();
    c.fillStyle = '#3a3733'; c.fillRect(x + 8, y + 120, clamp(18 + 40 * wild(k + 31), 18, 58), 3); c.restore();
  }
  const texture = new CanvasTexture(canvas); texture.colorSpace = SRGBColorSpace; texture.anisotropy = 8; return texture;
}
