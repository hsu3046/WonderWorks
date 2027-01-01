// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Twelve outfits from two bodies, one in a coat and one in a plain top, and from the skirts that hang on either. Colour, cloth and
// how they shine change in the shaders, so that she can change in the dark between two pictures.
import type {Cut as Hang} from './sheets.ts';
import type {Heel, ShoeCut} from './pump.ts';
import type {Flare} from './trunk.ts';
import {Color, Vector2, Vector3, Vector4, type IUniform, type MeshStandardMaterial} from 'three';

/** How light comes back from a surface. `metal` tints the shine with the colour below it, as satin and leather do. */
export interface Finish {colour: number; rough: number; metal?: number; lacquer?: number}
/** Smooth cloth, a glen check with a thin line over it, grained leather, or looped wool. */
export type Weave = 'plain' | 'check' | 'leather' | 'looped';
export type Cloth = Finish & {weave: Weave; dark?: number; line?: number};
/** What the leather of a shoe looks like: smooth, pressed into scales, printed like a snake, cut from the coat, brushed, covered with sparks, or plaited from strips. */
export type Hide = 'smooth' | 'croc' | 'snake' | 'check' | 'suede' | 'sparks' | 'woven';
export interface Shoe extends Finish {
  cut: ShoeCut; /** One strap round the ankle, two, or one with a bar that comes up from the toes. A shoe that is open behind has its own. */ strap?: 'ankle' | 'two' | 'bar'; heel?: Heel;
  hide?: Hide; dark?: number; line?: number;
  /** The point of the shoe, the heel and the straps, where they are not like the rest. */
  cap?: Finish; heelOf?: Finish; strapOf?: Finish;
}
export interface Look {
  name: string;
  /** Undefined where everything stays as it was painted on the model. */
  cloth?: {coat: Cloth; lining: number; knit: Finish; trousers: Finish};
  /** A skirt that closes all round, instead of the skirt of the coat and the trousers. What is left of the coat is a short jacket. */
  skirt?: Cloth & {cut: Exclude<Hang, 'coat' | 'none'>; lining: number; /** Cut in one piece, without the seams between its panels. */ whole?: true};
  /** The second body, in a close top with a round neck. What `cloth` says of the coat then goes for the top. */
  plain?: true;
  belt: Finish; shoe: Shoe; thread: number; nails: number; metal: number; buttons: number;
}

