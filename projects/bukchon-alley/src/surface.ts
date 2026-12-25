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
}

// The order is shared with LAYERS in model/kit.py and the sizes with SIZE in model/textures.py.
const LOOKS: Record<string, Look> = {
  plain: { size: 1, rough: [0.5, 0.2], wear: [0.08, 0.1, 0.12, 0.45], fine: ['plain', 3.7, 0.5, 0.07] },
  granite: { size: 1.2, rough: [0.8, 0.12], wear: [0.2, 0.13, 0.26, 0.5], fine: ['granite', 3.3, 0.5, 0.16] },
  wood: { size: 1.2, rough: [0.7, 0.2], wear: [0.42, 0.26, 0.2, 0.5], fine: ['wood', 3.1, 0.5, 0.2] },
  clay: { size: 0.8, rough: [0.62, 0.25], wear: [0.24, 0.36, 0.12, 0.35], fine: ['concrete', 5.3, 0.9, 0.14] },
  plaster: { size: 1.6, rough: [0.88, 0.1], wear: [0.08, 0.08, 0.26, 0.55], fine: ['concrete', 4.1, 0.8, 0.07] },
  asphalt: { size: 1.5, rough: [0.88, 0.16], wear: [0.26, 0.07, 0, 0], fine: ['granite', 3.1, 0.35, 0.14] },
  brick: { size: 1.2, rough: [0.86, 0.12], wear: [0.26, 0.2, 0.3, 0.6], fine: ['concrete', 5.1, 1.2, 0.16] },
  paver: { size: 1.2, rough: [0.8, 0.16], wear: [0.3, 0.26, 0, 0.12], fine: ['granite', 3.3, 0.7, 0.18] },
  slate: { size: 1.5, rough: [0.68, 0.16], wear: [0.16, 0.18, 0.34, 0.4], fine: ['granite', 3.9, 0.6, 0.16] },
  concrete: { size: 2, rough: [0.86, 0.1], wear: [0.16, 0.18, 0.32, 0.5], fine: ['asphalt', 3.7, 0.45, 0.13] },
  bark: { size: 0.8, rough: [0.92, 0.06], wear: [0.55, 0.16, 0, 0], fine: ['wood', 2.7, 0.7, 0.24] },
  soil: { size: 0.8, rough: [0.95, 0.04], wear: [0.5, 0.3, 0, 0], fine: ['asphalt', 2.3, 0.8, 0.24] },
  rubble: { size: 1, rough: [0.88, 0.1], wear: [0.42, 0.26, 0.12, 0.35], fine: ['granite', 2.9, 0.8, 0.2] },
  glaze: { size: 0.6, rough: [0.5, 0.05], wear: [0.03, 0.09, 0.14, 0.4], fine: ['plain', 2.3, 0.25, 0.04] },
  zinc: { size: 1.5, rough: [0.44, 0.12], wear: [0.03, 0.24, 0.3, 0.4], fine: ['plain', 4.7, 0.35, 0.06] },
  plank: { size: 1.2, rough: [0.56, 0.22], wear: [0.34, 0.26, 0.22, 0.4], fine: ['wood', 2.9, 0.4, 0.18] },
  hewn: { size: 1.2, rough: [0.84, 0.1], wear: [0.26, 0.1, 0.18, 0.5], fine: ['granite', 3.3, 0.7, 0.2] },
};
export const LAYERS = Object.keys(LOOKS);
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
flat out int layer;
flat out vec4 wear, fine;
flat out vec2 skin;
out vec3 place;
// At an outline, a corner of the pixel may lie beyond the surface; these must not follow it there.
centroid out vec3 normalAt, tone, skyIn, lampIn, rayAt;
out vec2 tile;
out float gloss, shine, rise;
const int COUNT = ${looks.length};
const vec3 SKIN[COUNT] = ${list('vec3', looks.map((l) => [l.size, ...l.rough]))};
const vec4 WEAR[COUNT] = ${list('vec4', looks.map((l) => l.wear))};
const vec4 FINE[COUNT] = ${list('vec4', looks.map((l) => [id(l.fine[0]), l.fine[1], l.fine[2], l.fine[3]]))};
void main() {
  layer = int(tint.a * 255. + .5);
  vec4 world = modelMatrix * vec4(position, 1.);
  place = world.xyz;
  normalAt = face.xyz;
  float side = face.w * 127.;
  gloss = min(side, 62.) / 62.;
  shine = max(side - 63., 0.) * .25;
  if (side > 62.5) gloss = 0.;
  tone = tint.rgb * tint.rgb * 4.;
  // A phone lifts the shade: what sees a tenth of the sky comes out brighter than a tenth.
  skyIn = pow(sky.rgb, vec3(1.42));
  lampIn = lamp.rgb * exp2(lamp.a * 255. - 128.);
  rayAt = ray.xyz;
  rise = ray.w * 2.54;
  wear = WEAR[layer];
  fine = FINE[layer];
  skin = SKIN[layer].yz;
  tile = uv * reach / SKIN[layer].x;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

const fragmentShader = /* glsl */ `
precision highp sampler2DArray;
flat in int layer;
flat in vec4 wear, fine;
flat in vec2 skin;
in vec3 place;
centroid in vec3 normalAt, tone, skyIn, lampIn, rayAt;
in vec2 tile;
in float gloss, shine, rise;
layout(location = 0) out vec4 colour;
uniform sampler2DArray albedo, relief;
uniform sampler2D marksA, marksB, weather;
uniform float lamps, daylight;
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
  vec3 base = texture(albedo, vec3(tile, m)).rgb * tone;
  // Slopes along the tile, and a height whose average is one half.
  vec3 bump = texture(relief, vec3(tile, m)).rgb;
  // The tile runs out of detail within arm's reach; a smaller grain takes over there.
  vec3 grain = texture(relief, vec3(tile * fine.y + .37, fine.x)).rgb;
  vec2 slope = bump.rg * 2. - 1.;
  float height = bump.b - .5, tall = 1.;
  // Split stone keeps a dressed margin.
  if (layer == 16) tall = clamp(gloss, 0., 1.);
  slope = slope * tall + (grain.rg * 2. - 1.) * fine.z;
  float hollow = max(1. + wear.x * 2. * height * tall, .12) * (1. + fine.w * 2. * (grain.b - .5));
  base *= hollow;
  float rough = clamp(skin.x - skin.y * height + (layer >= 15 ? 0. : gloss * (gloss < 0. ? .75 : .4)), .05, 1.);

  // A glazed face is far smoother than the painted metal that shares its grain.
  if (layer == 0 || layer == 13) slope *= clamp(1. + gloss * 1.35, .2, 1.);

  if (layer == 5) {
    base *= vec3(.63, .612, .592);
    // Paint, patches and dirt lie on the tarmac. The maps span the junction once.
    vec2 at = vec2(place.x + 28., 18. - place.z) / 36.;
    if (at.x > 0. && at.x < 1. && at.y > 0. && at.y < 1.) {
      vec3 a = texture(marksA, at).rgb, b = texture(marksB, at).rgb;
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
    vec3 a = abs(g);
    bool flat_ = a.y > .72, along = a.x > a.z;
    vec2 at = flat_ ? place.xz : along ? place.zy : place.xy;
    vec2 ax = flat_ ? px.xz : along ? px.zy : px.xy, ay = flat_ ? py.xz : along ? py.zy : py.xy;
    vec3 age = textureGrad(weather, at / 5., ax / 5., ay / 5.).rgb;
    float open = clamp(dot(skyIn, vec3(.6)), 0., 1.);
    // Rooms are swept and papered; only what the sky sees has weathered.
    float outside = smoothstep(.10, .30, open);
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
    base = mix(base, base * vec3(.50, .455, .385) + vec3(.012, .010, .007), splash * wear.w);
    rough = mix(rough, .9, splash * wear.w);
  }

  // Build the tangent frame from how position and texture change across the pixel.
  vec2 ux = dFdx(tile), uy = dFdy(tile);
  vec3 cx = cross(py, g), cy = cross(g, px);
  vec3 t = cx * ux.x + cy * uy.x, b = cx * ux.y + cy * uy.y;
  float size = max(dot(t, t), dot(b, b));
  float fit = size > 0. ? inversesqrt(size) : 0.;
  vec3 n = normalize(g * sqrt(max(1. - dot(slope, slope), .04)) + (t * slope.x + b * slope.y) * fit);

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
  float open = clamp(skyLevel * 1.7 + .10 + dot(lit, vec3(.4)), 0., 1.);
  // The probe stands in one spot. A lamp or lit trunk it saw is only a faint glow from elsewhere.
  vec3 seen = textureCubeUV(mirror, r, rough).rgb;
  float glare = max(seen.r - seen.b * 1.3, 0.);
  sum += seen / (1. + 9. * glare) * strength * mix(open, 1., .12);
  // A soft highlight towards the lamps.
  vec3 half1 = normalize(eye + rayAt + 1e-4), calm = normalize(n + g * 1.5);
  float hr = max(rough, .30), a2 = hr * hr * hr * hr, nh = clamp(dot(calm, half1), 0., 1.);
  float d = nh * nh * (a2 - 1.) + 1.;
  sum += lit * min(a2 / (d * d), 2.5) * .010 * dot(rayAt, rayAt) * (1. + 6. * pow(1. - facing, 4.));
  sum += base * shine * lamps;
  colour = vec4(sum, 1.);
}
`;

export interface SurfaceMaps {
  albedo: DataArrayTexture;
  relief: DataArrayTexture;
  marksA: Texture;
  marksB: Texture;
  weather: Texture;
}

export function surface(maps: SurfaceMaps, reach: number): ShaderMaterial {
  const uniforms: Record<string, IUniform> = {
    albedo: { value: maps.albedo },
    relief: { value: maps.relief },
    marksA: { value: maps.marksA },
    marksB: { value: maps.marksB },
    weather: { value: maps.weather },
    reach: { value: reach },
    ...light,
    ...probe,
  };
  return new ShaderMaterial({ glslVersion: GLSL3, vertexShader, fragmentShader, uniforms, side: DoubleSide });
}
