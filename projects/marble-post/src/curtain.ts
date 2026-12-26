// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { ball, mesh, ring, rod, tau, type Parent, type Palette } from './kit.ts';

// Follow a single hem from one end of the rail to the other. The heading
// is gathered at each ring. Lower folds fan out, bow into the room, and
// finish at a slightly scalloped, double-stitched weighted hem.
export function curtain(west: Parent, m: Palette) {
  const x = -162,
    y = 214.8,
    first = 199,
    last = 260,
    pleats = 8;
  rod(west, m.brass, [x, y, 189], [x, y, 264], 0.83, 24);
  for (const z of [192, 263]) {
    rod(west, m.brass, [-176, y, z], [x, y, z], 0.59, 14);
    rod(west, m.oak, [-177, y, z], [-173, y, z], 2.3, 24);
  }
  ball(west, m.brass, x, y, 188, 1.47, 1.47, 1.97);
  for (let i = 0; i <= pleats; i++) {
    const z = first + ((last - first) * i) / pleats;
    ring(west, m.brass, x, y, z, 1.68, 0.18, 24).rotation.x = 0;
    rod(west, m.brass, [x, y - 1.54, z], [x, y - 3.95, z], 0.2, 8);
  }
  const fabric = m.linen.clone();
  fabric.side = T.DoubleSide;
  fabric.vertexColors = true;
  fabric.defines = { ...fabric.defines, AIB_CURTAIN: 1 };
  fabric.normalScale.setScalar(0.42);
  const surface = new T.PlaneGeometry(1, 1, pleats * 28, 108);
  const { position, uv } = surface.attributes;
  const tints = new T.BufferAttribute(new Float32Array(position.count * 3), 3);
  const piping = new T.Color('#4a877e'),
    cream = new T.Color('#fff3d9'),
    col = new T.Color();
  for (let i = 0; i < position.count; i++) {
    const u = uv.getX(i),
      v = uv.getY(i),
      fall = 1 - v;
    const phase = tau * pleats * u,
      sag = 0.5 - 0.5 * Math.cos(phase);
    const wind = Math.sin(fall * 4.7 + u * 4.4) * Math.sin(fall * Math.PI);
    const arc = phase + 0.54 * Math.sin(phase * 0.5) * fall + 0.83 * wind + 0.36 * fall * Math.sin(tau * 3.2 * u);
    const folds = Math.sin(arc) + 0.17 * Math.sin(arc * 2) + 0.08 * Math.sin(arc * 3) * fall;
    const a = x + (2.34 + 1.29 * fall + 0.38 * Math.cos(phase * 0.61)) * folds + 1.54 * wind + 1.87 * fall * fall;
    const b = y - 3.1 - 279.5 * fall - sag * (0.91 * v + 1.06 * fall) + 1.21 * fall * Math.cos(u * 15.8);
    const c = last - (last - first) * u + (1 - 2 * u) * (3.43 * fall + 0.57 * wind);
    position.setXYZ(i, a, b, c);
    uv.setXY(i, u * 10.35, v * 24.8);
    const edge = Math.min(u, 1 - u) * 102;
    const stripe = Math.abs(edge - 3.15);
    col.copy(cream);
    if (edge < 1.4 || v < 0.025 || v > 0.972) col.multiplyScalar(0.7);
    if (stripe < 0.69 || Math.abs(v - 0.046) < 0.004) col.lerp(piping, 0.82);
    if (Math.abs(edge - 5.05) < 0.34 || Math.abs(v - 0.065) < 0.003) col.lerp(piping, 0.5);
    col.multiplyScalar(0.808 + 0.202 * folds + 0.018 * Math.sin(phase * 4.5));
    tints.setXYZ(i, col.r, col.g, col.b);
  }
  surface.setAttribute('color', tints);
  surface.computeVertexNormals();
  mesh(west, fabric, surface);
}
