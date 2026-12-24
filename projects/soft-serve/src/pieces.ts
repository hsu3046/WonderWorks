// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {BufferGeometry, CapsuleGeometry, Color, CylinderGeometry, IcosahedronGeometry, LatheGeometry, MeshPhysicalMaterial, SphereGeometry, TorusGeometry, Vector2, Vector3} from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';
import type {ToppingID} from './menu.ts';

const rough = (x: number, y: number, z: number) => Math.sin(x * 3.1 + y * 1.7) * .5 + Math.sin(y * 4.3 - z * 2.9 + 1) * .3 + Math.sin(z * 6.1 + x * 5.3 + 2) * .2;

function shaped(base: BufferGeometry, move: (p: Vector3) => void): BufferGeometry {
  base.deleteAttribute('normal');
  base.deleteAttribute('uv');
  const g = mergeVertices(base, 1e-4), at = g.attributes.position, p = new Vector3();
  for (let i = 0; i < at.count; i++) { move(p.fromBufferAttribute(at, i)); at.setXYZ(i, p.x, p.y, p.z); }
  g.computeVertexNormals();
  return g;
}

/** One piece of each topping, in centimeters. Jars hold hundreds, so theirs are plainer. */
export function pieceGeometry(id: ToppingID, plain = false): BufferGeometry {
  switch (id) {
    case 'sprinkles': return new CapsuleGeometry(.085, .52, plain ? 2 : 4, plain ? 6 : 10);
    case 'chips': return new LatheGeometry([[0, -.2], [.16, -.2], [.25, -.15], [.27, -.06], [.22, .06], [.12, .17], [.05, .27], [0, .33]].map(([x, y]) => new Vector2(x, y)), plain ? 10 : 18);
    case 'peanuts': return shaped(new SphereGeometry(.26, plain ? 10 : 16, plain ? 8 : 12), p => {
      // Half a nut: domed on one side, nearly flat on the other.
      p.y *= p.y < 0 ? .22 : .72; p.x *= 1.45; p.z *= .9;
      p.multiplyScalar(1 + .06 * rough(p.x * 9, p.y * 9, p.z * 9));
    });
    case 'marshmallows': return new RoundedBoxGeometry(.56, .5, .56, plain ? 2 : 4, .2);
    case 'stars': return shaped(new IcosahedronGeometry(.2, plain ? 3 : 5), p => {
      // Konpeito: a sugar ball covered with rounded bumps.
      const n = p.clone().normalize();
      let bump = 0;
      for (let i = 0; i < 18; i++) {
        const y = 1 - (i + .5) / 9, r = Math.sqrt(1 - y * y), a = i * 2.39996;
        bump = Math.max(bump, Math.exp(-(1 - n.dot(new Vector3(Math.cos(a) * r, y, Math.sin(a) * r))) * 26));
      }
      p.multiplyScalar(.86 + bump * .52);
    });
    case 'cookies': return shaped(new IcosahedronGeometry(.22, 1), p => {
      const k = 1 + .55 * rough(p.x * 7, p.y * 7, p.z * 7);
      p.set(p.x * k * 1.15, p.y * k * .7, p.z * k);
    }).toNonIndexed();
    case 'berries': return shaped(new RoundedBoxGeometry(.44, .36, .4, plain ? 2 : 3, .1), p => { p.multiplyScalar(1 + .13 * rough(p.x * 8, p.y * 8, p.z * 8)); });
    case 'loops': return new TorusGeometry(.25, .105, plain ? 7 : 12, plain ? 14 : 24);
  }
}
/** Longest and shortest half of a piece, so that it settles flat. */
export const LYING: Record<ToppingID, 'long' | 'flat' | 'any'> = {sprinkles: 'long', chips: 'flat', peanuts: 'flat', marshmallows: 'any', stars: 'any', cookies: 'flat', berries: 'any', loops: 'flat'};

export function pieceMaterial(id: ToppingID): MeshPhysicalMaterial {
  const m = new MeshPhysicalMaterial({roughness: .5});
  if (id === 'sprinkles') Object.assign(m, {roughness: .34, clearcoat: .6, clearcoatRoughness: .2});
  if (id === 'chips') Object.assign(m, {roughness: .32, clearcoat: .3, clearcoatRoughness: .3});
  if (id === 'stars') Object.assign(m, {roughness: .3, clearcoat: .7, clearcoatRoughness: .25});
  if (id === 'marshmallows') Object.assign(m, {roughness: .85, sheen: .5, sheenRoughness: .6, sheenColor: new Color('#ffffff')});
  if (id === 'cookies') { m.roughness = .95; m.flatShading = true; }
  if (id === 'peanuts') Object.assign(m, {roughness: .45, clearcoat: .25, clearcoatRoughness: .4});
  if (id === 'loops') m.roughness = .72;
  return m;
}
export const cylinderCore = (r: number, h: number): BufferGeometry => new CylinderGeometry(r, r, h, 48);
