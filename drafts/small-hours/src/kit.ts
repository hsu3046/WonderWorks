// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Shapes and finishes for everything that stands on the counter. Parts of one finish become one mesh.
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {noiseGlsl, patch} from './glsl';
import {fbm, noise} from './layout';

export type Place = {x?: number; y?: number; z?: number; rx?: number; ry?: number; rz?: number; s?: number | [number, number, number]};
export function matrix({x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1}: Place) {
  const scale = typeof s === 'number' ? new T.Vector3(s, s, s) : new T.Vector3(...s);
  return new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, 'YXZ')), scale);
}

/** Gives every surface the small unevenness that real things have: clouds of tint, pores and a restless normal. */
export function finish<M extends T.MeshStandardMaterial>(material: M, {scale = 1, bump = 0, speck = 0, cloud = .1, rough = .1}: {scale?: number; bump?: number; speck?: number; cloud?: number; rough?: number}) {
  const key = ['finish', scale, bump, speck, cloud, rough, material.type].join();
  patch(material, key, {}, [
    ['common', 'varying vec3 vSpot;'],
    ['begin_vertex', 'vSpot=(modelMatrix*vec4(transformed,1.)).xyz;'],
  ], [
    ['common', noiseGlsl + /* glsl */`varying vec3 vSpot;
      float grit(vec3 p){return noise3(p*${(3.1 * scale).toFixed(2)})*.55+noise3(p*${(8.3 * scale).toFixed(2)})*.30+noise3(p*${(21 * scale).toFixed(2)})*.15;}`],
    ['color_fragment', /* glsl */`
      float cloudy=noise3(vSpot*${(.9 * scale).toFixed(3)});float pores=grit(vSpot);
      diffuseColor.rgb*=1.+${cloud.toFixed(3)}*(cloudy*2.-1.)+${speck.toFixed(3)}*(pores*2.-1.);`],
    ['roughnessmap_fragment', `roughnessFactor=clamp(roughnessFactor+${rough.toFixed(3)}*(pores*2.-1.),.04,1.);`],
    ['normal_fragment_maps', bump ? /* glsl */`{
      vec3 dx=dFdx(vSpot),dy=dFdy(vSpot);float h=grit(vSpot);
      vec3 r1=cross((viewMatrix*vec4(dy,0.)).xyz,normal),r2=cross(normal,(viewMatrix*vec4(dx,0.)).xyz);
      float det=dot((viewMatrix*vec4(dx,0.)).xyz,r1);
      vec3 grad=sign(det)*(dFdx(h)*r1+dFdy(h)*r2);
      normal=normalize(abs(det)*normal-${bump.toFixed(3)}*grad);}` : ''],
  ]);
  return material;
}

/** Collects parts, bakes a colour and the shade near the counter into each, and joins what shares a material. */
export class Kit {
  private readonly parts = new Map<T.Material, T.BufferGeometry[]>();
  /** `floor` is where the thing stands: its foot is darker, as in a room with light from above. */
  add(material: T.Material, geometry: T.BufferGeometry, place: Place | T.Matrix4 = {}, color: T.ColorRepresentation = 0xffffff, floor = 0) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    g.applyMatrix4(place instanceof T.Matrix4 ? place : matrix(place));
    const position = g.getAttribute('position'), n = position.count, tint = new T.Color(color), colors = new Float32Array(n * 3);
    const own = g.getAttribute('color') as T.BufferAttribute | undefined, normal = g.getAttribute('normal');
    for (let i = 0; i < n; i++) {
      const y = position.getY(i) - floor, up = normal.getY(i);
      const shade = Number.isFinite(floor) ? .5 + .5 * T.MathUtils.smoothstep(y, -.2, 3.4 - 2.2 * Math.max(0, up)) : 1;
      colors[i * 3] = tint.r * shade * (own ? own.getX(i) : 1);
      colors[i * 3 + 1] = tint.g * shade * (own ? own.getY(i) : 1);
      colors[i * 3 + 2] = tint.b * shade * (own ? own.getZ(i) : 1);
    }
    g.setAttribute('color', new T.BufferAttribute(colors, 3));
    if (!g.getAttribute('uv')) g.setAttribute('uv', new T.BufferAttribute(new Float32Array(n * 2), 2));
    for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'color', 'uv'].includes(name)) g.deleteAttribute(name);
    const list = this.parts.get(material);
    if (list) list.push(g); else this.parts.set(material, [g]);
  }
  build(parent: T.Object3D, shadow = true) {
    for (const [material, list] of this.parts) {
      const mesh = new T.Mesh(mergeGeometries(list), material);
      mesh.castShadow = shadow && !material.transparent;
      mesh.receiveShadow = shadow;
      parent.add(mesh);
      for (const g of list) g.dispose();
    }
    this.parts.clear();
  }
}

