// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. (https://www.aib.vote)
import * as T from 'three';
import { detail } from './finish';
import { grazingHerd } from './herd';
import type { Flight } from './flight';
import { MarchingCubes } from 'three/addons/objects/MarchingCubes.js';
import { SimplexNoise } from 'three/addons/math/SimplexNoise.js';
import { material, mesh, point, random, smooth } from './runtime/studio';

// Cross sections follow the spine from muzzle to tail, or each limb from hoof
// to shoulder/hip. Each row gives station, lower and upper contour, half width.
export type Section = [number, number, number, number];
const spine: Section[] = [
  [-1.638, 1.088, 1.19, 0.066],
  [-1.601, 1.033, 1.219, 0.126],
  [-1.552, 1.006, 1.239, 0.144],
  [-1.499, 1.002, 1.302, 0.128],
  [-1.455, 1.019, 1.36, 0.126],
  [-1.391, 1.048, 1.477, 0.152],
  [-1.327, 1.079, 1.591, 0.185],
  [-1.257, 1.122, 1.637, 0.201],
  [-1.19, 1.167, 1.652, 0.19],
  [-1.133, 1.222, 1.61, 0.174],
  [-1.088, 1.248, 1.566, 0.149],
  [-1.025, 1.213, 1.55, 0.146],
  [-0.927, 1.026, 1.508, 0.167],
  [-0.853, 0.853, 1.479, 0.202],
  [-0.773, 0.742, 1.466, 0.233],
  [-0.644, 0.702, 1.483, 0.281],
  [-0.505, 0.706, 1.459, 0.297],
  [-0.34, 0.651, 1.431, 0.33],
  [-0.158, 0.598, 1.418, 0.371],
  [0.072, 0.573, 1.422, 0.396],
  [0.265, 0.599, 1.439, 0.379],
  [0.432, 0.684, 1.46, 0.327],
  [0.552, 0.742, 1.492, 0.337],
  [0.663, 0.76, 1.475, 0.343],
  [0.783, 0.819, 1.435, 0.315],
  [0.866, 0.941, 1.397, 0.236],
  [0.916, 1.122, 1.325, 0.146],
  [0.938, 1.19, 1.272, 0.046],
];
// The fore attachment slopes out of the belly, the rear attachment rises
// between the thighs. Two overlapping lobes leave a shallow median cleft.
const udder: Section[] = [
  [0.061, 0.578, 0.664, 0.066],
  [0.16, 0.551, 0.698, 0.092],
  [0.257, 0.505, 0.729, 0.123],
  [0.373, 0.472, 0.761, 0.139],
  [0.496, 0.469, 0.795, 0.133],
  [0.613, 0.523, 0.846, 0.116],
  [0.707, 0.56, 0.913, 0.109],
  [0.78, 0.681, 0.963, 0.078],
  [0.799, 0.795, 0.943, 0.047],
];
const fore: Section[] = [
  [0.064, -0.689, -0.585, 0.04],
  [0.143, -0.677, -0.565, 0.059],
  [0.219, -0.647, -0.564, 0.042],
  [0.369, -0.665, -0.563, 0.05],
  [0.437, -0.694, -0.555, 0.068],
  [0.493, -0.68, -0.544, 0.061],
  [0.627, -0.687, -0.483, 0.089],
  [0.768, -0.74, -0.404, 0.124],
  [0.954, -0.783, -0.406, 0.144],
  [1.106, -0.766, -0.441, 0.124],
  [1.347, -0.655, -0.47, 0.058],
];
const hind: Section[] = [
  [0.067, 0.592, 0.708, 0.048],
  [0.15, 0.606, 0.725, 0.059],
  [0.21, 0.636, 0.727, 0.044],
  [0.383, 0.677, 0.778, 0.052],
  [0.463, 0.674, 0.829, 0.071],
  [0.514, 0.628, 0.806, 0.068],
  [0.65, 0.477, 0.783, 0.105],
  [0.791, 0.372, 0.83, 0.136],
  [0.933, 0.36, 0.87, 0.152],
  [1.172, 0.432, 0.88, 0.155],
  [1.349, 0.484, 0.826, 0.124],
  [1.453, 0.566, 0.691, 0.047],
];

