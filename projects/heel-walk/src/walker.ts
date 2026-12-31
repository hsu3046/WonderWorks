// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The person who walks: the modelled body on the solved joints, and around it everything that follows late.
import {
  Bone, BufferAttribute, BufferGeometry, CanvasTexture, DoubleSide, DynamicDrawUsage, Group, LatheGeometry, Matrix4, Mesh, MeshPhysicalMaterial,
  MeshStandardMaterial, Quaternion, RepeatWrapping, Skeleton, SkinnedMesh, SphereGeometry, SRGBColorSpace, TorusGeometry, Vector2, Vector3, type Material,
} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {Feet} from './feet.ts';
import {tailor} from './figure.ts';
import {type Walk} from './gait.ts';
import {columns, pins} from './rest.ts';
import {boneIndex, Rig} from './rig.ts';
import {clamp, mix, smooth} from './signal.ts';
import {coat, COUNT, hair, lobes as EARS, loose, readSoft, START, strap, tail, type Soft} from './soft.ts';

const NAVY = '#323a58';
type Triple = [number, number, number];

/** A mesh whose points are written anew for every picture. */
class Living extends Mesh<BufferGeometry, Material> {
  readonly at: Float32Array;
  readonly facing: Float32Array;
  constructor(count: number, index: number[], uv: Float32Array | null, material: Material) {
    super(new BufferGeometry(), material);
    this.at = new Float32Array(count * 3); this.facing = new Float32Array(count * 3);
    for (const [name, array] of [['position', this.at], ['normal', this.facing]] as const) { const a = new BufferAttribute(array, 3); a.setUsage(DynamicDrawUsage); this.geometry.setAttribute(name, a); }
    if (uv) this.geometry.setAttribute('uv', new BufferAttribute(uv, 2));
    this.geometry.setIndex(index); this.castShadow = this.receiveShadow = true; this.frustumCulled = false;
  }
  written(): void { this.geometry.getAttribute('position').needsUpdate = true; this.geometry.getAttribute('normal').needsUpdate = true; }
}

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
/** Strands along the lock, light and dark. */
function hairPicture(): CanvasTexture {
  const canvas = document.createElement('canvas'); canvas.width = 256; canvas.height = 64; const c = canvas.getContext('2d')!; c.fillStyle = '#2b1a17'; c.fillRect(0, 0, 256, 64);
  let seed = 11; const random = (): number => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 420; i++) { c.fillStyle = random() > .55 ? '#5b382c30' : '#0d070640'; c.fillRect(random() * 256, 0, .7 + random() * 2.2, 64); }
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
      const at = (k: number): number => x[(r * coat.across + start + clamp(k, 0, half - 1)) * 3 + e]!, k = c >> 1;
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
/** A flat band through a line of points: four corners at each, a little rounded by its normals. */
class Band {
  readonly mesh: Living;
  constructor(private readonly count: number, private readonly high: number, private readonly thick: number, material: Material) {
    const index: number[] = [];
    for (let k = 1; k < count; k++) for (let e = 0; e < 4; e++) { const a = (k - 1) * 4 + e, b = (k - 1) * 4 + (e + 1) % 4; index.push(a, b, a + 4, b, b + 4, a + 4); }
    index.push(0, 2, 1, 0, 3, 2); const e = (count - 1) * 4; index.push(e, e + 1, e + 2, e, e + 2, e + 3);
    this.mesh = new Living(count * 4, index, null, material);
  }
  /** `up` runs across the band, `out` away from the body. */
  put(k: number, p: Vector3, up: Vector3, out: Vector3): void {
    const {at, facing} = this.mesh;
    ([[1, 1], [-1, 1], [-1, -1], [1, -1]] as const).forEach(([u, o], e) => {
      const i = (k * 4 + e) * 3, a = u * this.high / 2, b = o * this.thick / 2;
      at[i] = p.x + up.x * a + out.x * b; at[i + 1] = p.y + up.y * a + out.y * b; at[i + 2] = p.z + up.z * a + out.z * b;
      const s = .32 * u, l = Math.hypot(1, s); facing[i] = (out.x * o + up.x * s) / l; facing[i + 1] = (out.y * o + up.y * s) / l; facing[i + 2] = (out.z * o + up.z * s) / l;
    });
  }
  get points(): number { return this.count; }
}

