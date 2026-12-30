// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Several pictures of the draft in one run: node tools/look.mjs out/ name="query|script" …  Needs the studio skill's browser helper.
import { mkdirSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
const { openPage, sleep } = await import(homedir() + '/.claude/skills/wonder-3d-web-studio/scripts/lib/browser.mjs');
const [out, ...shots] = process.argv.slice(2), base = process.env.URL_BASE ?? 'http://127.0.0.1:5291/', [width, height] = (process.env.SIZE ?? '1280x720').split('x').map(Number); mkdirSync(out, { recursive: true });
await Promise.all(shots.map(async (shot, i) => {
  await sleep(i * 300); const [name, rest] = [shot.slice(0, shot.indexOf('=')), shot.slice(shot.indexOf('=') + 1)], [query, script = ''] = rest.split('|');
  const page = await openPage(base + '?' + query, { width, height, limit: 80 });
  try {
    for (let k = 0; k < 120 && !((await page.evaluate(() => window.__n)) > 25); k++) await sleep(250);
    if (script) { await page.evaluate(new Function(`return (async()=>{${script}})()`)); await sleep(Number(process.env.WAIT ?? 700)); }
    // A large PNG can exceed what one message of Node's WebSocket may carry, so ask for a JPEG.
    writeFileSync(`${out}/${name}.jpg`, Buffer.from((await page.send('Page.captureScreenshot', { format: 'jpeg', quality: 93 })).data, 'base64'));
    console.log(name, JSON.stringify(await page.evaluate(() => window.__info)), [...new Set(page.problems)].slice(0, 6).join('\n').slice(0, 3000));
  } catch (e) { console.log(name, 'FAILED', String(e).slice(0, 400), [...new Set(page.problems)].slice(0, 6).join('\n').slice(0, 3000)); }
  await page.close?.();
}));
process.exit(0);
