// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Guests in the dark: simple seated figures. Their heads turn after the woman who walks.
import {BoxGeometry, BufferAttribute, type BufferGeometry, CapsuleGeometry, Color, Group, InstancedMesh, Matrix4, Quaternion, ShaderMaterial, SphereGeometry, Vector3} from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {UNSEEN} from './mirror.ts';
import {clamp} from './signal.ts';

type P = readonly [number, number, number];
/** One colour channel tells the shader where the clothes are (1) and where the skin is (0). */
function part(geometry: BufferGeometry, cloth: number): BufferGeometry {
  const g = geometry.toNonIndexed(), n = g.getAttribute('position').count; g.deleteAttribute('uv');
  g.setAttribute('cloth', new BufferAttribute(new Float32Array(n).fill(cloth), 1)); return g;
}
/** A limb between two points. */
function limb(a: P, b: P, radius: number, cloth: number, flat = 1): BufferGeometry {
  const from = new Vector3(...a), way = new Vector3(...b).sub(from), g = new CapsuleGeometry(radius, way.length(), 3, 9);
  g.scale(1, 1, flat); g.applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), way.clone().normalize())); g.translate(...from.addScaledVector(way, .5).toArray());
  return part(g, cloth);
}
/** Sitting at the origin on a seat .45 m high, facing +z. */
function sitter(crossed: boolean, slim: number): BufferGeometry {
  const w = .165 * slim, parts = [
    limb([0, .56, -.04], [0, .84, -.035], .168 * slim, 1, .72), limb([-w * .82, .93, -.035], [w * .82, .93, -.035], .088, 1), limb([0, 1.02, -.03], [0, 1.12, -.015], .05, 0),
    limb([-.09, .53, 0], [-.1, .53, .42], .075, 1), limb([-.1, .5, .45], [-.1, .08, .47], .052, 1), limb([-.1, .035, .45], [-.1, .03, .6], .035, 1),
  ];
  if (crossed) parts.push(limb([.09, .56, 0], [-.04, .64, .43], .074, 1), limb([-.05, .6, .46], [.05, .27, .6], .05, 1), limb([.05, .23, .6], [.07, .2, .74], .034, 1));
  else parts.push(limb([.09, .53, 0], [.11, .53, .42], .075, 1), limb([.11, .5, .45], [.11, .08, .47], .052, 1), limb([.11, .035, .45], [.12, .03, .6], .035, 1));
  for (const s of [-1, 1]) parts.push(limb([s * (w + .01), .93, -.035], [s * (w + .062), .7, .035], .06, 1), limb([s * (w + .062), .69, .045], [s * .06, .65, .28], .047, 1), limb([s * .06, .65, .28], [s * .02, .65, .33], .03, 0));
  const seat = new BoxGeometry(.46, .06, .44); seat.translate(0, .42, .02); parts.push(part(seat, 1));
  return mergeGeometries(parts);
}
/** The head around its own joint. Hair counts as cloth: it is dark as well. */
function headOf(long: boolean): BufferGeometry {
  const face = new SphereGeometry(.093, 14, 10); face.scale(.86, 1.16, 1); face.translate(0, .1, .012);
  const hair = new SphereGeometry(.103, 14, 10, 0, Math.PI * 2, 0, Math.PI * .56); hair.scale(.9, 1.13, 1.05); hair.rotateX(-.66); hair.translate(0, .112, -.004);
  const parts = [part(face, 0), part(hair, 1)];
  if (long) parts.push(limb([0, .1, -.065], [0, -.05, -.06], .075, 1, .6));
  return mergeGeometries(parts);
}
const wild = (n: number): number => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };

/** People nearer to the camera than this distance step out of the picture. */
export const veil = {value: 0};
/** How far along the runway she is. */
export const along = {value: 0};
/** Hardly more than outlines: the wall of light touches one side of them, and more of it where she walks. */
const shade = (whole: number): ShaderMaterial => new ShaderMaterial({
  uniforms: {veil, along, size: {value: whole}},
  vertexShader: `attribute float cloth; varying float vCloth, vDeep; varying vec3 vFace, vPoint, vTint; uniform float size;
    void main() {
      vec4 p = instanceMatrix * vec4(position, 1.); vCloth = cloth; vTint = instanceColor; vPoint = p.xyz;
      // Light falls on each guest as on one soft shape, not on every limb by itself.
      vFace = mat3(instanceMatrix) * normalize(mix(normal, normalize(vec3(position.x * 2.4, (position.y - .5 * size) * .9, position.z - .05)), .8 * size));
      vDeep = -(viewMatrix * instanceMatrix * vec4(0., 0., 0., 1.)).z; gl_Position = projectionMatrix * viewMatrix * p;
    }`,
  fragmentShader: `uniform float veil, along; varying float vCloth, vDeep; varying vec3 vFace, vPoint, vTint;
    void main() {
      float there = smoothstep(veil - .5, veil + .3, vDeep), grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))); if (grain >= there) discard;
      vec3 n = normalize(vFace), eye = normalize(cameraPosition - vPoint), wall = normalize(vec3(3.3 - vPoint.x, .7, along * .5 + vPoint.z * .5 - vPoint.z));
      float lit = smoothstep(-.1, 1., dot(n, wall)), rim = pow(1. - max(dot(n, eye), 0.), 3.), near = .35 + .65 * exp(-pow((vPoint.z - along) / 3., 2.)), top = smoothstep(-.2, 1.1, n.y);
      vec3 base = mix(vec3(.13, .08, .058), vTint, vCloth);
      gl_FragColor = vec4(base * (.03 + vec3(1., .8, .64) * .2 * lit * lit * near + .05 * top * top) + vec3(1., .8, .62) * rim * (.05 * lit * near + .004), 1.);
    }`,
});

