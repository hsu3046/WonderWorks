// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Butterflies and sparrows over a long walk: nobody sinks, slides, drowns or gets lost, and the birds leave before the dog arrives.
import { homedir } from 'node:os'; const { openPage } = await import(homedir() + '/.claude/skills/wonder-3d-web-studio/scripts/lib/browser.mjs');
const page = await openPage(`${process.env.URL_BASE ?? 'http://127.0.0.1:5291/'}?still&x=-6.75&z=-.7&turn=3.3`, { width: 320, height: 200, limit: 100 }); await page.waitFor('window.__n>5', 60);
const r = await page.evaluate(() => {
  const d = window.__dog, F = d.sparrows, W = d.butterflies, L = d.land, o = { closest: 9, sunk: 0, slide: 0, wet: 0, lost: 0, bad: 0, flights: 0, looks: 0, follows: 0, rest: 0, far: 0, perched: 0 }, was = F.birds.map(b => [b.at.clone(), b.act, b.mode]), wing = W.list.map(f => f.at.clone()); let target = null, t = 0;
  for (let i = 0; i < 60 * 150; i++) {
    // Walk to the nearest flock, wait there for a while, go to the next one. Sometimes run.
    const p = d.motion.at, k = Math.floor(i / 900), f = F.flocks[k % 2], w = Math.atan2(f.spot.x - p.x, f.spot.z - p.z), go = i % 900 < 380 && !f.perched; d.run(1 / 60, go ? { x: Math.sin(w), z: Math.cos(w), run: k % 3 === 2 } : {});
    F.birds.forEach((b, j) => { const [q, act, mode] = was[j]; if (![b.at.x, b.at.y, b.at.z, b.yaw, b.pitch, b.open].every(Number.isFinite)) o.bad++; const g = L.height(b.at.x, b.at.z), far = Math.hypot(b.at.x - p.x, b.at.z - p.z); if (b.mode === 'ground') { o.closest = Math.min(o.closest, far); if (b.at.y < g - .004) o.sunk++; if (L.shore(b.at.x, b.at.z) < .02) o.wet++; if (b.act !== 'hop' && act !== 'hop' && mode === 'ground') o.slide = Math.max(o.slide, b.at.distanceTo(q)); } else if (b.at.y < g - .01) o.sunk++; if (Math.hypot(b.at.x, b.at.z) > 60) o.lost++; if (b.mode === 'air' && mode !== 'air') o.flights++; if (b.mode === 'perch') o.perched++; if (mode === 'air' && b.mode === 'air') o.far = Math.max(o.far, b.at.distanceTo(q)); q.copy(b.at); was[j][1] = b.act; was[j][2] = b.mode; });
    W.list.forEach((f, j) => { if (![f.at.x, f.at.y, f.at.z].every(Number.isFinite)) o.bad++; if (f.at.y < L.height(f.at.x, f.at.z) - .01) o.sunk++; if (Math.hypot(f.at.x, f.at.z) > 60) o.lost++; o.far = Math.max(o.far, f.at.distanceTo(wing[j])); wing[j].copy(f.at); if (f.state === 'rest') o.rest++; });
    if (d.motion.mood === 'look') { o.looks++; if (d.motion.follow) o.follows++; }
  }
  o.rest = +(o.rest / 9000 / W.list.length).toFixed(2); o.perched = +(o.perched / 9000 / F.birds.length).toFixed(2); for (const k of ['closest', 'slide', 'far']) o[k] = +o[k].toFixed(4); return o;
});
console.log(JSON.stringify(r)); const ok = !r.bad && !r.sunk && !r.lost && !r.wet && r.slide < .002 && r.closest > .25 && r.far < .35 && r.flights > 10; console.log(ok ? 'birds ok' : 'birds FAILED', [...new Set(page.problems)].slice(0, 3).join('\n')); page.close(); process.exit(ok ? 0 : 1);
