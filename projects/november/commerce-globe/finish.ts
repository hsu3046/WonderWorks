// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Concrete, paint and steel that hold up next to the wheels. The painted maps
// give each surface its colours. This adds what is too fine to paint: sand and
// stones, pinholes, stains, saw cuts and wear, all placed in metres.
import * as T from 'three';
import { MeshStandardNodeMaterial } from 'three/webgpu';
import {
  abs,
  cameraViewMatrix,
  clamp,
  color,
  float,
  fract,
  fwidth,
  materialColor,
  materialRoughness,
  max,
  min,
  mix,
  normalGeometry,
  normalView,
  normalWorldGeometry,
  normalize,
  positionGeometry,
  positionViewDirection,
  positionWorld,
  smoothstep,
  texture,
  vec2,
  vec3,
  uniform,
} from 'three/tsl';
import { random, tex } from '../shared/studio';

/** A normal map of grit that wraps at its edges. `grain` gives the height of each point. */
export function reliefMap(size: number, seed: number, grain: (rand: () => number) => number, strength: number) {
  const rand = random(seed);
  const height = Float32Array.from({ length: size * size }, () => grain(rand));
  const at = (x: number, y: number) => height[((y + size) % size) * size + ((x + size) % size)]!;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const dx = (at(x - 1, y) - at(x + 1, y)) * strength,
        dy = (at(x, y - 1) - at(x, y + 1)) * strength,
        d = Math.hypot(dx, dy, 1);
      data.set([128 + (127 * dx) / d, 128 + (127 * dy) / d, 128 + 127 / d, 255], (y * size + x) * 4);
    }
  const map = new T.DataTexture(data, size, size);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.generateMipmaps = true;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.magFilter = T.LinearFilter;
  map.needsUpdate = true;
  return map;
}

