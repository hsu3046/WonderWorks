// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { SimplexNoise } from 'three/addons/math/SimplexNoise.js';
import { paint, seed, solid } from './materials';
import type { plantingSpace } from './planting';
import { Batch, mesh, pi, rods, v } from './model';

// One patch of moss, about 35 cm across. Wrap the local neighbourhood of
// every tuft at the borders so even a grazing view has no visible seams.
const carpet = paint(640, 640, (c) => {
  const random = seed(438);
  const data = c.createImageData(640, 640);
  const pixels = data.data;
  for (let i = 0; i < 640 * 640; i++) {
    pixels[4 * i] = 31;
    pixels[4 * i + 1] = 48;
    pixels[4 * i + 2] = 15;
    pixels[4 * i + 3] = 255;
  }
  for (let i = 0; i < 14000; i++) {
    const cx = random() * 640,
      cy = random() * 640;
    const tone = 0.52 + 0.77 * random(),
      yellow = random();
    for (let s = 0; s < 9; s++) {
      const a = random() * pi * 2;
      const length = 2 + random() * 6;
      const light = tone * (0.72 + random() * 0.61);
      for (let j = 0; j < length; j++) {
        const x = Math.floor(cx + Math.cos(a) * j + 640) % 640;
        const y = Math.floor(cy + Math.sin(a) * j + 640) % 640;
        const index = 4 * (x + y * 640);
        const k = light * (0.42 + (0.99 * j) / length);
        pixels[index] = k * (68 + 26 * yellow);
        pixels[index + 1] = k * (108 + 12 * yellow);
        pixels[index + 2] = k * (28 + 15 * yellow);
      }
    }
  }
  c.putImageData(data, 0, 0);
});
carpet.wrapS = carpet.wrapT = T.RepeatWrapping;
const moss = new T.MeshStandardMaterial({
  name: 'Cushion moss',
  map: carpet,
  bumpMap: carpet,
  bumpScale: 0.0024,
  roughness: 0.95,
  vertexColors: true,
});
const shoots = new T.MeshStandardMaterial({
  name: 'Sedge and moss shoots',
  vertexColors: true,
  roughness: 0.78,
  side: T.DoubleSide,
});

// A folded blade grows upright, then curves outwards under its own weight.
// Gradients at the base and midrib survive when instancing is flattened for GLB.
function blade() {
  const positions: number[] = [],
    colors: number[] = [],
    indices: number[] = [];
  for (let i = 0; i <= 6; i++) {
    const u = i / 6,
      span = 0.52 * Math.pow(1 - u, 0.63) + 0.006;
    for (const side of [-1, 0, 1]) {
      positions.push(
        side * span,
        u * (1.57 - 0.57 * u),
        u * u * (0.76 + 0.24 * u) - 0.022 * span * (1 - Math.abs(side)),
      );
      const strength = (0.18 + 0.91 * Math.pow(u, 0.63)) * (side === 0 ? 1.19 : side > 0 ? 0.8 : 1);
      colors.push(strength * 0.91, strength, strength * 0.87);
      const k = i * 3 + side + 1;
      if (i && side !== 1) indices.push(k - 3, k - 2, k, k - 2, k + 1, k);
    }
  }
  const shape = new T.BufferGeometry();
  shape.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  shape.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  shape.setIndex(indices);
  shape.computeVertexNormals();
  return shape;
}
const ribbon = blade();
const sprig = new T.BufferGeometry();
sprig.setAttribute(
  'position',
  new T.Float32BufferAttribute(
    [
      -0.12, 0, 0, 0.11, 0, 0, 0.37, 0.83, 0.15, 0, 0, -0.11, 0, 0, 0.09, -0.31, 1, -0.18, -0.11, 0, -0.09, 0.1, 0,
      0.08, 0, 0.7, -0.61,
    ],
    3,
  ),
);
sprig.setAttribute(
  'color',
  new T.Float32BufferAttribute(
    Array.from({ length: 27 }, (_, i) => (i % 9 < 6 ? 0.32 : 1.16)),
    3,
  ),
);
sprig.computeVertexNormals();

const stem = solid(0x566634);
const flowers = solid(0xfff8d4, 0.77);
const bud = new T.IcosahedronGeometry(1, 0);

