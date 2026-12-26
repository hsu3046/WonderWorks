// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Workshop tools, after Studio 8277's model.ts. Units here are centimetres.
import { bookcloth } from './fabric.ts';
import { asset } from './assets.ts';
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import type { XYZ } from './plan.ts';

export const pi = Math.PI,
  half = pi / 2,
  tau = pi * 2;
export const vec = (...p: XYZ) => new T.Vector3(...p);
export const rand = (seed: number) => () => ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
export type Parent = T.Object3D;
export type Mat = T.MeshStandardMaterial;
export type Ink = Mat | string;
export type Ctx = CanvasRenderingContext2D;
const paints = new Map<string, Mat>();
export function paint(color: string, roughness = 0.54, metalness = 0) {
  const id = color + '/' + roughness + '/' + metalness;
  if (!paints.has(id)) paints.set(id, new T.MeshStandardMaterial({ color, roughness, metalness }));
  return paints.get(id)!;
}
const material = (ink: Ink) => (typeof ink === 'string' ? paint(ink) : ink);
const rng = rand(36);
export async function palette() {
  const loader = new T.TextureLoader();
  const file = (name: string) => asset('materials/' + name);
  async function load(name: string, srgb = false) {
    const t = await loader.loadAsync(file(name));
    if (srgb) t.colorSpace = T.SRGBColorSpace;
    t.name = name;
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.anisotropy = 8;
    return t;
  }
  async function surface(
    color: string,
    diff: string,
    norm: string,
    span: number,
    strength: number,
    rough?: string,
    gain = 1,
  ) {
    const [map, normalMap, roughnessMap] = await Promise.all([
      load(diff, true),
      load(norm),
      rough ? load(rough) : null,
    ]);
    const m = new T.MeshStandardMaterial({
      map,
      normalMap,
      normalScale: new T.Vector2(strength, strength),
      color: new T.Color(color).multiplyScalar(gain),
      roughnessMap,
      roughness: roughnessMap ? 1 : 0.8,
    });
    m.userData.span = span;
    return m;
  }
  const [table, birch, oak, wood, plaster, hdr] = await Promise.all([
    surface(
      '#ffebcf',
      'wood_table_diff_2k.jpg',
      'wood_table_nor_gl_1k.jpg',
      134,
      0.53,
      'wood_table_rough_1k.jpg',
      1.38,
    ),
    surface('#fff0cd', 'plywood_diff_1k.jpg', 'plywood_nor_gl_1k.jpg', 45, 0.46, 'plywood_rough_1k.jpg', 1.8),
    surface('#edc797', 'plank-a.avif', 'plank-n.avif', 62, 0.35, undefined, 1.35),
    surface('#aa7352', 'wood-a.avif', 'wood-n.avif', 70, 0.33),
    surface('#e7dfcf', 'plaster-a.avif', 'plaster-n.avif', 88, 0.23),
    new HDRLoader().loadAsync(file('artist_workshop_1k.hdr')),
  ]);
  hdr.mapping = T.EquirectangularReflectionMapping;
  const colored = (m: Mat, c: string) => {
    const a = m.clone();
    a.color.set(c);
    return a;
  };
  const pageTexture = canvas(384, 384, c => {
    c.fillStyle = '#f6edd9';
    c.fillRect(0, 0, 384, 384);
    for (let j = 0; j < 384; j++) {
      c.fillStyle = 'rgba(113,71,32,' + rng() * 0.28 + ')';
      c.fillRect(0, j, 384, 1);
    }
  });
  const paper = painted(pageTexture);
  const linen = bookcloth(rng);
  const glass = new T.MeshStandardMaterial({
    color: 0xe3faff,
    roughness: 0.225,
    metalness: 0,
    transparent: true,
    opacity: 0.19,
    depthWrite: false,
    side: T.DoubleSide,
  });
  return {
    table,
    birch,
    oak,
    wood,
    plaster,
    hdr,
    paper,
    linen,
    glass,
    redWood: colored(oak, '#b72a1e'),
    jadeWood: colored(oak, '#347969'),
    walnut: colored(oak, '#704433'),
    red: paint('#b4251b', 0.29, 0.13),
    vermilion: paint('#e43b22', 0.25),
    forest: paint('#165d55', 0.28, 0.07),
    gold: paint('#d49347', 0.32, 0.84),
    bright: paint('#ffe0a0', 0.288, 0.94),
    brass: paint('#cd994f', 0.366, 0.83),
    black: paint('#29292a', 0.36, 0.12),
    graphite: paint('#37342e', 0.5, 0.38),
    zinc: paint('#9f9789', 0.38, 0.7),
    steel: paint('#dbddd9', 0.29, 0.92),
    chrome: paint('#fcfdff', 0.115, 1),
    rubber: paint('#29282a', 0.87),
    ivory: paint('#fff4d9', 0.34),
    clay: paint('#b45e40', 0.84),
    cobalt: paint('#264477', 0.33),
    milk: paint('#fff4dc', 0.22, 0.06),
    mint: paint('#83b7a9', 0.32, 0.1),
    ink: paint('#19384a', 0.5),
    note: paint('#faf0d7', 0.84),
    ochre: paint('#edab26', 0.34),
    blue: paint('#286797', 0.35),
  };
}
export type Palette = Awaited<ReturnType<typeof palette>>;
export function canvas(w: number, h: number, draw: (c: Ctx, w: number, h: number) => void) {
  const el = document.createElement('canvas');
  el.width = w;
  el.height = h;
  const c = el.getContext('2d');
  if (!c) throw Error('Canvas 2D unavailable');
  draw(c, w, h);
  const t = new T.CanvasTexture(el);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 8;
  t.wrapS = t.wrapT = T.RepeatWrapping;
  return t;
}
export function painted(map: T.Texture, color = '#ffffff', roughness = 0.74) {
  return new T.MeshStandardMaterial({ color, map, roughness });
}
export function ink(w: number, h: number, draw: (c: Ctx, w: number, h: number) => void, cut = false) {
  const m = painted(canvas(w, h, draw));
  if (cut) {
    m.alphaTest = 0.36;
    m.alphaToCoverage = true;
    m.userData.noShadow = true;
  }
  return m;
}
export function group(parent: Parent, x = 0, y = 0, z = 0, angle = 0) {
  const g = new T.Group();
  parent.add(g);
  g.position.set(x, y, z);
  g.rotation.y = angle;
  return g;
}
export function mesh(g: Parent, paint: Ink, geo: T.BufferGeometry, x = 0, y = 0, z = 0) {
  const mat = material(paint),
    o = new T.Mesh(geo, mat);
  if (mat.normalMap?.name.endsWith('-n.avif')) {
    // The Bukchon relief maps store two slopes and height, not XYZ normals.
    // Use the native RG reconstruction in Three's normal_fragment_maps.
    mat.defines = {
      ...mat.defines,
      USE_PACKED_NORMALMAP: 1,
      AIB_RELIEF: mat.normalMap.name.startsWith('plaster') ? 2 : 1,
    };
  }
  if (mat.normalMap?.name.endsWith('_nor_gl_1k.jpg')) mat.defines = { ...mat.defines, AIB_VENEER: 1 };
  o.castShadow = !mat.transparent;
  o.receiveShadow = true;
  g.add(o);
  o.position.set(x, y, z);
  return o;
}
const boxes = new Map<string, T.BufferGeometry>();
export function box(
  g: Parent,
  ink: Ink,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  r = 0,
  detail = 1,
) {
  const m = material(ink),
    span = m.userData.span as number | undefined;
  const key = [w, h, d, r, detail].join(',');
  let geo = boxes.get(key);
  if (!geo) {
    geo = r
      ? mergeVertices(new RoundedBoxGeometry(w, h, d, detail, Math.min(r, w * 0.49, h * 0.49, d * 0.49)))
      : new T.BoxGeometry(w, h, d);
    geo.clearGroups();
    boxes.set(key, geo);
  }
  if (span) {
    geo = geo.clone();
    const { normal: n, uv, position: p } = geo.attributes,
      ox = rng(),
      oy = rng();
    for (let i = 0; i < p.count; i++) {
      const a = Math.abs(n.getX(i)) > 0.7 ? p.getZ(i) : p.getX(i);
      const b = Math.abs(n.getY(i)) > 0.7 ? p.getZ(i) : p.getY(i);
      const tall = h > Math.max(d, w) * 1.35;
      uv.setXY(i, ox + (tall ? b : a) / span, oy + (tall ? a : b) / span);
    }
  }
  return mesh(g, m, geo, x, y, z);
}
export function panel(
  g: Parent,
  ink: Ink,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  tilt = 0,
  turn = 0,
) {
  const o = mesh(g, ink, new T.PlaneGeometry(w, h), x, y, z);
  o.rotation.set(tilt, turn, 0, 'YXZ');
  // Ink on moving labels must stay on its support even when viewed
  // across the studio. A constant offset avoids lifting sloped edges.
  o.material.polygonOffset = true;
  o.material.polygonOffsetUnits = -3;
  o.material.userData.noShadow = true;
  o.castShadow = false;
  return o;
}
export function cylinder(g: Parent, m: Ink, x: number, y: number, z: number, r: number, h: number, n = 32, base = r) {
  return mesh(g, m, new T.CylinderGeometry(r, base, h, n), x, y, z);
}
export function ring(g: Parent, m: Ink, x: number, y: number, z: number, r: number, t: number, n = 40) {
  const o = mesh(g, m, new T.TorusGeometry(r, t, 8, n), x, y, z);
  o.rotation.x = half;
  return o;
}
export function ball(g: Parent, m: Ink, x: number, y: number, z: number, rx: number, ry = rx, rz = rx, n = 24) {
  return mesh(g, m, new T.SphereGeometry(1, n, Math.ceil(n * 0.64)).scale(rx, ry, rz), x, y, z);
}
export function lathe(g: Parent, m: Ink, x: number, y: number, z: number, profile: number[][], n = 64) {
  return mesh(
    g,
    m,
    new T.LatheGeometry(
      profile.map(([a, b]) => new T.Vector2(a, b)),
      n,
    ),
    x,
    y,
    z,
  );
}
const unit = vec(0, 1, 0);
export function rod(g: Parent, m: Ink, a: XYZ, b: XYZ, r: number, n = 12) {
  const dir = vec(...b).sub(vec(...a));
  const o = cylinder(g, m, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, r, dir.length(), n);
  o.quaternion.setFromUnitVectors(unit, dir.normalize());
  return o;
}
export function cord(g: Parent, m: Ink, pts: XYZ[], r: number, closed = false, steps = pts.length * 4, n = 7) {
  const path = new T.CatmullRomCurve3(
    pts.map(p => vec(...p)),
    closed,
  );
  return mesh(g, m, new T.TubeGeometry(path, steps, r, n, closed));
}
export function bolt(g: Parent, m: Palette, x: number, y: number, z: number, r = 0.266) {
  const o = group(g, x, y, z);
  cylinder(o, m.brass, 0, 0, 0, r, 0.09, 16);
  box(o, m.graphite, 0, 0.047, 0, r * 1.35, 0.01, r * 0.21).rotation.y = rng() * pi;
  return o;
}
// A single buffer per finish and part of the room. Reuse identical source
// geometry while modelling, then let WebGL cull whole sections at once.
export function batch(g: Parent) {
  g.updateWorldMatrix(true, true);
  const inverse = g.matrixWorld.clone().invert();
  const buckets = new Map<Mat, T.BufferGeometry[]>();
  const matrix = new T.Matrix4();
  const old = new Set<T.BufferGeometry>();
  g.traverse(o => {
    if (!(o instanceof T.Mesh)) return;
    const m = o.material as Mat;
    const geo = (o.geometry as T.BufferGeometry)
      .clone()
      .applyMatrix4(matrix.multiplyMatrices(inverse, o.matrixWorld));
    if (!geo.index) geo.setIndex(Array.from({ length: geo.attributes.position.count }, (_, i) => i));
    if (!buckets.has(m)) buckets.set(m, []);
    buckets.get(m)!.push(geo);
    old.add(o.geometry);
  });
  g.clear();
  for (const [m, pieces] of buckets) {
    const joined = mergeGeometries(pieces);
    if (!joined) throw Error('Incompatible geometry in ' + g.name);
    const obj = mesh(g, m, joined);
    obj.castShadow = !m.transparent && !m.userData.noShadow;
    obj.frustumCulled = true;
    for (const part of pieces) part.dispose();
  }
  for (const geo of old) geo.dispose();
}
export function dropCache() {
  boxes.clear();
  paints.clear();
}