function cowSkin(coat: T.Material) {
  // Extract the joined surface once. The grid and temporary polygon buffers
  // are released after the compact skinned mesh has been built.
  const n = 72;
  const grid = new MarchingCubes(n, coat, false, false, 48000);
  grid.field.fill(-0.18);
  grid.isolation = 0;
  const scale = point(1.42, 0.92, 0.49),
    offset = point(-0.303, 0.838, 0);
  function loft(rows: Section[], leg = false, side = 0, blend = 0.076, lateral = 0) {
    for (let i = 1; i < rows.length; i++) {
      const [a, l0, h0, w0] = rows[i - 1]!,
        [b, l1, h1, w1] = rows[i]!;
      for (let j = 0; j < n; j++) {
        const u = leg ? offset.y + scale.y * ((2 * j) / n - 1) : offset.x + scale.x * ((2 * j) / n - 1);
        if (u < a || u >= b) continue;
        const t = (u - a) / (b - a);
        const lo = l0 + (l1 - l0) * t,
          hi = h0 + (h1 - h0) * t,
          w = w0 + (w1 - w0) * t;
        const r = (hi - lo) * 0.5;
        const mid = (hi + lo) * 0.5;
        const spacing = lateral + side * (0.206 - 0.046 * smooth(0.81, 1.46, u));
        for (let k = 0; k < n; k++) {
          const z = scale.z * ((2 * k) / n - 1) - spacing;
          if (Math.abs(z) > w + blend + 0.064) continue;
          for (let v = 0; v < n; v++) {
            const cross = leg
              ? offset.x + scale.x * ((2 * v) / n - 1)
              : offset.y + scale.y * ((2 * v) / n - 1);
            const d = (cross - mid) / r;
            if (Math.abs(d) > 1 + (blend + 0.14) / r) continue;
            const sample = (1 - Math.sqrt(d * d + (z * z) / (w * w))) * Math.min(r, w);
            const idx = k * n * n + (leg ? j * n + v : v * n + j);
            const prev = grid.field[idx]!;
            const overlap = Math.max(0, blend - Math.abs(sample - prev));
            grid.field[idx] = Math.max(prev, sample) + (overlap * overlap) / (4 * blend);
          }
        }
      }
    }
  }
  loft(spine);
  for (const s of [-1, 1]) {
    loft(udder, false, 0, 0.043, 0.063 * s);
    loft(fore, true, s);
    loft(hind, true, s);
  }
  // Smooth the field before extracting the surface. The gradient of a
  // steep contour (especially the brisket) spans multiple adjacent rows.
  const temp = grid.field.slice();
  for (const stride of [1, n, n * n]) {
    temp.set(grid.field);
    for (let i = stride; i < temp.length - stride; i++) {
      grid.field[i] = 0.18 * (temp[i - stride]! + temp[i + stride]!) + 0.64 * temp[i]!;
    }
  }
  grid.update();
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.BufferAttribute(grid.positionArray.slice(0, grid.count * 3), 3));
  geo.setAttribute('normal', new T.BufferAttribute(grid.normalArray.slice(0, grid.count * 3), 3));
  geo.scale(scale.x, scale.y, scale.z);
  geo.translate(offset.x, offset.y, offset.z);
  geo.normalizeNormals();
  grid.geometry.dispose();
  return geo;
}