export class Crowd extends Group {
  private readonly heads: {mesh: InstancedMesh; at: Vector3[]; yaw: number[]}[] = [];
  /** Where a camera may flash. */
  readonly lenses: Vector3[] = [];

  constructor() {
    super();
    const seats: {p: Vector3; yaw: number}[] = [];
    // Three rows along the walk, and a stand for the press at its end.
    for (let row = 0; row < 3; row++) for (let i = 0; i < 25; i++) {
      const n = row * 40 + i; if (wild(n + 5) < .07) continue;
      seats.push({p: new Vector3(-2.75 - row * .92 + (wild(n) - .5) * .06, -.3 + row * .24, -3.4 + i * .6 + (row % 2) * .3 + (wild(n + .5) - .5) * .08), yaw: Math.PI / 2 + (wild(n + .7) - .5) * .2});
    }
    for (let row = 0; row < 3; row++) for (let i = 0; i < 8; i++) {
      const n = 300 + row * 40 + i, p = new Vector3(-2 + i * .58 + (row % 2) * .28 + (wild(n) - .5) * .07, -.3 + row * .32, 11.7 + row * .8); seats.push({p, yaw: Math.PI + (wild(n + .7) - .5) * .16});
      if ((i + row) % 2) this.lenses.push(p.clone().add(new Vector3((wild(n) - .5) * .1, 1.17, -.24)));
    }
    seats.filter((_, i) => i % 7 === 3).slice(0, 8).forEach(({p}) => this.lenses.push(p.clone().add(new Vector3(.25, 1.12, 0))));

    const body = shade(1), head = shade(.25), m = new Matrix4(), q = new Quaternion(), up = new Vector3(0, 1, 0), size = new Vector3(), colour = new Color();
    for (let kind = 0; kind < 4; kind++) {
      const mine = seats.filter((_, i) => Math.floor(wild(i + 11) * 4) === kind); if (!mine.length) continue;
      const bodies = new InstancedMesh(sitter(kind % 2 === 1, kind < 2 ? 1 : .88), body, mine.length), heads = new InstancedMesh(headOf(kind > 1), head, mine.length), at: Vector3[] = [], yaw: number[] = [];
      mine.forEach((seat, i) => {
        const n = seat.p.x * 13.7 + seat.p.z * 7.3, tall = .95 + .1 * wild(n), dark = .02 + .16 * wild(n + 2) ** 2;
        bodies.setMatrixAt(i, m.compose(seat.p, q.setFromAxisAngle(up, seat.yaw), size.setScalar(tall)));
        colour.setHSL(.55 + .5 * wild(n + 3), .14, dark); bodies.setColorAt(i, colour); heads.setColorAt(i, colour.multiplyScalar(.45));
        at.push(new Vector3(0, 1.13 * tall, -.01).applyAxisAngle(up, seat.yaw).add(seat.p)); yaw.push(seat.yaw);
      });
      for (const mesh of [bodies, heads]) { mesh.frustumCulled = false; mesh.layers.set(UNSEEN); this.add(mesh); }
      this.heads.push({mesh: heads, at, yaw});
    }
  }

  /** Every head follows her, as far as a neck turns. */
  watch(x: number, z: number): void {
    along.value = z;
    const m = new Matrix4(), q = new Quaternion(), up = new Vector3(0, 1, 0), one = new Vector3(1, 1, 1);
    for (const {mesh, at, yaw} of this.heads) {
      at.forEach((p, i) => {
        const wish = Math.atan2(x - p.x, z - p.z) - yaw[i]!, turn = clamp(Math.atan2(Math.sin(wish), Math.cos(wish)), -1.15, 1.15) * (.8 + .2 * wild(i));
        mesh.setMatrixAt(i, m.compose(p, q.setFromAxisAngle(up, yaw[i]! + turn), one));
      });
      mesh.instanceMatrix.needsUpdate = true;
    }
  }
}
