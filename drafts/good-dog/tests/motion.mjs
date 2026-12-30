// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Walks the dog without drawing and measures what the eye would notice: sliding feet, stretched legs, feet under the ground.
import { homedir } from 'node:os';
const { openPage } = await import(homedir() + '/.claude/skills/wonder-3d-web-studio/scripts/lib/browser.mjs');
const page = await openPage((process.env.URL_BASE ?? 'http://127.0.0.1:5291/') + '?still', { width: 480, height: 300, limit: 80 }); await page.waitFor('window.__n>25', 60);
const rows = await page.evaluate(async () => {
  const d = window.__dog, m = d.motion, out = [];
  const trial = (name, seconds, wish, warm = 1.2) => {
    d.run(warm, wish); const seen = m.legs.map(() => null), r = { name, slip: 0, stretch: 0, stretched: 0, low: 0, high: 0, steps: 0, frames: 0, turn: 0, air: 0 }; let yaw = m.yaw;
    d.run(seconds, wish, () => {
      r.frames++; r.turn = Math.max(r.turn, Math.abs(m.yaw - yaw)); yaw = m.yaw; let down = 0;
      m.probe().forEach((p, i) => { const l = m.legs[i], b = d.dog.bones[l.toe].matrixWorld.elements, x = b[12], z = b[14]; if (l.down && !m.rest) { down++; if (seen[i]) r.slip = Math.max(r.slip, Math.hypot(x - seen[i][0], z - seen[i][1])); else { seen[i] = [x, z]; r.steps++; } } else seen[i] = null; if (l.down) { r.stretch = Math.max(r.stretch, p.stretch); if (p.stretch > .004) r.stretched++; } r.low = Math.min(r.low, p.low); r.high = Math.max(r.high, p.low); });
      if (!down) r.air++;
    });
    r.speed = +m.speed.toFixed(2); for (const k of ['slip', 'stretch', 'low', 'high', 'turn']) r[k] = +(r[k] * (k === 'turn' ? 1 : 1000)).toFixed(2); r.stretched = +(r.stretched / r.frames / 4 * 100).toFixed(1); r.stepsPerSecond = +(r.steps / 4 / seconds).toFixed(2); delete r.steps; out.push(r);
  };
  const go = (yaw, run = false) => ({ x: Math.sin(yaw), z: Math.cos(yaw), run, lie: false }), none = { x: 0, z: 0, run: false, lie: false };
  m.place(0, 0, Math.PI); trial('stand', 3, none); trial('walk', 5, go(Math.PI)); trial('stop', 2, none, 0); m.place(-20, 10, Math.PI / 2); trial('run', 5, go(Math.PI / 2, true));
  m.place(0, 0, Math.PI); const w = go(0); trial('turn round', 2, w, 0); trial('lie down', 2, { ...none, lie: true }, .5); trial('get up', 2, go(0), 0);
  let bad = 0; for (const b of Object.values(d.dog.bones)) if (b.matrixWorld.elements.some(v => !Number.isFinite(v))) bad++; return { out, bad };
});
console.table(rows.out); console.log('bones with broken numbers:', rows.bad, [...new Set(page.problems)].slice(0, 5).join('\n')); page.close(); process.exit(0);
