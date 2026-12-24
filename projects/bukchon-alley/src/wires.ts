// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { BufferAttribute, BufferGeometry, GLSL3, Mesh, ShaderMaterial, Vector2 } from 'three';
import type { Lane } from './lane';
import { light, skyShader } from './light';

/**
 * Overhead cables. A cable thinner than a pixel is drawn one pixel wide and faded by the
 * difference, so it neither breaks up nor grows heavier with distance.
 */
export function cables(wires: Lane['wires'], pixels: { value: Vector2 }): Mesh {
  const position: number[] = [],
    next: number[] = [],
    side: number[] = [],
    index: number[] = [];
  for (const { r, at } of wires) {
    at.forEach((p, i) => {
      const o = position.length / 3;
      const a = at[Math.max(0, i - 1)],
        b = at[Math.min(at.length - 1, i + 1)];
      for (const s of [-1, 1]) {
        position.push(...p);
        next.push(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
        side.push(s, r);
      }
      if (i) index.push(o - 2, o - 1, o, o - 1, o + 1, o);
    });
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  geometry.setAttribute('along', new BufferAttribute(new Float32Array(next), 3));
  geometry.setAttribute('side', new BufferAttribute(new Float32Array(side), 2));
  geometry.setIndex(index);
  const material = new ShaderMaterial({
    glslVersion: GLSL3,
    transparent: true,
    depthWrite: false,
    side: 2,
    uniforms: { ...light, pixels },
    vertexShader: /* glsl */ `
      in vec3 along;
      in vec2 side;
      uniform vec2 pixels;
      out float cover, across;
      void main() {
        vec4 a = projectionMatrix * modelViewMatrix * vec4(position, 1.);
        vec4 b = projectionMatrix * modelViewMatrix * vec4(position + along * .05, 1.);
        vec2 d = (b.xy / b.w - a.xy / a.w) * pixels;
        d = normalize(d + 1e-6);
        // Radius in pixels; one more on each side for a soft edge.
        float r = side.y * projectionMatrix[1][1] * pixels.y * .5 / max(a.w, .05);
        float wide = max(r, .5);
        cover = min(r / .5, 1.);
        across = side.x * (wide + 1.) / wide;
        a.xy += vec2(-d.y, d.x) * side.x * (wide + 1.) * 2. / pixels * a.w;
        gl_Position = a;
      }`,
    fragmentShader: /* glsl */ `
      in float cover, across;
      layout(location = 0) out vec4 colour;
      ${skyShader}
      void main() {
        float edge = fwidth(across);
        float line = 1. - smoothstep(1. - edge * .5, 1. + edge * .5, abs(across));
        colour = vec4(zenith * .035, line * cover * .96);
      }`,
  });
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 20;
  return mesh;
}
