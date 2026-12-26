// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';

// A periodic plain weave. Warp and weft pass alternately over each other.
// Generate a true tangent-space normal at yarn scale, then prefilter it in
// mipmaps so the threads disappear gradually when the lens backs away.
export function bookcloth(random: () => number) {
  const yarns = 64,
    n = yarns * 8;
  const thread = Array.from({ length: yarns * 2 }, random);
  const height = new Float32Array(n * n);
  const tint = new Uint8Array(4 * n * n),
    weave = new Uint8Array(tint.length);
  const wave = Array.from({ length: n }, (_, i) => Math.sin((i / n) * Math.PI * 2));
  const phase = (i: number) => wave[i & (n - 1)];
  const at = (x: number, y: number) => (y & (n - 1)) * n + (x & (n - 1));
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const u = (x + 0.55 * phase(3 * y) + 0.24 * phase(7 * y + 2 * x)) / 8;
      const v = (y + 0.38 * phase(5 * x) + 0.22 * phase(2 * y + 13 * x)) / 8;
      const a = Math.floor(u + 0.5),
        b = Math.floor(v + 0.5);
      const warp = thread[a & 63],
        weft = thread[64 + (b & 63)];
      const crossing = Math.cos(Math.PI * u) * Math.cos(Math.PI * v);
      const h1 = 1 - 3.6 * (u - a) ** 2 + 0.32 * crossing + 0.25 * warp;
      const h2 = 1 - 3.6 * (v - b) ** 2 - 0.32 * crossing + 0.25 * weft;
      const slub = phase(127 * x + 73 * y) * phase(13 * y - 15 * x);
      const h = Math.max(h1, h2) + slub * 0.09;
      const l = 217 + 43 * (h - 1) + 20 * ((h1 > h2 ? warp : weft) - 0.5) + slub * 9;
      const i = y * n + x;
      height[i] = h;
      const base = Math.min(255, Math.round(l));
      tint.set([base, base - 2, base - 7, 255], 4 * i);
    }
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const dx = height[at(x - 1, y)] - height[at(x + 1, y)];
      const dy = height[at(x, y - 1)] - height[at(x, y + 1)];
      const f = 127 / Math.sqrt(dx * dx + dy * dy + 1);
      weave.set([128 + dx * f, 128 + dy * f, 128 + f, 255], 4 * (y * n + x));
    }
  function tile(data: Uint8Array, color: boolean) {
    const t = new T.DataTexture(data, n, n);
    if (color) t.colorSpace = T.SRGBColorSpace;
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.generateMipmaps = true;
    t.anisotropy = 8;
    t.minFilter = T.LinearMipmapLinearFilter;
    t.magFilter = T.LinearFilter;
    t.needsUpdate = true;
    return t;
  }
  const linen = new T.MeshStandardMaterial({ map: tile(tint, true), normalMap: tile(weave, false), roughness: 0.87 });
  linen.normalScale.setScalar(0.54);
  linen.userData.span = 11;
  return linen;
}

// Reuse the same yarn on the bound edge of a book and the floor textile.
// Their ink follows the print UVs and the relief has its own physical scale.
export function wovenPrint(
  target: T.MeshStandardMaterial,
  cloth: T.MeshStandardMaterial,
  x: number,
  y: number,
  strength: number,
) {
  const normal = cloth.normalMap!.clone();
  normal.repeat.set(x, y);
  target.normalMap = normal;
  target.normalScale.setScalar(strength);
}
