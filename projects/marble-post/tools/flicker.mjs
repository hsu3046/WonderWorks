// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Perturb only the camera by a fraction of a pixel. Keep all of the
// lighting, shadows, material uniforms, grain and rigid poses fixed.
import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { withChrome } from './browser.mjs';
import { simulationTime, filmLength } from '../src/clock.ts';
import { pendulum } from '../src/cues.ts';
const W = Number(process.env.W ?? 1280),
  H = Number(process.env.H ?? 720);
const times = [-1, 2.05, 5.65, 6.45, 6.6, 7, 10.4, 14.2, 20.13, 25.6, 25.67, 26, 41.5];
const orbit = process.env.ORBIT === '1';

// Walk around the desk, underneath the funnel and near the rug, then
// turn on the spot with the prints and opposite walls in the distance.
function roomViews() {
  const views = [];
  for (const [x, y, z, radius, elevation, fov] of [
    [0, 25, -10, 405, 23, 36],
    [0, 34, -5, 180, 11, 40],
    [0, 18, 0, 128, 46, 38],
    [15, 60, -20, 45, 16, 44],
    [0, -54, 92, 83, 8, 40],
    [-38, 26, 31, 36, -12, 34],
    [-14, -72.97, 153, 52, 22, 34],
    [37, 65, 270, 130, 3, 42],
  ]) {
    const h = (elevation * Math.PI) / 180;
    for (let j = 0; j < 48; j++) {
      const a = (j * Math.PI) / 24;
      const eye = [
        x + radius * Math.cos(h) * Math.sin(a),
        y + radius * Math.sin(h),
        z + radius * Math.cos(h) * Math.cos(a),
      ];
      // The prints face inwards. Skip views from behind the cutaway.
      if (z === 270 && eye[2] >= 270) continue;
      views.push({ eye, aim: [x, y, z], fov });
    }
  }
  for (const [x, y, z] of [
    [-138, 75, -41],
    [16, 110, -56],
    [174, 108, -53],
    [145, 52, 150],
    [-148, 53, 176],
    [-20, 136, 151],
    [-40, -16, 224],
  ]) {
    for (let j = 0; j < 36; j++) {
      const a = (j * Math.PI) / 18;
      views.push({
        eye: [x, y, z],
        aim: [x + 28 * Math.sin(a), y + 3 * Math.cos(2 * a) - 6, z + 28 * Math.cos(a)],
        fov: 43,
      });
    }
  }
  return views.map((pose, id) => ({ id, pose, t: pendulum[1] }));
}

if (process.env.STEP && !orbit) {
  const dt = Number(process.env.STEP);
  assert.ok(dt >= 1 / 60);
  for (let t = 0; t < filmLength; t += dt) times.push(+t.toFixed(5));
}
await withChrome(async tab => {
  const { page, open, dir } = await tab({ width: W, height: H });
  await open('?proof=1');
  const records = [];
  const views = orbit
    ? roomViews()
    : [...new Set(times)].sort((a, b) => a - b).map(time => ({ time, t: time < 0 ? -1 : simulationTime(time) }));
  if (orbit) await page.evaluate(t => window.show(t), views[0].t);
  for (const view of views) {
    const row = await page.evaluate(({ t, pose }) => {
      const { camera, target, render } = window.audit;
      const gl = document.querySelector('canvas').getContext('webgl2');
      const w = gl.drawingBufferWidth,
        h = gl.drawingBufferHeight,
        count = w * h;
      const read = () => {
        const p = new Uint8Array(count * 4);
        gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, p);
        return p;
      };
      if (pose) {
        camera.position.fromArray(pose.eye);
        target.fromArray(pose.aim);
        camera.fov = pose.fov;
        camera.lookAt(target);
        camera.updateProjectionMatrix();
        camera.updateMatrixWorld();
        render(t, true);
      } else window.show(t);
      const original = read(),
        m = camera.projectionMatrix;
      const n = Math.max(0, t);
      // Two samples, less than a tenth of a pixel apart, at the same instant.
      m.elements[8] += 0.12 / w;
      m.elements[9] -= 0.08 / h;
      camera.projectionMatrixInverse.copy(m).invert();
      render(n, !!pose || t < 0);
      const shifted = read();
      camera.updateProjectionMatrix();
      let jumps = 0,
        sum = 0,
        bright = 0;
      for (let i = 0; i < original.length; i += 4) {
        const diff = Math.abs(
          0.2126 * (original[i] - shifted[i]) +
            0.7152 * (original[i + 1] - shifted[i + 1]) +
            0.0722 * (original[i + 2] - shifted[i + 2]),
        );
        if (diff > 40) jumps++;
        sum += diff;
        bright += original[i + 1];
      }
      return { jumps, fraction: jumps / count, mean: sum / count, brightness: bright / count };
    }, view);
    assert.ok(row.brightness > 3, 'Blank frame');
    records.push({ ...view, ...row });
  }
  await writeFile(dir + (orbit ? '/orbit.json' : '/flicker.json'), JSON.stringify({ W, H, records }, null, 2) + '\n');
  records.sort((a, b) => b.jumps - a.jumps);
  console.log(W, H, 'tested', records.length, 'views, worst changes over 40/255 for 0.06 × 0.04 pixel shift');
  const label = row => (orbit ? 'view ' + row.id : row.time + ' s');
  for (const row of records.slice(0, 12)) console.log(label(row), row.jumps, row.mean.toFixed(3));
  assert.ok(records[0].fraction < 0.002, 'Possible depth instability at ' + label(records[0]));
});
