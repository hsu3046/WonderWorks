// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The person who walks: the modelled body on the solved joints, and around it everything that follows late.
import {
  Bone, BufferAttribute, BufferGeometry, CanvasTexture, DoubleSide, Group, LatheGeometry, Matrix4, Mesh,
  MeshStandardMaterial, Quaternion, RepeatWrapping, Skeleton, SkinnedMesh, SphereGeometry, SRGBColorSpace, LinearFilter, TextureLoader, TorusGeometry, Vector2, Vector3, type Material, type Texture,
} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {Feet} from './feet.ts';
import {cuff, smaller, tailor, type Sleeve} from './figure.ts';
import {Band, Living} from './living.ts';
import {sheets} from './sheets.ts';
import {Skirt} from './skirt.ts';
import {BOUND, FULL, Hair} from './hair.ts';
import {Hands} from './hands.ts';
import {type Walk} from './gait.ts';
import {dressBand, dressBody, dressSkirt, looks, paint, wear, type Cut, type Look} from './looks.ts';
import {columns, pins, rest} from './rest.ts';
import {boneIndex, Rig} from './rig.ts';
import {clamp, mix, smooth} from './signal.ts';
import {count, hair, lobes as EARS, readSoft, START, strap, type Soft} from './soft.ts';

const coat = sheets.coat;
/** The colours in which the pictures below are drawn. Other outfits replace them and keep the light and dark. */
const NAVY = '#323a58', LINING = '#1a2038', FACING = '#2a3150', BELT = '#2f3754';
type Triple = [number, number, number];

