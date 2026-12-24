// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. (https://www.aib.vote)
import * as T from 'three';
import { box, lamp, material, mesh, random, tex } from '../shared/studio';
import { batch, detail, enamel } from './finish';

const halo = tex(192, 192, (c) => {
  const g = c.createRadialGradient(96, 96, 0, 96, 96, 96);
  for (const t of [0, 0.025, 0.08, 0.2, 0.42, 0.74, 1])
    g.addColorStop(t, 'rgba(255,255,255,' + Math.exp(-7 * t) * (1 - t) + ')');
  c.fillStyle = g;
  c.fillRect(0, 0, 192, 192);
});
export function glow(
  parent: T.Object3D,
  x: number,
  y: number,
  z: number,
  width: number,
  height: number,
  color: number,
  intensity: number,
) {
  const sprite = new T.Sprite(
    new T.SpriteMaterial({
      map: halo,
      color,
      opacity: intensity,
      transparent: true,
      fog: false,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  );
  sprite.position.set(x, y, z);
  sprite.scale.set(width, height, 1);
  parent.add(sprite);
  return sprite;
}

function lamps(scene: T.Scene) {
  const steel = material('#383332', 0.42, 0.65);
  const light = new T.MeshBasicMaterial({ color: new T.Color(6.4, 3.7, 1.92) });
  // A faint falloff below each lamp is visible against both the trees and the sky.
  const spray = tex(192, 256, (c) => {
    for (let i = 0; i < 256; i++) {
      const t = i / 256,
        w = 9 + 120 * t;
      const g = c.createLinearGradient(96 - w, 0, 96 + w, 0);
      const alpha = 0.47 * (1 - t) ** 2;
      for (const offset of [0, 0.2, 0.4, 0.5, 0.6, 0.8, 1])
        g.addColorStop(offset, 'rgba(255,255,255,' + alpha * Math.sin(Math.PI * offset) ** 2 + ')');
      c.fillStyle = g;
      c.fillRect(0, i, 192, 1);
    }
  });
  const cone = new T.MeshBasicMaterial({
    map: spray,
    blending: T.AdditiveBlending,
    color: 0xffc086,
    transparent: true,
    depthWrite: false,
    opacity: 0.248,
    side: T.DoubleSide,
    fog: false,
  });
  cone.forceSinglePass = true;
  const plane = new T.PlaneGeometry(9, 6.65);
  const foot = new T.CylinderGeometry(0.105, 0.154, 1.3, 10);
  const pole = new T.CylinderGeometry(0.05, 0.081, 5.36, 10);
  const arm = new T.CylinderGeometry(0.045, 0.045, Math.hypot(0.9, 0.2), 8);
  const hardware = new T.Group();
  for (let i = 0; i < 13; i++) {
    const z = 5 + (i - 7) * 9.2;
    mesh(hardware, foot, steel, 12, 0.65, z);
    mesh(hardware, pole, steel, 12, 3.79, z);
    for (const h of [1.27, 1.49, 3.96, 6.34]) box(hardware, steel, 12, h, z, 0.19, 0.068, 0.19);
    mesh(hardware, arm, steel, 12.45, 6.5, z).rotation.z = -Math.atan2(0.9, 0.2);
    detail(hardware, steel, 12.85, 6.624, z, 0.33, 0.09, 0.17);
    detail(hardware, light, 12.85, 6.55, z, 0.218, 0.052, 0.123);
    glow(scene, 12.85, 6.45, z, 7, 6, 0xffbc7c, i === 7 ? 0.19 : 0.59);
    glow(scene, 13.28, 5.47, z, 16, 13, 0xffc48a, i === 7 ? 0.046 : 0.148);
    if (Math.abs(z) < 20) lamp(scene, 0xffbe89, 34, 17, 12.85, 6.18, z);
    if (i === 7) continue;
    const fog = mesh(scene, plane, cone, 12.85, 3.196, z);
    fog.onBeforeRender = (_renderer, _scene, cam) => {
      fog.rotation.y = Math.atan2(cam.position.x - 12.85, cam.position.z - z);
      fog.updateMatrixWorld();
    };
  }
  batch(hardware);
  scene.add(hardware);
}

function grass(scene: T.Scene) {
  const rng = random(76);
  const xyz: number[] = [],
    rgb: number[] = [];
  const up = new T.Color(),
    root = new T.Color('#2a241b');
  function clump(x: number, z: number, h: number) {
    for (let i = 0; i < 9; i++) {
      const px = x + rng() * 0.24 - 0.12,
        pz = z + rng() * 0.24 - 0.12;
      const angle = rng() * Math.PI * 2,
        w = 0.008 + rng() * 0.011;
      const dx = w * Math.cos(angle),
        dz = w * Math.sin(angle);
      xyz.push(
        px - dx,
        0,
        pz - dz,
        px + dx,
        0,
        pz + dz,
        px + Math.sin(angle) * h * 0.52,
        h * (0.42 + 0.79 * rng()),
        pz - Math.cos(angle) * h * 0.52,
      );
      up.setHSL(0.092 + rng() * 0.09, 0.31, 0.027 + rng() * 0.061);
      rgb.push(root.r, root.g, root.b, root.r, root.g, root.b, up.r, up.g, up.b);
    }
  }
  for (let i = 0; i < 1670; i++) {
    const side = i % 3 === 0;
    clump(side ? 11.14 + rng() * 0.86 : 19.4 + rng() * 13, rng() * 66 - 33, 0.058 + rng() * 0.31);
  }
  for (let i = 0; i < 73; i++) clump(-6 + rng() * 4.19, -0.88 + rng() * 0.43, 0.069 + rng() * 0.17);
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
  geo.setAttribute('color', new T.Float32BufferAttribute(rgb, 3));
  mesh(scene, geo, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }));
}

export function roadside(scene: T.Scene) {
  lamps(scene);
  grass(scene);
  const soil = enamel('#534835', 0.08, 11);
  soil.map!.repeat.set(15, 28);
  box(scene, soil, 52, -0.07, 0, 66, 0.14, 130);
  const fence = new T.Group();
  scene.add(fence);
  const wood = enamel('#564636', 0.1, 19, true);
  for (let i = -11; i < 12; i++) {
    box(fence, wood, 20.57, 0.481, 4.5 + i * 4.9, 0.126, 0.962, 0.127).rotation.x = 0.042 * Math.sin(i * 36);
  }
  for (const h of [0.39, 0.71]) box(fence, wood, 20.572, h, 4.5, 0.021, 0.014, 108);
  batch(fence);
}
