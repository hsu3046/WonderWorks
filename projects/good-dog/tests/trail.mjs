// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Walks across the light, so that the shadow does not hide the path, through the grass in the live page and looks back at the trail from above, at once and after a while: node tests/trail.mjs outDir
import { writeFileSync } from 'node:fs'; import { homedir } from 'node:os'; import { join } from 'node:path';
const { openPage, sleep } = await import(homedir() + '/.claude/skills/wonder-3d-web-studio/scripts/lib/browser.mjs');
const page = await openPage(process.env.URL_BASE ?? 'http://127.0.0.1:5291/', { width: 1000, height: 640, limit: 60 }), out = process.argv[2] ?? '.'; await page.waitFor('window.__n>25', 40);
const shot = async name => writeFileSync(join(out, name), Buffer.from((await page.send('Page.captureScreenshot', { format: 'jpeg', quality: 92 })).data, 'base64'));
await page.evaluate(() => { const d = window.__dog; d.lens.aperture = 0; d.env.uWind.value.z = 0; d.view.yaw = -Math.PI / 2; d.view.pitch = .62; d.view.wantFar = 2.4; d.motion.place(-3, 4.4, -Math.PI / 2); }); await sleep(900); await shot('trail-0.jpg');
await page.send('Input.dispatchKeyEvent', { type: 'keyDown', code: 'KeyW', key: 'w', windowsVirtualKeyCode: 87 }); await sleep(2300); await page.send('Input.dispatchKeyEvent', { type: 'keyUp', code: 'KeyW', key: 'w', windowsVirtualKeyCode: 87 }); await sleep(400); await shot('trail-1.jpg'); await sleep(+(process.env.LATER ?? 20) * 1000); await shot('trail-2.jpg');
console.log(await page.evaluate(() => ({ pitch: window.__dog.view.pitch, far: window.__dog.view.far, at: window.__dog.motion.at.toArray().map(v => +v.toFixed(2)) })), page.problems.length); page.close(); process.exit(0);
