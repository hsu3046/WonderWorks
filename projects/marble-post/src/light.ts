// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import type { Palette } from './kit.ts';
import { vec } from './kit.ts';

import { sunSlope } from './radiance.ts';
export const key = vec(-1, ...sunSlope).normalize();
export function lighting(scene: T.Scene, renderer: T.WebGLRenderer, p: Palette) {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  scene.background = new T.Color('#fce7cb');
  scene.fog = new T.FogExp2('#f1d7b2', 0.00082);
  scene.environment = p.hdr;
  scene.environmentIntensity = 0.38;
  scene.environmentRotation.y = 1.53;
  const sky = new T.HemisphereLight('#e2eeff', '#ebb67c', 0.73);
  const sun = new T.DirectionalLight('#ffebcd', 4.72);
  sun.target.position.set(0, 38, 0);
  sun.position.copy(sun.target.position).addScaledVector(key, 435);
  sun.castShadow = true;
  const shadow = sun.shadow;
  const size = Math.min(renderer.capabilities.maxTextureSize, innerWidth < 650 ? 2048 : 4096);
  shadow.mapSize.set(size, size);
  Object.assign(shadow.camera, { left: -167, right: 167, bottom: -168, top: 168, near: 42, far: 718 });
  shadow.camera.updateProjectionMatrix();
  shadow.bias = -0.000057;
  shadow.normalBias = 0.038;
  shadow.radius = size / 760;
  const bounce = new T.DirectionalLight('#bedffa', 0.24);
  bounce.position.set(-50, 110, -100);
  scene.add(sun, sky, bounce, sun.target);
  return sun;
}
// One local reflection probe, as in Soft Serve. The direct HDR map lights
// matte surfaces; bright metal and the glass eyes see the actual desk.
export function reflections(scene: T.Scene, renderer: T.WebGLRenderer, p: Palette, hidden: T.Object3D) {
  // Both the refracted exit ray and the reflected ray can sweep several
  // texels of the room inside one pixel on a small, moving sphere.
  const probeOptions = {
    type: T.HalfFloatType,
    generateMipmaps: true,
    minFilter: T.LinearMipmapLinearFilter,
  } as const;
  const target = new T.WebGLCubeRenderTarget(256, probeOptions);
  const probe = new T.CubeCamera(1, 1100, target);
  probe.position.set(0, 73, 15);
  hidden.visible = false;
  renderer.shadowMap.needsUpdate = true;
  probe.update(renderer, scene);
  // The polished pendulum row hangs in a narrow space between books and
  // rulers. A second capture shows the local shelf in its steel, at scale.
  const cradle = new T.WebGLCubeRenderTarget(256, probeOptions);
  const second = new T.CubeCamera(0.34, 1100, cradle);
  second.position.set(-30.55, 52.65, -16);
  second.update(renderer, scene);
  hidden.visible = true;
  const pmrem = new T.PMREMGenerator(renderer);
  const env = pmrem.fromCubemap(target.texture);
  pmrem.dispose();
  for (const m of [p.gold, p.bright, p.chrome, p.steel, p.zinc, p.brass]) {
    m.envMap = env.texture;
    m.envMapIntensity = 0.83;
  }
  return {
    texture: target.texture,
    cradle: cradle.texture,
    dispose() {
      target.dispose();
      cradle.dispose();
      env.dispose();
    },
  };
}
