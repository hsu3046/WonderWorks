// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// One sparrow as a strip of pictures: node tools/bird_strip.mjs out.jpg hop|peck|fly|land [pictures] [seconds between]
import { mkdtempSync, writeFileSync } from 'node:fs'; import { execFileSync } from 'node:child_process'; import { homedir, tmpdir } from 'node:os'; import { join } from 'node:path';
const { openPage } = await import(homedir() + '/.claude/skills/wonder-3d-web-studio/scripts/lib/browser.mjs');
const [out, kind, n = '12', gap = '.0333'] = process.argv.slice(2), dir = mkdtempSync(join(tmpdir(), 'birds-')), page = await openPage(`${process.env.URL_BASE ?? 'http://127.0.0.1:5291/'}?still&x=-6.75&z=-.7&turn=3.3`, { width: 460, height: 330, limit: 100 });
await page.waitFor('window.__n>25', 60);
await page.evaluate((kind) => {
  const d = window.__dog, F = d.sparrows; d.lens.aperture = .05; let b = null; const fly = kind === 'fly' || kind === 'land'; if (fly) { F.send(F.flocks[0], d.motion.at, d.camera.position, true); b = F.birds[2]; b.wait = .05; }
  for (let i = 0; i < 1500; i++) { if (fly ? kind === 'fly' ? b.t > 0 : b.long - b.t < .42 : (b = F.birds.find(b => b.act === kind && b.t < .02 && (kind !== 'hop' || b.count > 2)))) break; d.run(1 / 60, {}); }
  const p = b.at.clone(), a = b.yaw + (fly ? .9 : 1.35), l = fly ? .8 : .42; window.__b = b; window.__see = () => { if (fly) p.copy(b.at); d.camera.fov = fly ? 26 : 24; d.camera.updateProjectionMatrix(); d.camera.position.set(p.x + Math.sin(a) * l, p.y + (fly ? .10 : .09), p.z + Math.cos(a) * l); const q = p.clone(); q.y += .035; d.at.copy(q); d.camera.lookAt(q); d.camera.updateMatrixWorld(); d.draw(); };
}, kind);
const files = []; for (let i = 0; i < +n; i++) { await page.evaluate(() => window.__see()); await new Promise(r => setTimeout(r, 90)); const f = join(dir, `${i}.jpg`); writeFileSync(f, Buffer.from((await page.send('Page.captureScreenshot', { format: 'jpeg', quality: 90 })).data, 'base64')); files.push(f); await page.evaluate((g) => window.__dog.run(g, {}), +gap); }
const cols = Math.min(4, files.length), rows = Math.ceil(files.length / cols); execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', '1', '-i', join(dir, '%d.jpg'), '-vf', `tile=${cols}x${rows}`, '-frames:v', '1', out]); console.log(kind, [...new Set(page.problems ?? [])].join(' ')); await page.close(); process.exit(0);
