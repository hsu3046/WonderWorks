// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Version the lighting model separately from the ordered mesh and settings.
export function lightKey(world, ids, settings) {
  const { daylight, sun, sunElevation, sunAzimuth, weathering, grisaille, bakeRays } = settings;
  let hash = 2166136261;
  const mix = value => { hash = Math.imul(hash ^ value, 16777619); };
  for (const ch of [1, daylight, sun, sunElevation, sunAzimuth, weathering, grisaille, bakeRays].join(',')) mix(ch.charCodeAt(0));
  for (let i = 0; i < ids.length; i += 32) {
    mix(ids[i]);
    for (let k = 0; k < 3; k++) mix(Math.round(world[i * 3 + k] * 1000));
  }
  return hash >>> 0;
}

// Log irradiance covers both the dark vault and the bright window surrounds.
// Store red and blue as differences from green for compression.
const scale = 255 / Math.log1p(512 * 4);
const decode = Float32Array.from({ length: 256 }, (_, i) => Math.expm1(i / scale) / 4);
export function unpackLight(bytes, count, key) {
  if (!bytes || bytes.length !== 4 + 3 * count || new DataView(bytes.buffer, bytes.byteOffset).getUint32(0) !== key) return null;
  const light = new Float32Array(count * 4);
  for (let i = 0, j = 4; i < light.length; i += 4, j += 3) {
    const g = bytes[j];
    light[i] = decode[(g + bytes[j + 1]) & 255];
    light[i + 1] = decode[g];
    light[i + 2] = decode[(g + bytes[j + 2]) & 255];
  }
  return light;
}

export async function loadLight(params) {
  if (['lod', 'edge', 'points', 'iterations', 'smooth', 'bake'].some(name => params.has(name)) || params.get('view') === 'light') return null;
  try {
    const response = await fetch(new URL('./nave-light.bin', import.meta.url), { signal: AbortSignal.timeout(8000) });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = response.body.pipeThrough(new DecompressionStream('gzip'));
    return new Uint8Array(await new Response(data).arrayBuffer());
  } catch (error) {
    console.warn('Pendulum will compute lighting locally.', error);
    return null;
  }
}

// Run from the runtime page with ?bake=live after the default bake completes.
export async function exportLight(bake) {
  const values = await bake.readLight();
  const bytes = new Uint8Array(4 + values.length / 4 * 3);
  new DataView(bytes.buffer).setUint32(0, bake.stats.key);
  const encode = x => Math.round(Math.log1p(Math.min(512, Math.max(0, x)) * 4) * scale);
  for (let i = 0, j = 4; i < values.length; i += 4, j += 3) {
    const g = encode(values[i + 1]);
    bytes[j] = g;
    bytes[j + 1] = encode(values[i]) - g;
    bytes[j + 2] = encode(values[i + 2]) - g;
  }
  return new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip'))).blob();
}