export function cattle(scene: T.Scene) {
  const graze = grazingHerd(scene, spine, fore, hind);
  const coat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.94 });
  const geometry = cowSkin(coat);
  const cow = new T.SkinnedMesh(geometry, coat);
  scene.add(cow);
  const root = new T.Bone();
  cow.add(root);
  const bones = [root];
  function bone(parent: T.Bone, x: number, y: number, z: number) {
    const joint = new T.Bone();
    joint.position.set(x, y, z);
    parent.add(joint);
    bones.push(joint);
    return joint;
  }
  const neck = bone(root, -0.774, 1.246, 0);
  const head = bone(neck, -0.333, 0.158, 0);
  const hoof = material('#423a34', 0.68);
  const black = material('#211e20', 0.92);
  const lip = material('#502e27', 0.69);
  const earLining = material('#80544a', 0.9);
  const glint = material(0xcab699);
  const eye = material('#130e0b', 0.25);
  const ears: T.Mesh[] = [];
  const legs: { front: boolean; s: number; upper: T.Bone; lower: T.Bone; foot: T.Bone }[] = [];
  // The local head origin is just behind the jaw.
  // Recess the nostrils into the sloping nose pad. The jaw and bridge
  // continue into the muzzle as part of the head surface.
  detail(head, lip, -0.48, -0.337, 0, 0.029, 0.012, 0.096).rotation.z = 0.35;
  for (const s of [-1, 1]) {
    detail(head, eye, -0.216, 0.031, s * 0.164, 0.032, 0.025, 0.017);
    detail(head, glint, -0.224, 0.039, s * 0.181, 0.007, 0.006, 0.005);
    const nostril = detail(head, lip, -0.482, -0.233, s * 0.085, 0.016, 0.022, 0.032);
    nostril.rotation.y = s * 0.82;
    nostril.rotation.x = -s * 0.36;
    const ear = detail(head, black, -0.034, 0.141, s * 0.257, 0.069, 0.048, 0.17);
    ear.rotation.y = s * 0.31;
    detail(ear, earLining, -0.83, 0, 0, 0.23, 0.66, 0.76);
    ears.push(ear);
    for (const front of [true, false]) {
      const x = front ? -0.568 : 0.614;
      const kneeX = front ? -0.617 : 0.745;
      const footX = front ? -0.634 : 0.659;
      const upper = bone(root, x, 0.862, s * 0.206);
      const lower = bone(upper, kneeX - x, -0.414, 0);
      const foot = bone(lower, footX - kneeX, -0.32, 0);
      legs.push({ front, s, upper, lower, foot });
      for (const split of [-1, 1]) {
        const claw = mesh(
          foot,
          new T.CylinderGeometry(0.052, 0.076, 0.092, 9),
          hoof,
          -0.022,
          -0.08,
          split * 0.032,
        );
        claw.scale.set(1.13, 1, 0.464);
        claw.rotation.z = -0.084;
      }
    }
  }
  const teat = material('#96675a', 0.92);
  for (const side of [-1, 1]) {
    for (const rear of [false, true]) {
      const x = rear ? 0.503 : 0.344;
      const length = rear ? 0.065 : 0.067;
      const tip = mesh(
        root,
        new T.LatheGeometry(
          [
            new T.Vector2(0, -length * 0.5),
            new T.Vector2(0.012, -length * 0.4),
            new T.Vector2(0.017, length * 0.26),
            new T.Vector2(0.027, length * 0.56),
          ],
          10,
        ),
        teat,
        x,
        (rear ? 0.491 : 0.49) - length * 0.5,
        side * (rear ? 0.056 : 0.083),
      );
      tip.rotation.x = -side * 0.12;
      tip.rotation.z = rear ? 0.092 : -0.112;
    }
  }
  const tail = bone(root, 0.861, 1.386, 0);
  const switchPath = new T.CatmullRomCurve3([
    point(0, 0, 0),
    point(0.09, -0.16, 0.012),
    point(0.096, -0.476, 0.047),
    point(0.077, -0.903, 0.059),
  ]);
  mesh(tail, new T.TubeGeometry(switchPath, 16, 0.018, 7, false), black);
  detail(tail, black, 0.081, -0.932, 0.058, 0.042, 0.151, 0.041);
  const pos = geometry.getAttribute('position');
  const indices = new Uint16Array(pos.count * 4),
    weights = new Float32Array(pos.count * 4);
  const colors = new Float32Array(pos.count * 3);
  const noise = new SimplexNoise({ random: random(4781) });
  const hide = new T.Color('#bc9384'),
    muzzle = new T.Color('#a86f65');
  const cream = new T.Color('#e5ded1'),
    ink = new T.Color('#211f20'),
    tint = new T.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i);
    // Bind from the rest pose. Halfway through the bend, the skin is
    // shared by adjacent bones rather than moving as a rigid segment.
    const attachment =
      smooth(0.072, 0.345, x) *
      (1 - smooth(0.694, 0.816, x)) *
      (1 - smooth(0.112, 0.189, Math.abs(z))) *
      (1 - smooth(0.548, 0.708, y));
    const leg = 3 + (z > 0 ? 6 : 0) + (x > 0 ? 3 : 0);
    let from = 0,
      to = 0,
      w = 0;
    if (x < -0.667 && y > 0.87) {
      if (x < -1.002) {
        from = 1;
        to = 2;
        w = 1 - smooth(-1.16, -1.002, x);
      } else {
        to = 1;
        w = (1 - smooth(-1.002, -0.667, x)) * smooth(0.87, 1.167, y);
      }
    } else if (y < 0.87 && Math.abs(x) > 0.29) {
      if (y < 0.244) {
        from = leg + 1;
        to = leg + 2;
        w = 1 - smooth(0.091, 0.244, y);
      } else if (y < 0.559) {
        from = leg;
        to = leg + 1;
        w = 1 - smooth(0.362, 0.559, y);
      } else {
        to = leg;
        w =
          (1 - smooth(0.59, 0.87, y)) * smooth(0.288, 0.489, Math.abs(x)) * smooth(0.039, 0.142, Math.abs(z));
      }
    }
    // Near the udder, ease both leg influences into the pelvis. The near
    // hock can then swing back without pulling the underside along with it.
    const pelvis =
      x > 0
        ? smooth(0.399, 0.474, y) *
          (1 - smooth(0.603, 0.815, y)) *
          (1 - smooth(0.096, 0.235, Math.abs(z))) *
          (1 - smooth(0.574, 0.739, x))
        : 0;
    indices[i * 4] = from;
    indices[i * 4 + 1] = to;
    weights[i * 4] = (1 - w) * (1 - pelvis);
    weights[i * 4 + 1] = w * (1 - pelvis);
    weights[i * 4 + 2] = pelvis;
    // Broad saddle and flank markings, broken up at several scales. The
    // blaze and white socks are part of the hair colour, never raised geometry.
    const fleck = noise.noise3d(x * 6, y * 6, z * 6) * 0.093 + noise.noise3d(x * 17, y * 17, z * 17) * 0.039;
    const a = x + fleck * 0.66 + 0.072 * Math.sin(10 * y + 4 * z) + 0.126 * Math.sin(4 * y - 5 * z);
    const saddle = Math.min(a + 0.67, -0.199 - a, y - 0.743 + fleck);
    const rump = Math.min(a - 0.31, y - 0.69 + fleck + 0.11 * Math.sin(x * 9));
    const face = Math.min(
      -x - 0.982 + fleck,
      Math.abs(z) - 0.072 + 0.018 * Math.sin(x * 44) + Math.max(0, x + 1.21),
    );
    const flank = 0.107 - Math.hypot(x - 0.134 + fleck, y - 1.012 + fleck);
    const mark = Math.max(rump, saddle, face, flank);
    const shade = 0.58 + 0.42 * smooth(0.39, 1.27, y);
    tint
      .copy(cream)
      .lerp(ink, smooth(-0.017, 0.017, mark))
      .multiplyScalar(shade);
    if (y > 0.396) tint.lerp(hide, attachment * 0.9);
    const nosePad = 1 - smooth(-1.568, -1.509, x + 0.27 * (y - 1.147) + 0.012 * Math.cos(z * 32));
    tint.lerp(muzzle, nosePad);
    tint.toArray(colors, i * 3);
  }
  geometry.setAttribute('color', new T.BufferAttribute(colors, 3));
  geometry.setAttribute('skinIndex', new T.BufferAttribute(indices, 4));
  geometry.setAttribute('skinWeight', new T.BufferAttribute(weights, 4));
  cow.bind(new T.Skeleton(bones));
  cow.boundingSphere = new T.Sphere(point(-0.29, 0.8, 0), 1.79);
  return (time: number, { lift, dock, feet, aboard }: Flight) => {
    graze(time);
    cow.visible = !aboard;
    if (!cow.visible) return;
    const air = smooth(55.21, 56.12, time);
    const alert = smooth(51.1, 54.72, time);
    const sway = Math.sin(time * 2.51) * air;
    // Center the full nose-to-tail span inside the circular opening.
    cow.position.set(26 + 0.16 * dock, feet + 0.04 * air, 4 + 0.26 * dock);
    cow.rotation.set(0.048 * sway, -1.075 + 0.091 * lift, 0.092 * air + 0.034 * sway);
    neck.rotation.z = (1 - alert) * (0.41 + 0.075 * Math.sin(time * 1.86)) - 0.032 * alert + 0.082 * air;
    head.rotation.z = 0.137 * (1 - alert) + air * (0.124 + 0.054 * Math.sin(time * 2.73));
    head.rotation.y = 0.253 + 0.087 * alert + 0.076 * Math.sin(time * 0.874);
    ears.forEach((ear, i) => {
      ear.rotation.x = (i === 0 ? 1 : -1) * (0.237 + 0.157 * Math.sin(4 * time + i));
    });
    tail.rotation.x = 0.186 * Math.sin(time * 2.72) + air * 0.164;
    tail.rotation.z = 0.103 + air * (0.128 + 0.131 * Math.sin(2.16 * time));
    for (const { s, front, upper, lower, foot } of legs) {
      const swing = Math.sin(time * 2.73 + s * 1.51 + (front ? 0 : 0.92));
      const bend = air * (0.53 + s * 0.074 + 0.068 * swing);
      upper.rotation.z = s * (front ? 0.119 : 0.109) + air * ((front ? -0.31 : 0.34) + 0.081 * swing);
      lower.rotation.z = front ? bend : -bend * 0.66;
      foot.rotation.z = air * (front ? 0.36 : 0.24) + 0.031 * swing;
      upper.rotation.x = -s * 0.058 * air;
    }
  };
}
