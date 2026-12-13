// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { finish } from './finishes';
import { point, tex } from '../shared/studio';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export type Ink = CanvasRenderingContext2D;
type Paint = number | T.Material;
type XYZ = [number, number, number];
const block = new T.BoxGeometry(),
  plane = new T.PlaneGeometry(),
  drum = new T.CylinderGeometry(0.5, 0.5, 1, 16),
  round = new RoundedBoxGeometry(1, 1, 1, 2, 0.14),
  orb = new T.IcosahedronGeometry(0.5, 1);
const satin = finish(0xffffff, 'paint');
export const alloyTrim = finish(0xb7bcc2, 'steel');

const axis = point(0, 1, 0);
export const coal = 0x333339,
  steel = 0x899097,
  cream = 0xe3ded1,
  orange = 0xf15219,
  trim = 0x535352;
export function light(color: number, power = 1) {
  return new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(power) });
}
export function art(w: number, h: number, draw: (c: Ink) => void, level = 1) {
  const map = tex(w, h, draw);
  map.anisotropy = 8;
  return new T.MeshBasicMaterial({ map, color: new T.Color().setScalar(level) });
}
export function type(
  c: Ink,
  label: string,
  x: number,
  y: number,
  size: number,
  color = '#20232b',
  weight = 650,
  max = 2000,
) {
  c.fillStyle = color;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = weight + ' ' + size + 'px "Helvetica Neue","Hiragino Sans","Yu Gothic",sans-serif';
  c.fillText(label, x, y, max);
}
export function rect(c: Ink, color: string, x: number, y: number, w: number, h: number) {
  c.fillStyle = color;
  c.fillRect(x, y, w, h);
}

// Collect primitives by surface. Each repeated fitting costs one instance, even when tinted.
export class Kit {
  private batches = new Map<T.BufferGeometry, Map<T.Material, { matrix: T.Matrix4; color: T.Color }[]>>();
  put(
    g: T.BufferGeometry,
    p: Paint,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    rot?: T.Quaternion | T.Euler,
  ) {
    let materials = this.batches.get(g);
    if (!materials) this.batches.set(g, (materials = new Map()));
    const mat = typeof p === 'number' ? (p === steel ? alloyTrim : satin) : p;
    let items = materials.get(mat);
    if (!items) materials.set(mat, (items = []));
    const q =
      rot instanceof T.Quaternion ? rot : rot ? new T.Quaternion().setFromEuler(rot) : new T.Quaternion();
    items.push({
      matrix: new T.Matrix4().compose(point(x, y, z), q, point(w, h, d)),
      color: new T.Color(typeof p === 'number' && p !== steel ? p : 0xffffff),
    });
  }
  box(p: Paint, x: number, y: number, z: number, w: number, h: number, d: number, rz = 0, rx = 0) {
    this.put(block, p, x, y, z, w, h, d, new T.Euler(rx, 0, rz));
  }
  soft(p: Paint, x: number, y: number, z: number, w: number, h: number, d: number, rz = 0) {
    this.put(round, p, x, y, z, w, h, d, new T.Euler(0, 0, rz));
  }
  dot(p: Paint, x: number, y: number, z: number, w: number, h: number, d: number) {
    this.put(orb, p, x, y, z, w, h, d);
  }
  bar(p: Paint, a: XYZ, b: XYZ, r: number) {
    const v = point(...b).sub(point(...a)),
      mid = point(...a).lerp(point(...b), 0.5);
    this.put(
      drum,
      p,
      mid.x,
      mid.y,
      mid.z,
      r * 2,
      v.length(),
      r * 2,
      new T.Quaternion().setFromUnitVectors(axis, v.normalize()),
    );
  }
  face(p: Paint, x: number, y: number, z: number, w: number, h: number, ry = 0, rx = 0) {
    this.put(plane, p, x, y, z, w, h, 1, new T.Euler(rx, ry, 0, 'YXZ'));
  }
  build(parent: T.Object3D, shadow = true) {
    for (const [geometry, materials] of this.batches)
      for (const [material, items] of materials) {
        const mesh = new T.InstancedMesh(geometry, material, items.length);
        items.forEach(({ matrix, color }, i) => {
          mesh.setMatrixAt(i, matrix);
          mesh.setColorAt(i, color);
        });
        mesh.castShadow = shadow && geometry !== plane && !material.transparent;
        mesh.receiveShadow = true;
        parent.add(mesh);
      }
    this.batches.clear();
  }
}

const contact = art(128, 128, (c) => {
  const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, '#130d0ac9');
  g.addColorStop(0.48, '#1e161070');
  g.addColorStop(1, '#211a1100');
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
});
contact.transparent = true;
contact.depthWrite = false;
export function shade(k: Kit, x: number, z: number, w: number, d: number) {
  k.face(contact, x, 0.008, z, w, d, 0, -Math.PI / 2);
}

// Batch the two directions separately so all door leaves share one opening cue.
export class DoorPair {
  private leaves = [new Kit(), new Kit()];
  leaf(sign: number) {
    return this.leaves[sign < 0 ? 0 : 1];
  }
  mount(parent: T.Object3D, travel: number, recess: number) {
    const groups = this.leaves.map((kit) => {
      const leaf = new T.Group();
      kit.build(leaf, false);
      parent.add(leaf);
      return leaf;
    });
    return (opening: number) => {
      groups.forEach((leaf, i) =>
        leaf.position.set(
          recess * T.MathUtils.smoothstep(opening, 0, 0.14),
          0,
          (2 * i - 1) * travel * opening,
        ),
      );
    };
  }
}
