// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { run, smooth } from '../shared/studio';
import { film, track } from '../shared/film';
import { cabin } from './cabin';
import { station } from './hall';
import { environment, glowMap, limitLighting } from './surfaces';
import { burstAt, dissolveAt, tape } from './tape';
import { duration, fadeStart } from './timing';

run(() => {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(65, 1, 0.05, 105);
  scene.background = new T.Color('#080b10');
  scene.fog = new T.FogExp2(0x1d252e, 0.021);
  scene.environment = environment();
  scene.environmentIntensity = 0.27;
  const ambient = new T.HemisphereLight(0xc6d4da, 0x827764, 0.47);
  ambient.layers.enable(2);
  scene.add(ambient);
  camera.layers.enable(1);
  camera.layers.enable(2);
  const halo = glowMap();
  const inside = cabin(scene, camera, halo);
  const outside = station(scene, camera, halo);
  limitLighting(scene);
  const move = track(camera, [
    [0, 0, 1.52, -7.63, 0, 1.52, 10],
    [2, 0.07, 1.52, -6.92, 0.04, 1.5, 10],
    [6, 0.16, 1.57, -4.85, 2.28, 1.59, -1.36],
    [11, 0.396, 1.56, -3.41, 2, 1.773, -2.32],
    [16, 0.35, 1.58, -2.16, 1.89, 2.019, -0.39],
    [21, -0.18, 1.56, -0.96, 2.08, 1.82, -0.17],
    [26, 0.286, 1.51, 0.131, 4.24, 2.148, -0.218],
    [31, 0.694, 1.51, 0.072, 6.18, 2.05, -0.745],
    [33, 2.29, 1.536, 0.078, 6.41, 2.36, -1.62],
    [34.15, 3.392, 1.548, 0.144, 5.84, 2.39, -2.356],
    [36.85, 5.46, 1.48, 0.28, 24, 2.32, -2.86],
    [41, 6.25, 1.51, 0.23, 24, 4.48, -0.46],
    [45, 6.49, 1.5, 0.24, 24, 4.88, -0.47],
  ]);
  const hold = 45, zoomStart = hold + 3, zoomEnd = zoomStart + 3.2;
  const still = new T.Quaternion();
  const shot = (t: number) => {
    // Brake the walking motion as well as the dolly. The water and train keep moving.
    const brake = T.MathUtils.clamp(t - (hold - 1), 0, 1);
    move(Math.min(t, hold) + brake * brake * (1 - brake));
    // Continue the first camera move backwards into the end of the previous loop.
    if (t < 0) camera.position.z += t * 0.12;
    const wide = 65 + smooth(31, 36, t) * 4 - smooth(36, 41, t) * 8 - smooth(41, 44.8, t) * 29;
    const portrait = 1 - smooth(0.47, 1.5, camera.aspect);
    const approach = smooth(17, 26, t) * (1 - smooth(28, 31, t));
    const platformView = smooth(32.3, 34, t) * (1 - smooth(34.2, 35.92, t));
    const previousFov = camera.fov;
    camera.fov = wide + portrait * (19 + approach * 16 + platformView * 14 + smooth(35, 44, t) * 31);
    camera.rotateY(
      portrait *
        (0.035 * approach -
          0.044 * platformView +
          0.105 * smooth(28, 31, t) * (1 - smooth(32, 33.7, t)) -
          0.133 * smooth(34, 36, t) * (1 - smooth(36, 41, t))),
    );
    if (t > zoomStart) {
      // Straighten the tilted centre doors into the two sides of the opening aisle.
      // Barely creep forward, then crash into the doors on the first tape dropout.
      const u = Math.min(1, (t - zoomStart) / (zoomEnd - zoomStart));
      const rush = smooth(0, 1, u ** 6);
      still.copy(camera.quaternion);
      camera.lookAt(22.62, 6.1, 0);
      camera.rotateZ(-0.205);
      camera.quaternion.slerp(still, 1 - smooth(0.12, 0.96, u ** 2));
      camera.fov /= 1 + 0.25 * u * u + 7.75 * rush * rush;
    }
    if (camera.fov !== previousFov) camera.updateProjectionMatrix();
    const storm = smooth(hold, zoomStart + 1.9, t);
    ambient.intensity = 0.47 * (1 - 0.8 * storm);
    scene.environmentIntensity = 0.27 * (1 - 0.8 * storm);
    inside(t);
    outside(t, storm);
  };
  const reducedMotion = matchMedia('(prefers-reduced-motion:reduce)');
  film(scene, camera, {
    duration,
    paint: shot,
    exposure: 1.04,
    bloom: 0.16,
    grain: 0.043,
    effect: tape,
    sound: {
      score: new URL('./score.mp3', import.meta.url).href,
      cutoff: 850,
      cues: [[23.8, 784], [24.2, 622], [27.7, 131], [35, 98]],
      at(t) {
        const pressure = Math.max(0, 1 - Math.abs(t - 35) / 15, smooth(fadeStart - 2.9, fadeStart + 0.5, t));
        const present = 1 - dissolveAt(t), burst = burstAt(t, reducedMotion.matches);
        return {
          hum: 41 + (pressure * 19 + 2 * Math.sin(t * 0.43)) * present,
          air: 0.52 + pressure * 0.8 * present + burst * 1.1,
          ease: burst ? 0.012 : 0.15,
        };
      },
    },
  });
});
