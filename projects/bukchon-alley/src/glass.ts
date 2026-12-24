// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Window panes. They mirror the lane, corrected for where each pane stands in it.
import {
  BufferAttribute,
  BufferGeometry,
  GLSL3,
  Mesh,
  ShaderMaterial,
  Vector3,
  type CubeTexture,
  type IUniform,
} from 'three';
import type { Lane, PaneKind } from './lane';
import { light, skyShader } from './light';

const KINDS: PaneKind[] = ['sky', 'dark', 'frost', 'warm', 'cafe', 'clear'];
export const room = { lane: { value: null as CubeTexture | null }, eye: { value: new Vector3() } };

const vertexShader = /* glsl */ `
  in vec4 pane;
  out vec3 place, normalAt;
  out vec2 at;
  flat out int kind;
  flat out float seed;
  void main() {
    kind = int(pane.x + .5);
    seed = pane.y;
    at = uv;
    vec4 world = modelMatrix * vec4(position, 1.);
    place = world.xyz;
    normalAt = normal;
    gl_Position = projectionMatrix * viewMatrix * world;
  }`;
const fragmentShader = /* glsl */ `
  in vec3 place, normalAt;
  in vec2 at;
  flat in int kind;
  flat in float seed;
  layout(location = 0) out vec4 colour;
  uniform samplerCube lane;
  uniform vec3 eye;
  uniform float night, lamps;
  ${skyShader}
  /** Where a ray leaves the block of air between the houses, seen from the probe. */
  vec3 bend(vec3 p, vec3 r) {
    vec3 far = max((vec3(9., 30., 13.) - p) / r, (vec3(-26., -1., -9.) - p) / r);
    float d = min(far.x, min(far.y, far.z));
    return p + r * max(d, .5) - eye;
  }
  void main() {
    vec3 v = normalize(cameraPosition - place);
    vec3 n = normalize(normalAt);
    if (dot(n, v) < 0.) n = -n;
    // Old panes are never quite flat.
    vec3 wave = vec3(sin(place.y * 2.1 + seed * 40.), sin(place.x * 1.7 + place.z * 1.9 + seed * 90.), sin(place.y * 1.3 + seed * 20.));
    vec3 m = normalize(n + wave * .0045);
    vec3 r = reflect(-v, m);
    float f = .045 + .955 * pow(1. - clamp(dot(m, v), 0., 1.), 5.);
    float two = 2. * f / (1. + f);
    vec3 mirror = textureLod(lane, bend(place, r), kind == 2 ? 5. : 0.).rgb;
    // Tall panes look up over the trees, which the probe in the lane cannot know.
    if (kind == 0) mirror = mix(mirror, skyAt(r), smoothstep(.06, .20, r.y));
    vec3 inside = vec3(.004, .0045, .005) * lamps;
    float cover = 1.;
    if (kind == 0) { inside = vec3(.010, .012, .014) + skyOver(n) * .012; two = mix(two, 1., .34); }
    if (kind == 2) { inside = skyOver(n) * .20 + vec3(.55, .42, .27) * lamps * .16 * step(.45, fract(seed * 7.3)); two *= .5; }
    if (kind == 3) {
      // A lit room behind a blind: brighter near the ceiling, with the odd dark piece of furniture.
      float fall = mix(.35, 1., smoothstep(0., 1., at.y));
      float piece = smoothstep(.02, .05, abs(fract(at.x * 2.3 + seed * 5.) - .5) - .12) * .35 + .65;
      inside = vec3(.95, .62, .30) * fall * mix(1., piece, smoothstep(.6, .3, at.y)) * lamps * .62;
    }
    if (kind == 4) { inside = vec3(0.); cover = two; two = 1.; }
    if (kind == 5) { inside = vec3(0.); cover = two; two = 1.; }
    vec3 c = mix(inside, mirror, two);
    // Dust and finger marks catch the light at the lower edge.
    float dust = smoothstep(.25, 0., at.y) * .5 + .5;
    c += skyOver(n) * .006 * dust;
    colour = vec4(c, cover);
  }`;

export function glazing(panes: Lane['panes']): Mesh[] {
  const make = (list: Lane['panes'], transparent: boolean) => {
    const position: number[] = [],
      normal: number[] = [],
      uv: number[] = [],
      pane: number[] = [],
      index: number[] = [];
    list.forEach(({ kind, at }, k) => {
      const [a, b, c, d] = at.map((p) => new Vector3(...p));
      const n = b.clone().sub(a).cross(d.clone().sub(a)).normalize();
      [a, b, c, d].forEach((p, i) => {
        position.push(...p.toArray());
        normal.push(...n.toArray());
        uv.push(+(i === 1 || i === 2), +(i > 1));
        pane.push(KINDS.indexOf(kind), (k * 0.6180339) % 1, 0, 0);
      });
      const o = k * 4;
      index.push(o, o + 1, o + 2, o, o + 2, o + 3);
    });
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
    geometry.setAttribute('normal', new BufferAttribute(new Float32Array(normal), 3));
    geometry.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
    geometry.setAttribute('pane', new BufferAttribute(new Float32Array(pane), 4));
    geometry.setIndex(index);
    const uniforms: Record<string, IUniform> = { ...light, ...room };
    const mesh = new Mesh(
      geometry,
      new ShaderMaterial({
        glslVersion: GLSL3,
        vertexShader,
        fragmentShader,
        uniforms,
        transparent,
        depthWrite: !transparent,
        side: 2,
      }),
    );
    mesh.name = transparent ? 'clear glass' : 'glass';
    return mesh;
  };
  const see = (kind: PaneKind) => kind === 'cafe' || kind === 'clear';
  return [make(panes.filter((p) => !see(p.kind)), false), make(panes.filter((p) => see(p.kind)), true)];
}