/** Cloth seen from close: weave, the folded edges with their stitches, and a welt pocket. One half of the skirt. */
function clothPicture(front: 0 | 1): CanvasTexture {
  const w = 1024, h = 1024, canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
  const c = canvas.getContext('2d')!; c.fillStyle = NAVY; c.fillRect(0, 0, w, h);
  let seed = 7; const random = (): number => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 26000; i++) { c.fillStyle = random() > .5 ? '#ffffff07' : '#00000010'; const x = random() * w, y = random() * h; if (i % 2) c.fillRect(x, y, 1.5, 5 + random() * 9); else c.fillRect(x, y, 4 + random() * 7, 1.5); }
  const edge = front ? w : 0, inward = front ? -1 : 1, line = (dash: number[], colour: string, width: number, ...p: [number, number][]): void => {
    c.setLineDash(dash); c.strokeStyle = colour; c.lineWidth = width; c.beginPath(); p.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke();
  };
  // Row 0 of the picture is the waist. The front edge and the hem are folded over and sewn down.
  for (const [dx, dy, shade, dash, size] of [[0, 0, '#1b2036', [9, 5], 2.4], [2, 2, '#8d97b83a', [9, 5], 1.6]] as const) {
    line([...dash], shade, size, [edge + inward * (64 + dx), 0], [edge + inward * (64 + dx), h]); line([...dash], shade, size, [0, h - 46 + dy], [w, h - 46 + dy]);
  }
  const side = edge + inward * 520; line([], '#1d2238', 3, [side, 0], [side, h]); line([], '#7f8ab022', 3, [side + 4, 0], [side + 4, h]);
  c.save(); c.translate(edge + inward * 330, 285); c.rotate(inward * .13); c.setLineDash([]);
  c.fillStyle = '#2b3250'; c.fillRect(-24, -105, 48, 210); c.strokeStyle = '#161a2c'; c.lineWidth = 5; c.strokeRect(-24, -105, 48, 210); c.strokeStyle = '#8d97b850'; c.lineWidth = 1.6; c.setLineDash([8, 5]); c.strokeRect(-16, -97, 32, 194); c.restore();
  const picture = new CanvasTexture(canvas); picture.colorSpace = SRGBColorSpace; picture.anisotropy = 8; return picture;
}
/** The inside of one half of the skirt: a strip of the coat's own cloth along the front edge and the hem, and between them a darker lining that shines a little. */
function insidePicture(front: 0 | 1): CanvasTexture {
  const w = 1024, h = 1024, canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
  const c = canvas.getContext('2d')!, edge = front ? w : 0, inward = front ? -1 : 1, WIDE = 190, HEM = 70; let seed = 11; const random = (): number => (seed = seed * 16807 % 2147483647) / 2147483647;
  c.fillStyle = LINING; c.fillRect(0, 0, w, h);
  // Lining falls in soft folds and has a fine twill.
  for (let i = 0; i < 46; i++) { const x = random() * w, wide = 14 + random() * 46, g = c.createLinearGradient(x - wide, 0, x + wide, 0), tone = random() > .5 ? '#46507a' : '#080a14'; g.addColorStop(0, `${tone}00`); g.addColorStop(.5, `${tone}4a`); g.addColorStop(1, `${tone}00`); c.fillStyle = g; c.fillRect(x - wide, 0, wide * 2, h); }
  c.strokeStyle = '#ffffff09'; c.lineWidth = 1; for (let i = -h; i < w; i += 5) { c.beginPath(); c.moveTo(i, h); c.lineTo(i + h, 0); c.stroke(); }
  c.fillStyle = FACING; c.fillRect(Math.min(edge, edge + inward * WIDE), 0, WIDE, h); c.fillRect(0, h - HEM, w, HEM);
  for (let i = 0; i < 9000; i++) { const x = random() * w, y = random() * h; if ((x - edge) * inward > WIDE && y < h - HEM) continue; c.fillStyle = random() > .5 ? '#ffffff08' : '#00000012'; if (i % 2) c.fillRect(x, y, 1.5, 5 + random() * 9); else c.fillRect(x, y, 4 + random() * 7, 1.5); }
  // The seam between them, and the stitches that come through from the outside.
  const line = (dash: number[], colour: string, size: number, ...p: [number, number][]): void => { c.setLineDash(dash); c.strokeStyle = colour; c.lineWidth = size; c.beginPath(); p.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke(); };
  const seam = edge + inward * WIDE, low = h - HEM; for (const [d, colour, size] of [[0, '#0b0e1a', 5], [3, '#59648c66', 2]] as const) line([], colour, size, [seam + inward * d, 0], [seam + inward * d, low - d], [front ? 0 : w, low - d]);
  line([9, 5], '#151a2d', 2.4, [edge + inward * 64, 0], [edge + inward * 64, h]);
  // Little light gets in under the belt and round to the back.
  const deep = c.createLinearGradient(0, 0, 0, h); deep.addColorStop(0, '#000000a0'); deep.addColorStop(.35, '#00000030'); deep.addColorStop(1, '#00000000'); c.fillStyle = deep; c.fillRect(0, 0, w, h);
  const back = c.createLinearGradient(edge, 0, w - edge, 0); back.addColorStop(.1, '#00000000'); back.addColorStop(.8, '#00000090'); c.fillStyle = back; c.fillRect(0, 0, w, h);
  const picture = new CanvasTexture(canvas); picture.colorSpace = SRGBColorSpace; picture.anisotropy = 8; return picture;
}
/** The belt: the same cloth, folded in and sewn near both edges. One picture is as long as it is high three times. */
function beltPicture(): CanvasTexture {
  const w = 384, h = 128, canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h; const c = canvas.getContext('2d')!; c.fillStyle = BELT; c.fillRect(0, 0, w, h);
  let seed = 5; const random = (): number => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 1500; i++) { c.fillStyle = random() > .5 ? '#ffffff09' : '#00000014'; const x = random() * w, y = random() * h; if (i % 2) c.fillRect(x, y, 1.5, 3 + random() * 6); else c.fillRect(x, y, 3 + random() * 6, 1.5); }
  for (const y of [18, h - 18]) for (const [d, colour, size] of [[0, '#181d31', 2.6], [2.4, '#8d97b840', 1.4]] as const) { c.setLineDash([7, 5]); c.strokeStyle = colour; c.lineWidth = size; c.beginPath(); c.moveTo(0, y + d); c.lineTo(w, y + d); c.stroke(); }
  const picture = new CanvasTexture(canvas); picture.colorSpace = SRGBColorSpace; picture.wrapS = RepeatWrapping; picture.anisotropy = 8; return picture;
}
const FINE = 2, [ACROSS, DOWN] = [(coat.half - 1) * FINE + 1, (coat.down - 1) * FINE + 1], THICK = .0019;
/** One half of the skirt: a smooth surface through its points, given an inside, an outside and an edge. */
class Panel {
  readonly mesh: Living;
  private readonly fine = new Float64Array(ACROSS * DOWN * 3);
  private readonly rows = new Float64Array(coat.down * ACROSS * 3);
  readonly normals = new Float64Array(ACROSS * DOWN * 3);
  constructor(private readonly side: 0 | 1, outside: Material, inside: Material) {
    const n = ACROSS * DOWN, index: number[] = [], lining: number[] = [], uv = new Float32Array(n * 4);
    for (let r = 0; r < DOWN; r++) for (let c = 0; c < ACROSS; c++) {
      const i = r * ACROSS + c, u = c / (ACROSS - 1); uv.set([u, 1 - r / (DOWN - 1)], i * 2); uv.set([u, 1 - r / (DOWN - 1)], (i + n) * 2);
      if (r && c) { const [a, b, d, e] = [i - ACROSS - 1, i - ACROSS, i - 1, i]; index.push(a, d, b, b, d, e); lining.push(n + a, n + b, n + d, n + b, n + e, n + d); }
    }
    const rim: number[] = [];
    for (let c = 0; c < ACROSS; c++) rim.push((DOWN - 1) * ACROSS + c);
    const right: number[] = [], left: number[] = []; for (let r = 0; r < DOWN; r++) { left.push(r * ACROSS); right.push((DOWN - 1 - r) * ACROSS + ACROSS - 1); }
    for (const line of [left, rim, right]) for (let k = 1; k < line.length; k++) { const a = line[k - 1]!, b = line[k]!; index.push(a, n + a, b, b, n + a, n + b); }
    this.mesh = new Living(n * 2, [...index, ...lining], uv, outside);
    this.mesh.geometry.addGroup(0, index.length, 0); this.mesh.geometry.addGroup(index.length, lining.length, 1);
    (this.mesh as Mesh).material = [outside, inside];
  }
  show(x: Float32Array): void {
    const {rows, fine, normals, side} = this, half = coat.half, start = side * half;
    // Catmull–Rom midpoints, first along the rows and then down the columns.
    const between = (a: number, b: number, c: number, d: number): number => (9 * (b + c) - a - d) / 16;
    for (let r = 0; r < coat.down; r++) for (let c = 0; c < ACROSS; c++) for (let e = 0; e < 3; e++) {
      const at = (k: number): number => x[(START.sheet + r * coat.across + start + clamp(k, 0, half - 1)) * 3 + e]!, k = c >> 1;
      rows[(r * ACROSS + c) * 3 + e] = c % 2 ? between(at(k - 1), at(k), at(k + 1), at(k + 2)) : at(k);
    }
    for (let r = 0; r < DOWN; r++) for (let c = 0; c < ACROSS; c++) for (let e = 0; e < 3; e++) {
      const at = (k: number): number => rows[(clamp(k, 0, coat.down - 1) * ACROSS + c) * 3 + e]!, k = r >> 1;
      fine[(r * ACROSS + c) * 3 + e] = r % 2 ? between(at(k - 1), at(k), at(k + 1), at(k + 2)) : at(k);
    }
    const {at: out, facing} = this.mesh, n = ACROSS * DOWN;
    for (let r = 0; r < DOWN; r++) for (let c = 0; c < ACROSS; c++) {
      const i = (r * ACROSS + c) * 3, l = c ? i - 3 : i, m = c < ACROSS - 1 ? i + 3 : i, u = r ? i - ACROSS * 3 : i, d = r < DOWN - 1 ? i + ACROSS * 3 : i;
      const ax = fine[m]! - fine[l]!, ay = fine[m + 1]! - fine[l + 1]!, az = fine[m + 2]! - fine[l + 2]!, bx = fine[d]! - fine[u]!, by = fine[d + 1]! - fine[u + 1]!, bz = fine[d + 2]! - fine[u + 2]!;
      let nx = by * az - bz * ay, ny = bz * ax - bx * az, nz = bx * ay - by * ax; const size = Math.hypot(nx, ny, nz) + 1e-12; nx /= size; ny /= size; nz /= size;
      // The folded hem and the folded front edge are thicker.
      const fold = r > DOWN - 4 || (side ? c > ACROSS - 4 : c < 3) ? 1.5 : 1, th = THICK * fold;
      normals[i] = nx; normals[i + 1] = ny; normals[i + 2] = nz;
      out[i] = fine[i]! + nx * th; out[i + 1] = fine[i + 1]! + ny * th; out[i + 2] = fine[i + 2]! + nz * th; facing[i] = nx; facing[i + 1] = ny; facing[i + 2] = nz;
      const j = i + n * 3; out[j] = fine[i]! - nx * th; out[j + 1] = fine[i + 1]! - ny * th; out[j + 2] = fine[i + 2]! - nz * th; facing[j] = -nx; facing[j + 1] = -ny; facing[j + 2] = -nz;
    }
    this.mesh.written();
  }
}

