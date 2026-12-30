// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Frames a second without the limit of the screen, at the pond, running, close to the coat, swimming and in the meadow. Run it alone: other pages share the graphics card.
import { homedir } from 'node:os';
const { openPage, sleep } = await import(homedir() + '/.claude/skills/wonder-3d-web-studio/scripts/lib/browser.mjs');
const [width, height] = (process.env.SIZE ?? '1512x860').split('x').map(Number), page = await openPage(process.env.URL_BASE ?? 'http://127.0.0.1:5291/', { width, height, scale: Number(process.env.SCALE ?? 2), limit: 75, args: ['--disable-gpu-vsync', '--disable-frame-rate-limit'] });
const t0 = Date.now(); await page.waitFor('window.__n>25', 60); console.log('ready after', ((Date.now() - t0) / 1000).toFixed(1), 's'); await sleep(1200);
const rows = []; const measure = async (name, seconds = 4) => { await sleep(500); const a = await page.evaluate(() => [window.__dog.frames, performance.now()]); await sleep(seconds * 1000); rows.push(await page.evaluate((name, f, t) => { const d = window.__dog, i = d.renderer.info.render; return { name, fps: +((d.frames - f) / (performance.now() - t) * 1000).toFixed(1), megapixels: +(d.pixels / 1e6).toFixed(2), calls: i.calls, millionTriangles: +(i.triangles / 1e6).toFixed(2) }; }, name, ...a)); };
await measure('pond'); await page.evaluate(() => { dispatchEvent(new KeyboardEvent('keydown', { code: 'ShiftLeft', key: 'Shift' })); dispatchEvent(new KeyboardEvent('keyup', { code: 'ShiftLeft', key: 'Shift' })); dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW', key: 'w' })); }); await measure('run');
await page.evaluate(() => { dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW', key: 'w' })); window.__dog.view.wantFar = .7; }); await measure('close');
const put = (x, z, yaw, far) => page.evaluate((x, z, yaw, far) => { const d = window.__dog; d.motion.place(x, z, yaw); d.view.yaw = yaw + .5; d.view.far = d.view.wantFar = far; }, x, z, yaw, far);
await put(-8.9, -4.7, Math.PI, .9); await measure('swim', 3); await put(-1.5, 2, Math.PI, 2.15); await measure('meadow', 3);
console.table(rows); console.log([...new Set(page.problems)].slice(0, 5).join('\n')); page.close(); process.exit(0);
