// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// One material draws every solid thing in the lane. Diffuse light comes baked with the vertices,
// relief and colour from a stack of texture layers, age from one map of weather, and reflections
// from a probe in the lane.
import {
  Box2,
  DataArrayTexture,
  DoubleSide,
  GLSL3,
  LinearFilter,
  LinearMipmapLinearFilter,
  NoColorSpace,
  RepeatWrapping,
  RGBAFormat,
  ShaderMaterial,
  SRGBColorSpace,
  Texture,
  Vector2,
  Vector3,
  type IUniform,
  type WebGLRenderer,
} from 'three';
import { light, skyShader } from './light';

interface Look {
  /** Metres that one tile covers. */
  size: number;
  /** Roughness, and how much rougher the hollows are than the ridges. */
  rough: [number, number];
  /** How much darker the hollows are, how strongly broad stains, runs of rain and splashed dirt show. */
  wear: [number, number, number, number];
  /** A finer grain laid over the tile for close looks: whose relief, how often, its slope and its contrast. */
  fine: [string, number, number, number];
  /** The picture of an old surface that lies over the tile: which one, metres across, how much of it, how deep. */
  old?: [string, number, number, number];
}

// The order is shared with LAYERS in model/kit.py and the sizes with SIZE in model/textures.py.
const LOOKS: Record<string, Look> = {
  plain: { size: 1, rough: [0.5, 0.2], wear: [0.08, 0.1, 0.12, 0.45], fine: ['plain', 3.7, 0.5, 0.07] },
  granite: { size: 1.2, rough: [0.8, 0.12], wear: [0.2, 0.13, 0.26, 0.5], fine: ['granite', 3.3, 0.5, 0.16], old: ['stone', 3, 0.75, 0.5] },
  wood: { size: 1.2, rough: [0.7, 0.2], wear: [0.42, 0.26, 0.2, 0.5], fine: ['wood', 3.1, 0.5, 0.2], old: ['timber', 2.4, 0.8, 0.5] },
  clay: { size: 0.8, rough: [0.62, 0.25], wear: [0.24, 0.36, 0.12, 0.35], fine: ['concrete', 5.3, 0.9, 0.14], old: ['roof', 3, 1, 0.35] },
  plaster: { size: 1.6, rough: [0.88, 0.1], wear: [0.08, 0.08, 0.26, 0.55], fine: ['concrete', 4.1, 0.8, 0.07], old: ['plaster', 3, 1, 0.7] },
  asphalt: { size: 1.5, rough: [0.88, 0.16], wear: [0.26, 0.07, 0, 0], fine: ['granite', 3.1, 0.35, 0.14], old: ['asphalt', 4, 0.85, 0.7] },
  brick: { size: 1.2, rough: [0.86, 0.12], wear: [0.26, 0.2, 0.3, 0.6], fine: ['concrete', 5.1, 1.2, 0.16], old: ['brick', 6, 0.34, 0] },
  paver: { size: 1.2, rough: [0.8, 0.16], wear: [0.3, 0.26, 0, 0.12], fine: ['granite', 3.3, 0.7, 0.18], old: ['asphalt', 3.3, 0.5, 0.3] },
  slate: { size: 1.5, rough: [0.68, 0.16], wear: [0.16, 0.18, 0.34, 0.4], fine: ['granite', 3.9, 0.6, 0.16], old: ['concrete', 4, 0.8, 0.4] },
  concrete: { size: 2, rough: [0.86, 0.1], wear: [0.16, 0.18, 0.32, 0.5], fine: ['asphalt', 3.7, 0.45, 0.13], old: ['concrete', 4, 1, 0.7] },
  bark: { size: 0.8, rough: [0.92, 0.06], wear: [0.55, 0.16, 0, 0], fine: ['wood', 2.7, 0.7, 0.24] },
  soil: { size: 0.8, rough: [0.95, 0.04], wear: [0.5, 0.3, 0, 0], fine: ['asphalt', 2.3, 0.8, 0.24], old: ['asphalt', 2, 0.6, 0.4] },
  rubble: { size: 1, rough: [0.88, 0.1], wear: [0.42, 0.26, 0.12, 0.35], fine: ['granite', 2.9, 0.8, 0.2], old: ['stone', 3, 0.7, 0.4] },
  glaze: { size: 0.6, rough: [0.5, 0.05], wear: [0.03, 0.09, 0.14, 0.4], fine: ['plain', 2.3, 0.25, 0.04] },
  zinc: { size: 1.5, rough: [0.44, 0.12], wear: [0.03, 0.24, 0.3, 0.4], fine: ['plain', 4.7, 0.35, 0.06], old: ['concrete', 5, 0.35, 0] },
  plank: { size: 1.2, rough: [0.56, 0.22], wear: [0.34, 0.26, 0.22, 0.4], fine: ['wood', 2.9, 0.4, 0.18], old: ['timber', 2.4, 0.65, 0.4] },
  hewn: { size: 1.2, rough: [0.84, 0.1], wear: [0.26, 0.1, 0.18, 0.5], fine: ['granite', 3.3, 0.7, 0.2], old: ['stone', 3, 0.65, 0.3] },
};
/** Whole house fronts and garden walls: one picture across a wall, with the light of its windows in the alpha channel. */
const FRONTS = ['front-brick', 'front-tile', 'front-cement', 'front-dark', 'front-villa', 'front-stone', 'walls-hanok', 'walls-garden'];
for (const name of FRONTS) LOOKS[name] = { size: 1, rough: [0.86, 0], wear: [0, 0.08, 0, 0.3], fine: ['concrete', 7, 0.35, 0.1] };
/** Pictures of worn surfaces, each evened out to the same brightness. */
export const OLD = ['asphalt', 'plaster', 'concrete', 'stone', 'roof', 'timber', 'brick'];
export const LAYERS = Object.keys(LOOKS);
/** The layers that have a relief of their own; the fronts bring theirs in the picture. */
export const TILED = LAYERS.filter((name) => !FRONTS.includes(name));
const looks = Object.values(LOOKS);
const id = (name: string) => LAYERS.indexOf(name);
const list = (type: string, rows: number[][]) =>
  `${type}[${rows.length}](${rows.map((row) => (row.length > 1 ? `${type}(${row.map((v) => v.toFixed(3)).join(',')})` : row[0].toFixed(3))).join(',')})`;