/** Points with which the belt turns round the front edge of the coat, at each end. */
const FOLD = 6;
const ALONG = 24, SPAN = 12;
/** The dark inside of the ponytail. Its strands lie around it (src/hair.ts), and it throws their shadow. */
class Tail {
  readonly mesh: Living;
  private readonly p = new Vector3();
  constructor(material: Material) {
    const index: number[] = []; for (let k = 1; k < ALONG; k++) for (let a = 1; a <= SPAN; a++) { const i = k * (SPAN + 1) + a, b = i - SPAN - 1; index.push(b - 1, i - 1, b, b, i - 1, i); }
    this.mesh = new Living(ALONG * (SPAN + 1), index, null, material);
  }
  show(x: Float32Array, side: Vector3): void {
    const chain = (s: number, to: Vector3): Vector3 => {
      const f = clamp(s, 0, .9999) * (hair.nodes - 1), k = Math.floor(f), u = f - k, at = (j: number, e: number): number => x[(START.hair + clamp(j, 0, hair.nodes - 1)) * 3 + e]!;
      const curve = (e: number): number => { const [a, b, c, d] = [at(k - 1, e), at(k, e), at(k + 1, e), at(k + 2, e)]; return b + .5 * u * (c - a + u * (2 * a - 5 * b + 4 * c - d + u * (3 * (b - c) + d - a))); };
      return to.set(curve(0), curve(1), curve(2));
    }, some = new Vector3(), strand = (s: number, to: Vector3): Vector3 => { const w = Math.min(s, .075); chain(s, to).multiplyScalar(2).add(chain(s - w, some)).add(chain(Math.min(1, s + w), some)); return to.multiplyScalar(.25); };
    const {at: out, facing} = this.mesh, centre = new Vector3(), way = new Vector3(), u = new Vector3(), v = new Vector3(), point = this.p;
    for (let k = 0; k < ALONG; k++) {
      const s = k / (ALONG - 1) * .8, full = .62 * mix(BOUND, FULL, smooth(s / .34)) * mix(1, .5, smooth((s - .35) / .65)) * (1 - .9 * smooth((s - .45) / .35));
      strand(s + .02, way).sub(strand(Math.max(0, s - .02), centre)).normalize(); strand(s, centre); u.copy(side).addScaledVector(way, -side.dot(way)).normalize(); v.crossVectors(way, u);
      for (let a = 0; a <= SPAN; a++) {
        const w = a / SPAN * Math.PI * 2, i = (k * (SPAN + 1) + a) * 3; point.set(0, 0, 0).addScaledVector(u, Math.cos(w)).addScaledVector(v, Math.sin(w) * .84).toArray(facing, i);
        point.multiplyScalar(full).add(centre).toArray(out, i);
      }
    }
    this.mesh.written();
  }
}