export function groundCover(
  parent: T.Group,
  length: number,
  depth: number,
  initial: number,
  { bedX, bedZ }: ReturnType<typeof plantingSpace>,
  display: boolean,
) {
  const random = seed(initial + 389);
  const noise = new SimplexNoise({ random });
  const small = depth < 0.5;
  const wing = display && length > 1.5;
  const reach = length * 0.5 + depth * 0.109;
  const smooth = T.MathUtils.smoothstep;
  // The advance at the engraving bar follows the base of the counter. The
  // three signposts and the tree share one continuous bed with a ragged edge.
  function point(u: number, w: number) {
    const extension = wing ? smooth(u, 0, 1) : 0;
    const x = u * Math.abs(bedX(u < 0 ? -reach : reach, 0.037)) + extension * 0.39;
    const r = Math.max(0, 1 - Math.pow(Math.abs(u), length > 2 ? 10 : 4));
    const radius =
      depth * (0.493 + 0.048 * noise.noise(x * 4, w) + 0.018 * noise.noise(x * 21, w * 5)) * Math.sqrt(r);
    const z = bedZ(w * radius + 0.05 * depth * noise.noise(x * 2, 0) + extension * 0.529, 0.026);
    const f = noise.noise(x * 3.8, z * 3.8);
    const detail = noise.noise(x * 11.6, z * 11.6) * 0.018 + noise.noise(x * 32, z * 32) * 0.009;
    const edge = Math.max(0, (1 - w * w) * r);
    const height = (0.181 + f * 0.058 + detail) * (1 - extension * 0.27) * depth;
    const lip = smooth(edge, 0, 0.26);
    return v(x, height * Math.pow(edge, 0.38) * (0.56 + 0.44 * lip) - 0.014, z);
  }
  const columns = Math.ceil(length * (display ? 75 : 42));
  const rows = Math.ceil(depth * (display ? 84 : 43));
  const bed = new T.PlaneGeometry(1, 1, columns, rows);
  const { position, uv } = bed.attributes;
  const tints = [];
  for (let i = 0; i < position.count; i++) {
    const p = point(uv.getX(i) * 2 - 1, 1 - uv.getY(i) * 2);
    position.setXYZ(i, p.x, p.y, p.z);
    // Vary the patch colour and pile height at independent scales.
    const side = 1 - uv.getY(i) * 2;
    const curve = 0.54 * p.y * side * smooth(Math.abs(side), 0.52, 1);
    uv.setXY(i, p.x * 2.83, (p.z - curve) * 2.83);
    const value =
      (0.55 + 0.45 * smooth(p.y, 0, 0.104)) *
      (0.85 + 0.32 * noise.noise(p.x * 6, p.z * 6) + 0.23 * noise.noise(p.x * 18, p.z * 18));
    tints.push(value * (0.77 + 0.2 * noise.noise(p.x * 5, p.z * 4)), value, value * 0.85);
  }
  bed.setAttribute('color', new T.Float32BufferAttribute(tints, 3));
  bed.computeVertexNormals();
  mesh(parent, bed, moss);
  const tufts = new Batch(sprig, shoots);
  const sedges = new Batch(ribbon, shoots);
  const stems = rods(stem, 5);
  const buds = new Batch(bud, flowers);
  const count = Math.ceil(length * depth * (display ? 3800 : 820));
  for (let i = 0; i < count; i++) {
    const u = 2 * random() - 1;
    const w = i % 3 ? 2 * random() - 1 : (random() < 0.5 ? -1 : 1) * (0.89 + 0.118 * random());
    const p = point(u, w);
    const h = 0.011 + random() * 0.021;
    if (Math.abs(w) > 0.96) p.z += Math.sign(w) * 0.012 * random();
    const color = new T.Color(0x698638).multiplyScalar(0.46 + random() * 0.72);
    tufts.put(p.x, Math.max(-0.009, p.y - 0.005), p.z, h, h, h, 0.67, random() * pi * 2, 0, color);
  }
  const clusters = Math.ceil(length * (small ? 2 : display ? 4.5 : 2.95));
  for (let i = 0; i < clusters; i++) {
    const u = ((i + 0.08 + 0.84 * random()) / clusters - 0.5) * 1.76;
    const base = point(u, random() - 0.5);
    const size = depth * (small ? 0.45 : 0.48 + 0.84 * random());
    const blades = display ? 57 : 31;
    for (let j = 0; j < blades; j++) {
      const angle = j * 2.4 + random() * 0.63;
      const bend = random();
      const height = (0.17 + 0.21 * random()) * size;
      const radius = 0.05 * size * bend;
      const span = (0.04 + 0.26 * bend) * size;
      const x = base.x + Math.sin(angle) * radius,
        z = base.z + Math.cos(angle) * radius;
      const tint = new T.Color(0x43702a).lerp(new T.Color(0xb4c04c), random() ** 2);
      sedges.put(
        bedX(x, span + 0.045),
        base.y - 0.044 * size,
        bedZ(z, span + 0.025),
        (0.004 + 0.012 * random()) * size,
        height * (1 - 0.72 * bend),
        span,
        0.16 * bend,
        angle,
        0.17 * (random() - 0.5),
        tint,
      );
    }
    if (!display || i % 2 || (wing && i === 0)) continue;
    // Airy seed heads grow in small branching sprays between the sedges.
    for (let j = 0; j < 4; j++) {
      const start = base.clone().add(v(0.028 * random(), -0.04, 0.026 * random()));
      const tip = base
        .clone()
        .add(v(0.38 * (random() - 0.5), (0.14 + random() * 0.48) * (wing ? 0.97 : 0.57), 0.25 * (random() - 0.5)));
      const forkBase = start
        .clone()
        .lerp(tip, 0.47)
        .add(v(0.026 * random(), 0, -0.019));
      stems.rod(start, forkBase, 0.0014);
      stems.rod(forkBase, tip, 0.00105);
      for (let k = 0; k < 6; k++) {
        const fork = forkBase.clone().lerp(tip, k === 0 ? 1 : random());
        const end = fork.clone().add(v(0.09 * (random() - 0.5), 0.045 + 0.069 * random(), 0.09 * (random() - 0.5)));
        stems.rod(fork, end, 0.0008);
        for (let b = 0; b < 7; b++) {
          const a = b * 2.4;
          const h = 0.0024 + 0.0022 * random();
          const centre = end.clone().add(v(0.009 * Math.sin(a), 0.011 * random(), 0.009 * Math.cos(a)));
          stems.rod(end, centre, 0.00048);
          buds.put(centre.x, centre.y, centre.z, h, h * 1.22, h);
        }
      }
    }
  }
  for (const batch of [tufts, sedges, stems, buds]) batch.finish(parent);
}