export async function picture(url: string, size?: number): Promise<ImageBitmap> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`A texture could not be loaded (${response.status}).`);
  const blob = await response.blob();
  return createImageBitmap(blob, {
    premultiplyAlpha: 'none',
    colorSpaceConversion: 'none',
    ...(size ? { resizeWidth: size, resizeHeight: size, resizeQuality: 'high' as const } : {}),
  });
}

/**
 * A busy graphics card can stop halfway through making the smaller copies of an image and report
 * nothing. Near walls then turn white and far ones black. Each copy is made from the one before,
 * so a look at the smallest tells whether all of them are there. If not, ask again.
 */
export async function finishCopies(renderer: WebGLRenderer, map: Texture, layers = 0): Promise<void> {
  const gl = renderer.getContext() as WebGL2RenderingContext;
  const { width, height } = map.image as { width: number; height: number };
  const { __webglTexture: id } = renderer.properties.get(map) as { __webglTexture?: WebGLTexture };
  if (!id) return;
  const last = Math.floor(Math.log2(Math.max(width, height)));
  const peek = gl.createFramebuffer();
  const pixel = new Uint8Array(4);
  const empty = () => {
    let found = false;
    renderer.state.bindFramebuffer(gl.FRAMEBUFFER, peek);
    for (let layer = 0; layer < Math.max(1, layers) && !found; layer++) {
      if (layers) gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, id, last, layer);
      else gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, id, last);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) break;
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
      // Memory that was only set aside is clear all through; every image here covers something.
      found = pixel[3] === 0;
    }
    renderer.state.bindFramebuffer(gl.FRAMEBUFFER, null);
    return found;
  };
  const target = layers ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_2D;
  for (let tries = 0; tries < 5 && empty(); tries++) {
    await new Promise((resolve) => setTimeout(resolve, 60 * tries));
    renderer.state.bindTexture(target, id);
    gl.generateMipmap(target);
  }
  gl.deleteFramebuffer(peek);
}