export const box = (w: number, h: number, d: number, r = .2, detail = 3) => new RoundedBoxGeometry(w, h, d, detail, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
export const lathe = (points: readonly (readonly [r: number, y: number])[], segments = 48) => new T.LatheGeometry(points.map(([r, y]) => new T.Vector2(r, y)), segments);
export const tube = (points: readonly (readonly [number, number, number])[], r: number, segments = 32, sides = 8, closed = false) =>
  new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p)), closed), segments, r, sides, closed);
export function extrude(shape: T.Shape, depth: number, bevel: number, segments = 3, curve = 24) {
  return new T.ExtrudeGeometry(shape, {depth: Math.max(.001, depth - 2 * bevel), bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: segments, curveSegments: curve}).translate(0, 0, bevel);
}
/** Move every vertex by a smooth noise, then light it anew. */
export function warp(geometry: T.BufferGeometry, amount: number, scale: number, seed = 0, flat = false) {
  const p = geometry.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = scale;
    p.setXYZ(i, x + amount * (fbm(y * k + seed, z * k + 3) - .5) * 2, flat ? y : y + amount * (fbm(x * k + 7, z * k + seed) - .5) * 2, z + amount * (fbm(x * k + seed + 5, y * k) - .5) * 2);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** A baked round with cracks and chips of chocolate, lying flat with its foot at zero. */
export function cookie(kit: Kit, dough: T.Material, chip: T.Material, r: number, h: number, place: T.Matrix4, random: () => number, floor: number) {
  const seed = random() * 90, geometry = new T.SphereGeometry(1, 40, 16), p = geometry.getAttribute('position');
  const top = (x: number, z: number) => {
    const l = Math.min(1, Math.hypot(x, z) / r);
    return h * ((1 - l ** 5) ** .5 * .82 + .30 * (fbm(x * .9 + seed, z * .9, 3) - .5) * (1 - l ** 4));
  };
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x);
    const l = Math.min(1, Math.hypot(x, z)) ** .72 * r * (1 + .045 * (noise(Math.cos(a) * 2 + seed, Math.sin(a) * 2) - .5) * 2);
    const u = Math.cos(a) * l, v = Math.sin(a) * l;
    p.setXYZ(i, u, y >= 0 ? Math.max(.12 * h, top(u, v)) : 0, v);
  }
  geometry.computeVertexNormals();
  const warm = random();
  kit.add(dough, geometry, place, new T.Color(.60, .335, .135).lerp(new T.Color(.72, .45, .20), warm), floor);
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4 + random(), l = Math.sqrt((i + .5) / 9) * r * .8, x = Math.cos(a) * l, z = Math.sin(a) * l, s = .30 + .20 * random();
    kit.add(chip, new T.IcosahedronGeometry(s, 1).scale(1.15, .72, 1), place.clone().multiply(matrix({x, y: top(x, z) - .04, z, ry: random() * 6, rx: random() * .5})), 0x2c1207, floor);
  }
}

/** A picture drawn by hand in code. */
export function drawing(w: number, h: number, paint: (g: CanvasRenderingContext2D, w: number, h: number) => void, repeat = false) {
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  paint(canvas.getContext('2d')!, w, h);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  if (repeat) map.wrapS = map.wrapT = T.RepeatWrapping;
  return map;
}
