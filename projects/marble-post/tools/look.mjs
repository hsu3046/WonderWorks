// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict';
import { withChrome } from './browser.mjs';

await withChrome(async tab => {
  const { page, open, snap } = await tab({ width: +(process.env.W || 1200), height: +(process.env.H || 800) });
  await open('?proof=1');
  for (const value of process.argv.slice(2)) {
    const t = Number(value);
    assert.ok(Number.isFinite(t) && t >= -1 && t <= 24, 'Use a physical time from 0 to 24, or -1 for the desk');
    const stats = await page.evaluate(t => window.show(t), t);
    await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
    await snap(String(t));
    console.log(t, stats.calls, stats.triangles);
  }
});