/** Many square images in one texture. Each goes to the graphics card as soon as it is decoded. */
export async function stack(
  renderer: WebGLRenderer,
  urls: string[],
  size: number,
  colour: boolean,
  done: () => void,
): Promise<DataArrayTexture> {
  const array = new DataArrayTexture(null, size, size, urls.length);
  array.format = RGBAFormat;
  array.colorSpace = colour ? SRGBColorSpace : NoColorSpace;
  array.wrapS = array.wrapT = RepeatWrapping;
  array.magFilter = LinearFilter;
  array.minFilter = LinearMipmapLinearFilter;
  array.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  // There is nothing to upload yet, only memory to set aside.
  array.source.dataReady = false;
  array.needsUpdate = true;
  // Room for the smaller copies has to be set aside now.
  array.generateMipmaps = true;
  renderer.initTexture(array);
  const region = new Box2(new Vector2(), new Vector2(size, size));
  let left = urls.length;
  await Promise.all(
    urls.map(async (url, layer) => {
      const image = await picture(url, size);
      const one = new Texture(image);
      one.flipY = false;
      one.colorSpace = array.colorSpace;
      // Smaller copies are made once, after the last layer.
      array.generateMipmaps = --left === 0;
      renderer.copyTextureToTexture(one, array, region, new Vector3(0, 0, layer));
      image.close();
      one.dispose();
      done();
    }),
  );
  await finishCopies(renderer, array, urls.length);
  return array;
}

export const probe = {
  mirror: { value: null as Texture | null },
  mirrorSize: { value: new Vector3() },
};

/** Look up the lane's own reflection. `cubeUV` is Three.js's prefiltered layout. */
export const mirrorShader = /* glsl */ `
#define ENVMAP_TYPE_CUBE_UV
#define CUBEUV_TEXEL_WIDTH mirrorSize.x
#define CUBEUV_TEXEL_HEIGHT mirrorSize.y
#define CUBEUV_MAX_MIP mirrorSize.z
uniform sampler2D mirror;
uniform vec3 mirrorSize;
#include <common>
#include <cube_uv_reflection_fragment>
`;

