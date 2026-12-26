// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { withChrome, wait } from './browser.mjs';
import assert from 'node:assert/strict';
import { scenes } from '../src/camera.ts';
import { filmTime, filmLength } from '../src/clock.ts';
const state = page =>
  page.evaluate(() => {
    const byId = id => document.getElementById(id),
      ui = byId('interface').dataset;
    return {
      playing: ui.playing === 'true',
      view: ui.view,
      chapter: byId('name').textContent,
      ms: byId('progress').valueAsNumber,
      total: Number(byId('progress').max),
      sound: byId('sound').getAttribute('aria-pressed'),
      loop: byId('loop').getAttribute('aria-pressed'),
      guide: byId('guideSheet').open,
      scroll: document.body.scrollWidth,
      visible: !byId('interface').classList.contains('hidden'),
    };
  });
const freeze = async (page, ms) => {
  const t = await state(page);
  await wait(ms ?? 160);
  const after = await state(page);
  assert.equal(t.ms, after.ms, 'Object moved while observing');
  return after;
};
const moving = async (page, view) => {
  const start = await state(page);
  await wait(175);
  const after = await state(page);
  assert.ok(start.playing && after.playing && after.ms > start.ms, 'Playback interrupted in ' + view);
  assert.equal(after.view, view);
  return after;
};
async function desktop(tab) {
  const { page, open, snap } = await tab({ width: 1280, height: 800 });
  await open();
  const read = () => state(page);
  assert.equal((await read()).playing, true);
  await page.mouse.click(620, 420);
  await page.waitForFunction(() => document.querySelector('#interface').dataset.playing === 'false');
  const pause = await freeze(page);
  assert.equal(pause.playing, false);
  assert.equal(pause.sound, 'false');
  await snap('paused');
  await page.click('#guide');
  assert.ok((await read()).guide);
  await snap('chapters');
  await page.keyboard.press('Escape');
  await wait(50);
  assert.equal((await freeze(page)).ms, pause.ms);
  assert.equal((await read()).playing, false);
  await page.click('#chapter');
  await page.click('#chapters button:nth-child(7)');
  const cradle = await freeze(page);
  assert.equal(cradle.chapter, '진자의 충돌');
  assert.equal(cradle.playing, false);
  await page.click('#next');
  assert.equal((await freeze(page)).chapter, '편지지 다리');
  await page.click('#prev');
  assert.equal((await freeze(page)).ms, cradle.ms);
  await page.click('#speed');
  assert.equal((await read()).total, 24000);
  assert.equal((await read()).ms, Math.round(scenes[6][0] * 1000));
  for (const ms of [48000, 96000, 240000, 46000]) {
    await page.click('#speed');
    assert.equal((await read()).total, ms);
  }
  assert.equal((await read()).ms, cradle.ms);
  const slide = await page.$('#progress'),
    rect = await slide.boundingBox();
  // Choose the middle of the helix even if earlier impacts have moved.
  const fraction = filmTime((scenes[3][0] + scenes[4][0]) / 2) / filmLength;
  await page.mouse.click(rect.x + rect.width * fraction, rect.y + rect.height * 0.5);
  const location = await freeze(page);
  assert.equal(location.chapter, '찻통 나선길');
  const drag = async button => {
    await page.mouse.move(647, 417);
    await page.mouse.down({ button });
    await page.mouse.move(770, 389, { steps: 8 });
    await page.mouse.up({ button });
  };
  await drag('left');
  await drag('right');
  await page.mouse.wheel({ deltaY: -140 });
  await wait(100);
  const inspection = await freeze(page);
  assert.equal(inspection.view, 'free');
  assert.equal(inspection.ms, location.ms);
  await snap('inspect');
  await page.click('#wide');
  await wait(70);
  assert.equal((await read()).view, 'wide');
  await snap('desk');
  await page.click('#holdView');
  await wait(330);
  const fixed = await read();
  assert.equal(fixed.playing, true);
  assert.equal(fixed.view, 'wide');
  assert.ok(fixed.ms > location.ms);
  await page.click('#play');
  assert.equal((await freeze(page)).view, 'wide');
  await page.keyboard.press('Period');
  const one = await freeze(page);
  await page.keyboard.press('Comma');
  const previous = await freeze(page);
  assert.ok(previous.ms < one.ms);
  assert.equal(previous.view, 'wide');
  await page.$eval(
    '#progress',
    (p, at) => {
      p.valueAsNumber = at;
      p.dispatchEvent(new Event('input'));
    },
    location.ms,
  );
  assert.equal((await freeze(page)).view, 'wide');
  await page.mouse.click(640, 397, { count: 2, delay: 45 });
  await wait(440);
  assert.equal((await freeze(page)).view, 'free');
  await snap('close');
  await page.click('#follow');
  assert.equal((await freeze(page)).ms, location.ms);
  assert.equal((await read()).view, 'follow');
  await page.focus('canvas');
  await page.keyboard.press('Space');
  await wait(270);
  assert.ok((await read()).ms > location.ms);
  await page.keyboard.press('KeyM');
  await wait(120);
  assert.equal((await read()).sound, 'true');
  await page.click('#guide');
  await freeze(page);
  await page.click('#close');
  await wait(230);
  assert.equal((await read()).playing, true);
  await page.mouse.move(584, 380);
  await page.mouse.down();
  await moving(page, 'follow');
  await page.mouse.move(682, 396, { steps: 8 });
  await moving(page, 'orbit');
  await page.mouse.up();
  await page.mouse.wheel({ deltaY: -110 });
  await moving(page, 'orbit');
  await page.keyboard.press('KeyA');
  await page.keyboard.press('Equal');
  await moving(page, 'orbit');
  await snap('running-orbit');
  await page.keyboard.press('Space');
  assert.equal((await freeze(page)).view, 'orbit');
  await page.keyboard.press('Space');
  await moving(page, 'orbit');
  await drag('right');
  await moving(page, 'free');
  await drag('left');
  await moving(page, 'free');
  await page.keyboard.press('KeyO');
  await moving(page, 'wide');
  await page.mouse.click(640, 397, { count: 2, delay: 45 });
  await wait(310);
  await moving(page, 'free');
  await page.keyboard.press('KeyF');
  await moving(page, 'follow');
  await page.keyboard.press('KeyV');
  await moving(page, 'free');
  await page.keyboard.press('KeyV');
  await moving(page, 'follow');
  await page.keyboard.press('ArrowRight');
  await wait(80);
  await page.keyboard.down('Shift');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.up('Shift');
  await wait(75);
  assert.equal((await read()).view, 'follow');
  await page.keyboard.press('KeyH');
  assert.equal((await read()).visible, false);
  await page.keyboard.press('KeyH');
  assert.equal((await read()).visible, true);
  if (await page.evaluate(() => document.fullscreenEnabled)) {
    await page.click('#full');
    await page.waitForFunction(() => !!document.fullscreenElement, { timeout: 3000 });
    await page.click('#full');
    await page.waitForFunction(() => !document.fullscreenElement, { timeout: 3000 });
  }
  await page.click('#loop');
  assert.equal((await read()).loop, 'true');
  await page.$eval('#progress', p => {
    p.valueAsNumber = Number(p.max) - 275;
    p.dispatchEvent(new Event('input'));
  });
  await page.click('#play');
  await wait(580);
  const loop = await read();
  assert.equal(loop.playing, true);
  assert.ok(loop.ms < 1800, 'Loop did not wrap');
  await page.click('#reset');
  await wait(140);
  assert.ok((await read()).ms < 1000);
  await page.close();
  console.log(
    'Desktop: autoplay, guide, paused seek, five rates, orbit, pan, zoom, pick, wide, return, keyboard, audio, full screen and loop OK',
  );
}
// Read the actual camera and target as well as the transport. A running
// timer alone would not catch the director overwriting the user's orbit.
async function cameraMotion(tab) {
  const { page, open } = await tab({ width: 1024, height: 640 });
  await open('?proof=1');
  const pose = () =>
    page.evaluate(() => {
      const { camera, target } = window.audit;
      return {
        position: camera.position.toArray(),
        target: target.toArray(),
        offset: camera.position.clone().sub(target).toArray(),
        distance: camera.position.distanceTo(target),
      };
    });
  const difference = (a, b) => Math.hypot(...a.map((x, i) => x - b[i]));
  await page.keyboard.press('Space');
  await page.mouse.move(512, 320);
  const initial = await pose();
  await page.mouse.down();
  await page.mouse.move(615, 383, { steps: 7 });
  await page.mouse.up();
  await wait(450);
  const orbit = await pose();
  assert.ok(difference(initial.offset, orbit.offset) > 5, 'Drag must change the viewing angle');
  const wheel = 0.95 ** (1.4 * 0.78);
  await page.evaluate(() => {
    const { camera, target } = window.audit;
    window.radii = [];
    const read = () => {
      window.radii.push(camera.position.distanceTo(target));
      if (window.radii.length < 120) requestAnimationFrame(read);
    };
    read();
  });
  await page.mouse.wheel({ deltaY: -140 });
  await page.waitForFunction(
    to => Math.abs(window.audit.camera.position.distanceTo(window.audit.target) - to) < 1e-6,
    { timeout: 4000 },
    orbit.distance * wheel,
  );
  const radii = await page.evaluate(() => window.radii);
  const steps = radii.slice(1).map((r, i) => 1 - r / radii[i]);
  assert.ok(steps.filter(delta => delta > 1e-6).length >= 5, 'Wheel must take multiple frames');
  assert.ok(Math.min(...steps) > -1e-8 && Math.max(...steps) < (1 - wheel) * 0.5, 'Wheel jumped or bounced');
  const close = await pose();
  assert.ok(close.distance < orbit.distance, 'Wheel must move the actual camera closer');
  await moving(page, 'orbit');
  const next = await pose();
  assert.ok(difference(close.target, next.target) > 0.05, 'Orbit must travel with the marble');
  assert.ok(difference(close.offset, next.offset) < 1e-6, 'Orbit must retain angle and distance');
  await page.keyboard.press('KeyV');
  const fixed = await pose();
  await moving(page, 'free');
  assert.deepEqual(await pose(), fixed, 'Pinned camera moved');
  await page.keyboard.press('KeyF');
  await moving(page, 'follow');
  await page.close();
  console.log('Camera: orbit, zoom, moving pivot, fixed offset, viewpoint lock and follow OK');
}
async function touch(tab) {
  const { page, open, snap } = await tab({ width: 390, height: 844, mobile: true, motion: 'reduce' });
  await open();
  const read = () => state(page);
  const start = await freeze(page);
  assert.equal(start.ms, 0);
  assert.equal(start.playing, false);
  await snap('phone');
  await page.tap('#guide');
  await snap('phone-guide');
  await page.tap('#chapters button:nth-child(10)');
  await wait(150);
  assert.equal((await read()).chapter, '강철 원반 점프');
  await page.tap('#play');
  await wait(210);
  assert.equal((await read()).playing, true);
  const session = await page.createCDPSession();
  const send = (type, ...points) =>
    session.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y], i) => ({ x, y, id: i + 1 })) });
  await send('touchStart', [135, 391]);
  await send('touchMove', [190, 413]);
  await send('touchMove', [228, 425]);
  await moving(page, 'orbit');
  await send('touchEnd');
  await moving(page, 'orbit');
  await send('touchStart', [154, 376], [222, 418]);
  await send('touchMove', [110, 350], [280, 447]);
  await send('touchMove', [100, 343], [290, 460]);
  await send('touchEnd');
  await moving(page, 'orbit');
  await snap('phone-inspect');
  await send('touchStart', [119, 381], [229, 415]);
  await send('touchMove', [139, 392], [249, 426]);
  await send('touchMove', [159, 403], [269, 437]);
  await send('touchEnd');
  await moving(page, 'free');
  await send('touchStart', [152, 366]);
  await send('touchCancel');
  await moving(page, 'free');
  await page.tap('#wide');
  await moving(page, 'wide');
  await snap('phone-wide');
  await page.tap('#play');
  assert.equal((await freeze(page)).view, 'wide');
  await page.tap('#holdView');
  await wait(270);
  assert.equal((await read()).playing, true);
  assert.equal((await read()).view, 'wide');
  await page.tap('#play');
  assert.equal((await freeze(page)).playing, false);
  await page.tap('#follow');
  assert.equal((await read()).view, 'follow');
  await page.touchscreen.tap(197, 421);
  await wait(480);
  assert.equal((await read()).playing, true);
  await page.touchscreen.tap(150, 401);
  await wait(390);
  assert.equal((await read()).playing, false);
  for (const [width, height] of [
    [320, 568],
    [360, 740],
    [390, 844],
    [844, 390],
    [1024, 768],
  ]) {
    await page.setViewport({ width, height, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
    await wait(100);
    const outside = await page.evaluate(() =>
      Array.from(document.querySelectorAll('#interface button'))
        .filter(b => {
          const r = b.getBoundingClientRect();
          return !!r.width && (r.x < 0 || r.right > innerWidth || r.y < 0 || r.bottom > innerHeight);
        })
        .map(b => b.id),
    );
    assert.deepEqual(outside, [], 'Controls outside ' + width);
    if (width === 320 || height === 390) await snap('touch-' + width);
  }
  await page.close();
  console.log(
    'Mobile emulation: reduced motion, play, pause, chapters, touch rotation/pinch, wide and five viewport sizes OK',
  );
}
async function fallback(tab) {
  const { page, open, snap } = await tab();
  await open('?renderer=recording', 'recording');
  await page.waitForFunction(() => document.querySelector('video')?.readyState >= 2);
  const data = await page.$eval('video', v => [v.duration, v.videoWidth, v.videoHeight, v.controls, v.muted]);
  assert.deepEqual(data, [30, 1200, 800, true, true]);
  await snap('recording');
  await page.click('.recording button');
  await page.waitForFunction(() => document.body.dataset.ready === '1');
  await page.evaluate(() =>
    document.querySelector('canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext(),
  );
  await page.waitForFunction(
    () => document.body.dataset.ready === 'recording' && document.querySelector('video')?.readyState >= 2,
  );
  await page.close();
  console.log('30 second fallback, returning to WebGL, and genuine context loss OK');
}
await withChrome(async tab => {
  if (!process.env.MOBILE) {
    await desktop(tab);
    await cameraMotion(tab);
  }
  if (!process.env.DESKTOP) await touch(tab);
  if (process.env.VIDEO) await fallback(tab);
});