let sky: T.Texture | undefined;
/** The light around the park, for metal and lacquer to reflect: sky, sea, warm paving and the sun. */
export function parkSky() {
  if (sky) return sky;
  sky = tex(512, 256, (c) => {
    const air = c.createLinearGradient(0, 0, 0, 256);
    air.addColorStop(0, '#4fa6e0');
    air.addColorStop(0.34, '#8fd0ee');
    air.addColorStop(0.49, '#e9f3ee');
    air.addColorStop(0.5, '#3f8fa8');
    air.addColorStop(0.55, '#b7a18f');
    air.addColorStop(1, '#8f7a6c');
    c.fillStyle = air;
    c.fillRect(0, 0, 512, 256);
    const rand = random(19);
    for (let i = 0; i < 60; i++) {
      const x = rand() * 512,
        y = 62 + rand() * 52,
        r = 6 + rand() * 26;
      const puff = c.createRadialGradient(x, y, 0, x, y, r);
      puff.addColorStop(0, '#ffffffcc');
      puff.addColorStop(1, '#ffffff00');
      c.fillStyle = puff;
      c.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    // The same corner of the sky as the light that casts the shadows.
    const x = 512 * (0.5 + Math.atan2(18, -22) / (2 * Math.PI)),
      y = 256 * (0.5 - Math.asin(38 / Math.hypot(22, 38, 18)) / Math.PI);
    const sun = c.createRadialGradient(x, y, 2, x, y, 34);
    sun.addColorStop(0, '#ffffff');
    sun.addColorStop(0.3, '#fffbe8');
    sun.addColorStop(1, '#fffbe800');
    c.fillStyle = sun;
    c.fillRect(x - 34, y - 34, 68, 68);
  });
  sky.mapping = T.EquirectangularReflectionMapping;
  return sky;
}

const size = 512;
/** Metres that one repeat of the grit covers. */
const span = 0.92;
const wrap = (v: number) => (v + size) % size;

/** Noise that repeats at the edges, between 0 and 1. */
function clouds(rand: () => number, octaves: readonly (readonly [cells: number, weight: number])[]) {
  const out = new Float32Array(size * size);
  let total = 0;
  for (const [cells, weight] of octaves) {
    total += weight;
    const lattice = Float32Array.from({ length: cells * cells }, rand);
    const ease = Array.from({ length: size }, (_, i) => {
      const at = (i / size) * cells,
        low = Math.floor(at),
        t = at - low;
      return { low, high: (low + 1) % cells, t: t * t * (3 - 2 * t) };
    });
    for (let y = 0; y < size; y++) {
      const v = ease[y]!;
      for (let x = 0; x < size; x++) {
        const u = ease[x]!;
        const a = lattice[v.low * cells + u.low]!,
          b = lattice[v.low * cells + u.high]!,
          c = lattice[v.high * cells + u.low]!,
          d = lattice[v.high * cells + u.high]!;
        out[y * size + x]! += weight * (a + (b - a) * u.t + (c - a) * v.t + (a - b - c + d) * u.t * v.t);
      }
    }
  }
  return out.map((v) => v / total);
}
function repeated(data: Uint8Array<ArrayBuffer>) {
  const map = new T.DataTexture(data, size, size);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.generateMipmaps = true;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.magFilter = T.LinearFilter;
  map.anisotropy = 8;
  map.needsUpdate = true;
  return map;
}

/** Red is tone, green is roughness, blue is pinholes and alpha is broad stains. */
function weathering() {
  const rand = random(9235);
  const stain = clouds(rand, [
    [4, 1],
    [9, 0.6],
    [21, 0.4],
    [47, 0.22],
  ]);
  const sand = clouds(rand, [
    [64, 0.6],
    [170, 0.8],
    [512, 1],
  ]);
  const tone = sand.map((v) => 0.5 + (v - 0.5) * 0.85),
    pit = new Float32Array(size * size),
    height = sand.map((v) => v * 0.5);
  const dab = (radius: number, paint: (at: number, near: number) => void) => {
    const x = rand() * size,
      y = rand() * size,
      long = 0.6 + rand() * 0.8,
      reach = Math.ceil(radius * 1.5);
    for (let j = -reach; j <= reach; j++)
      for (let i = -reach; i <= reach; i++) {
        const near = 1 - Math.hypot(i * long, j / long) / radius;
        if (near > 0) paint(wrap(Math.floor(y) + j) * size + wrap(Math.floor(x) + i), Math.min(1, near * 2));
      }
  };
  // Crushed stone shows where the top of the slab has worn off.
  for (let i = 0; i < 2600; i++) {
    const shade = rand() < 0.62 ? 0.12 + rand() * 0.26 : 0.68 + rand() * 0.3;
    const lift = rand() * 0.16;
    dab(1 + rand() ** 3 * 3.6, (at, near) => {
      tone[at] = tone[at]! + (shade - tone[at]!) * near * 0.7;
      height[at] = height[at]! + lift * near;
    });
  }
  for (let i = 0; i < 190; i++)
    dab(1.2 + rand() ** 2 * 2.6, (at, near) => {
      pit[at] = Math.max(pit[at]!, near);
      height[at] = Math.min(height[at]!, 0.32 - 0.9 * near);
    });
  const values = new Uint8Array(size * size * 4),
    normals = new Uint8Array(size * size * 4);
  const h = (x: number, y: number) => height[wrap(y) * size + wrap(x)]!;
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      values.set(
        [255 * tone[i]!, 255 * (0.32 + 0.36 * stain[i]! + 0.28 * (1 - tone[i]!)), 255 * pit[i]!, 255 * stain[i]!],
        i * 4,
      );
      const dx = h(x - 1, y) - h(x + 1, y),
        dy = h(x, y - 1) - h(x, y + 1),
        d = Math.hypot(dx, dy, 1);
      normals.set([128 + (127 * dx) / d, 128 + (127 * dy) / d, 128 + 127 / d, 255], i * 4);
    }
  return { values: repeated(values), normals: repeated(normals) };
}
let worn: ReturnType<typeof weathering> | undefined;

