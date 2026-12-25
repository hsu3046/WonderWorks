// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { BufferAttribute, BufferGeometry, DoubleSide, GLSL3, Mesh, ShaderMaterial, Vector3, type Texture } from 'three';
import atlas from './assets/signs.json';
import type { Lane } from './lane';
import { light, skyShader } from './light';

type Name = keyof typeof atlas;
/** Boxes with a lamp inside, and how strongly they shine. */
const lit: Partial<Record<Name, number>> = { store: 0.5, menu: 0.16, booth: 0.55, posters: 0.25 };

/** Lettering on plates, cloth and paper. Names of shops and homes on them are invented. */
export function lettering(signs: Lane['signs'], map: Texture): Mesh {
  const position: number[] = [],
    normal: number[] = [],
    uv: number[] = [],
    day: number[] = [],
    lamp: number[] = [],
    index: number[] = [];
  const used = new Set<string>();
  signs.forEach(({ name, at, sky, lamp: glow }) => {
    // Two noren hang in the shop; the second has its own picture.
    const key = (used.has(name) ? `${name}2` : name) as Name;
    used.add(name);
    const box = atlas[key];
    if (!box) return;
    const [x, y, w, h] = box;
    const p = at.map((v) => new Vector3(...v));
    const n = p[1].clone().sub(p[0]).cross(p[3].clone().sub(p[0])).normalize();
    const o = position.length / 3;
    const corner = [
      [x, y + h],
      [x + w, y + h],
      [x + w, y],
      [x, y],
    ];
    p.forEach((v, i) => {
      v.addScaledVector(n, 0.0015);
      position.push(...v.toArray());
      normal.push(...n.toArray());
      uv.push(...corner[i]);
      day.push(...sky);
      lamp.push(...glow, lit[key] ?? 0);
    });
    index.push(o, o + 1, o + 2, o, o + 2, o + 3);
  });
  const geometry = new BufferGeometry();
  const set = (name: string, data: number[], size: number) =>
    geometry.setAttribute(name, new BufferAttribute(new Float32Array(data), size));
  set('position', position, 3);
  set('normal', normal, 3);
  set('uv', uv, 2);
  set('day', day, 3);
  set('lamp', lamp, 4);
  geometry.setIndex(index);
  const material = new ShaderMaterial({
    glslVersion: GLSL3,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -2,
    uniforms: { ...light, map: { value: map } },
    vertexShader: /* glsl */ `
      in vec3 day;
      in vec4 lamp;
      out vec3 normalAt, dayIn;
      out vec4 lampIn;
      out vec2 at;
      void main() {
        at = uv; normalAt = normal; dayIn = day; lampIn = lamp;
        gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: /* glsl */ `
      in vec3 normalAt, dayIn;
      in vec4 lampIn;
      in vec2 at;
      layout(location = 0) out vec4 colour;
      uniform sampler2D map;
      uniform float lamps, daylight;
      ${skyShader}
      void main() {
        vec4 ink = texture(map, at);
        if (ink.a < .01) discard;
        vec3 base = ink.rgb * .82;
        colour = vec4(base * (dayIn * skyOver(normalAt) * daylight + (lampIn.rgb + lampIn.a) * lamps), ink.a);
      }`,
  });
  const mesh = new Mesh(geometry, material);
  mesh.renderOrder = 5;
  mesh.frustumCulled = false;
  return mesh;
}