/** The ponytail: locks laid round the three strands, each with its own length and twist. */
const LOCKS = 19, ALONG = 26, SPAN = 8;
const locks = Array.from({length: LOCKS}, (_, i) => {
  const wild = (n: number): number => { const s = Math.sin(i * 127.1 + n * 311.7) * 43758.5453; return s - Math.floor(s); };
  return {angle: i * 2.39996, out: i ? Math.sqrt((i + .4) / LOCKS) : 0, long: .8 + .2 * wild(1), wide: .0095 + .0045 * wild(2), twist: (wild(3) - .5) * 1.1, wave: wild(4) * 6.3, strand: i % 3};
});
class Tail {
  readonly mesh: Living;
  private readonly p = new Vector3();
  constructor(material: Material) {
    const index: number[] = [], uv = new Float32Array(LOCKS * ALONG * (SPAN + 1) * 2);
    for (let l = 0; l < LOCKS; l++) for (let k = 0; k < ALONG; k++) for (let a = 0; a <= SPAN; a++) {
      const i = (l * ALONG + k) * (SPAN + 1) + a; uv.set([l * .37 + a / SPAN * .3, k / ALONG], i * 2);
      if (k && a) { const b = i - SPAN - 1; index.push(b - 1, i - 1, b, b, i - 1, i); }
    }
    this.mesh = new Living(LOCKS * ALONG * (SPAN + 1), index, uv, material);
  }
  show(x: Float32Array, side: Vector3): void {
    const strand = (n: number, s: number, to: Vector3): Vector3 => {
      const f = clamp(s, 0, .9999) * (hair.nodes - 1), k = Math.floor(f), u = f - k, at = (j: number, e: number): number => x[(START.hair + n * hair.nodes + clamp(j, 0, hair.nodes - 1)) * 3 + e]!;
      const curve = (e: number): number => { const [a, b, c, d] = [at(k - 1, e), at(k, e), at(k + 1, e), at(k + 2, e)]; return b + .5 * u * (c - a + u * (2 * a - 5 * b + 4 * c - d + u * (3 * (b - c) + d - a))); };
      return to.set(curve(0), curve(1), curve(2));
    };
    const {at: out, facing} = this.mesh, centre = new Vector3(), other = new Vector3(), ahead = new Vector3(), way = new Vector3(), u = new Vector3(), v = new Vector3(), point = this.p;
    for (const [l, lock] of locks.entries()) {
      const spine = (s: number, to: Vector3): Vector3 => { strand(0, s, to); return to.lerp(strand(lock.strand, s, other), lock.strand ? .75 * loose(s * (hair.nodes - 1)) + .25 : 0); };
      for (let k = 0; k < ALONG; k++) {
        const s = k / (ALONG - 1) * lock.long; spine(s, centre); spine(Math.min(1, s + .03), ahead); if (s < .97) way.copy(ahead).sub(centre).normalize();
        u.copy(side).addScaledVector(way, -side.dot(way)).normalize(); v.crossVectors(way, u);
        // Bound at the tie, full below it, thin at the ends.
        const full = mix(.0105, .029, smooth(s / .3)) * mix(1, .5, smooth((s - .45) / .55)), turn = lock.angle + lock.twist * s * 2.4 + .16 * Math.sin(s * 9 + lock.wave);
        const cx = Math.cos(turn) * lock.out * full, cy = Math.sin(turn) * lock.out * full * .8;
        centre.addScaledVector(u, cx).addScaledVector(v, cy);
        const end = k / (ALONG - 1), taper = mix(.55, 1, smooth(end / .22)) * Math.max(.03, 1 - smooth((end - .55) / .45) * .97), wide = lock.wide * taper, flat = wide * .62;
        for (let a = 0; a <= SPAN; a++) {
          const w = a / SPAN * Math.PI * 2 + turn, c = Math.cos(w), d = Math.sin(w), i = ((l * ALONG + k) * (SPAN + 1) + a) * 3, ca = Math.cos(turn), sa = Math.sin(turn);
          // Flat across the tail: thin where it points outwards.
          const lx = Math.cos(w - turn) * flat, ly = Math.sin(w - turn) * wide, px = ca * lx - sa * ly, py = sa * lx + ca * ly;
          point.copy(centre).addScaledVector(u, px).addScaledVector(v, py).toArray(out, i);
          // Light falls on the tail as on one body, and only partly on each lock.
          point.set(0, 0, 0).addScaledVector(u, c + Math.cos(turn) * lock.out * .9).addScaledVector(v, d + Math.sin(turn) * lock.out * .9).normalize().toArray(facing, i);
        }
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
  private readonly tie: Mesh;
  private readonly drops: Group[];
  private readonly buttons: Mesh[];
  private readonly x = new Float32Array(COUNT * 3);
  private readonly held = pins.map(pin => pin.w.map(([name, w]) => [boneIndex.get(name)!, w] as const));

  private constructor(body: SkinnedMesh) {
    super();
    // The file's own skeleton is only read: every bone here stands by itself and is placed in the room.
    body.updateMatrixWorld(true); body.skeleton.bones.forEach(b => b.updateMatrixWorld(true));
    const first = body.skeleton.bones[0]!, toRest = first.matrixWorld.clone().multiply(body.skeleton.boneInverses[0]!);
    this.bones = body.skeleton.bones.map(old => { const b = new Bone(); b.name = old.name; const i = boneIndex.get(old.name); if (i === undefined) throw new Error(`Unknown bone ${old.name}`); b.scale.setScalar(Rig.size[i]!); return b; });
    const inverses = this.bones.map(b => { const p = Rig.pivots[boneIndex.get(b.name)!]!; return new Matrix4().makeTranslation(-p.x, -p.y, -p.z).multiply(toRest); });
    const packed = body.geometry.getAttribute('position'), away = toRest.clone().invert(), drawn = new Float32Array(packed.count * 3), one = new Vector3();
    for (let i = 0; i < packed.count; i++) tailor(one.fromBufferAttribute(packed, i).applyMatrix4(toRest)).applyMatrix4(away).toArray(drawn, i * 3);
    body.geometry.setAttribute('position', new BufferAttribute(drawn, 3));
    const skin = new SkinnedMesh(body.geometry, body.material); skin.frustumCulled = false; skin.castShadow = skin.receiveShadow = true;
    this.add(...this.bones, skin); skin.bind(new Skeleton(this.bones, inverses), new Matrix4());
    const flesh = skin.material as MeshStandardMaterial; flesh.side = DoubleSide; flesh.metalness = 0;
    // Inside the trouser legs it is dark. One looks up into them when a foot is raised.
    flesh.onBeforeCompile = shader => { shader.fragmentShader = shader.fragmentShader.replace('#include <aomap_fragment>', '#include <aomap_fragment>\nif (!gl_FrontFacing) { reflectedLight.directDiffuse *= .12; reflectedLight.directSpecular *= 0.; reflectedLight.indirectDiffuse *= .3; reflectedLight.indirectSpecular *= .1; }'); };

    const cloth = (front: 0 | 1): Material => new MeshStandardMaterial({map: clothPicture(front), roughness: .88});
    const lining = new MeshStandardMaterial({color: 0x232941, roughness: .85}), plain = new MeshStandardMaterial({color: 0x2c3450, roughness: .84});
    this.panels = [new Panel(0, cloth(0), lining), new Panel(1, cloth(1), lining)];
    this.belt = new Band(columns + 2 * FOLD, .043, .0045, plain); this.end = new Band(strap.nodes * 2 - 1, .04, .0035, plain);
    const metal = new MeshStandardMaterial({color: 0x8d8478, metalness: 1, roughness: .3}), horn = new MeshStandardMaterial({color: 0x2b211d, roughness: .38}), gold = new MeshStandardMaterial({color: 0xd9a441, metalness: 1, roughness: .22});
    const solid = (geometry: BufferGeometry, material: Material): Mesh => { const m = new Mesh(geometry, material); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; return m; };
    this.buckle = solid(new TorusGeometry(.028, .0036, 6, 4).rotateZ(Math.PI / 4).scale(1.22, .82, 1), metal); this.knot = solid(new SphereGeometry(.022, 20, 14), plain);
    this.knot.scale.set(1.05, 1.15, .62);
    this.tail = new Tail(new MeshPhysicalMaterial({map: hairPicture(), roughness: .62, specularIntensity: .45, envMapIntensity: .5, side: DoubleSide}));
    this.tie = solid(new TorusGeometry(.0165, .0062, 12, 28), new MeshStandardMaterial({color: 0x1a1412, roughness: .6}));
    this.drops = [0, 1].map(() => {
      const g = new Group(), stud = solid(new SphereGeometry(.0036, 14, 10), gold), ring = solid(new TorusGeometry(.0052, .0014, 10, 24), gold), drop = solid(new SphereGeometry(.0042, 16, 12), gold);
      ring.position.y = -.0085; ring.rotation.y = Math.PI / 2; drop.position.y = -.0185; drop.scale.set(1, 1.35, 1); g.add(stud, ring, drop); return g;
    });
    this.buttons = [0, 1, 2].map(() => solid(new LatheGeometry([[0, 0], [0, .0026], [.0052, .0026], [.0066, .0036], [.0082, .0034], [.0092, .0018], [.0092, 0]].map(([r, y]) => new Vector2(r, y)), 28), horn));
    this.add(this.feet, ...this.panels.map(p => p.mesh), this.belt.mesh, this.end.mesh, this.buckle, this.knot, this.tail.mesh, this.tie, ...this.drops, ...this.buttons);
  }

  static async load(url: string): Promise<Walker> {
    const {scene} = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url);
    let body: SkinnedMesh | undefined; scene.traverse(o => { if (o instanceof SkinnedMesh) body = o; });
    if (!body) throw new Error('The model has no skinned body');
    return new Walker(body);
  }

  show(walk: Walk, soft: Soft, t: number): void {
    const {rig, x} = this; rig.pose(walk, t); readSoft(soft, t, x);
    for (const b of this.bones) { const i = boneIndex.get(b.name)!; b.position.copy(rig.place[i]!); b.quaternion.copy(rig.turn[i]!); }
    this.feet.show(walk, t); for (const p of this.panels) p.show(x);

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
        const a = Math.min(1, i / 4) * Math.PI, r = .0065, back = Math.max(0, i - 4) * .012;
        p.copy(edge).addScaledVector(along, r * Math.sin(a) - back).addScaledVector(face, r * (Math.cos(a) - 1)); way.copy(face).multiplyScalar(Math.cos(a)).addScaledVector(along, Math.sin(a));
        this.belt.put(on < 0 ? FOLD - i : FOLD + columns - 1 + i, p, up, way);
      }
    }
    this.belt.mesh.written();
    const basis = new Matrix4(), side = new Vector3();
    ring(strap.column); this.knot.position.copy(p).addScaledVector(out, .015); side.crossVectors(up, out); this.knot.quaternion.setFromRotationMatrix(basis.makeBasis(side, up, out));
    // The loose end hangs from the knot. Its flat side follows the skirt it lies on.
    const node = (k: number, to: Vector3): Vector3 => to.fromArray(x, (START.strap + clamp(k, 0, strap.nodes - 1)) * 3), before = new Vector3(), after = new Vector3();
    for (let i = 0; i < this.end.points; i++) {
      const k = i / 2; node(Math.floor(k), p).add(node(Math.ceil(k), way)).multiplyScalar(.5); node(Math.floor(k - .5), before); node(Math.ceil(k + .5), after); way.copy(after).sub(before).normalize();
      side.crossVectors(way, out).normalize(); before.crossVectors(side, way).normalize(); this.end.put(i, p, side.negate(), before);
    }
    this.end.mesh.written(); this.buckle.position.copy(p).addScaledVector(way, .008); this.buckle.quaternion.setFromRotationMatrix(basis.makeBasis(side, way.clone().negate(), before));

    const head = boneIndex.get('head')!; q.copy(rig.turn[head]!); side.set(1, 0, 0).applyQuaternion(q); this.tail.show(x, side);
    rig.carry(head, p.copy(tail.root).addScaledVector(tail.way, .014), a, 0); this.tie.position.fromArray(a); this.tie.quaternion.setFromUnitVectors(way.set(0, 0, 1), up.copy(tail.way).applyQuaternion(q));
    this.drops.forEach((g, i) => {
      rig.carry(head, EARS[i]!, a, 0); g.position.fromArray(a); way.fromArray(x, (START.ear + i) * 3).sub(g.position).normalize(); g.quaternion.setFromUnitVectors(up.set(0, -1, 0), way);
    });
    // Buttons sit on the left half, beside its front edge.
    this.buttons.forEach((b, i) => {
      const {mesh: {at}, normals} = this.panels[0], k = ((3 + i * 5) * FINE * ACROSS + 6) * 3; out.fromArray(normals, k); b.position.fromArray(at, k).addScaledVector(out, .0012); b.quaternion.setFromUnitVectors(up.set(0, 1, 0), out);
    });
  }
}