const GOLD = 0xd9a441, SILVER = 0xc9ced6;
const BLACK: Finish = {colour: 0x0d0c0e, rough: .3, lacquer: 1}, COBALT: Finish = {colour: 0x1638bd, rough: .34, lacquer: .8}, TAN: Finish = {colour: 0x7a5230, rough: .45, lacquer: .3}, GILT: Finish = {colour: 0xd6a544, rough: .3, metal: .92}, SILVERED: Finish = {colour: 0xc9ced6, rough: .27, metal: .92};
/** After what was shown for the winter of 2026/27 and the summer of 2027. README.md says what each one follows. */
export const looks: readonly Look[] = [
  {name: 'Midnight wool', cloth: {coat: {colour: 0x323a58, rough: .84, weave: 'plain'}, lining: 0x2c3450, knit: {colour: 0xd4c8b8, rough: .93}, trousers: {colour: 0x2b2a2b, rough: .85}}, belt: {colour: 0x2c3450, rough: .84}, shoe: {cut: 'pump', strap: 'ankle', colour: 0x9c0c12, rough: .34, lacquer: 1}, thread: 0x5e0a0d, nails: 0xa80e14, metal: GOLD, buttons: 0x2b211d},
  {
    name: 'Oxblood leather', belt: {colour: 0x4a0c14, rough: .36, metal: .12}, shoe: {cut: 'vamp', hide: 'croc', colour: 0x6d101d, rough: .3, lacquer: .85}, thread: 0x3a060d, nails: 0x5a0a14, metal: GOLD, buttons: 0x2a070b,
    cloth: {coat: {colour: 0x5a0f19, rough: .4, metal: .1, weave: 'leather'}, lining: 0x2f0a10, knit: {colour: 0x74202b, rough: .92}, trousers: {colour: 0x2b0d12, rough: .8}},
  },
  {
    name: 'Glen check', belt: {colour: 0x19181b, rough: .42}, shoe: {cut: 'pump', strap: 'ankle', hide: 'check', colour: 0xb4b9c0, dark: 0x262529, line: 0x6d737c, rough: .9, cap: BLACK, heelOf: BLACK, strapOf: BLACK}, thread: 0x1a191c, nails: 0x3d0a12, metal: SILVER, buttons: 0x141315,
    cloth: {coat: {colour: 0xbfbfc0, dark: 0x262529, line: 0x7c1f2c, rough: .9, weave: 'check'}, lining: 0x4a141d, knit: {colour: 0x1b1a1d, rough: .92}, trousers: {colour: 0x1a191c, rough: .82}},
  },
  {
    name: 'Cobalt and white', belt: {colour: 0x10309c, rough: .8}, shoe: {cut: 'sling', colour: 0xdcd9d2, rough: .36, lacquer: .5, cap: COBALT, heelOf: COBALT, strapOf: COBALT}, thread: 0xb8b4ab, nails: 0xe9e2dc, metal: SILVER, buttons: 0x0c2075,
    cloth: {coat: {colour: 0x1233a4, rough: .82, weave: 'plain'}, lining: 0x0d2272, knit: {colour: 0xd9d8d5, rough: .92}, trousers: {colour: 0xd9d7d1, rough: .8}},
  },
  {
    name: 'Buttercream satin', belt: {colour: 0xd6be82, rough: .44, metal: .15}, shoe: {cut: 'dorsay', strap: 'ankle', colour: 0xdcc588, rough: .4, metal: .2, heelOf: GILT, strapOf: GILT}, thread: 0xa88d4e, nails: 0xd8b98a, metal: GOLD, buttons: 0xc9a24e,
    cloth: {coat: {colour: 0xdbc58a, rough: .5, metal: .12, weave: 'plain'}, lining: 0xc79a45, knit: {colour: 0xe2d8bf, rough: .92}, trousers: {colour: 0xd8caa2, rough: .74}},
  },
  {
    name: 'Royal purple', belt: {colour: 0x432175, rough: .85}, shoe: {cut: 'pump', strap: 'bar', hide: 'suede', colour: 0x0d6066, rough: .95, cap: {colour: 0x3a1764, rough: .95}, heelOf: {colour: 0x3a1764, rough: .5, lacquer: .4}}, thread: 0x06383c, nails: 0x3a1742, metal: GOLD, buttons: 0x24103f,
    cloth: {coat: {colour: 0x51298a, rough: .95, weave: 'looped'}, lining: 0x0e5359, knit: {colour: 0x3b1a43, rough: .92}, trousers: {colour: 0x2a1330, rough: .8}},
  },
  {
    name: 'Moss suit', belt: {colour: 0x4b4e36, rough: .88}, shoe: {cut: 'sling', heel: 'block', hide: 'snake', colour: 0xc9b890, line: 0x94744a, dark: 0x3a2b1d, rough: .42, lacquer: .35, heelOf: TAN, strapOf: TAN}, thread: 0x6b4d2c, nails: 0x7a2a22, metal: GOLD, buttons: 0x3a4220,
    cloth: {coat: {colour: 0x50533a, rough: .9, weave: 'plain'}, lining: 0x2e301f, knit: {colour: 0xe4dcc8, rough: .92}, trousers: {colour: 0x1a1716, rough: .8}}, skirt: {cut: 'midi', colour: 0x50533a, rough: .9, weave: 'plain', lining: 0x24261a},
  },
  {
    name: 'Leather and check', belt: {colour: 0x141215, rough: .36, metal: .12}, shoe: {cut: 'boot', heel: 'block', colour: 0x5e0c17, rough: .32, lacquer: .8}, thread: 0x35060c, nails: 0x4d0a12, metal: SILVER, buttons: 0x141215,
    cloth: {coat: {colour: 0x17151a, rough: .38, metal: .12, weave: 'leather'}, lining: 0x2a0f14, knit: {colour: 0xd8d6d2, rough: .92}, trousers: {colour: 0x1a1716, rough: .8}}, skirt: {cut: 'midi', colour: 0x8e9096, dark: 0x1f2025, line: 0x3f7391, rough: .82, weave: 'check', lining: 0x2a2226},
  },
  {
    name: 'Lavender evening', belt: {colour: 0x8d7fa8, rough: .5, metal: .12}, shoe: {cut: 'pump', strap: 'ankle', hide: 'sparks', colour: 0xb9b0cf, rough: .3, metal: .9, heelOf: SILVERED, strapOf: SILVERED}, thread: 0x6f6a7c, nails: 0x6d4a63, metal: SILVER, buttons: 0x6f638a,
    cloth: {coat: {colour: 0x9386ae, rough: .55, metal: .12, weave: 'plain'}, lining: 0x5e5378, knit: {colour: 0xd9d3e0, rough: .92}, trousers: {colour: 0x1a1716, rough: .8}}, skirt: {cut: 'long', colour: 0x9e8fbd, rough: .36, metal: .18, weave: 'plain', lining: 0x5a4f73},
  },
  {
    name: 'Scarlet satin dress', plain: true, belt: {colour: 0x9e1119, rough: .58, metal: .1}, shoe: {cut: 'dorsay', strap: 'two', colour: 0xc9ced6, rough: .27, metal: .92}, thread: 0x7a7f88, nails: 0x9c1018, metal: SILVER, buttons: 0x7a0d14,
    cloth: {coat: {colour: 0x9e1119, rough: .6, metal: .08, weave: 'plain'}, lining: 0x4a070b, knit: {colour: 0xa8141c, rough: .5}, trousers: {colour: 0x1a1716, rough: .8}}, skirt: {cut: 'slip', whole: true, colour: 0x9e1119, rough: .54, metal: .1, weave: 'plain', lining: 0x4a070b},
  },
  {
    name: 'Ivory and long leather', plain: true, belt: {colour: 0x2c1811, rough: .36, metal: .12}, shoe: {cut: 'vamp', hide: 'woven', colour: 0x5a3220, rough: .44, lacquer: .15, heelOf: {colour: 0x3a1f14, rough: .32, lacquer: .8}}, thread: 0x2c170d, nails: 0x6b2a1e, metal: GOLD, buttons: 0x2c1811,
    cloth: {coat: {colour: 0xd0c8b8, rough: .92, weave: 'plain'}, lining: 0xa89e8a, knit: {colour: 0xd0c8b8, rough: .92}, trousers: {colour: 0x1a1716, rough: .8}}, skirt: {cut: 'column', colour: 0x3a2016, rough: .38, metal: .12, weave: 'leather', lining: 0x1c0f0a},
  },
  {
    name: 'Emerald and black', plain: true, belt: {colour: 0xc99a45, rough: .3, metal: .9}, shoe: {cut: 'dorsay', hide: 'suede', colour: 0x0e0d0f, rough: .95, cap: GILT, heelOf: GILT}, thread: 0x2a282c, nails: 0x0b4a35, metal: GOLD, buttons: 0x07412e,
    cloth: {coat: {colour: 0x0d5b43, rough: .86, weave: 'plain'}, lining: 0x06291e, knit: {colour: 0x0d5b43, rough: .86}, trousers: {colour: 0x161518, rough: .82}},
  },
];
/** Coat, wool and shoes side by side, for the button that chooses an outfit. */
export function sample({cloth, plain, skirt, shoe}: Look): string {
  const three = [cloth?.coat.colour ?? 0x323a58, (plain ? skirt ?? cloth?.trousers : cloth?.knit)?.colour ?? 0xd8cfc0, shoe.colour].map(c => `#${c.toString(16).padStart(6, '0')}`);
  return `linear-gradient(90deg,${three.map((c, i) => `${c} ${[0, 50, 75][i]}% ${[50, 75, 100][i]}%`).join(',')})`;
}
/** What she comes out in after this outfit. */
export const nextOutfit = (worn: number): number => (worn + 1) % looks.length;
/** The outfit that an address asks for, counted from one, or else the first. */
export const askedOutfit = (look: string | null): number => looks[Number(look) - 1] ? Number(look) - 1 : 0;

