// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Reuse the collection's installed Chromium driver for authoring and QA.
import { createRequire } from 'node:module';
import { findChrome } from '../../../projects/golden-temple/tools/lib/chrome.mjs';
import { fileURLToPath } from 'node:url';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';

const require = createRequire(new URL('../../../projects/golden-temple/package.json', import.meta.url));
const { default: puppeteer } = await import(require.resolve('puppeteer-core'));
export const output = fileURLToPath(new URL('../../../docs/validation/marble-post/', import.meta.url));
export const base = process.env.URL || 'http://127.0.0.1:' + (process.env.PORT || 4196) + '/';
export const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
export async function withChrome(work) {
  const failures = [];
  const browser = await puppeteer.launch({
    executablePath: findChrome(),
    headless: true,
    args: ['--enable-gpu', '--mute-audio', '--disable-background-networking', '--disable-component-update'],
  });
  const dir = resolve(output, process.env.OUT || 'ui');
  await mkdir(dir, { recursive: true });
  async function tab({ width = 1280, height = 800, mobile = false, motion = 'no-preference' } = {}) {
    const page = await browser.newPage();
    await page.setViewport({ width, height, deviceScaleFactor: 1, isMobile: mobile, hasTouch: mobile });
    await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: motion }]);
    const log = msg => {
      console.error(msg);
      failures.push(msg);
    };
    page.on('pageerror', e => log(e.message + ' ' + e.stack));
    page.on('console', m => {
      if (m.type() === 'error') log(m.text().slice(0, 830));
      else if (m.type() === 'warning' && !m.text().includes('GPU stall')) console.warn(m.text().slice(0, 400));
    });
    page.on('request', r => {
      if (/^(http|https):/.test(r.url()) && new URL(r.url()).origin !== new URL(base).origin)
        log('Unexpected remote asset ' + r.url());
    });
    page.on('response', r => {
      if (r.status() >= 400) log('HTTP ' + r.status() + ' ' + r.url());
    });
    const open = async (query = '', mode = '1') => {
      await page.goto(base + query, { waitUntil: 'domcontentloaded', timeout: 60000 });
      await page.waitForFunction(() => !!document.body.dataset.ready, { timeout: 60000 });
      const state = await page.evaluate(() => document.body.dataset.ready);
      assert.equal(state, mode);
      await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
    };
    const snap = async name => page.screenshot({ path: resolve(dir, name + '.jpg'), quality: 96 });
    return { page, open, snap, dir };
  }
  try {
    await work(tab);
    assert.deepEqual(failures, []);
  } finally {
    await browser.close();
  }
}