const vertexShader = /* glsl */ `
in vec4 face, tint, sky, lamp, ray;
uniform float reach;
flat out vec4 kind, wear, fine, old;
out vec4 stand, skinAt;
// At an outline, a corner of the pixel may lie beyond the surface; these must not follow it there.
centroid out vec3 normalAt, tone, skyIn, lampIn, rayAt;
const int COUNT = ${looks.length};
const vec3 SKIN[COUNT] = ${list('vec3', looks.map((l) => [l.size, ...l.rough]))};
const vec4 WEAR[COUNT] = ${list('vec4', looks.map((l) => l.wear))};
const vec4 FINE[COUNT] = ${list('vec4', looks.map((l) => [id(l.fine[0]), l.fine[1], l.fine[2], l.fine[3]]))};
const vec4 AGED[COUNT] = ${list('vec4', looks.map((l) => (l.old ? [OLD.indexOf(l.old[0]), l.old[1], l.old[2], l.old[3]] : [0, 1, 0, 0])))};
void main() {
  int layer = int(tint.a * 255. + .5);
  vec4 world = modelMatrix * vec4(position, 1.);
  normalAt = face.xyz;
  float side = face.w * 127.;
  float gloss = side > 62.5 ? 0. : side / 62.;
  tone = tint.rgb * tint.rgb * 4.;
  // A phone lifts the shade: what sees a tenth of the sky comes out brighter than a tenth.
  skyIn = pow(sky.rgb, vec3(1.42));
  lampIn = lamp.rgb * exp2(lamp.a * 255. - 128.);
  rayAt = ray.xyz;
  wear = WEAR[layer];
  fine = FINE[layer];
  old = AGED[layer];
  // Values travel in fours: some phones carry no more than fifteen sets between the two shaders.
  kind = vec4(SKIN[layer], layer);
  stand = vec4(world.xyz, ray.w * 2.54);
  skinAt = vec4(uv * reach / SKIN[layer].x, gloss, max(side - 63., 0.) * .25);
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

const fragmentShader = /* glsl */ `
precision highp sampler2DArray;
flat in vec4 kind, wear, fine, old;
in vec4 stand, skinAt;
#define layer int(kind.w + .5)
#define skin kind.yz
#define span kind.x
#define place stand.xyz
#define rise stand.w
#define tile skinAt.xy
#define gloss skinAt.z
#define shine skinAt.w
centroid in vec3 normalAt, tone, skyIn, lampIn, rayAt;
layout(location = 0) out vec4 colour;
uniform sampler2DArray albedo, relief, aged;
uniform sampler2D marksA, marksB, weather;
uniform float lamps, daylight, night;
const int PICTURES = ${TILED.length};
const float LEVEL = .30;
${skyShader}
${mirrorShader}

float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
/** A line in a distance field, one pixel soft. */
float cut(float field, float at) {
  float w = max(fwidth(field), .004);
  return smoothstep(at - w, at + w, field);
}