/** Metres across the surface. Ramps unroll on to the plane, so nothing stretches on a slope. */
function unrolled() {
  const facing = clamp(normalWorldGeometry.mul(5), -1, 1);
  return vec2(
    positionWorld.x.sub(positionWorld.y.mul(facing.x)),
    positionWorld.z.sub(positionWorld.y.mul(facing.z)),
  );
}

export interface Finish {
  /** How much of the paint has gone, from 0. */
  bald?: number;
  /** Saw cuts, in metres between them. */
  slabs?: readonly [x: number, z: number];
  /** How rough the surface is. */
  grit?: number;
}
/** Give a painted map or a flat colour the surface of an outdoor park. */
export function weathered(
  base: { map?: T.Texture; color?: T.ColorRepresentation },
  { bald = 0, slabs, grit: coarse = 1 }: Finish = {},
) {
  const { values, normals } = (worn ??= weathering());
  // Uniforms, not constants: surfaces that differ only in these share one shader program.
  const grit = uniform(coarse),
    kept = uniform(0.71 - bald * 0.2);
  const material = new MeshStandardNodeMaterial({
    ...base,
    roughness: 1,
    envMap: parkSky(),
    envMapIntensity: 0.16,
  });
  const p = unrolled();
  const fine = texture(values, p.div(span)),
    // The same grit, turned and larger, hides that it repeats.
    broad = texture(values, vec2(p.x.mul(0.8).add(p.y.mul(0.6)), p.y.mul(0.8).sub(p.x.mul(0.6))).div(span * 3.7)),
    stains = texture(values, vec2(p.x.mul(0.94).sub(p.y.mul(0.34)), p.y.mul(0.94).add(p.x.mul(0.34))).div(15.3));

  const speckle = fine.r.sub(0.5).mul(0.5).add(broad.r.sub(0.5).mul(0.2)).mul(grit);
  const blotch = stains.a.sub(0.5).mul(0.6).add(broad.a.sub(0.5).mul(0.3));
  let shade = speckle.add(blotch).add(0.86).mul(fine.b.mul(0.42).mul(grit).oneMinus());
  let tint = materialColor;
  if (bald) {
    // Paint goes first where the stains are, and along the grain of the slab.
    const gone = smoothstep(
      kept,
      kept.add(0.08),
      broad.a.mul(0.6).add(stains.a.mul(0.4)).add(fine.r.sub(0.5).mul(0.34)),
    );
    tint = mix(tint, color('#c9b19c'), gone.mul(0.8)) as typeof tint;
  }
  if (slabs) {
    const cell = vec2(slabs[0], slabs[1]);
    const away = abs(fract(p.div(cell)).sub(0.5)).sub(0.5).abs().mul(cell);
    // Chips along the cut, and a hairline that fades instead of flickering far away.
    const distance = min(away.x, away.y).add(fine.r.sub(0.5).mul(0.007)),
      pixel = max(fwidth(p.x), fwidth(p.y)),
      half = float(0.0065);
    const cut = smoothstep(half, half.add(max(pixel, 0.003)), distance)
      .oneMinus()
      .mul(clamp(half.mul(2.6).div(pixel), 0.22, 1));
    const dust = smoothstep(0, 0.17, distance).oneMinus().mul(0.13);
    shade = shade.mul(cut.mul(0.62).oneMinus()).mul(dust.oneMinus());
  }
  material.colorNode = tint.mul(shade);
  material.roughnessNode = clamp(fine.g.mul(0.36).add(broad.g.mul(0.3)).add(0.42), 0.35, 1);

  const slope = texture(normals, p.div(span)).xy.mul(2).sub(1).mul(0.85).mul(grit),
    up = normalWorldGeometry;
  const along = vec3(1, 0, 0).sub(up.mul(up.x)),
    beside = vec3(0, 0, 1).sub(up.mul(up.z));
  material.normalNode = normalize(up.add(along.mul(slope.x)).add(beside.mul(slope.y))).transformDirection(
    cameraViewMatrix,
  );
  return material;
}

