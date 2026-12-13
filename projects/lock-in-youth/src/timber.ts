// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { SimplexNoise } from 'three/addons/math/SimplexNoise.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { paint, seed } from './materials';
import { mesh } from './model';

// Lime wash leaves the spring grain and the deeper open pores visible.
function whiteOak() {
  const random = seed(413);
  const field = new SimplexNoise({ random });
  const map = paint(512, 1536, (ctx) => {
    const pixels = ctx.createImageData(512, 1536);
    const rgba = pixels.data;
    for (let y = 0; y < 1536; y++) {
      for (let x = 0; x < 512; x++) {
        const i = 4 * (y * 512 + x);
        const dx = (x - 204) / 43,
          dy = (y - 826) / 109;
        const knot = Math.exp(-dx * dx - dy * dy);
        const u =
          x - 24 * dx * knot + 7 * field.noise(x * 0.004, y * 0.00084) + 2.1 * field.noise(x * 0.019, y * 0.002);
        const flow = field.noise(u * 0.018, y * 0.0016);
        const vein = 0.5 + 0.5 * Math.sin(0.37 * u + 4.5 * flow + 1.3 * field.noise(0.048 * u, y * 0.0017));
        const fibre = field.noise(0.31 * u, y * 0.018);
        const pore = Math.max(0, fibre - 0.35) * (vein + 0.25);
        const white =
          219 + 9 * flow - 20 * vein ** 5 - 45 * pore + 4 * fibre + 5 * (random() - 0.5) - 22 * knot ** 9;
        rgba[i] = white + 4;
        rgba[i + 1] = white;
        rgba[i + 2] = white - 6 - 3 * vein;
        rgba[i + 3] = 255;
      }
    }
    ctx.putImageData(pixels, 0, 0);
  });
  map.wrapS = map.wrapT = T.MirroredRepeatWrapping;
  return new T.MeshStandardMaterial({
    name: 'Whitewashed oak',
    map,
    bumpMap: map,
    bumpScale: 0.00075,
    roughness: 0.61,
    vertexColors: true,
  });
}

// Unwrap each piece in metres before cutting the roof pitch. The grain runs
// with the timber, including the reveals, and survives export as one mesh.
export function timberFrame(parent: T.Group) {
  const random = seed(905);
  const pieces: T.BufferGeometry[] = [];
  function board(x: number, y: number, z: number, w: number, h: number, d: number, angle = 0) {
    const part = new RoundedBoxGeometry(w, h, d, 1, Math.min(0.008, w * 0.066));
    const { position: p, normal: n, uv } = part.attributes;
    const offset = random() * 2,
      along = random() * 2;
    const shade = 0.96 + 0.04 * random();
    const colors = [];
    const upright = h > w;
    for (let j = 0; j < p.count; j++) {
      const cross = upright ? p.getX(j) : p.getY(j);
      const length = upright ? p.getY(j) : p.getX(j);
      const side = Math.abs(upright ? n.getX(j) : n.getY(j)) > 0.65;
      const end = Math.abs(upright ? n.getY(j) : n.getX(j)) > 0.65;
      uv.setXY(j, offset + (side ? p.getZ(j) : cross) / 0.56, along + (end ? p.getZ(j) : length) / 1.96);
      const recessed = w < 0.06 ? T.MathUtils.smoothstep(p.getZ(j), -d / 2, d / 2) : 1;
      const tint = shade * (0.54 + 0.46 * recessed);
      colors.push(tint, tint, tint);
    }
    part.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    pieces.push(part.rotateZ(angle).translate(x, y, z));
  }
  return {
    board,
    finish() {
      mesh(parent, mergeGeometries(pieces), whiteOak());
    },
  };
}
