// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Wonderworks / Lock in Youth primitives, extended with metre-based UVs and irradiance.
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Plan } from './plan';
export const pi = Math.PI,
  half = pi / 2,
  v = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
export type Parent = T.Object3D;
export type Mat = T.MeshStandardMaterial;
export function group(g: Parent, name: string, x = 0, y = 0, z = 0, a = 0) {
  const o = new T.Group();
  o.name = name;
  o.position.set(x, y, z);
  o.rotation.y = a;
  g.add(o);
  return o;
}
export function mesh(g: Parent, m: Mat, geo: T.BufferGeometry, x = 0, y = 0, z = 0, a = 0) {
  const o = new T.Mesh(geo, m);
  o.position.set(x, y, z);
  o.rotation.y = a;
  g.add(o);
  return o;
}
export function box(g: Parent, m: Mat, x: number, y: number, z: number, w: number, h: number, d: number, r = 0) {
  const n = (t: number) =>
    m.emissiveIntensity > 1
      ? 1
      : m.map?.name === 'floor'
        ? Math.ceil(t / 0.067)
        : Math.max(1, Math.ceil(t / (Math.min(w, h, d) < 0.036 ? 0.32 : 0.125)));
  const geo = r ? new RoundedBoxGeometry(w, h, d, 2, r) : new T.BoxGeometry(w, h, d, n(w), n(h), n(d));
  return mesh(g, m, geo, x, y, z);
}
export function ball(g: Parent, m: Mat, x: number, y: number, z: number, w: number, h = w, d = w) {
  return mesh(g, m, new T.SphereGeometry(1, 32, 20).scale(w, h, d), x, y, z);
}
export function cyl(g: Parent, m: Mat, x: number, y: number, z: number, r: number, h: number, n = 24, bot = r) {
  return mesh(g, m, new T.CylinderGeometry(r, bot, h, n, Math.ceil(h / 0.3)), x, y, z);
}
export function line(g: Parent, m: Mat, a: number[], b: number[], r: number, n = 10) {
  const p = new T.Vector3().fromArray(a),
    q = new T.Vector3().fromArray(b),
    mid = p.clone().lerp(q, 0.5);
  const obj = cyl(g, m, mid.x, mid.y, mid.z, r, p.distanceTo(q), n);
  obj.quaternion.setFromUnitVectors(v(0, 1, 0), q.sub(p).normalize());
  return obj;
}
export function sheet(g: Parent, m: Mat, nu: number, nv: number, fn: (u: number, t: number) => T.Vector3) {
  const geo = new T.PlaneGeometry(1, 1, nu, nv),
    pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const p = fn((i % (nu + 1)) / nu, Math.floor(i / (nu + 1)) / nv);
    pos.setXYZ(i, p.x, p.y, p.z);
  }
  geo.computeVertexNormals();
  return mesh(g, m, geo);
}
export function random(seed: number) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}
function surface(kind: string) {
  const rand = random(8277),
    c = document.createElement('canvas'),
    n = (c.width = c.height = 1024),
    ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f3f3f3';
  ctx.fillRect(0, 0, n, n);
  const wood = kind === 'wood',
    cloth = kind === 'cloth',
    roof = kind === 'roof',
    floor = kind === 'floor';
  for (let sz = 8; sz <= 512; sz *= 2) {
    const a = document.createElement('canvas');
    a.width = sz;
    a.height = wood ? 1024 : sz;
    const b = a.getContext('2d')!,
      pixels = b.createImageData(sz, a.height);
    for (let i = 0; i < pixels.data.length; i += 4) {
      const l = rand() * 255;
      pixels.data.set([l, l, l, 255], i);
    }
    b.putImageData(pixels, 0, 0);
    ctx.globalAlpha = wood ? 0.1 : floor || roof ? 0.047 : 0.017;
    ctx.drawImage(a, 0, 0, n, n);
  }
  ctx.globalAlpha = 1;
  if (roof || floor)
    for (let i = 0; i < (roof ? 36 : 240); i++) {
      const x = rand() * n,
        y = rand() * n,
        r = roof ? rand() * 107 : rand() * 11;
      ctx.fillStyle = roof ? 'rgba(95,81,65,.14)' : 'rgba(65,59,50,.06)';
      for (let j = 0; j < 72; j++)
        ctx.fillRect(
          x + r * (rand() - rand()),
          y + 0.48 * r * (rand() - rand()),
          rand() * r * 0.18 + 1,
          rand() * r * 0.08 + 1,
        );
    }
  if (cloth || wood)
    for (let i = 0; i < 1024; i += cloth ? 4 : 1) {
      ctx.fillStyle = 'rgba(30,25,20,' + rand() * 0.29 + ')';
      ctx.fillRect(0, i, n, 1);
      if (cloth) ctx.fillRect(i, 0, 1, n);
    }
  const frame = ctx.getImageData(0, 0, n, n);
  for (let i = 0; i < frame.data.length; i += 4) {
    const grain = (rand() - 0.5) * (cloth ? 70 : wood ? 32 : 21);
    for (let j = 0; j < 3; j++) frame.data[i + j] += grain + (wood ? 50 : roof || floor ? 27 : 12);
  }
  ctx.putImageData(frame, 0, 0);
  const t = new T.CanvasTexture(c);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.anisotropy = 4;
  t.name = kind;
  return t;
}
const maps = new Map<string, T.Texture>();
export function paint(name: string, c: string, texture = '', shine = 0) {
  if (texture && !maps.has(texture)) maps.set(texture, surface(texture));
  const map = maps.get(texture) ?? null;
  const m = new T.MeshStandardMaterial({ name, color: c, map, roughness: shine || 0.89, vertexColors: true });
  if (map) {
    m.bumpMap = map;
    m.bumpScale = texture === 'roof' ? 0.003 : 0.00065;
  }
  return m;
}
export function glow(name: string, c: string, intensity: number) {
  const m = paint(name, '#000000');
  m.emissive.set(c);
  m.emissiveIntensity = intensity;
  return m;
}
export function finishes() {
  const fabric = paint('Linen', '#ede9df', 'cloth');
  fabric.side = T.DoubleSide;
  const glass = paint('Glazing', '#f4fbff', '', 0.17);
  glass.transparent = true;
  glass.opacity = 0.19;
  glass.depthWrite = false;
  const alloy = paint('Aluminium', '#aaa8a1', '', 0.34);
  alloy.metalness = 0.24;
  return {
    wall: paint('Limewash', '#f5f3ed', 'wall'),
    roof: paint('Concrete', '#e8e6e1', 'roof'),
    floor: paint('Painted floor', '#e8e5df', 'floor', 0.62),
    cyc: paint('Cyclorama', '#fffefb', 'wall'),
    white: paint('Enamel', '#f8f6ef', '', 0.47),
    grey: paint('Frame', '#d6d5cc', '', 0.54),
    alloy,
    fabric,
    glass,
    oat: paint('Sand drapes', '#d4ba9c', 'cloth'),
    black: paint('Black oak', '#2c2928', 'wood'),
    dark: paint('Graphite', '#1a1a1c', '', 0.48),
    wood: paint('Teak', '#ab6437', 'wood'),
    oak: paint('Ash', '#c59263', 'wood'),
    rust: paint('Terracotta', '#ab5436', 'wall'),
    olive: paint('Sage', '#989877', 'wall'),
    led: glow('Strip lights', '#fff0d4', 4.5),
    red: paint('Vermilion', '#a52f29', '', 0.38),
  };
}
export type Palette = ReturnType<typeof finishes>;
const sq = (x: number) => x * x;
const sat = (x: number) => Math.min(1, Math.max(0, x));
// Sample broad sources on the subdivided surfaces. Keep soft bounce in the mesh for GLB.
export function bake(root: T.Group, p: Plan, exterior = false) {
  const { W, F, H, L, V, Z, A, B, X } = p;
  root.updateMatrixWorld(true);
  const batches = new Map<Mat, T.BufferGeometry[]>();
  const undo = root.matrixWorld.clone().invert(),
    n = new T.Vector3(),
    pt = new T.Vector3();
  root.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    const m = o.material as Mat;
    const geo: T.BufferGeometry = o.geometry;
    geo.applyMatrix4(o.matrixWorld);
    const { position: pos, normal, uv } = geo.attributes,
      colors = new Float32Array(pos.count * 3);
    const t = m.map?.name,
      repeat = t === 'wood' ? 1.4 : t === 'cloth' ? 3.3 : t === 'floor' || t === 'roof' ? 0.255 : 0.51;
    for (let i = 0; i < pos.count; i++) {
      const { x, y, z } = pt.fromBufferAttribute(pos, i);
      n.fromBufferAttribute(normal, i);
      if (t) uv.setXY(i, repeat * (Math.abs(n.x) > 0.66 ? z : x), repeat * (Math.abs(n.y) > 0.66 ? z : y));
      if (exterior) {
        colors.fill(1, i * 3, i * 3 + 3);
        continue;
      }
      const side = sat((z - F + 0.84) / 1.7);
      const zd = Math.max(0.08, z),
        ly = L + V * 0.58 - y;
      let cool = 0;
      for (const u of [A * 0.51, (A + B) * 0.5, (B + W) * 0.5]) {
        const dx = u - x,
          rr = dx * dx + ly * ly + zd * zd;
        const dot = (dx * n.x + ly * n.y - zd * n.z) / Math.sqrt(rr);
        const front = sat((F + 0.55 - z) * 0.82);
        cool +=
          (front * (u > A && u < B ? 0.29 : 1.08) * (sat(dot) * 1.44 + 0.19) * zd) /
          Math.sqrt(rr) /
          (1 + 0.23 * rr);
      }
      const rearWindow = sat((z - F - 0.4) * 0.7) * sat((X + 0.42 - x) * 1.5);
      cool += (rearWindow * (0.28 + 0.65 * sat(-n.x + 0.28 * n.y))) / (1 + 0.27 * (x * x + sq(z - Z + 0.85)));
      cool += (0.36 * sat(n.z + 0.2) * sat((z - Z + 1) * 0.8)) / (1 + 0.4 * sq(x - X * 0.5));
      let warm =
        side * (0.25 + 0.155 * Math.cos((x - A) * 3.8) * Math.exp(-Math.max(0, H - y) * 1.4)) + 0.085 * sat(z / F);
      if (z > F + 0.23 && z < Z) {
        const dx = 1.46 - x,
          dy = 1.96 - y,
          dz = F + 1.27 - z;
        const r2 = dx * dx + dy * dy + dz * dz;
        // Fill from the pendant and the two rows of warm fluorescent tubes.
        warm += (0.225 * sat((dx * n.x + dy * n.y + dz * n.z) / Math.sqrt(r2 + 0.04))) / (1 + r2);
      }
      const edge = Math.min(x, W - x, z, Math.abs(y), H - y);
      const rim =
        1 -
        0.155 *
          Math.exp(
            -Math.max(
              0,
              Math.min(
                Math.abs(n.x) > 0.93 ? 10 : Math.min(x, W - x),
                Math.abs(n.y) > 0.93 ? 10 : Math.min(y, H - y),
                Math.abs(n.z) > 0.93 ? 10 : z,
              ),
            ) / 0.19,
          );

      let base =
        (0.533 + 0.105 * n.y + 0.031 * Math.cos(0.99 * x) + 0.077 * Math.cos(1.1 * z)) *
        (1 - 0.05 * Math.exp(-Math.max(0, edge)));
      const ground = Math.max(0, n.y);
      const overhead = Math.max(0, -n.y);
      const beamDist = Math.min(Math.abs(x - A), Math.abs(x - B), Math.abs(z - F));
      const cover = 1 - 0.23 * overhead * Math.exp(-Math.max(0, beamDist - 0.1) * 3.8) * sat((y - H + 0.46) * 3.5);
      const floorLine = Math.min(Math.hypot(x - A, z - F), Math.hypot(x - B, z - F));
      const col = 1 - 0.36 * Math.exp(-Math.max(0, floorLine - 0.14) * 3.4) * sat((0.5 - y) * 3);
      const shadow = 1 - 0.32 * sat((0.38 - y) * 3) * Math.exp(-Math.abs(z - F) * 3.4) * sat((2.69 - x) * 5);
      const inOffice = z > Z + 0.045 && x > p.office.left && x < p.Y;
      if (inOffice) {
        const distance = p.T - z;
        cool += (0.4 + 0.82 * sat(n.z + 0.35 * n.y)) / (1 + 0.8 * sq(x - p.office.cx) + 0.46 * sq(distance));
        base += 0.21 * sat(n.y + 0.6);
      }
      const shellOcclusion = 1 - 0.13 * Math.exp(-Math.abs(z - Z) * 4) * sat((y - 1.6) * 0.82);
      let shade = rim * (1 - 0.14 * sat(-n.y)) * cover * col * shadow * shellOcclusion;
      if (inOffice) {
        const edge = Math.min(x - p.office.left, p.Y - x, p.T - z, z - Z);
        shade *= 1 - 0.22 * Math.exp(-Math.max(0, edge) * 6);
        if (y < 0.02 && ground > 0.8) {
          for (const f of p.office.furniture) {
            const dx = Math.max(0, Math.abs(x - f.x) - f.w * 0.4),
              dz = Math.max(0, Math.abs(z - f.z) - f.d * 0.4);
            shade *= 1 - 0.42 * Math.exp(-Math.hypot(dx, dz) * 7);
          }
        }
      }
      if (t === 'wood' && z < F && y < 0.833) {
        const inside = sat((0.562 - Math.abs(z - F + 0.765)) * 6);
        base *= 1 - 0.48 * inside;
        cool *= 1 - inside;
        warm *= 1 - inside;
      }
      if (y < 0.1 && ground > 0.8) {
        const skyStrip = Math.exp(-0.34 * sq(z - 1.19));
        cool += skyStrip * (0.22 + 0.12 * Math.sin(x * 0.86)) * (1 - 0.82 * sat((x - A) * 4) * sat((B - x) * 4));
      }
      if (t === 'wall' || t === 'roof') {
        const edgeDistance = Math.min(Math.abs(x - A), Math.abs(x - B), Math.abs(z - F));
        shade *= 1 - 0.11 * Math.exp(-edgeDistance * 3.6) * sat(H - y);
        if (y > H - 0.2) shade *= 1 - 0.17 * Math.exp(-Math.hypot(x - (A + B) / 2, z - F * 0.55) * 1.6);
      }
      if (t === 'cloth') cool += 0.27 * sat(1 - z * 2.1) * (0.76 + 0.24 * Math.cos(x * 38));
      if (t === 'wood' && Math.abs(z - F + 0.765) < 0.65 && y < 0.86) cool *= 0.32;
      colors[i * 3] = (base + warm * 1.14 + cool * 0.89) * shade;
      colors[i * 3 + 1] = (base + warm + cool * 0.995) * shade;
      colors[i * 3 + 2] = (base * 0.985 + warm * 0.76 + cool * 1.13) * shade;
    }
    geo.setAttribute('color', new T.BufferAttribute(colors, 3));
    geo.applyMatrix4(undo);
    if (!batches.has(m)) batches.set(m, []);
    // Preserve shared grid vertices, including the slab and curved fabrics.
    if (!geo.index) geo.setIndex(Array.from({ length: pos.count }, (_, k) => k));
    batches.get(m)!.push(geo);
  });
  root.clear();
  batches.forEach((geos, m) => {
    const geo = mergeGeometries(geos);
    mesh(root, m, geo).name = m.name;
  });
}
