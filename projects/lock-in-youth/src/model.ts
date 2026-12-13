// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { clock, flare, paint, shadow } from './materials';

export const pi = Math.PI,
  half = pi / 2;
export type XYZ = [number, number, number];
export const v = (x: number, y: number, z: number) => new T.Vector3(x, y, z);

export function group(parent: T.Object3D, name: string, x = 0, y = 0, z = 0, angle = 0) {
  const g = new T.Group();
  g.name = name;
  g.position.set(x, y, z);
  g.rotation.y = angle;
  parent.add(g);
  return g;
}
export function mesh(parent: T.Object3D, g: T.BufferGeometry, m: T.Material, x = 0, y = 0, z = 0, angle = 0) {
  const o = new T.Mesh(g, m);
  o.position.set(x, y, z);
  o.rotation.y = angle;
  o.name = m.name || g.type;
  parent.add(o);
  return o;
}

const unit = new T.BoxGeometry();
const plane = new T.PlaneGeometry();
const sphere = new T.SphereGeometry(1, 16, 10);
const cylinders = new Map<number, T.CylinderGeometry>();
export function cylinderGeo(sides: number) {
  if (!cylinders.has(sides)) cylinders.set(sides, new T.CylinderGeometry(1, 1, 1, sides));
  return cylinders.get(sides)!;
}
export function box(
  g: T.Object3D,
  m: T.Material,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  a = 0,
) {
  const o = mesh(g, unit, m, x, y, z, a);
  o.scale.set(w, h, d);
  return o;
}
export function bevel(
  g: T.Object3D,
  m: T.Material,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  r: number,
) {
  return mesh(g, new RoundedBoxGeometry(w, h, d, 3, r), m, x, y, z);
}
export function panel(g: T.Object3D, m: T.Material, x: number, y: number, z: number, w: number, h: number, a = 0) {
  const o = mesh(g, plane, m, x, y, z, a);
  o.scale.set(w, h, 1);
  return o;
}
export function ground(g: T.Object3D, m: T.Material, x: number, y: number, z: number, w: number, d: number) {
  const o = panel(g, m, x, y, z, w, d);
  o.rotation.x = -half;
  return o;
}
export function contact(g: T.Object3D, x: number, y: number, z: number, w: number, d = w) {
  return ground(g, shadow, x, y + 0.002, z, w, d);
}
export function ball(g: T.Object3D, m: T.Material, x: number, y: number, z: number, rx: number, ry = rx, rz = rx) {
  const o = mesh(g, sphere, m, x, y, z);
  o.scale.set(rx, ry, rz);
  return o;
}
export function cylinder(
  g: T.Object3D,
  m: T.Material,
  x: number,
  y: number,
  z: number,
  r: number,
  h: number,
  sides = 32,
) {
  const o = mesh(g, cylinderGeo(sides), m, x, y, z);
  o.scale.set(r, h, r);
  return o;
}
export function tube(g: T.Object3D, m: T.Material, pts: XYZ[], r: number, steps = 28, sides = 8) {
  const curve = new T.CatmullRomCurve3(pts.map((p) => v(...p)));
  return mesh(g, new T.TubeGeometry(curve, steps, r, sides), m);
}
export function lathe(profile: [number, number][], sides = 40) {
  return new T.LatheGeometry(
    profile.map(([r, h]) => new T.Vector2(r, h)),
    sides,
  );
}

export class Batch {
  geometry: T.BufferGeometry;
  material: T.Material;
  private matrices: T.Matrix4[] = [];
  private colors: T.Color[] = [];
  constructor(geometry: T.BufferGeometry, material: T.Material) {
    this.geometry = geometry;
    this.material = material;
  }
  put(x: number, y: number, z: number, sx: number, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0, color?: T.Color) {
    const rotation = new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, 'YXZ'));
    this.matrices.push(new T.Matrix4().compose(v(x, y, z), rotation, v(sx, sy, sz)));
    if (color) this.colors.push(color);
  }
  rod(a: T.Vector3, b: T.Vector3, r: number) {
    const mid = a.clone().lerp(b, 0.5);
    const q = new T.Quaternion().setFromUnitVectors(v(0, 1, 0), b.clone().sub(a).normalize());
    this.matrices.push(new T.Matrix4().compose(mid, q, v(r, a.distanceTo(b), r)));
  }
  finish(parent: T.Object3D) {
    const o = new T.InstancedMesh(this.geometry, this.material, this.matrices.length);
    o.name = this.material.name || this.geometry.type;
    this.matrices.forEach((m, i) => o.setMatrixAt(i, m));
    this.colors.forEach((c, i) => o.setColorAt(i, c));
    if (o.count) parent.add(o);
    return o;
  }
}
export const boxes = (m: T.Material) => new Batch(unit, m);
export const balls = (m: T.Material) => new Batch(sphere, m);
export const rods = (m: T.Material, sides = 8) => new Batch(cylinderGeo(sides), m);
export const cards = (m: T.Material) => new Batch(plane, m);