export class Walker extends Group {
  private readonly rig = new Rig();
  private readonly bones: Bone[];
  private readonly feet = new Feet();
  private readonly panels: [Panel, Panel];
  private readonly belt: Band;
  private readonly end: Band;
  private readonly buckle: Mesh;
  private readonly knot: Mesh;
  private readonly tail: Tail;
  private readonly hair: Hair;
  private readonly drops: Group[];
  private readonly buttons: Mesh[];
  private readonly x = new Float32Array(Math.max(...(['coat', 'midi', 'long'] as const).map(count)) * 3);
  private readonly skirt = new Skirt();
  private readonly body: SkinnedMesh; private readonly above: number;
  private short = false;
  private readonly small: {band: ReturnType<typeof dressBand>; knot: MeshStandardMaterial; horn: MeshStandardMaterial; gold: MeshStandardMaterial};
  private readonly held = pins.map(pin => pin.w.map(([name, w]) => [boneIndex.get(name)!, w] as const));

  private constructor(body: SkinnedMesh, private readonly hands: Hands, private readonly parts: Texture) {
    super();
    // The file's own skeleton is only read: every bone here stands by itself and is placed in the room.
    body.updateMatrixWorld(true); body.skeleton.bones.forEach(b => b.updateMatrixWorld(true));
    const first = body.skeleton.bones[0]!, toRest = first.matrixWorld.clone().multiply(body.skeleton.boneInverses[0]!);
    this.bones = body.skeleton.bones.map(old => { const b = new Bone(); b.name = old.name; if (!boneIndex.has(old.name)) throw new Error(`Unknown bone ${old.name}`); return b; });
    const inverses = this.bones.map(b => { const p = Rig.pivots[boneIndex.get(b.name)!]!; return new Matrix4().makeTranslation(-p.x, -p.y, -p.z).multiply(toRest); });
    const packed = body.geometry.getAttribute('position'), away = toRest.clone().invert(), drawn = new Float32Array(packed.count * 3), one = new Vector3();
    const joints = body.geometry.getAttribute('skinIndex'), weights = body.geometry.getAttribute('skinWeight'), top = this.bones.findIndex(b => b.name === 'head');
    const onHead = (i: number): number => { let share = 0; for (let k = 0; k < 4; k++) if (joints.getComponent(i, k) === top) share += weights.getComponent(i, k); return share; };
    const lay = new Float32Array(packed.count * 3), sleeve = new Float32Array(packed.count), arms = this.bones.map(b => /^(upper|lower)Arm/.test(b.name));
    for (let i = 0; i < packed.count; i++) for (let k = 0; k < 4; k++) if (arms[joints.getComponent(i, k)]) sleeve[i]! += weights.getComponent(i, k);
    const sleeves = Walker.sleeves(i => sleeve[i]! > .5 ? one.fromBufferAttribute(packed, i).applyMatrix4(toRest) : null, packed.count);
    for (let i = 0; i < packed.count; i++) {
      one.fromBufferAttribute(packed, i).applyMatrix4(toRest); if (sleeve[i]! > .5) cuff(one, 1, sleeves[one.x > 0 ? 0 : 1]!); else smaller(tailor(one), onHead(i));
      one.toArray(lay, i * 3); one.applyMatrix4(away).toArray(drawn, i * 3);
    }
    for (const [name, array, size] of [['position', drawn, 3], ['lay', lay, 3], ['sleeve', sleeve, 1]] as const) body.geometry.setAttribute(name, new BufferAttribute(array, size));
    const skin = new SkinnedMesh(body.geometry, body.material); skin.frustumCulled = false; skin.castShadow = skin.receiveShadow = true;
    this.add(...this.bones, skin); skin.bind(new Skeleton(this.bones, inverses), new Matrix4());
    // Trousers and the hem of the pullover go to the end of the list, so that a skirt can leave them out.
    const list = [...body.geometry.index!.array], top_: number[] = [], low: number[] = [];
    for (let i = 0; i < list.length; i += 3) { const t = list.slice(i, i + 3) as [number, number, number], below = t.every(v => sleeve[v]! < .5 && Math.abs(lay[v * 3]!) < .3) && t.some(v => lay[v * 3 + 1]! < .982); (below ? low : top_).push(...t); }
    body.geometry.setIndex([...top_, ...low]); this.body = skin; this.above = top_.length;
    const flesh = skin.material as MeshStandardMaterial; flesh.side = DoubleSide; flesh.metalness = 0;
    const cut = Walker.cut();
    // Inside the trouser legs it is dark. One looks up into them when a foot is raised.
    dressBody(flesh, cut, source => source.replace('#include <aomap_fragment>', '#include <aomap_fragment>\nif (!gl_FrontFacing) { reflectedLight.directDiffuse *= .12; reflectedLight.directSpecular *= 0.; reflectedLight.indirectDiffuse *= .3; reflectedLight.indirectSpecular *= .1; }'));

    const half = (front: 0 | 1, inside: boolean): Material => { const m = new MeshStandardMaterial({map: inside ? insidePicture(front) : clothPicture(front), roughness: inside ? .62 : .88}); dressSkirt(m, front, inside, cut, {cloth: NAVY, lining: LINING, facing: FACING}); return m; };
    const plain = new MeshStandardMaterial({color: 0x2c3450, roughness: .84}), belt = new MeshStandardMaterial({map: beltPicture(), roughness: .86});
    this.panels = [new Panel(0, half(0, false), half(0, true)), new Panel(1, half(1, false), half(1, true))];
    this.belt = new Band(columns + 2 * FOLD, .043, .0036, .2, belt); this.end = new Band(strap.nodes * 2 - 1, .04, .0035, .2, belt);
    const metal = new MeshStandardMaterial({color: 0x8d8478, metalness: 1, roughness: .3}), horn = new MeshStandardMaterial({color: 0x2b211d, roughness: .38}), gold = new MeshStandardMaterial({color: 0xd9a441, metalness: 1, roughness: .22});
    this.small = {band: dressBand(belt, BELT), knot: plain, horn, gold};
    const solid = (geometry: BufferGeometry, material: Material): Mesh => { const m = new Mesh(geometry, material); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; return m; };
    this.buckle = solid(new TorusGeometry(.028, .0036, 6, 4).rotateZ(Math.PI / 4).scale(1.22, .82, 1), metal); this.knot = solid(new SphereGeometry(.022, 20, 14), plain);
    this.knot.scale.set(1.05, 1.15, .62);
    this.tail = new Tail(new MeshStandardMaterial({color: 0x120b09, roughness: .9, side: DoubleSide}));
    // A phone draws fewer strands, each a little wider.
    this.hair = new Hair(matchMedia('(pointer: coarse)').matches ? .55 : 1);
    this.drops = [0, 1].map(() => {
      const g = new Group(), stud = solid(new SphereGeometry(.0036, 14, 10), gold), ring = solid(new TorusGeometry(.0052, .0014, 10, 24), gold), drop = solid(new SphereGeometry(.0042, 16, 12), gold);
      ring.position.y = -.0085; ring.rotation.y = Math.PI / 2; drop.position.y = -.0185; drop.scale.set(1, 1.35, 1); g.add(stud, ring, drop); return g;
    });
    this.buttons = [0, 1, 2].map(() => solid(new LatheGeometry([[.0092, 0], [.0092, .0018], [.0082, .0034], [.0066, .0036], [.0052, .0026], [0, .0026]].map(([r, y]) => new Vector2(r, y)), 28), horn));
    this.add(this.feet, this.hands, ...this.panels.map(p => p.mesh), this.belt.mesh, this.end.mesh, this.skirt, this.buckle, this.knot, this.tail.mesh, this.hair, ...this.drops, ...this.buttons);
  }

