// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { BackSide, BoxGeometry, GLSL3, Mesh, ShaderMaterial } from 'three';
import { light, skyShader } from './light';

/** The sky, thin high cloud and the ridge of Inwangsan and Bugaksan behind the roofs. */
export function backdrop(): Mesh {
  const material = new ShaderMaterial({
    glslVersion: GLSL3,
    side: BackSide,
    depthWrite: false,
    uniforms: { ...light },
    vertexShader: /* glsl */ `
      out vec3 way;
      void main() {
        way = position;
        vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.);
        gl_Position = p.xyww;
      }`,
    fragmentShader: /* glsl */ `
      in vec3 way;
      layout(location = 0) out vec4 colour;
      uniform float night;
      ${skyShader}
      float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3. - 2. * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
      }
      float fbm(vec2 p) { float v = 0., a = .5; for (int i = 0; i < 5; i++) { v += a * noise(p); p = p * 2.03 + 7.1; a *= .5; } return v; }
      void main() {
        vec3 d = normalize(way);
        vec3 c = skyAt(vec3(d.x, max(d.y, 0.), d.z));
        float up = max(d.y, .02);
        // Long, faint cloud, seen flat towards the horizon.
        vec2 at = d.xz / (up + .16);
        float veil = smoothstep(.42, .85, fbm(at * vec2(.9, 1.7) + 3.)) * smoothstep(0., .25, d.y);
        c *= 1. + .055 * veil;
        float bearing = atan(d.x, -d.z);
        // North-west: about 340 m high at two kilometres.
        float ridge = .115 * exp(-pow((bearing + .62) / .55, 2.)) + .075 * exp(-pow((bearing - .12) / .34, 2.));
        ridge += .022 * (fbm(vec2(bearing * 9., 2.)) - .5) + .006 * fbm(vec2(bearing * 70., 5.));
        float edge = smoothstep(ridge + .002, ridge - .002, d.y) * step(.03, ridge);
        vec3 far = mix(skyAt(vec3(d.x, .05, d.z)) * .55, zenith * .42, .5);
        c = mix(c, far, edge);
        // Below the roofs there is only haze.
        c = mix(c, skyAt(vec3(d.x, 0., d.z)) * .5, smoothstep(0., -.05, d.y));
        colour = vec4(c, 1.);
      }`,
  });
  const mesh = new Mesh(new BoxGeometry(2, 2, 2), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 10;
  return mesh;
}