const glowMap = flare();
export function halo(g: T.Object3D, x: number, y: number, z: number, r: number) {
  const s = new T.Sprite(
    new T.SpriteMaterial({
      map: glowMap,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  );
  const phase = 1.81 * x + 3.7 * y + 2.13 * z;
  s.onBeforeRender = () => {
    s.material.opacity =
      0.92 + 0.05 * Math.sin(1.43 * clock.value + phase) + 0.025 * Math.sin(2.37 * clock.value - phase);
  };
  s.position.set(x, y, z);
  s.scale.set(r, r, 1);
  g.add(s);
  return s;
}

const labels = new Map<string, T.MeshBasicMaterial>();
export function lettering(title: string, color: string, font = '500 92px Arial', tracking = 0) {
  const key = [title, color, font, tracking].join('|');
  if (!labels.has(key)) {
    const map = paint(1024, 128, (c) => {
      c.font = font;
      c.fillStyle = color;
      c.textBaseline = 'middle';
      c.textAlign = 'center';
      c.letterSpacing = tracking + 'px';
      const b = c.measureText(title);
      c.translate(512, 64);
      c.scale(1000 / b.width, 1);
      c.fillText(title, 0, 6);
    });
    labels.set(key, new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false, side: T.DoubleSide }));
  }
  return labels.get(key)!;
}
export function label(
  g: T.Object3D,
  title: string,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  a = 0,
  color = '#fffbee',
  font?: string,
  tracking = 2,
) {
  return panel(g, lettering(title, color, font, tracking), x, y, z, w, h, a);
}

// A hand-drawn serif sign in relief. The cabinet, returns and shadow are separate.
export function logoPaths() {
  const s = new T.Shape();
  s.moveTo(0.56, 0.99);
  s.lineTo(0.54, 0.72);
  s.lineTo(0.506, 0.72);
  s.bezierCurveTo(0.48, 1.06, 0.08, 1.01, 0.097, 0.79);
  s.bezierCurveTo(0.11, 0.62, 0.59, 0.59, 0.59, 0.293);
  s.bezierCurveTo(0.59, 0.08, 0.43, -0.064, 0.15, 0.022);
  s.quadraticCurveTo(0.06, 0.055, 0.046, 0.006);
  s.lineTo(0.014, 0.006);
  s.lineTo(0.014, 0.33);
  s.lineTo(0.047, 0.33);
  s.bezierCurveTo(0.088, -0.055, 0.54, 0.003, 0.476, 0.27);
  s.bezierCurveTo(0.426, 0.46, -0.02, 0.46, 0.008, 0.766);
  s.bezierCurveTo(0.03, 0.97, 0.227, 1.06, 0.44, 0.98);
  s.quadraticCurveTo(0.518, 0.947, 0.53, 0.99);
  const shapes = [s];
  const poly = (pts: number[][]) => {
    const q = new T.Shape(pts.map(([x, y]) => new T.Vector2(x, y)));
    shapes.push(q);
  };
  for (const x of [0.59, 1.67, 2.01]) {
    poly([
      [x, 0.02],
      [x + 0.35, 0.02],
      [x + 0.35, 0.054],
      [x + 0.24, 0.072],
      [x + 0.24, 0.93],
      [x + 0.35, 0.95],
      [x + 0.35, 0.985],
      [x, 0.985],
      [x, 0.95],
      [x + 0.105, 0.93],
      [x + 0.105, 0.072],
      [x, 0.054],
    ]);
  }
  poly([
    [0.79, 0.47],
    [1.238, 0.93],
    [1.14, 0.95],
    [1.14, 0.985],
    [1.49, 0.985],
    [1.49, 0.95],
    [1.368, 0.92],
    [0.992, 0.54],
    [1.38, 0.073],
    [1.477, 0.053],
    [1.477, 0.02],
    [1.08, 0.02],
    [1.08, 0.056],
    [1.18, 0.076],
    [0.888, 0.448],
    [0.79, 0.355],
  ]);
  poly([
    [1.31, 0.46],
    [1.63, 0.46],
    [1.63, 0.535],
    [1.31, 0.535],
  ]);
  return shapes;
}
function signShape() {
  const geo = new T.ExtrudeGeometry(logoPaths(), {
    depth: 0.073,
    bevelSegments: 3,
    bevelSize: 0.008,
    bevelThickness: 0.007,
    curveSegments: 15,
  });
  geo.translate(-1.18, -0.5, 0);
  return geo;
}
export const signGeo = signShape();
export function sign(g: T.Object3D, m: T.Material, x: number, y: number, z: number, h: number, a = 0) {
  const o = mesh(g, signGeo, m, x, y, z, a);
  o.scale.setScalar(h);
  o.name = 'SK-II';
  return o;
}
