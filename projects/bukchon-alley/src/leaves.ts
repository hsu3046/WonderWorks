// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { DoubleSide, GLSL3, ShaderMaterial, type Texture } from 'three';
import { light, skyShader } from './light';

/** Juniper sprays: cut-out cards with their own baked light, stirred by a little wind. */
export function foliage(map: Texture, reach: number, samples: boolean): ShaderMaterial {
  return new ShaderMaterial({
    glslVersion: GLSL3,
    side: DoubleSide,
    alphaToCoverage: samples,
    defines: samples ? { SAMPLED: 1 } : {},
    uniforms: { ...light, map: { value: map }, reach: { value: reach } },
    vertexShader: /* glsl */ `
      in vec4 face, tint, sky, lamp;
      uniform float reach, time;
      out vec3 place, normalAt, tone, lampIn;
      out vec2 at;
      out float open;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.);
        at = uv * reach;
        // Card corners at the root stay put; tips move by up to a centimetre.
        float tip = fract(at.y * 2. - .001);
        float gust = .55 + .45 * sin(time * .37 + world.x * .21);
        vec3 p = world.xyz * 2.3;
        world.xyz += vec3(sin(time * 1.9 + p.x + p.y), .5 * sin(time * 2.3 + p.z), cos(time * 1.6 + p.y + p.z)) * .009 * tip * gust;
        place = world.xyz;
        normalAt = face.xyz;
        tone = tint.rgb * tint.rgb * 4.;
        open = sky.r * sky.r;
        lampIn = lamp.rgb * exp2(lamp.a * 255. - 128.);
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: /* glsl */ `
      in vec3 place, normalAt, tone, lampIn;
      in vec2 at;
      in float open;
      layout(location = 0) out vec4 colour;
      uniform sampler2D map;
      uniform float lamps, daylight;
      ${skyShader}
      void main() {
        // R holds shade between the scales, G how close to the growing tip, B the outline.
        vec4 leaf = texture(map, at);
        // Near, a scale has a crisp edge. Far away its share of the pixel is all that is left.
        vec2 size = at * vec2(textureSize(map, 0));
        float level = max(0., .5 * log2(max(dot(dFdx(size), dFdx(size)), dot(dFdy(size), dFdy(size)))));
        float alpha = leaf.b;
        #ifdef SAMPLED
          float crisp = clamp((alpha - .45) / max(fwidth(alpha), .0001) + .5, 0., 1.);
          alpha = mix(crisp, smoothstep(.04, .72, alpha), clamp(level * .6, 0., 1.));
          if (alpha < .06) discard;
        #else
          if (alpha < mix(.45, .30, clamp(level * .4, 0., 1.))) discard;
          alpha = 1.;
        #endif
        vec3 n = normalize(normalAt), eye = normalize(cameraPosition - place);
        vec3 base = mix(vec3(.050, .064, .043), vec3(.108, .136, .080), leaf.g) * tone * mix(.12, 1.7, leaf.r);
        vec3 day = open * skyOver(n) * daylight;
        // Thin scales let some light through from behind.
        float sheen = pow(1. - abs(dot(n, eye)), 3.) * .05;
        colour = vec4(base * (day * .86 + lampIn * lamps * .5) + day * sheen * leaf.r, alpha);
      }`,
  });
}