void main() {
  vec3 eye = normalize(cameraPosition - place);
  vec3 g = normalize(normalAt);
  if (dot(g, eye) < 0. && !gl_FrontFacing) g = -g;
  float m = float(layer);
  vec3 px = dFdx(place), py = dFdy(place);
  vec4 whole = texture(albedo, vec3(tile, m));
  vec3 base = whole.rgb * tone;
  // Slopes along the tile, and a height whose average is one half.
  vec3 bump = texture(relief, vec3(tile, m)).rgb;
  bool picture = layer >= PICTURES;
  // The tile runs out of detail within arm's reach; a smaller grain takes over there.
  vec3 grain = texture(relief, vec3(tile * fine.y + .37, fine.x)).rgb;
  if (picture) {
    // What is darker in a picture of a wall mostly lies deeper: joints, cracks, the gap under a sill.
    vec2 ux = dFdx(tile), uy = dFdy(tile);
    const vec3 LUMA = vec3(.3, .6, .1);
    float here = dot(whole.rgb, LUMA);
    float right = dot(textureGrad(albedo, vec3(tile + vec2(.0012, 0.), m), ux, uy).rgb, LUMA);
    float above = dot(textureGrad(albedo, vec3(tile + vec2(0., .0012), m), ux, uy).rgb, LUMA);
    bump = vec3(clamp(.5 - vec2(right - here, above - here) / (here + .06) * .55, .2, .8), .5);
  }
  vec2 slope = bump.rg * 2. - 1.;
  float height = bump.b - .5, tall = 1.;
  // Split stone keeps a dressed margin.
  if (layer == 16) tall = clamp(gloss, 0., 1.);
  slope = slope * tall + (grain.rg * 2. - 1.) * fine.z;
  float hollow = max(1. + wear.x * 2. * height * tall, .12) * (1. + fine.w * 2. * (grain.b - .5));
  base *= hollow;
  float rough = clamp(skin.x - skin.y * height + (layer == 15 || layer == 16 ? 0. : gloss * (gloss < 0. ? .75 : .4)), .05, 1.);
  // Panes in a picture are real glass: their gloss also holds when the lamp behind them goes on.
  bool glazed = picture && gloss < -.6;
  if (glazed) {
    rough = .06;
    slope *= .05;
  }

  // A glazed face is far smoother than the painted metal that shares its grain.
  if (layer == 0 || layer == 13) slope *= clamp(1. + gloss * 1.35, .2, 1.);

  // Which way the wall faces decides how weather and pictures in metres lie on it.
  vec3 way = abs(g);
  bool flat_ = way.y > .72 || layer == 3, along = way.x > way.z;
  vec2 at = flat_ ? place.xz : along ? place.zy : place.xy;
  vec2 ax = flat_ ? px.xz : along ? px.zy : px.xy, ay = flat_ ? py.xz : along ? py.zy : py.xy;
  float open = clamp(dot(skyIn, vec3(.6)), 0., 1.);
  // Rooms are swept and papered; only what the sky sees has weathered.
  float outside = smoothstep(.10, .30, open);
  vec3 dent = vec3(0.);
  if (old.z > 0.) {
    bool grained = old.x == 5.;
    // Boards follow their own grain; everything else lies on the lane in metres, right way up.
    vec2 p = grained ? tile * span / old.y : at * vec2(1., -1.) / old.y;
    vec2 dx = grained ? dFdx(tile) * span / old.y : ax * vec2(1., -1.) / old.y, dy = grained ? dFdy(tile) * span / old.y : ay * vec2(1., -1.) / old.y;
    vec3 one = textureGrad(aged, vec3(p, old.x), dx, dy).rgb;
    // A second look from elsewhere in the picture takes over in patches, so that no stain comes back every few metres.
    vec2 shift = vec2(.37, .61);
    vec3 two = textureGrad(aged, vec3(p * .83 + shift, old.x), dx * .83, dy * .83).rgb;
    float part = smoothstep(.38, .62, noise(at * .55 + 7.) * .7 + dot(one - two, vec3(.4)) + .15);
    vec3 seen = mix(one, two, part) / LEVEL;
    // Its own colours are only hinted at, or dark brick would turn purple.
    seen = mix(vec3(dot(seen, vec3(.3, .55, .15))), seen, .55);
    float weight = old.z * mix(.3, 1., outside);
    base *= mix(vec3(1.), seen, weight);
    // Cracks and chips cast a little shade of their own.
    vec2 e = vec2(.0016, 0.);
    float l0 = dot(one, vec3(.33)), l1 = dot(textureGrad(aged, vec3(p + e, old.x), dx, dy).rgb, vec3(.33)), l2 = dot(textureGrad(aged, vec3(p + e.yx, old.x), dx, dy).rgb, vec3(.33));
    vec2 fall = clamp((vec2(l1, l2) - l0) / LEVEL * 1.6, -.6, .6) * old.w * (1. - part);
    dent = flat_ ? vec3(fall.x, 0., -fall.y) : along ? vec3(0., -fall.y, fall.x) : vec3(fall.x, -fall.y, 0.);
    if (grained) dent = vec3(0.);
  }

  if (layer == 5) {
    base *= vec3(.63, .612, .592);
    // Paint, patches and dirt lie on the tarmac. The maps span the junction once.
    vec2 spot = vec2(place.x + 28., 18. - place.z) / 36.;
    if (spot.x > 0. && spot.x < 1. && spot.y > 0. && spot.y < 1.) {
      vec3 a = texture(marksA, spot).rgb, b = texture(marksB, spot).rgb;
      // Grain finer than a pixel would only flicker.
      float pixel = length(fwidth(place.xz));
      vec3 near = 1. - smoothstep(.25, .9, pixel * vec3(46., 121., 13.));
      float fine = .5 + dot((vec3(noise(place.xz * 46.), noise(place.xz * 121.), noise(place.xz * 13.)) - .5) * vec3(.5, .3, .2), near);
      float grit = dot(base, vec3(.33));
      float fresh = cut(a.r + (fine - .5) * .10, .5);
      base = mix(base, base * vec3(.42, .43, .45), fresh);
      float seam = smoothstep(.16, .0, abs(a.r - .5)) * step(.02, a.r);
      base *= 1. - .30 * seam;
      base *= 1. + wear.y * 2. * (textureGrad(weather, place.xz / 5., px.xz / 5., py.xz / 5.).r - .5);
      float dirt = b.g * (.20 + .55 * fine);
      base = mix(base, base * vec3(.56, .52, .47), clamp(dirt, 0., .85));
      float dust = smoothstep(.12, .92, min(b.r, .8) + (fine - .5) * .55 * b.r + (grit - .22) * .6 * b.r);
      base = mix(base, vec3(.50, .49, .46) * (.78 + .4 * fine), dust * .66);
      float crack = smoothstep(.86, 1., a.b + (fine - .5) * .22);
      base *= 1. - .62 * crack;
      // Paint wears off the stones that stand proud and stays between them.
      float worn = (fine - .5) * .26 + height * .5;
      float yellow = cut(a.g + worn * .16, .53) * (1. - smoothstep(.16, .30, worn + .04));
      float white = cut(b.b + worn * .14, .53) * (1. - smoothstep(.10, .26, worn + .06));
      base = mix(base, vec3(.74, .405, .135) * (.80 + .45 * fine) * hollow, yellow * .90);
      base = mix(base, vec3(.52) * (.8 + .4 * fine) * hollow, white * .85);
      float solid = smoothstep(.86, .95, b.r);
      base = mix(base, vec3(.41, .388, .342) * (.62 + .42 * fine + 1.1 * grit) * (1. - .75 * dirt) * (1. - .5 * crack), solid);
      slope *= 1. - .45 * max(yellow, max(dust, solid * 1.4));
      rough = mix(rough, .62, yellow);
    }
  } else {
    // Weather belongs to the wall and not to the brick, so it is laid over the lane in metres.
    vec3 age = textureGrad(weather, at / 5., ax / 5., ay / 5.).rgb;
    base *= 1. + wear.y * (age.r - .5) * 2. * outside;
    // Moss and soot stay in the channels between roof tiles.
    if (layer == 3) base *= mix(.42, 1.15, smoothstep(.12, .72, dot(skyIn, vec3(.333))));
    float runs = flat_ ? 0. : age.g;
    base *= 1. - wear.z * runs * (.35 + .65 * open);
    if (layer == 15 && gloss > .1) {
      // Old varnish: it survives high up, blackens along the grain and is gone where rain splashes.
      float low = gloss * 2.45 - rise * 1.05 + (age.g - .2) * .85 + (age.b - .5) * .34 + (age.r - .5) * .30 - height * .7;
      float grime = smoothstep(-1.05, .10, low) * (.14 + .72 * smoothstep(.06, .5, age.g + height * -.5 + (age.b - .5) * .3));
      float bare = smoothstep(.10, .26, low);
      float light_ = dot(base, vec3(.33));
      base = mix(base * mix(vec3(1.), vec3(.36, .31, .31), grime), (light_ * 1.15 + .012) * vec3(1.20, 1., .84) * (1. - .45 * grime * (1. - .6 * bare)), bare);
      rough = mix(rough, .86, max(bare, grime * .7));
    }
    // Dirt thrown up from the road, thickest at the foot and in the hollows.
    float splash = smoothstep(.30, .95, exp(-rise * 3.4) + (age.b - .5) * .50 + (age.r - .5) * .35 - height * tall * .5) * outside;
    if (glazed) splash = 0.;
    base = mix(base, base * vec3(.50, .455, .385) + vec3(.012, .010, .007), splash * wear.w);
    rough = mix(rough, .9, splash * wear.w);
  }

  // Build the tangent frame from how position and texture change across the pixel.
  vec2 ux = dFdx(tile), uy = dFdy(tile);
  vec3 cx = cross(py, g), cy = cross(g, px);
  vec3 t = cx * ux.x + cy * uy.x, b = cx * ux.y + cy * uy.y;
  float size = max(dot(t, t), dot(b, b));
  float fit = size > 0. ? inversesqrt(size) : 0.;
  vec3 n = normalize(g * sqrt(max(1. - dot(slope, slope), .04)) + (t * slope.x + b * slope.y) * fit - dent);

  // Baked light belongs to the smooth surface. Tilt it by how far the relief leans.
  vec3 lean = n - g;
  float skyLevel = dot(skyIn, vec3(.33));
  vec3 day = skyIn * skyOver(g) * daylight * clamp(1. + dot(lean, vec3(0., 1.05, 0.) + sunset * .60), .2, 2.);
  vec3 lit = lampIn * lamps * clamp(1. + 1.5 * dot(lean, rayAt), .15, 2.4);
  vec3 sum = base * (day + lit);

  float facing = clamp(dot(n, eye), .02, 1.);
  vec3 r = reflect(-eye, n);
  // Rays that dip under the surface came from a bump; bring them back.
  r = normalize(r + g * max(0., -dot(r, g)) * 1.2);
  vec4 q = rough * vec4(-1., -.0275, -.572, .022) + vec4(1., .0425, 1.04, -.04);
  float k = min(q.x * q.x, exp2(-9.28 * facing)) * q.x + q.y;
  vec2 fresnel = vec2(-1.04, 1.04) * k + q.zw;
  // Hollows see little of the lane and send little of it back.
  float strength = (.04 * fresnel.x + fresnel.y) * min(hollow, 1.);
  float clear = clamp(skyLevel * 1.7 + .10 + dot(lit, vec3(.4)), 0., 1.);
  // The probe stands in one spot. A lamp or lit trunk it saw is only a faint glow from elsewhere.
  vec3 seen = textureCubeUV(mirror, r, rough).rgb;
  float glare = max(seen.r - seen.b * 1.3, 0.);
  sum += seen / (1. + 9. * glare) * strength * mix(clear, 1., .12);
  // A soft highlight towards the lamps.
  vec3 half1 = normalize(eye + rayAt + 1e-4), calm = normalize(n + g * 1.5);
  float hr = max(rough, .30), a2 = hr * hr * hr * hr, nh = clamp(dot(calm, half1), 0., 1.);
  float d = nh * nh * (a2 - 1.) + 1.;
  sum += lit * min(a2 / (d * d), 2.5) * .010 * dot(rayAt, rayAt) * (1. + 6. * pow(1. - facing, 4.));
  sum += base * shine * lamps;
  if (glazed) {
    // Each window has its own hour, held in what is left of its gloss.
    float turn = clamp((-gloss - .7) / .3, 0., 1.), glow = 1. - whole.a;
    float on = smoothstep(-.06, .06, night * 1.12 - turn * .95);
    vec3 hue = fract(turn * 7.3) > .78 ? vec3(.80, .92, 1.) : vec3(1., .60, .26);
    sum = mix(sum, sum * .5, on * step(.05, glow)) + hue * glow * glow * on * lamps * .62;
  }
  colour = vec4(sum, 1.);
}
`;

export interface SurfaceMaps {
  albedo: DataArrayTexture;
  relief: DataArrayTexture;
  aged: DataArrayTexture;
  marksA: Texture;
  marksB: Texture;
  weather: Texture;
}

export function surface(maps: SurfaceMaps, reach: number): ShaderMaterial {
  const uniforms: Record<string, IUniform> = {
    albedo: { value: maps.albedo },
    relief: { value: maps.relief },
    aged: { value: maps.aged },
    marksA: { value: maps.marksA },
    marksB: { value: maps.marksB },
    weather: { value: maps.weather },
    reach: { value: reach },
    ...light,
    ...probe,
  };
  return new ShaderMaterial({ glslVersion: GLSL3, vertexShader, fragmentShader, uniforms, side: DoubleSide });
}
