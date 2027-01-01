// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// What lies between the lids of her eyes. In a picture of the whole body an eye is sixty dots wide, and the white, the iris and the lashes
// run into each other. So they are drawn here, by numbers, as sharp as the screen allows from any distance. Brows, lids and make-up stay as
// they were painted, save for a few single hairs, and the outline follows the painted eye. All lengths are millimetres on the model.
import {Vector3, type IUniform} from 'three';
import {HEAD, smaller} from './figure.ts';

/** Between the eyes, and how far from there the middle of each one lies. tools/paint.py cuts 12.5 mm off below, and then she stands lower. */
const MIDDLE = new Vector3(-.0018, 1.4684 - .0125, 0), APART = 35.2;

const declare = /* glsl */`
uniform vec3 faceMiddle; varying vec3 vFaceX, vFaceY; float faceEye = 0.; vec3 faceNormal = vec3(0.);
float faceHash(float x) { return fract(sin(x * 127.1) * 43758.5); }
float faceNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f *= f * (3. - 2. * f); vec4 h = vec4(i.x + i.y * 57.) + vec4(0., 1., 57., 58.); return mix(mix(faceHash(h.x), faceHash(h.y), f.x), mix(faceHash(h.z), faceHash(h.w), f.x), f.y); }
/** Inside where d > 0, with an edge as wide as a dot of the screen and no sharper than \`soft\`. */
float faceEdge(float d, float soft) { float w = max(fwidth(d), soft); return clamp(d / w + .5, 0., 1.); }
/** \`e\`: outwards from the middle of the eye and up. \`side\`: -1 or 1. */
vec3 faceDraw(vec3 skin, vec2 e, float side) {
  float t = (e.x + 16.9) / 34.1, in_ = clamp(t, 0., 1.), line = mix(-6.2, 0., t), dot_ = length(fwidth(e)) * .7;
  float top = line + 20.2 * pow(in_, .6) * pow(1. - in_, .8), low = line - 14.7 * pow(in_, .9) * pow(1. - in_, .6), over = e.y - top, under = low - e.y, within = step(0., t) * step(t, 1.); vec3 c = skin, ink = vec3(.009, .006, .005);
  float ball = faceEdge(-over, .3) * faceEdge(-under, .3) * within;
  if (ball > .001) {
    vec3 white = vec3(.56, .535, .51) * (1. - .5 * smoothstep(7., 17., abs(e.x))); white = mix(white, vec3(.42, .17, .13), .75 * smoothstep(-13.2, -16.4, e.x));
    vec2 p = vec2((e.x + .2) * side, e.y - .4); float r = length(p), a = atan(p.y, p.x), thread = .6 * faceNoise(vec2(a * 11. + 40., r * .5)) + .4 * faceNoise(vec2(a * 23. + 90., r * .8));
    vec3 iris = mix(vec3(.105, .038, .014), vec3(.036, .013, .006), smoothstep(2.9, 6.2, r)) * (.65 + .7 * thread) * (1. + .5 * smoothstep(1.5, -5., p.y)) * (1. - .9 * smoothstep(5.2, 7., r));
    iris = mix(iris, vec3(.0035), 1. - smoothstep(2.35, 2.8 + dot_ * .5, r)); vec3 eye = mix(white, iris, 1. - smoothstep(7. - dot_ * .5, 7.7 + dot_ * .5, r));
    // The upper lid and its lashes throw a shadow on the ball.
    eye *= .16 + .84 * smoothstep(.1, 4.6, -over); eye *= .7 + .3 * smoothstep(0., 1.8, -under);
    eye = mix(eye, vec3(.82, .83, .86), .9 * (1. - smoothstep(.75, 1.2 + dot_ * .5, length(p - vec2(1.9, 1.9)))));
    c = mix(c, eye, ball); faceEye = ball; faceNormal = normalize(vec3(side * e.x / 24., (e.y + 1.) / 20., .92));
  }
  // The liner: thin at the nose, broad at the temple, where it runs out in a point. A faint one below.
  float thick = mix(.6, 2.1, smoothstep(.05, .8, in_)), away = max(0., e.x - 17.2), up = e.x > 17.2 ? e.y - .1 - away * .3 : over, long_ = 1. - smoothstep(0., 3.2, away);
  c = mix(c, ink, .94 * smoothstep(-.02, .05, t) * faceEdge(thick * long_ - abs(up - thick * .6), .6) * step(.001, long_));
  c = mix(c, ink * 2.5, mix(.35, .8, in_) * within * faceEdge(mix(.25, .5, in_) - abs(under - .1), .4));
  return c;
}
/** A painted brow is one dark shape. Close by, the single hairs show in it: up at the nose, and then along. */
vec3 faceBrow(vec3 c, vec2 e) {
  float dark = smoothstep(11.5, 14., e.y) * (1. - smoothstep(.03, .09, dot(c, vec3(.2126, .7152, .0722)))), a = mix(1.15, -.25, smoothstep(-20., 14., e.x)), dot_ = length(fwidth(e)) * .7; vec2 way = vec2(cos(a), sin(a));
  float hair = faceNoise(vec2(dot(e, vec2(-way.y, way.x)) * 2.3 + 200., dot(e, way) * .2 + 50.));
  return c * (1. + dark * (1. - smoothstep(.2, .5, dot_)) * (.9 * smoothstep(.5, .95, hair) - .3 * smoothstep(.5, .1, hair)));
}
`;

/** Draws the eyes into the shader of the body that carries the head. `x` and `y`: to her left and up, in the numbers of the mesh. */
export function eyes(x: Vector3, y: Vector3): {own: Record<string, IUniform>; vertex(source: string): string; fragment(source: string): string} {
  const at = smaller(MIDDLE.clone());
  return {
    own: {faceMiddle: {value: new Vector3(at.x, at.y, HEAD / 1000)}, faceX: {value: x}, faceY: {value: y}},
    vertex: source => source.replace('#include <common>', '#include <common>\nuniform vec3 faceX, faceY; varying vec3 vFaceX, vFaceY;')
      .replace('#include <skinnormal_vertex>', '#include <skinnormal_vertex>\nvFaceX = normalMatrix * (skinMatrix * vec4(faceX, 0.)).xyz; vFaceY = normalMatrix * (skinMatrix * vec4(faceY, 0.)).xyz;'),
    fragment: source => source.replace('#include <clipping_planes_pars_fragment>', `#include <clipping_planes_pars_fragment>\n${declare}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        { vec2 q = (vLay.xy - faceMiddle.xy) / faceMiddle.z, e = vec2(abs(q.x) - ${APART.toFixed(1)}, q.y); if (vLay.z > .02 && abs(e.x) < 22. && abs(e.y) < 9.) diffuseColor.rgb = faceDraw(diffuseColor.rgb, e, q.x < 0. ? -1. : 1.); else if (vLay.z > .02 && abs(e.x) < 38. && e.y > 9. && e.y < 38.) diffuseColor.rgb = faceBrow(diffuseColor.rgb, e); }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .2, faceEye);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif (faceEye > 0.) { vec3 x = normalize(vFaceX), y = normalize(vFaceY); normal = normalize(mix(normal, normalize(x * faceNormal.x + y * faceNormal.y + cross(x, y) * faceNormal.z), .85 * faceEye)); }'),
  };
}
