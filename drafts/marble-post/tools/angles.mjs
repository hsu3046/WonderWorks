// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Compare the same view with two focus depths, then move around each
// stationary sphere. Fixing projection, time and exposure isolates shimmer.
import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { R } from '../src/plan.ts';
import { simulationTime } from '../src/clock.ts';
import { withChrome } from './browser.mjs';

await withChrome(async tab => {
  const { page, open, snap, dir } = await tab({ width: 1160, height: 460 });
  await open('?proof=1');
  const wall = [];
  for (const [x, y, z, angle] of [
    [-160, 45, 25, 14],
    [-158, 39, 23, 14],
    [-152, 111, -60, 11],
    [-145, 82, -30, 11],
    [-138, 37, 84, 16],
  ]) {
    for (let i = -8; i <= 8; i++) {
      const result = await page.evaluate(
        ({ x, y, z, angle, i }) => {
          window.show(0);
          const { camera, target, render, T } = window.audit;
          const gl = document.querySelector('canvas').getContext('webgl2');
          const w = gl.drawingBufferWidth,
            h = gl.drawingBufferHeight;
          camera.position.set(x + i * 0.72, y, z);
          camera.fov = angle;
          const wall = new T.Vector3(47, 65, 270);
          const read = distance => {
            target.copy(camera.position).lerp(wall, distance / camera.position.distanceTo(wall));
            camera.lookAt(wall);
            camera.updateProjectionMatrix();
            camera.updateMatrixWorld();
            render(0, true);
            const p = new Uint8Array(w * h * 4);
            gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, p);
            return p;
          };
          const ref = read(160),
            focus = read(60);
          let jumps = 0;
          for (let k = 0; k < ref.length; k += 4) {
            if (
              Math.abs(
                0.2126 * (ref[k] - focus[k]) +
                  0.7152 * (ref[k + 1] - focus[k + 1]) +
                  0.0722 * (ref[k + 2] - focus[k + 2]),
              ) > 40
            )
              jumps++;
          }
          return { x, y, z, i, jumps, near: camera.near };
        },
        { x, y, z, angle, i },
      );
      wall.push(result);
      if (i === 0) await snap('frame-' + y);
    }
  }
  const spheres = [];
  for (const [id, time] of [
    ['poppy', 1.9],
    ['tide', 7],
    ['tide', 13.25],
    ['honey', 21.3],
    ['bob1', 22.28],
    ['jade', 24.22],
    ['jade', 31.5],
  ]) {
    const stats = await page.evaluate(
      ({ id, t, r }) => {
        window.show(t);
        const { T, camera, target, engine, render } = window.audit;
        const gl = document.querySelector('canvas').getContext('webgl2');
        const center = engine.actors[id].position.clone();
        if (id.startsWith('bob')) center.add(new T.Vector3(0, -16, 0).applyQuaternion(engine.actors[id].quaternion));
        const offset = camera.position.clone().sub(center),
          up = new T.Vector3(0, 1, 0);
        camera.fov = (2 * Math.atan(r / (offset.length() * 0.54)) * 180) / Math.PI;
        camera.updateProjectionMatrix();
        target.copy(center);
        const size = 256,
          edge = 0.96 * gl.drawingBufferHeight * 0.27;
        const p = new Uint8Array(4 * size * size),
          last = new Float32Array(size * size);
        let white = 0,
          jumps = 0,
          sum = 0,
          count = 0,
          pairs = 0,
          peak = 0;
        for (let index = -24; index <= 24; index++) {
          camera.position
            .copy(offset)
            .applyAxisAngle(up, (index * Math.PI) / 450)
            .add(center);
          camera.lookAt(target);
          camera.updateMatrixWorld();
          render(t, true);
          gl.readPixels(
            (gl.drawingBufferWidth - size) / 2,
            (gl.drawingBufferHeight - size) / 2,
            size,
            size,
            gl.RGBA,
            gl.UNSIGNED_BYTE,
            p,
          );
          let change = 0;
          for (let j = 0; j < size * size; j++) {
            const x = (j % size) - size / 2 + 0.5,
              y = Math.floor(j / size) - size / 2 + 0.5;
            if (x * x + y * y >= edge * edge) continue;
            const k = j * 4,
              lum = 0.2126 * p[k] + 0.7152 * p[k + 1] + 0.0722 * p[k + 2];
            count++;
            if (lum > 220 && Math.min(p[k], p[k + 1], p[k + 2]) > 195) white++;
            if (index > -24) {
              const diff = Math.abs(lum - last[j]);
              sum += diff;
              pairs++;
              if (diff > 40 && Math.max(lum, last[j]) > 190) {
                jumps++;
                change++;
              }
            }
            last[j] = lum;
          }
          peak = Math.max(peak, change);
        }
        camera.position.copy(offset).add(center);
        camera.lookAt(target);
        camera.updateMatrixWorld();
        render(t, true);
        return {
          jumps,
          peak,
          whitePercent: +((100 * white) / count).toFixed(3),
          mean: +(sum / pairs).toFixed(4),
          pairs,
        };
      },
      { id, t: simulationTime(time), r: R },
    );
    await snap(id + '-' + time);
    spheres.push({ id, time, ...stats });
  }
  const worst = wall.reduce((a, b) => (b.jumps > a.jumps ? b : a));
  console.log('Picture frames', wall.length, 'views, worst', worst);
  console.table(spheres);
  await writeFile(dir + '/angles.json', JSON.stringify({ wall, spheres }, null, 2) + '\n');
  assert.ok(worst.jumps < 250, 'A framed print still changes with focus');
  // Catch both undersampling and an accidental loss of all specular light.
  for (const sample of spheres) {
    const isSteel = sample.id.startsWith('bob');
    assert.ok(sample.whitePercent > 0.1 && sample.whitePercent < 12, 'Check exposure of ' + sample.id);
    assert.ok(sample.jumps / sample.pairs < (isSteel ? 0.0007 : 0.0003), 'Check reflection on ' + sample.id);
  }
});
