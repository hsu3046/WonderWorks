// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. (https://www.aib.vote)
import * as T from 'three';
import { smooth, tex } from './runtime/studio';
import type { Section } from './cow';

// World x/z, heading, scale, grazing depth, coat tint. Leave the beam at (26, 4) clear.
const pasture = [
  [24.2, -7.3, 2.49, 0.94, 0.98, 0xe4ddcf],
  [30.9, -4.3, -0.26, 0.86, 0.21, 0xfff4e4],
  [34.4, -19.3, -1.24, 1.03, 0.88, 0xb5adaa],
  [35.6, 7.1, -1.43, 0.95, 0.72, 0xe8ddd6],
  [29.1, 12.1, 0.43, 0.9, 0.88, 0xe8ded1],
  [24.7, 14.1, -1.79, 1.02, 0.29, 0xc6b3a3],
  [35.3, 26.1, 2.87, 0.82, 0.95, 0xf9ede2],
] as const;

export function grazingHerd(scene: T.Scene, spine: Section[], fore: Section[], hind: Section[]) {
  // The same cross sections as the hero, joined directly instead of sampling
  // a volume and binding seven more skeletons. One shared grazing morph.
  const rest: number[] = [],
    grazing: number[] = [],
    uv: number[] = [],
    colors: number[] = [],
    indices: number[] = [];
  // Interpolate the patch boundary instead of blurring black into white
  // across the broad, low-poly flanks. The muzzle uses the light half.
  const markings = tex(32, 2, (c) => {
    c.fillStyle = '#211d1c';
    c.fillRect(0, 0, 16, 2);
    c.fillStyle = '#ded6c4';
    c.fillRect(16, 0, 16, 2);
  });
  function surface(rows: Section[], part: 'body' | 'leg' | 'ear' | 'tail', side = 0) {
    const n = part === 'body' ? 12 : 6;
    const ear = part === 'ear';
    const vertical = part === 'leg' || part === 'tail';
    rows.forEach(([axis, lo, hi, width], j) => {
      const ring = rest.length / 3;
      for (let k = 0; k < n; k++) {
        const theta = (k * Math.PI * 2) / n;
        const height = (lo + hi + (hi - lo) * Math.cos(theta)) * 0.5;
        const x = vertical ? height + side * 0.091 * (1 - axis) : axis;
        const y = vertical ? axis : height;
        const z = side * (ear ? 0.26 : 0.206) + (vertical ? -1 : 1) * width * Math.sin(theta);
        rest.push(x, y, z);
        const bend = vertical ? 0 : 1 - smooth(-1.03, -0.58, x);
        const a = 0.99 * bend;
        const dx = x + 0.64,
          dy = y - 1.31;
        grazing.push(
          -0.64 + dx * Math.cos(a) - dy * Math.sin(a),
          1.31 + dx * Math.sin(a) + dy * Math.cos(a) - 0.26 * bend,
          z,
        );
        const patch = x + 0.131 * Math.sin(8 * y + z * 5) + 0.053 * Math.sin(11 * z + 2 * y);
        const black =
          part === 'tail' ||
          ear ||
          y < 0.126 ||
          x < -1.06 ||
          (y > 0.68 && (patch > 0.39 || Math.abs(patch + 0.32) < 0.235));
        const muzzle = x < -1.52;
        uv.push(black && !muzzle ? 0.15 : 0.85, 0.5);
        const shade = 0.48 + 0.52 * smooth(0.41, 1.28, y);
        if (muzzle) colors.push(0.53, 0.22, 0.19);
        else colors.push(shade, shade, shade);
        if (j > 0) {
          const b = ring + k,
            c = ring + ((k + 1) % n);
          indices.push(b - n, c - n, b, b, c - n, c);
        }
      }
    });
  }
  surface(spine, 'body');
  for (const side of [-1, 1]) {
    for (const leg of [fore, hind]) {
      const [, lo, hi] = leg[0]!;
      surface([[0.003, lo - 0.04, hi, 0.066], ...leg], 'leg', side);
    }
    surface(
      [
        [-1.22, 1.54, 1.56, 0.035],
        [-1.16, 1.5, 1.59, 0.163],
        [-1.09, 1.54, 1.56, 0.028],
      ],
      'ear',
      side,
    );
  }
  surface(
    [
      [0.27, 0.9, 0.984, 0.035],
      [0.39, 0.91, 0.99, 0.029],
      [0.5, 0.936, 0.96, 0.016],
      [1.35, 0.836, 0.955, 0.032],
    ],
    'tail',
  );
  const shape = new T.BufferGeometry();
  shape.setIndex(indices);
  const lowered = new T.Float32BufferAttribute(grazing, 3);
  shape.setAttribute('position', lowered);
  shape.computeVertexNormals();
  shape.morphAttributes.position = [lowered];
  shape.morphAttributes.normal = [shape.getAttribute('normal')];
  shape.deleteAttribute('normal');
  shape.setAttribute('position', new T.Float32BufferAttribute(rest, 3));
  shape.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  shape.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  shape.computeVertexNormals();
  const coat = new T.MeshStandardMaterial({ map: markings, vertexColors: true, roughness: 0.95 });
  const herd = new T.InstancedMesh(shape, coat, pasture.length);
  const pose = new T.Mesh(shape, coat);
  pasture.forEach(([x, z, yaw, scale, , tint], i) => {
    pose.position.set(x, 0, z);
    pose.rotation.y = yaw;
    pose.scale.setScalar(scale);
    pose.updateMatrix();
    herd.setMatrixAt(i, pose.matrix);
    herd.setColorAt(i, new T.Color(tint));
  });
  scene.add(herd);
  return (t: number) => {
    pasture.forEach(([, , , , depth], i) => {
      const delay = (i * 1.73) % 2.4;
      const startled = smooth(52.8 + delay, 54.3 + delay, t) * (1 - smooth(62 + delay, 66 + delay, t));
      pose.morphTargetInfluences![0] =
        depth * (0.92 + 0.075 * Math.sin(1.45 * t + 4 * i)) * (1 - 0.96 * startled);
      herd.setMorphAt(i, pose);
    });
    herd.morphTexture!.needsUpdate = true;
  };
}
