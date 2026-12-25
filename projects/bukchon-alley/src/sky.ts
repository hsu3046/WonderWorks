// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { BackSide, BoxGeometry, GLSL3, Mesh, ShaderMaterial, type Texture } from 'three';
import { light, skyShader } from './light';

/**
 * The sky, thin high cloud, and the city: roofs, hills and towers painted on a ring round the lane.
 * The ring has a real radius, so near roofs slide past it as a visitor walks. Its four quarters lie
 * below one another in one square picture (model/pictures.py).
 */
export function backdrop(city: Texture, cityGlow: Texture): Mesh {
  const material = new ShaderMaterial({
    glslVersion: GLSL3,
    side: BackSide,
    depthWrite: false,
    uniforms: { ...light, city: { value: city }, cityGlow: { value: cityGlow } },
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
      uniform sampler2D city, cityGlow;
      uniform float night, lamps, daylight;
      ${skyShader}
      const vec2 CENTRE = vec2(-6., -4.);
      const float RADIUS = 95., FOOT = -9.5, TALL = 41.;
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
        // Below the roofs there is only haze.
        c = mix(c, skyAt(vec3(d.x, 0., d.z)) * .5, smoothstep(0., -.05, d.y));

        // Where this line of sight meets the ring.
        float flat_ = max(length(d.xz), 1e-4);
        vec2 ahead = d.xz / flat_, o = cameraPosition.xz - CENTRE;
        float b = dot(o, ahead), reach = sqrt(max(b * b - dot(o, o) + RADIUS * RADIUS, 0.)) - b;
        vec2 hit = o + ahead * reach;
        float high = (cameraPosition.y + d.y / flat_ * reach - FOOT) / TALL;
        // Quarters of a turn, from north-west by way of north. The jump behind the visitor must not blur the picture.
        float turn = fract(atan(hit.x, -hit.y) / 6.2831853 + .125) * 4.;
        vec2 hx = dFdx(hit), hy = dFdy(hit);
        vec2 slide = vec2(hit.x * hx.y - hit.y * hx.x, hit.x * hy.y - hit.y * hy.x) / dot(hit, hit) * .63662;
        vec2 climb = -vec2(dFdx(high), dFdy(high)) * (500. / 2048.);
        vec2 spot = vec2((fract(turn) * 90. + 1.) / 92., (floor(turn) + (6. + (1. - clamp(high, 0., 1.)) * 500.) / 512.) * .25);
        vec2 sx = vec2(slide.x * .978, climb.x), sy = vec2(slide.y * .978, climb.y);
        vec4 painted = textureGrad(city, spot, sx, sy);
        float there = painted.a * step(high, 1.) * smoothstep(-.12, .0, high);
        // Lit by the sky above it, and paler the higher it stands in the picture, because that is farther away.
        vec3 facing = normalize(vec3(-ahead.x, .75, -ahead.y));
        vec3 rim = skyAt(vec3(d.x, .06, d.z));
        vec3 lit = painted.rgb * skyOver(facing) * daylight * .72;
        lit = mix(lit, rim * .62, .06 + .34 * smoothstep(.28, .92, high));
        lit += textureGrad(cityGlow, spot, sx, sy).rgb * lamps * (.10 + 1.5 * night);
        c = mix(c, lit, there);
        colour = vec4(c, 1.);
      }`,
  });
  const mesh = new Mesh(new BoxGeometry(2, 2, 2), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 10;
  return mesh;
}
