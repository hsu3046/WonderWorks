// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const ivory = 0xfffbed,
  mantle = 0xb7c4ca,
  ink = 0x242937;
function body() {
  function part(x: number, y: number, z: number, w: number, h: number, d: number, tint: number) {
    const g = new T.SphereGeometry(1, 12, 8).scale(w, h, d).translate(x, y, z);
    const colors = new Float32Array(g.attributes.position.count * 3);
    const color = new T.Color(tint);
    for (let i = 0; i < colors.length; i += 3) color.toArray(colors, i);
    g.setAttribute('color', new T.BufferAttribute(colors, 3));
    return g;
  }
  return mergeGeometries([
    part(0, 0, 0, 0.12, 0.114, 0.32, ivory),
    part(0, 0.072, -0.06, 0.125, 0.06, 0.23, mantle),
    part(0, 0.082, 0.25, 0.093, 0.093, 0.12, ivory),
    part(0, 0.066, 0.386, 0.039, 0.026, 0.092, 0xf9ad1d),
    part(-0.081, 0.099, 0.29, 0.012, 0.012, 0.012, ink),
    part(0.081, 0.099, 0.29, 0.012, 0.012, 0.012, ink),
    part(0, 0.032, -0.31, 0.14, 0.025, 0.182, ivory),
  ]);
}

// Chord stations from shoulder to wrist and from wrist to the swept black primaries.
function wing(outer: boolean, side: number) {
  const rows = outer
    ? [
        [0, 0, 0.218, -0.078, mantle],
        [0.22, -0.02, 0.092, -0.129, mantle],
        [0.28, -0.04, 0.038, -0.154, ink],
        [0.49, -0.105, -0.23, -0.23, ink],
      ]
    : [
        [0, 0, 0.117, -0.19, ivory],
        [0.19, 0.038, 0.137, -0.171, mantle],
        [0.399, 0, 0.218, -0.078, mantle],
      ];
  const g = new T.PlaneGeometry(1, 1, 2, rows.length - 1);
  const colors = new Float32Array(rows.length * 9);
  rows.forEach(([x, y, front, back, color], i) => {
    for (let j = 0; j < 3; j++) {
      const k = i * 3 + j;
      g.attributes.position.setXYZ(k, x * side, y + (j === 1 ? 0.027 : 0), T.MathUtils.lerp(front, back, j / 2));
      new T.Color(j === 2 && color !== ink ? ivory : color).toArray(colors, k * 3);
    }
  });
  g.setAttribute('color', new T.BufferAttribute(colors, 3));
  if (side < 0) {
    const ix = g.index!;
    for (let i = 0; i < ix.count; i += 3) {
      const a = ix.getX(i);
      ix.setX(i, ix.getX(i + 1));
      ix.setX(i + 1, a);
    }
  }
  g.computeVertexNormals();
  return g;
}

export function flock(scene: T.Scene) {
  const material = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.84 });
  const flights = [
    // centre, radii, height, angular speed, phase
    [1, -25, 12, 4.4, 3.7, -0.46, 1.87],
    [1, -26, 12, 4, 4.6, -0.46, 2.25],
    [-29, -2, 10, 18, 12.8, -0.31, 1.15],
    [-29, -2, 11, 17, 11.9, -0.31, 0.93],
    [3, 31, 23, 7, 6, 0.28, 0.9],
    [3, 31, 23, 8, 5.1, 0.28, 1.12],
    [31, -13, 9, 18, 11.7, 0.34, 4.15],
  ];
  function batch(g: T.BufferGeometry, count: number) {
    const m = new T.InstancedMesh(g, material, count);
    m.frustumCulled = false;
    scene.add(m);
    return m;
  }
  const bodies = batch(body(), flights.length);
  const wings = [-1, 1].map((side) => ({
    side,
    arms: batch(wing(false, side), flights.length),
    tips: batch(wing(true, side), flights.length),
  }));
  const bird = new T.Object3D(),
    arm = new T.Matrix4(),
    tip = new T.Matrix4();
  const nearest = { distance: Infinity, pan: 0 };
  let time = 0;
  return (dt: number, eye: T.Vector3, yaw: number) => {
    time += dt;
    nearest.distance = Infinity;
    flights.forEach(([cx, cz, rx, rz, h, rate, phase], i) => {
      const a = phase + time * rate;
      const x = cx + rx * Math.cos(a),
        z = cz + rz * Math.sin(a);
      const y = h + 0.77 * Math.sin(2 * a + i);
      bird.position.set(x, y, z);
      bird.rotation.set(
        -0.075 * Math.cos(2 * a + i),
        Math.atan2(-rate * rx * Math.sin(a), rate * rz * Math.cos(a)),
        Math.sign(rate) * (0.16 + 0.22 * Math.cos(a) ** 4),
        'YXZ',
      );
      bird.updateMatrix();
      bodies.setMatrixAt(i, bird.matrix);
      const beat = time * 14.3 + i * 2.45;
      const strength = T.MathUtils.smoothstep(Math.sin(time * 1.13 + i * 1.64), 0.3, 0.96);
      const lift = 0.19 + 0.55 * strength * Math.sin(beat);
      const wrist = -0.28 + 0.37 * strength * Math.sin(beat - 1.3);
      for (const { side, arms, tips } of wings) {
        arm
          .makeRotationZ(side * lift)
          .setPosition(side * 0.073, 0.05, 0)
          .premultiply(bird.matrix);
        arms.setMatrixAt(i, arm);
        tip
          .makeRotationZ(side * wrist)
          .setPosition(side * 0.399, 0, 0)
          .premultiply(arm);
        tips.setMatrixAt(i, tip);
      }
      const d = bird.position.distanceTo(eye);
      if (d < nearest.distance) {
        nearest.distance = d;
        nearest.pan = ((z - eye.z) * Math.sin(yaw) - (x - eye.x) * Math.cos(yaw)) / Math.max(1, d);
      }
    });
    bodies.instanceMatrix.needsUpdate = true;
    for (const { arms, tips } of wings) arms.instanceMatrix.needsUpdate = tips.instanceMatrix.needsUpdate = true;
    return nearest;
  };
}
