// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The picture changes its size with the speed of the machine. Not one frame may be empty when it does.
import { homedir } from 'node:os';
const { openPage } = await import(homedir() + '/.claude/skills/wonder-3d-web-studio/scripts/lib/browser.mjs');
const page = await openPage(process.env.URL_BASE ?? 'http://127.0.0.1:5291/', { width: 1600, height: 1000, limit: 60 }); await page.waitFor('window.__n>25', 40);
const seen = await page.evaluate(async () => {
  const d = window.__dog, view = document.getElementById('view'), small = new OffscreenCanvas(8, 8), c = small.getContext('2d', { willReadFrequently: true }), out = { sizes: new Set(), empty: 0, frames: 0 };
  // This callback runs after the one that draws, so it sees what goes to the screen.
  await new Promise(done => { const look = () => { if (out.frames % 12 === 4) d.crawl(true); if (out.frames === 30) d.crawl(false); c.clearRect(0, 0, 8, 8); c.drawImage(view, 0, 0, 8, 8); const p = c.getImageData(0, 0, 8, 8).data; if (p.every((v, i) => i % 4 === 3 || v === 0)) out.empty++; out.sizes.add(view.width); if (++out.frames < 90) requestAnimationFrame(look); else done(); }; requestAnimationFrame(look); });
  return { ...out, sizes: [...out.sizes] };
});
const ok = seen.sizes.length > 1 && !seen.empty && !page.problems.length; console.log(ok ? 'ok' : 'FAIL', JSON.stringify(seen), page.problems.slice(0, 3).join(' | ')); page.close(); process.exit(ok ? 0 : 1);
