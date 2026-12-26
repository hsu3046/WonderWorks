// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { withChrome } from './browser.mjs';
import { writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

await withChrome(async tab => {
  const { page, open, snap, dir } = await tab({ width: 1440, height: 900 });
  await open();
  assert.equal(await page.$eval('#interface', n => n.dataset.playing), 'true');
  await snap('running');
  const measure = async () => {
    const log = await page.evaluate(async () => {
      const progress = document.getElementById('progress'),
        ui = document.getElementById('interface');
      const history = [],
        frameTimes = [];
      const stamp = performance.now();
      const initial = progress.valueAsNumber,
        max = Number(progress.max);
      let time = stamp,
        last = initial,
        backwards = false;
      while (ui.dataset.playing === 'true' && performance.now() - stamp < max * 1.7) {
        await new Promise(requestAnimationFrame);
        const now = performance.now();
        frameTimes.push(now - time);
        time = now;
        backwards ||= last > progress.valueAsNumber;
        last = progress.valueAsNumber;
        const current = document.getElementById('name').textContent;
        if (history.at(-1) !== current) history.push(current);
      }
      frameTimes.sort((a, b) => a - b);
      return {
        max,
        initial,
        finished: last,
        caption: document.getElementById('time').textContent,
        duration: Math.round(time - stamp),
        backwards,
        history,
        frames: frameTimes.length,
        p95: Math.round(frameTimes[Math.floor(frameTimes.length * 0.95)] * 10) / 10,
        averageFPS: Math.round((frameTimes.length * 1000) / (time - stamp)),
        replay: document.getElementById('play').getAttribute('aria-label'),
      };
    });
    console.log(JSON.stringify(log));
    assert.equal(log.finished, log.max);
    assert.equal(log.backwards, false);
    assert.equal(log.replay, '다시 재생');
    assert.equal(log.history.length, 14);
    assert.ok(log.duration + log.initial >= log.max - 0.02 * log.max);
    return log;
  };
  const auto = await measure();
  await snap('arrival');
  assert.equal(auto.max, 46000);
  await page.click('#speed');
  await page.click('#sound');
  await page.click('#play');
  const real = await measure();
  assert.equal(real.max, 24000);
  assert.equal(await page.$eval('#sound', b => b.getAttribute('aria-pressed')), 'true');
  await writeFile(dir + '/autoplay.json', JSON.stringify({ auto, real }, null, 2) + '\n');
});
