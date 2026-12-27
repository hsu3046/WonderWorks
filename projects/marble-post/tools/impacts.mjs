// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict';
import { withChrome, wait } from './browser.mjs';
import { impacts } from '../src/observation.ts';
import { filmTime } from '../src/clock.ts';

const state = page =>
  page.evaluate(() => {
    const el = id => document.getElementById(id),
      ui = el('interface');
    const dot = el('reticle'),
      meter = el('inspection'),
      r = dot.getBoundingClientRect();
    const x = r.x + r.width / 2,
      y = r.y + r.height / 2;
    return {
      visible: !meter.hidden,
      on: el('trace').getAttribute('aria-pressed'),
      mark: !dot.hidden,
      name: el('impactName').textContent,
      info: el('impactData').textContent,
      view: ui.dataset.view,
      ms: el('progress').valueAsNumber,
      x,
      y,
      playing: ui.dataset.playing === 'true',
      inside: x >= 0 && x <= innerWidth && y >= 0 && y <= innerHeight,
    };
  });
const settled = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const layout = page =>
  page.evaluate(() => {
    const menu = ['trace', 'sound', 'loop', 'guide', 'inspection', 'beforeHit', 'afterHit', 'contact'];
    const boxes = menu.map(id => document.getElementById(id).getBoundingClientRect());
    const outside = boxes.filter(
      b => b.left < 0 || b.right > innerWidth || b.top < 0 || b.bottom > innerHeight || !b.width,
    );
    const logo = document.querySelector('.mark').getBoundingClientRect();
    const c = boxes[4];
    const overlaps = [logo, ...boxes.slice(0, 4)].some(
      r => c.top < r.bottom && c.bottom > r.top && c.left < r.right && c.right > r.left,
    );
    return { clipped: outside.length, overlaps };
  });

await withChrome(async tab => {
  for (const [width, height, mobile] of [
    [1440, 900, false],
    [390, 844, true],
  ]) {
    const { page, open, snap } = await tab({ width, height, mobile, motion: 'reduce' });
    await open();
    const activate = id => (mobile ? page.tap('#' + id) : page.click('#' + id));
    if (mobile) await activate('trace');
    else await page.keyboard.press('KeyT');
    await settled(page);
    const start = await state(page);
    assert.equal(start.visible, true);
    assert.equal(start.ms, 0);
    assert.equal(start.on, 'true');
    assert.equal(start.mark, false);
    const label = mobile ? 'phone' : 'desk';
    await snap(label + '-entry');
    for (const [i, hit] of impacts.entries()) {
      if (i === 0) await activate('contact');
      else if (mobile) await activate('afterHit');
      else await page.keyboard.press('BracketRight');
      await settled(page);
      const r = await state(page);
      assert.ok(r.name.endsWith(hit.title), JSON.stringify([i, r]));
      assert.ok(r.info.includes(hit.speed.toFixed(1) + ' cm/s'), JSON.stringify(r));
      assert.equal(r.ms, Math.round(filmTime(hit.time) * 1000));
      assert.ok(r.mark && r.visible && r.inside && !r.playing, JSON.stringify([i, r]));
      if ([0, 7, 25, 33, 38, 44, 47, 49, 53].includes(i)) await snap(label + '-' + i);
    }
    assert.ok(await page.$eval('#afterHit', b => b.disabled));
    if (mobile) await activate('beforeHit');
    else await page.keyboard.press('BracketLeft');
    await settled(page);
    const penultimate = await state(page);
    assert.ok(penultimate.name.endsWith(impacts.at(-2).title));
    await activate('wide');
    await settled(page);
    const broad = await state(page);
    assert.equal(broad.view, 'wide');
    assert.ok(broad.mark);
    assert.equal(broad.ms, penultimate.ms);
    assert.ok(Math.hypot(broad.x - penultimate.x, broad.y - penultimate.y) > 22);
    await activate('beforeHit');
    await settled(page);
    assert.equal((await state(page)).view, 'wide');
    await snap(label + '-map');
    if (mobile) {
      for (const [w, h] of [
        [320, 568],
        [360, 740],
        [390, 844],
        [586, 360],
        [844, 390],
        [768, 1024],
        [970, 768],
        [975, 710],
      ]) {
        await page.setViewport({ width: w, height: h, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
        await wait(115);
        const check = await layout(page);
        assert.deepEqual(
          check,
          { clipped: 0, overlaps: false },
          'Clipped tools at width ' + w + ' ' + JSON.stringify(check),
        );
      }
    }
    await activate('follow');
    await activate('play');
    await wait(190);
    assert.equal((await state(page)).visible, false);
    await activate('play');
    await settled(page);
    assert.ok((await state(page)).visible);
    await activate('trace');
    await settled(page);
    const closed = await state(page);
    assert.ok(!closed.mark && !closed.visible && closed.on === 'false' && !closed.playing);
    console.log(
      label,
      impacts.length,
      'impact points, frozen clock, previous/next, overview projection, playback and toolbar OK',
    );
    await page.close();
  }
});