const weaves: readonly Weave[] = ['plain', 'check', 'leather', 'looped'], one = <T>(value: T): IUniform<T> => ({value});
/** One set of switches for every piece of her clothes. */
const worn = {
  wearOn: one(0), wearWeave: one(0), wearCoat: one(new Color()), wearDark: one(new Color()), wearLine: one(new Color()), wearLining: one(new Color()), wearKnit: one(new Color()), wearTrousers: one(new Color()),
  wearCoatShine: one(new Vector2()), wearKnitShine: one(new Vector2()), wearTrouserShine: one(new Vector2()),
};
export function wear(look: Look): void {
  const {cloth} = look; worn.wearOn.value = cloth ? 1 : 0; if (!cloth) return;
  const {coat, knit, trousers} = cloth, shine = (to: IUniform<Vector2>, {rough, metal = 0}: Finish): void => { to.value.set(rough, metal); };
  worn.wearWeave.value = weaves.indexOf(coat.weave); worn.wearCoat.value.set(coat.colour); worn.wearDark.value.set(coat.dark ?? coat.colour); worn.wearLine.value.set(coat.line ?? coat.colour);
  worn.wearLining.value.set(cloth.lining); worn.wearKnit.value.set(knit.colour); worn.wearTrousers.value.set(trousers.colour); shine(worn.wearCoatShine, coat); shine(worn.wearKnitShine, knit); shine(worn.wearTrouserShine, trousers);
}
/** Something that is all of one material. Lacquer never goes quite away: a shader without it would be another shader, and she would have to wait for it. */
export function paint(material: MeshStandardMaterial & {clearcoat?: number}, {colour, rough, metal = 0, lacquer = 0}: Finish): void {
  material.color.set(colour); material.roughness = rough; material.metalness = metal; if (material.clearcoat !== undefined) material.clearcoat = Math.max(.001, lacquer);
}

