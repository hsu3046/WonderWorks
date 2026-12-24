// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// One material draws every solid thing in the lane. Diffuse light comes baked with the vertices,
// relief and colour from sixteen texture layers, and reflections from a probe in the lane.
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

// The order is shared with LAYERS in model/kit.py; a tile covers this many metres.
export const LAYERS = {
  plain: 1,
  granite: 1.2,
  wood: 1.2,
  clay: 0.8,
  plaster: 1.6,
  asphalt: 2,
  brick: 1.2,
  paver: 1.2,
  slate: 1.5,
  concrete: 2,
  bark: 0.8,
  soil: 0.8,
  rubble: 1,
  paint: 1,
  zinc: 1.5,
  plank: 1.2,
} as const;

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

/** Sixteen square images in one texture. Each goes to the graphics card as soon as it is decoded. */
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
out vec3 place;
// At an outline, a corner of the pixel may lie beyond the surface; these must not follow it there.
centroid out vec3 normalAt, tone, skyIn, lampIn, rayAt;
out vec2 tile;
out float gloss, shine;
const float SIZE[16] = float[16](${Object.values(LAYERS)
  .map((v) => v.toFixed(2))
  .join(',')});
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
  skyIn = pow(sky.rgb, vec3(1.5));
  lampIn = lamp.rgb * exp2(lamp.a * 255. - 128.);
  rayAt = ray.xyz;
  tile = uv * reach / SIZE[layer];
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

const fragmentShader = /* glsl */ `
precision highp sampler2DArray;
flat in int layer;
in vec3 place;
centroid in vec3 normalAt, tone, skyIn, lampIn, rayAt;
in vec2 tile;
in float gloss, shine;
layout(location = 0) out vec4 colour;
uniform sampler2DArray albedo, relief;
uniform sampler2D marksA, marksB;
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
  vec3 base = texture(albedo, vec3(tile, m)).rgb;
  vec3 bump = texture(relief, vec3(tile, m)).rgb;
  // The same layer again, far larger, breaks up the repeat.
  float broad = dot(texture(albedo, vec3(tile * .137 + .31, m), 1.5).rgb, vec3(.33)) / max(dot(textureLod(albedo, vec3(tile, m), 9.).rgb, vec3(.33)), .01);
  base *= tone * mix(1., broad, layer == 0 ? .08 : layer == 13 ? .2 : layer == 5 ? .08 : .4);
  float rough = clamp(bump.b + gloss * (gloss < 0. ? .75 : .4), .05, 1.);
  vec2 slope = bump.rg * 2. - 1.;

  // A glazed face is far smoother than the painted metal that shares its grain.
  if (layer == 0) slope *= clamp(1. + gloss * 1.35, .2, 1.);

  if (layer == 5) {
    base *= vec3(.575, .585, .56);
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
      float dirt = b.g * (.20 + .55 * fine);
      base = mix(base, base * vec3(.56, .52, .47), clamp(dirt, 0., .85));
      float dust = smoothstep(.12, .92, b.r + (fine - .5) * .55 * b.r + (grit - .22) * .6 * b.r);
      base = mix(base, vec3(.50, .49, .46) * (.78 + .4 * fine), dust * .66);
      float crack = smoothstep(.86, 1., a.b + (fine - .5) * .22);
      base *= 1. - .62 * crack;
      // Paint wears off the stones that stand proud and stays between them.
      float worn = (fine - .5) * .26 + (grit - .23) * .5;
      float yellow = cut(a.g + worn * .5, .53) * (1. - smoothstep(.16, .30, worn + .04));
      float white = cut(b.b + worn * .4, .53) * (1. - smoothstep(.10, .26, worn + .06));
      base = mix(base, vec3(.74, .405, .135) * (.80 + .45 * fine), yellow * .90);
      base = mix(base, vec3(.52) * (.8 + .4 * fine), white * .85);
      slope *= 1. - .45 * max(yellow, dust);
      rough = mix(rough, .62, yellow);
    }
  }

  // Build the tangent frame from how position and texture change across the pixel.
  vec3 px = dFdx(place), py = dFdy(place);
  vec2 ux = dFdx(tile), uy = dFdy(tile);
  vec3 cx = cross(py, g), cy = cross(g, px);
  vec3 t = cx * ux.x + cy * uy.x, b = cx * ux.y + cy * uy.y;
  float size = max(dot(t, t), dot(b, b));
  float fit = size > 0. ? inversesqrt(size) : 0.;
  vec3 n = normalize(g * sqrt(max(1. - dot(slope, slope), .04)) + (t * slope.x + b * slope.y) * fit);

  // Baked light belongs to the smooth surface. Tilt it by how far the relief leans.
  vec3 lean = n - g;
  float skyLevel = dot(skyIn, vec3(.33));
  vec3 day = skyIn * skyOver(g) * daylight * clamp(1. + dot(lean, vec3(0., .95, 0.) + sunset * .35), .25, 1.9);
  vec3 lit = lampIn * lamps * clamp(1. + 1.5 * dot(lean, rayAt), .15, 2.4);
  vec3 sum = base * (day + lit);

  float facing = clamp(dot(n, eye), .02, 1.);
  vec3 r = reflect(-eye, n);
  // Rays that dip under the surface came from a bump; bring them back.
  r = normalize(r + g * max(0., -dot(r, g)) * 1.2);
  vec4 q = rough * vec4(-1., -.0275, -.572, .022) + vec4(1., .0425, 1.04, -.04);
  float k = min(q.x * q.x, exp2(-9.28 * facing)) * q.x + q.y;
  vec2 fresnel = vec2(-1.04, 1.04) * k + q.zw;
  float strength = .04 * fresnel.x + fresnel.y;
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
}

export function surface(maps: SurfaceMaps, reach: number): ShaderMaterial {
  const uniforms: Record<string, IUniform> = {
    albedo: { value: maps.albedo },
    relief: { value: maps.relief },
    marksA: { value: maps.marksA },
    marksB: { value: maps.marksB },
    reach: { value: reach },
    ...light,
    ...probe,
  };
  return new ShaderMaterial({ glslVersion: GLSL3, vertexShader, fragmentShader, uniforms, side: DoubleSide });
}
