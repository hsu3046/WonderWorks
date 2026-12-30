// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Opens the finished build, walks with real keys and keeps pictures: URL_BASE=http://127.0.0.1:5292/ node tests/built.mjs outDir
import { writeFileSync } from 'node:fs'; import { homedir } from 'node:os'; import { join } from 'node:path';
const { openPage, sleep } = await import(homedir() + '/.claude/skills/wonder-3d-web-studio/scripts/lib/browser.mjs');
const page = await openPage(process.env.URL_BASE ?? 'http://127.0.0.1:5292/', { width: 1280, height: 720, limit: 60 }), out = process.argv[2] ?? '.';
const shot = async name => writeFileSync(join(out, name), Buffer.from((await page.send('Page.captureScreenshot', { format: 'jpeg', quality: 92 })).data, 'base64'));
const key = (type, code, name) => page.send('Input.dispatchKeyEvent', { type, code, key: name, windowsVirtualKeyCode: name.length === 1 ? name.toUpperCase().charCodeAt(0) : 16 });
await sleep(6000); await shot('built-0.jpg'); await key('keyDown', 'KeyW', 'w'); await sleep(1700); await shot('built-1.jpg'); await page.key('Shift'); await sleep(2200); await shot('built-2.jpg'); await key('keyUp', 'KeyW', 'w'); await sleep(900); await page.key('Space'); await page.drag([[640, 400], [1010, 380, 500]]); await sleep(1500); await shot('built-3.jpg');
const seen = await page.evaluate(() => ({ debug: '__dog' in window, text: document.body.innerText.slice(0, 160).replace(/\s+/g, ' '), wide: document.documentElement.scrollWidth <= innerWidth }));
console.log(seen, 'problems:', page.problems.length, page.problems.slice(0, 4).join(' | ')); page.close(); process.exit(page.problems.length ? 1 : 0);