/** How the coat lies on the body as it was modelled: round the waist, down the arms, and in the two halves of the skirt. Metres. */
export interface Cut {middle: Vector3; round: number; shoulder: Vector3; arm: Vector3; waist: number; half: number; first: number; long: number; flare: Flare}

const common = /* glsl */`
uniform float wearOn, wearWeave; uniform vec3 wearCoat, wearDark, wearLine, wearLining, wearKnit, wearTrousers; uniform vec2 wearCoatShine, wearKnitShine, wearTrouserShine; uniform sampler2D wearParts;
float wearMask = 0., wearRough = 0.; vec2 wearShine = vec2(1., 0.);
float wearLight(vec3 c) { return dot(c, vec3(.2126, .7152, .0722)); }
/** How much lighter or darker the painted cloth is here than on the whole. On pale cloth the deep creases of a dark one would look like dirt. */
float wearTone(vec3 painted, float whole, vec3 cloth, float low, float high) { float pale = smoothstep(.05, .6, wearLight(cloth)); return mix(clamp(pow(wearLight(painted) / whole, .8), low, high), 1., pale * .72); }
float wearHash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float wearNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f *= f * (3. - 2. * f); return mix(mix(wearHash(i), wearHash(i + vec2(1, 0)), f.x), mix(wearHash(i + vec2(0, 1)), wearHash(i + 1.), f.x), f.y); }
/** A row of stripes, each \`duty\` of a period wide. Too fine to see, they are an even tone. */
float wearStripe(float x, float period, float duty) { float f = fwidth(x) / period; return mix(clamp((duty * .5 - abs(fract(x / period) - .5)) / max(f, 1e-4) + .5, 0., 1.), duty, smoothstep(.4, 1., f)); }
/** Looped wool: soft lumps that push each other out of line. */
float wearLoop(vec2 m) { vec2 r = mat2(.8, .6, -.6, .8) * m; m += .004 * vec2(wearNoise(r * 170.), wearNoise(r * 170. + 31.)); r += .003 * vec2(wearNoise(m * 240. + 11.), wearNoise(m * 240.)); return .5 * (wearNoise(m * 300.) + wearNoise(r * 190.)); }
/** How the grain of leather or the loops of the wool stand out, in metres. */
float wearHeight(vec2 m) {
  vec2 r = mat2(.8, .6, -.6, .8) * m;
  if (wearWeave < 2.5) return .00009 * (abs(wearNoise(m * 420.) - .5) + abs(wearNoise(r * 260.) - .5)) + .0003 * wearNoise(r * 60.);
  return .0016 * wearLoop(m);
}
vec2 wearSlope = vec2(0.);
/** Glen check: broad and fine stripes take turns both ways, and where broad ones cross they make the dark squares. */
vec3 wearCheck(vec2 m) {
  float bx = wearStripe(m.x, .092, .5), by = wearStripe(m.y, .092, .5);
  float x = mix(wearStripe(m.x, .0077, .5), wearStripe(m.x, .0153, .5), bx), y = mix(wearStripe(m.y, .0077, .5), wearStripe(m.y, .0153, .5), by);
  float dark = clamp(.5 * (x + y) * mix(.62, 1.3, bx * by) + .1 * (bx + by), 0., 1.), over = max(wearStripe(m.x + .023, .184, .02), wearStripe(m.y + .023, .184, .02));
  return mix(mix(wearCoat, wearDark, dark), wearLine, over * .8);
}
/** The cloth of the coat at a place in metres across and along it. */
vec3 wearCloth(vec2 m) {
  float fine = max(fwidth(m.x), fwidth(m.y)), near = 1. - smoothstep(.0008, .003, fine);
  if (wearWeave > 1.5 && fine < .02) { float here = wearHeight(m); wearSlope = near * vec2(wearHeight(m + dFdx(m)) - here, wearHeight(m + dFdy(m)) - here); }
  if (wearWeave < .5) return wearCoat;
  if (wearWeave < 1.5) return wearCheck(m);
  if (wearWeave < 2.5) return wearCoat * (.92 + .16 * wearNoise(m * 26.));
  return wearCoat * mix(1., .5 + wearLoop(m), near) * (.94 + .12 * wearNoise(mat2(.8, .6, -.6, .8) * m * 45.));
}
/** Seen edge-on a face has no size and no slope either. One dot without a number there, and the glow makes the whole screen black. */
vec3 wearBump(vec3 at, vec3 n, float face) { vec3 x = dFdx(at), y = dFdy(at), r = cross(y, n), s = cross(n, x); float d = dot(x, r) * face; vec3 b = abs(d) * n - sign(d) * (wearSlope.x * r + wearSlope.y * s); float most = max(max(abs(b.x), abs(b.y)), abs(b.z)); return most > 1e-18 ? normalize(b / most) : n; }
`;
const set = 'diffuseColor.rgb = mix(diffuseColor.rgb, min(wearNew, vec3(.8)), wearMask);';
interface Piece {declare: string; vertex?: [string, string]; dress: string; own?: Record<string, IUniform>; then?: (source: string) => string; /** The same for the other half of the shader. */ first?: (source: string) => string}
function tailor(material: MeshStandardMaterial, key: string, {declare, vertex, dress, own = {}, then = s => s, first = s => s}: Piece): void {
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, worn, own);
    shader.vertexShader = first(shader.vertexShader);
    if (vertex) shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\n${vertex[0]}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${vertex[1]}`);
    shader.fragmentShader = then(shader.fragmentShader).replace('#include <common>', `#include <common>\n${declare}\n${common}`)
      .replace('#include <map_fragment>', `#include <map_fragment>\nif (wearOn > .5) { vec3 wearNew = vec3(0.); ${dress} ${set} }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, wearShine.x, wearMask);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, wearShine.y, wearMask);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif (wearOn > .5 && wearWeave > 1.5) normal = wearBump(-vViewPosition, normal, faceDirection);');
  };
  material.customProgramCacheKey = () => `wear-${key}`;
}
const whole = (colour: string): string => { const c = new Color(colour); return (c.r * .2126 + c.g * .7152 + c.b * .0722).toFixed(5); }, metres = (v: number): string => v.toFixed(5);

/** The light of cloth in the picture of a body where it is neither in shadow nor bright: GREY in tools/borders.py. */
const GREY = .3;
/** A modelled body. Its picture holds the light and dark of the cloth, and a small one where each part ends; `lay` and `sleeve` tell where each point lay before she moved. */
export function dressBody(material: MeshStandardMaterial, key: string, {middle, round, shoulder, arm}: Cut, own: Record<string, IUniform>, more: (source: string) => string, first?: (source: string) => string): void {
  // Under the hem of the wool the cloth turns towards the floor and stays black. Dark trousers hide that, on pale ones it looks like a drawn line.
  const then = (source: string): string => more(source).replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(mix(normal, normalize(vViewPosition), .42 * wearFold * smoothstep(-.1, .5, -dot(normalize(vNormal), (viewMatrix * vec4(0., 1., 0., 0.)).xyz))));');
  const v = (p: Vector3): string => `vec3(${p.toArray().map(metres).join(', ')})`;
  tailor(material, `body-${key}`, {own,
    vertex: ['attribute vec3 lay; attribute float sleeve; varying vec3 vLay; varying float vSleeve;', 'vLay = lay; vSleeve = sleeve;'], then, ...(first && {first}),
    declare: `varying vec3 vLay; varying float vSleeve; float wearFold = 0.; const float wearGrey = ${GREY.toFixed(2)};`,
    dress: /* glsl */`
      vec3 part = texture2D(wearParts, vMapUv).rgb; vec2 m;
      if (vSleeve > .5) { vec3 p = vec3(abs(vLay.x), vLay.yz) - ${v(shoulder)}, way = ${v(arm)}; float along = dot(p, way); p -= way * along; m = vec2(atan(p.z, p.y) * .06, -along); }
      else m = vec2(atan(vLay.x - ${metres(middle.x)}, vLay.z - ${metres(middle.z)}) * ${metres(round)}, vLay.y);
      // The picture tells how far it is to the edge of the coat and of the wool. So the edge is a clean line from any distance.
      vec2 inside = part.rg * 2. - 1.; float coat = clamp(inside.r / max(fwidth(inside.r), .02) + .5, 0., 1.), knit = min(1. - coat, clamp(inside.g / max(fwidth(inside.g), .02) + .5, 0., 1.)), trousers = (1. - coat - knit) * step(vLay.y, 1.1) * step(vSleeve, .5);
      wearMask = coat + knit + trousers;
      if (wearMask > .001) {
        vec3 cloth = wearCloth(m), painted = mix(vec3(wearGrey), diffuseColor.rgb, part.b); wearSlope *= coat; wearFold = (knit + trousers) * smoothstep(.05, .5, wearLight(wearTrousers)) * step(.82, vLay.y) * step(vLay.y, .95); float on = 1. / wearMask;
        // What lies under an edge is darker close to it.
        float under = 1. - .4 * knit * smoothstep(-1., -.1, inside.r) - .4 * trousers * smoothstep(-1., -.1, max(inside.r, inside.g));
        wearNew = on * under * (coat * cloth * wearTone(painted, wearGrey, wearCoat, .4, 1.35) + knit * wearKnit * wearTone(painted, wearGrey, vec3(0.), .4, 1.12) + trousers * wearTrousers * wearTone(painted, wearGrey, wearTrousers, .4, 1.3));
        wearShine = on * (coat * wearCoatShine + knit * wearKnitShine + trousers * wearTrouserShine);
      }`,
  });
}
/** Half of the skirt. Its pictures bring the stitches, the pocket and the seams; the cloth and the colour come from here. */
export function dressSkirt(material: MeshStandardMaterial, front: 0 | 1, inside: boolean, {waist, half, first, long, flare}: Cut, painted: {cloth: string; lining?: string; facing?: string}): void {
  const across = front ? '1. - vMapUv.x' : 'vMapUv.x', at = `float down = 1. - vMapUv.y, from = ${across}; vec2 m = vec2(${front ? '-1.' : '1.'} * ((from - .5) * ${metres(half)} * (1. + ${metres(flare.hip)} * (1. - exp(-down * ${metres(long / flare.soon)})) + ${metres(flare.hem)} * pow(down, ${metres(flare.late)})) + ${metres(half / 2 + first)}), ${metres(waist)} - down * ${metres(long)});`;
  tailor(material, `skirt${front}${inside ? 'in' : 'out'}`, {declare: '', dress: inside
    ? /* glsl */`${at} float facing = from < ${(190 / 1024).toFixed(4)} || down > ${(1 - 70 / 1024).toFixed(4)} ? 1. : 0.; vec3 cloth = wearCloth(m); wearSlope *= facing; wearMask = 1.; wearShine = mix(vec2(.62, 0.), wearCoatShine, facing);
        wearNew = mix(wearLining * wearTone(diffuseColor.rgb, ${whole(painted.lining!)}, vec3(0.), .12, 1.7), cloth * wearTone(diffuseColor.rgb, ${whole(painted.facing!)}, vec3(0.), .12, 1.4), facing);`
    : `${at} wearMask = 1.; wearShine = wearCoatShine; wearNew = wearCloth(m) * wearTone(diffuseColor.rgb, ${whole(painted.cloth)}, vec3(0.), .4, 1.35);`});
}
/** A skirt that closes all round, sewn of `gores` panels: in each the weave runs straight down, so it meets at an angle in the seams, as it does in a real one. */
export function dressRound(material: MeshStandardMaterial, inside: boolean, gores: number, middle: {waist: Vector3; hem: Vector3}): (skirt: NonNullable<Look['skirt']>, round: number, cut: Flare) => void {
  const own = {wearOn: one(1), wearWeave: one(0), wearCoat: one(new Color()), wearDark: one(new Color()), wearLine: one(new Color()), wearCoatShine: one(new Vector2()), wearLining: one(new Color()), wearSize: one(new Vector2()), wearCut: one(new Vector4()), wearSeams: one(1), wearWaist: one(middle.waist), wearHem: one(middle.hem)};
  const right = /* glsl */`float down = 1. - vMapUv.y, gore = vMapUv.x * ${gores.toFixed(1)}, broad = wearSize.x / ${gores.toFixed(1)} * (1. + wearCut.x * (1. - exp(-down * wearCut.y)) + wearCut.z * pow(down, wearCut.w)); vec2 m = vec2((fract(gore) - .5) * broad + floor(gore) * 1.37, -down * wearSize.y);
        float seam = wearSeams * smoothstep(.0035, .0012, (.5 - abs(fract(gore) - .5)) * broad), hem = smoothstep(.0016, .0006, abs((1. - down) * wearSize.y - .022));
        wearMask = 1.; wearShine = wearCoatShine; wearNew = wearCloth(m) * (1. - .45 * seam) * (1. - .22 * hem);`;
  // Little light gets in under a skirt. But where a fold is as narrow as the points are apart, its inside turns outwards, and there it looks like the outside.
  tailor(material, `round${inside ? 'in' : 'out'}`, {declare: 'uniform vec3 wearWaist, wearHem; uniform vec2 wearSize; uniform vec4 wearCut; uniform float wearSeams;', own, dress: inside ? /* glsl */`${right}
        vec3 toCamera = transpose(mat3(viewMatrix)) * vViewPosition, outwards = cameraPosition - toCamera - mix(wearWaist, wearHem, down); float turned = smoothstep(-.42, -.12, dot(normalize(toCamera.xz), normalize(outwards.xz + 1e-5)));
        wearNew = mix(wearLining * mix(.12, .9, down * down * down), wearNew, turned); wearShine = mix(vec2(.7, 0.), wearShine, turned);` : right});
  return ({colour, rough, metal = 0, weave, dark = colour, line = colour, lining, whole: uncut}, round, {hip, soon, hem: last, late, long}) => {
    own.wearSeams.value = uncut ? 0 : 1;
    own.wearWeave.value = weaves.indexOf(weave); own.wearCoat.value.set(colour); own.wearDark.value.set(dark); own.wearLine.value.set(line); own.wearCoatShine.value.set(rough, metal); own.wearLining.value.set(lining); own.wearSize.value.set(round, long); own.wearCut.value.set(hip, long / soon, last, late);
  };
}
/** A band whose picture only brings the stitches. */
export function dressBand(material: MeshStandardMaterial, painted: string): {colour: Color; shine: Vector2} {
  const colour = new Color(), shine = new Vector2();
  tailor(material, 'band', {declare: 'uniform vec3 wearBand; uniform vec2 wearBandShine;', own: {wearBand: one(colour), wearBandShine: one(shine)}, dress: `wearMask = 1.; wearShine = wearBandShine; wearNew = wearBand * wearTone(diffuseColor.rgb, ${whole(painted)}, vec3(0.), .4, 1.35);`});
  return {colour, shine};
}
const hides: readonly Hide[] = ['smooth', 'croc', 'snake', 'check', 'suede', 'sparks', 'woven'];
/**
 * The leather of a shoe over the whole last. `lay` is where a point of it lies while the shoe stands flat, in metres of the last, so that a pattern stays where it is as the
 * toes bend. From the middle line it runs down both sides alike. The check is the one of the coat, at half its size.
 */
export function dressShoe(material: MeshStandardMaterial): (shoe: Shoe) => void {
  const own = {wearOn: one(1), wearWeave: one(2), wearCoat: one(new Color()), wearDark: one(new Color()), wearLine: one(new Color()), shoeHide: one(0), shoeMain: one(new Color()), shoeDark: one(new Color()), shoeLine: one(new Color()), shoeCap: one(new Color()), shoeShine: one(new Vector3()), shoeCapShine: one(new Vector3()), shoeCapped: one(0)};
  tailor(material, 'shoe', {own, vertex: ['attribute vec3 lay; varying vec3 vLay;', 'vLay = lay;'],
    declare: 'varying vec3 vLay; uniform float shoeHide, shoeCapped; uniform vec3 shoeMain, shoeDark, shoeLine, shoeCap, shoeShine, shoeCapShine; float shoeLacquer = 0.; vec3 shoeTilt = vec3(0.);',
    dress: /* glsl */`
      // The nearest two of points strewn over a grid: how far a place is from the furrow between them, and a number for the one it belongs to.
      #define CELLS(p, loose, to) { vec2 at = floor(p); vec3 two = vec3(9., 9., 0.); for (int i = -1; i < 2; i++) for (int j = -1; j < 2; j++) { vec2 c = at + vec2(i, j), q = c + .5 + loose * (vec2(wearHash(c), wearHash(c + 57.)) - .5) - (p); float d = length(q); if (d < two.x) two = vec3(d, two.x, wearHash(c + 13.)); else if (d < two.y) two.y = d; } to = vec2(two.y - two.x, two.z); }
      vec2 m = vec2(abs(vLay.x) - vLay.y, vLay.z), f; float fine = max(fwidth(m.x), fwidth(m.y)), near = 1. - smoothstep(.0006, .0022, fine);
      wearMask = 1.; wearNew = shoeMain; wearShine = shoeShine.xy; shoeLacquer = shoeShine.z;
      if (shoeHide > .5 && shoeHide < 1.5) {
        // Broad scales over the toes, in rows, and smaller round ones down the sides.
        vec2 p = vec2(m.x / .0066, m.y / .0052), dx = dFdx(p), dy = dFdy(p); vec2 h, v; CELLS(p, .55, f) CELLS(p + dx, .55, h) CELLS(p + dy, .55, v)
        float dome = smoothstep(0., .34, f.x); wearNew *= mix(1., mix(.32, 1., dome) * (.86 + .28 * f.y), near); wearSlope = near * .0005 * vec2(smoothstep(0., .34, h.x) - dome, smoothstep(0., .34, v.x) - dome);
      } else if (shoeHide > 1.5 && shoeHide < 2.5) {
        vec2 p = mat2(.7071, .7071, -.7071, .7071) * m / .0031, e = abs(fract(p) - .5), dx = dFdx(p), dy = dFdy(p); float scale = smoothstep(.5, .36, max(e.x, e.y)); vec2 c = mat2(.7071, -.7071, .7071, .7071) * (floor(p) + .5) * .0031;
        // Blotches with a dark rim, tan inside, in two rows that take turns, none like the next; each scale has one colour.
        vec2 q = c + .009 * (vec2(wearNoise(c * 110.), wearNoise(c * 110. + 40.)) - .5), one = (fract(q / vec2(.027, .023)) - .5) * vec2(.027, .023), two = (fract(q / vec2(.027, .023) + .5) - .5) * vec2(.027, .023);
        float blot = min(length(one / vec2(.0072, .0082)), length(two / vec2(.0072, .0082))) + .35 * (wearHash(floor(p)) - .5);
        wearNew = mix(shoeLine, shoeMain, smoothstep(.98, 1.12, blot)); wearNew = mix(wearNew, shoeDark, .8 * smoothstep(.26, .1, abs(blot - .92)));
        wearNew *= mix(1., mix(.5, 1., scale) * (.9 + .2 * wearHash(floor(p))), near);
        vec2 a = abs(fract(p + dx) - .5), b = abs(fract(p + dy) - .5); wearSlope = near * .00028 * vec2(smoothstep(.5, .3, max(a.x, a.y)) - smoothstep(.5, .3, max(e.x, e.y)), smoothstep(.5, .3, max(b.x, b.y)) - smoothstep(.5, .3, max(e.x, e.y)));
      } else if (shoeHide > 2.5 && shoeHide < 3.5) wearNew = wearCheck(m * 2.1);
      else if (shoeHide > 3.5 && shoeHide < 4.5) {
        float nap = .6 * wearNoise(m * vec2(900., 420.)) + .4 * wearNoise(m * 130.); wearNew *= mix(1., .72 + .5 * nap, .4 + .6 * near); wearNew += shoeMain * .7 * pow(1. - saturate(dot(normalize(vNormal), normalize(vViewPosition))), 2.5);
      } else if (shoeHide > 4.5 && shoeHide < 5.5) {
        // Sparks: small flakes that lie a little askew, so that each lights up by itself.
        vec2 p = m / .0011, c = floor(p); vec3 r = vec3(wearHash(c), wearHash(c + 31.), wearHash(c + 77.)) - .5; shoeTilt = r * 1.1 * near; wearNew *= mix(1., .55 + .9 * (r.z + .5), near); wearShine.x = mix(.42, shoeShine.x, near);
      } else if (shoeHide > 5.5) {
        // Strips a few millimetres wide go over and under each other, at an angle to the foot.
        vec2 p = mat2(.7071, .7071, -.7071, .7071) * m / .0058;
        #define PLAIT(p, to) { vec2 q = fract(p) - .5; float over = mod(floor((p).x) + floor((p).y), 2.); vec2 g = over > .5 ? q : q.yx; to = sqrt(max(0., 1. - 4.2 * g.x * g.x)) * (1. - 1.4 * g.y * g.y); }
        float here, ha, hb; PLAIT(p, here) PLAIT(p + dFdx(p), ha) PLAIT(p + dFdy(p), hb) wearNew *= mix(.8, mix(.28, 1.08, here), near); wearSlope = near * .0009 * vec2(ha - here, hb - here);
      }
      // The cap ends in a shallow curve, with a dark seam.
      float cap = vLay.z - .1115 - 9. * vLay.x * vLay.x; if (shoeCapped > .5) { float on = smoothstep(-.0002, .0002, cap); wearNew = mix(wearNew, shoeCap, on) * (1. - .6 * smoothstep(.0005, .0001, abs(cap))); wearShine = mix(wearShine, shoeCapShine.xy, on); shoeLacquer = mix(shoeLacquer, shoeCapShine.z, on); wearSlope *= 1. - on; shoeTilt *= 1. - on; }`,
    then: source => source.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(normal + shoeTilt);')
      .replace('#include <clearcoat_normal_fragment_maps>', '#include <clearcoat_normal_fragment_maps>\nclearcoatNormal = normalize(mix(clearcoatNormal, normal, .75));')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.clearcoat *= shoeLacquer;')});
  return shoe => {
    const {hide = 'smooth', colour, dark = colour, line = colour, rough, metal = 0, lacquer = 0, cap} = shoe;
    own.shoeHide.value = hides.indexOf(hide); own.wearCoat.value.set(colour); own.wearDark.value.set(dark); own.wearLine.value.set(line); own.shoeMain.value.set(colour); own.shoeDark.value.set(dark); own.shoeLine.value.set(line); own.shoeShine.value.set(rough, metal, lacquer);
    own.shoeCapped.value = cap ? 1 : 0; if (cap) { own.shoeCap.value.set(cap.colour); own.shoeCapShine.value.set(cap.rough, cap.metal ?? 0, cap.lacquer ?? 0); }
  };
}