  static async load(url: string, hand: string, which: string): Promise<Walker> {
    const [{scene}, hands, parts] = await Promise.all([new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url), Hands.load(hand), new TextureLoader().loadAsync(which)]); parts.flipY = parts.generateMipmaps = false; parts.minFilter = LinearFilter;
    let body: SkinnedMesh | undefined; scene.traverse(o => { if (o instanceof SkinnedMesh) body = o; });
    if (!body) throw new Error('The model has no skinned body');
    const walker = new Walker(body, hands, parts); walker.dress(looks[0]!); return walker;
  }

  /** How far beside the bones the ends of the modelled sleeves lie. */
  private static sleeves(point: (i: number) => Vector3 | null, count: number): Sleeve[] {
    return (['L', 'R'] as const).map((s, side) => {
      const wrist = rest('hand' + s), way = wrist.clone().sub(rest('lowerArm' + s)).normalize(), across = new Vector3(0, 1, 0).addScaledVector(way, -way.y).normalize(), axes = [across, way.clone().cross(across)], box = axes.map(() => [9, -9] as [number, number]);
      for (let i = 0; i < count; i++) {
        const p = point(i); if (!p || p.x > 0 === !!side) continue; const s = p.sub(wrist).dot(way); if (s < -.025 || s > .02) continue;
        axes.forEach((a, k) => { const v = p.dot(a); box[k] = [Math.min(box[k]![0], v), Math.max(box[k]![1], v)]; });
      }
      return {wrist, way, middle: axes.reduce((sum, a, k) => sum.addScaledVector(a, (box[k]![0] + box[k]![1]) / 2), new Vector3())};
    });
  }
  /** Where the cloth of the coat lies, measured on the body as it was modelled. */
  private static cut(): Cut {
    const ring = pins.slice(0, columns), middle = ring.reduce((sum, pin) => sum.add(pin.p), new Vector3()).divideScalar(columns), first = Math.atan2(ring[0]!.p.x - middle.x, ring[0]!.p.z - middle.z);
    let half = 0; for (let c = 1; c < coat.half; c++) half += ring[c]!.p.distanceTo(ring[c - 1]!.p);
    const round = half / (Math.PI - first), shoulder = rest('upperArmL'), arm = rest('handL').sub(shoulder).normalize();
    return {middle, round, shoulder, arm, waist: middle.y, half, first: first * round, long: coat.down * coat.drop, flare: .5};
  }
  dress(look: Look): void {
    const {band, knot, horn, gold} = this.small, {belt} = look; wear(look, this.parts);
    this.short = !!look.skirt; this.skirt.dress(look.skirt); this.body.geometry.setDrawRange(0, this.short ? this.above : Infinity);
    for (const part of [...this.panels.map(p => p.mesh), this.end.mesh, this.buckle, this.knot, ...this.buttons]) part.visible = !this.short;
    band.colour.set(belt.colour); band.shine.set(belt.rough, belt.metal ?? 0); paint(knot, belt); horn.color.set(look.buttons); gold.color.set(look.metal); this.feet.paint(look); this.hands.paint(look.nails);
  }

  show(walk: Walk, soft: Soft, t: number): void {
    const {rig, x} = this; rig.pose(walk, t); readSoft(soft, t, x);
    for (const b of this.bones) { const i = boneIndex.get(b.name)!; b.position.copy(rig.place[i]!); b.quaternion.copy(rig.turn[i]!); }
    this.feet.show(walk, t); this.hands.show(rig); if (this.short) this.skirt.show(rig, x); else for (const p of this.panels) p.show(x);

    const a: Triple = [0, 0, 0], n: Triple = [0, 0, 0], p = new Vector3(), out = new Vector3(), up = new Vector3(), q = new Quaternion(), way = new Vector3();
    const ring = (c: number): void => {
      const top = pins[c]!, low = pins[c + columns]!; rig.blend(top.p, this.held[c]!, a, 0); p.fromArray(a); rig.blend(low.p, this.held[c + columns]!, n, 0); up.copy(p); p.add(out.fromArray(n)).multiplyScalar(.5); up.sub(out).normalize();
      rig.blend(top.n, this.held[c]!, n, 0, true); out.fromArray(n).normalize();
    };
    for (let c = 0; c < columns; c++) { ring(c); this.belt.put(c + FOLD, p.addScaledVector(out, .0042), up, out); }
    for (const [c, on] of [[0, -1], [columns - 1, 1]] as const) {
      ring(c); const edge = p.clone().addScaledVector(out, .0042), face = out.clone(), along = new Vector3().crossVectors(up, face).multiplyScalar(on).normalize();
      // The columns run from the left front round the back, so up × out points along them or against them.
      ring(c - on * 2); if (along.dot(edge.clone().sub(p)) < 0) along.negate();
      for (let i = 1; i <= FOLD; i++) {
        const a = Math.min(1, i / 4) * Math.PI, r = .0055, back = .003 + Math.max(0, i - 4) * .012;
        p.copy(edge).addScaledVector(along, r * Math.sin(a) - back).addScaledVector(face, r * (Math.cos(a) - 1)); way.copy(face).multiplyScalar(Math.cos(a)).addScaledVector(along, Math.sin(a));
        this.belt.put(on < 0 ? FOLD - i : FOLD + columns - 1 + i, p, up, way);
      }
    }
    this.belt.mesh.written();
    const basis = new Matrix4(), side = new Vector3();
    if (!this.short) this.tie(ring, p, out, up, way, side, basis);
    const head = boneIndex.get('head')!; q.copy(rig.turn[head]!); side.set(1, 0, 0).applyQuaternion(q); this.tail.show(x, side); this.hair.show(rig.place[head]!, rig.turn[head]!, x);
    this.drops.forEach((g, i) => {
      rig.carry(head, EARS[i]!, a, 0); g.position.fromArray(a); way.fromArray(x, (START.ear + i) * 3).sub(g.position).normalize(); g.quaternion.setFromUnitVectors(up.set(0, -1, 0), way);
    });
    // Buttons sit on the left half, beside its front edge.
    if (!this.short) this.buttons.forEach((b, i) => {
      const {mesh: {at}, normals} = this.panels[0], k = ((3 + i * 5) * FINE * ACROSS + 6) * 3; out.fromArray(normals, k); b.position.fromArray(at, k).addScaledVector(out, .0012); b.quaternion.setFromUnitVectors(up.set(0, 1, 0), out);
    });
  }  /** The knot of the belt, its loose end and the buckle on it. */
  private tie(ring: (c: number) => void, p: Vector3, out: Vector3, up: Vector3, way: Vector3, side: Vector3, basis: Matrix4): void {
    const {x} = this;
    ring(strap.column); this.knot.position.copy(p).addScaledVector(out, .015); side.crossVectors(up, out); this.knot.quaternion.setFromRotationMatrix(basis.makeBasis(side, up, out));
    // The loose end hangs from the knot. Its flat side follows the skirt it lies on.
    const node = (k: number, to: Vector3): Vector3 => to.fromArray(x, (START.strap + clamp(k, 0, strap.nodes - 1)) * 3), before = new Vector3(), after = new Vector3();
    for (let i = 0; i < this.end.points; i++) {
      const k = i / 2; node(Math.floor(k), p).add(node(Math.ceil(k), way)).multiplyScalar(.5); node(Math.floor(k - .5), before); node(Math.ceil(k + .5), after); way.copy(after).sub(before).normalize();
      side.crossVectors(way, out).normalize(); before.crossVectors(side, way).normalize(); this.end.put(i, p, side.negate(), before);
    }
    this.end.mesh.written(); this.buckle.position.copy(p).addScaledVector(way, .008); this.buckle.quaternion.setFromRotationMatrix(basis.makeBasis(side, way.clone().negate(), before));
  }
}