/**
 * Pipe that people grind on. Trucks keep the top bare and bright, and `paint`
 * survives on the sides. `axis` is the direction that the pipe runs in.
 */
export function pipe(axis: 'x' | 'z', paint?: T.ColorRepresentation) {
  const { values } = (worn ??= weathering());
  const material = new MeshStandardNodeMaterial({ envMap: parkSky(), envMapIntensity: 0.9 });
  const n = normalWorldGeometry,
    run = positionWorld[axis],
    round = axis === 'x' ? n.z : n.x;
  const streaks = texture(values, vec2(run.mul(0.16), round.mul(0.55).add(n.y.mul(0.2)))),
    chips = texture(values, vec2(run.mul(1.5), round.mul(0.16).add(positionWorld.y.mul(1.5))));
  // Knocks and rust are far apart, so that the eye does not find a pattern.
  const knocks = texture(values, vec2(run.mul(0.29), round.mul(0.1).add(positionWorld.y.mul(0.8)).add(0.37)));
  const scraped = smoothstep(0.62, 0.86, n.y.add(streaks.a.sub(0.5).mul(0.7)).add(chips.r.sub(0.5).mul(0.3)));
  const steel = mix(color('#8d949c'), color('#c9ced2'), streaks.r).mul(streaks.a.mul(0.4).add(0.75));
  if (paint === undefined) {
    // Galvanised, with a little rust where the water sits.
    const rust = smoothstep(0.6, 0.78, knocks.a.add(streaks.g.sub(0.5).mul(0.3))).mul(scraped.oneMinus()).mul(0.55);
    material.colorNode = mix(steel, color('#7d4a30'), rust);
    material.metalnessNode = rust.oneMinus().mul(0.9);
    material.roughnessNode = mix(chips.g.mul(0.3).add(0.36), streaks.g.mul(0.25).add(0.14), scraped);
  } else {
    const flaked = max(scraped, smoothstep(0.7, 0.75, knocks.a.add(chips.r.sub(0.5).mul(0.4))));
    material.colorNode = mix(color(new T.Color(paint)).mul(chips.r.mul(0.25).add(0.87)), steel, flaked);
    material.metalnessNode = flaked.mul(0.92);
    material.roughnessNode = mix(chips.g.mul(0.22).add(0.38), streaks.g.mul(0.28).add(0.16), flaked);
  }
  return material;
}

/** Cotton over the modelled folds: threads up close, and a soft edge where fibres catch the light. */
export function fabric(base: T.MeshStandardMaterial) {
  const { values } = (worn ??= weathering());
  const { map, normalMap, normalScale, roughnessMap, roughness, metalness } = base;
  const material = new MeshStandardNodeMaterial({ map, normalMap, normalScale, roughnessMap, roughness, metalness });
  // Threads follow the body at rest, so they do not swim when it moves.
  const at = positionGeometry,
    sides = normalGeometry.x.mul(normalGeometry.x);
  const threads = (span: number) =>
    mix(texture(values, at.xy.div(span)).r, texture(values, at.zy.div(span).add(0.31)).r, sides).sub(0.5);
  const base3 = materialColor.rgb;
  // Skin is redder than it is blue. Everything else is woven, knitted or stitched.
  const cloth = smoothstep(0.015, 0.06, base3.r.sub(base3.b)).oneMinus();
  const rim = positionViewDirection.dot(normalView).saturate().oneMinus().pow(2.6);
  const light = threads(0.34).mul(0.34).add(threads(1.1).mul(0.26)).add(rim.mul(0.5));
  material.colorNode = base3.mul(light.mul(cloth).add(1)).add(vec3(0.05, 0.07, 0.11).mul(rim).mul(cloth).mul(0.5));
  material.roughnessNode = mix(materialRoughness, float(0.94), cloth.mul(0.7));
  return material;
}
