// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Feed actual OrbitControls and the player a known animation clock. Seek
// neither the camera nor the simulation between a command and settlement.
import { withChrome } from './browser.mjs';
import { writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const near = (a, b, tolerance = 1e-6) => assert.ok(Math.abs(a - b) < tolerance, a + ' differs from ' + b);
function installClock() {
  window.show(1);
  const queue = new Map();
  let number = 0,
    time = 1000;
  window.requestAnimationFrame = callback => {
    queue.set(++number, callback);
    return number;
  };
  window.cancelAnimationFrame = id => queue.delete(id);
  const tick = () => {
    time += 1000 / 60;
    for (const [id, callback] of [...queue]) {
      queue.delete(id);
      callback(time);
    }
  };

  window.testCameraClock = { queue, tick };
  // show() poses the world offscreen. The first player frame also synchronizes the timeline.
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'f', cancelable: true }));
  tick();
}

await withChrome(async tab => {
  const { page, open, dir } = await tab({ width: 800, height: 500 });
  await open('?proof=1');
  await page.evaluate(installClock);
  const results = await page.evaluate(() => {
    const { camera, target } = window.audit;
    const canvas = document.querySelector('canvas');
    const strip = document.getElementById('progress');
    const { queue, tick } = window.testCameraClock;
    const radius = () => camera.position.distanceTo(target);
    const wheel = (deltaY, deltaMode = 0, ctrlKey = false) =>
      canvas.dispatchEvent(
        new WheelEvent('wheel', {
          deltaY,
          deltaMode,
          ctrlKey,
          cancelable: true,
          bubbles: true,
          clientX: 400,
          clientY: 250,
        }),
      );
    const press = key => window.dispatchEvent(new KeyboardEvent('keydown', { key, cancelable: true }));
    const record = action => {
      const before = radius();
      action();
      const instant = radius();
      const steps = [];
      for (let i = 0; i < 60 && queue.size; i++) {
        tick();
        steps.push(radius());
      }
      return { before, instant, steps, rest: queue.size === 0, time: strip.valueAsNumber };
    };
    const tracks = {
      wheel: record(() => wheel(-120)),
      lines: record(() => wheel(7.5, 1)),
      pinch: record(() => wheel(-12, 0, true)),
      trackpad: record(() => {
        for (let i = 0; i < 24; i++) wheel(5);
      }),
      plus: record(() => press('+')),
      minus: record(() => press('-')),
    };
    wheel(-300);
    tick();
    tick();
    const reversing = record(() => wheel(120));
    wheel(-600);
    tick();
    press('f');
    tick();
    const reset = { distance: radius(), rest: !queue.size };
    return { tracks, reversing, reset };
  });
  const unit = 0.95 ** (0.78 * 1.2);
  const responses = { wheel: unit, lines: 1 / unit, pinch: unit, trackpad: 1 / unit, plus: 1 / 1.19, minus: 1.19 };
  const check = (name, t, ratio) => {
    near(t.instant, t.before);
    assert.ok(t.rest && t.steps.length >= 8 && t.steps.length < 32, name + ' failed to settle');
    near(t.steps.at(-1), t.before * ratio);
    const changes = t.steps.map((r, i) => r / (t.steps[i - 1] ?? t.before) - 1);
    assert.ok(
      changes.every(v => v * (ratio - 1) >= -1e-10),
      name + ' moved against input',
    );
    const peak = Math.max(...changes.map(Math.abs));
    assert.ok(peak < 0.2 * Math.abs(1 - ratio), name + ' jumped');
    console.log(name, t.steps.length, 'frames at 60 Hz, largest step', (100 * peak).toFixed(3) + '%');
  };
  for (const [name, t] of Object.entries(results.tracks)) {
    check(name, t, responses[name]);
    assert.equal(t.time, results.tracks.wheel.time, 'Changed paused clock');
  }
  check('reversal', results.reversing, 1 / unit);
  assert.ok(results.reset.rest, 'Following camera still has queued motion');
  near(results.reset.distance, results.tracks.wheel.before);
  await writeFile(dir + '/zoom.json', JSON.stringify(results, null, 2) + '\n');
  await page.close();

  // A touchscreen goes through OrbitControls' two-pointer path, not its
  // Ctrl+wheel handler. Move both fingers around a fixed midpoint.
  const phone = await tab({ width: 390, height: 844, mobile: true });
  await phone.open('?proof=1');
  const touch = await phone.page.createCDPSession();
  const send = (type, span) =>
    touch.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: span ? [-1, 1].map((side, i) => ({ x: 195 + (side * span) / 2, y: 390, id: i + 1 })) : [],
    });
  await phone.page.evaluate(installClock);
  await phone.page.evaluate(() => {
    const { camera, target } = window.audit;
    const pivot = target.clone();
    const { queue, tick } = window.testCameraClock;
    window.samplePinch = () => {
      tick();
      return {
        radius: camera.position.distanceTo(target),
        drift: pivot.distanceTo(target),
        time: document.getElementById('progress').valueAsNumber,
        rest: !queue.size,
      };
    };
  });
  const frame = () => phone.page.evaluate(() => window.samplePinch());
  const spread = async (start, end) => {
    const path = [await frame()];
    await send('touchStart', start);
    for (let i = 1; i <= 6; ++i) {
      await send('touchMove', start + ((end - start) * i) / 6);
      path.push(await frame());
    }
    await send('touchEnd');
    for (let i = 0; i < 45 && !path.at(-1).rest; ++i) path.push(await frame());
    assert.ok(path.length > 10 && path.at(-1).rest, 'Pinch did not settle smoothly');
    for (const [i, sample] of path.entries()) {
      near(sample.drift, 0);
      assert.equal(sample.time, path[0].time);
      if (i) assert.ok((sample.radius - path[i - 1].radius) * (start - end) >= -1e-7, 'Pinch reversed');
    }
    near(path.at(-1).radius / path[0].radius, (start / end) ** 0.78);
    return path;
  };
  const inward = await spread(120, 264);
  const outward = await spread(264, 120);
  near(inward[0].radius, outward.at(-1).radius);
  await writeFile(dir + '/pinch.json', JSON.stringify({ inward, outward }, null, 2) + '\n');
  console.log('Two-finger zoom and return at 390×844, fixed time and pivot OK');
  await phone.page.close();
});
