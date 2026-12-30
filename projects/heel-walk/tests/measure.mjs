// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Read a solved walk back from its joints, as the page does, and measure what an eye would object to.
import {Quaternion, Vector3} from 'three';
import {read, readExtra} from '../src/gait.ts';
import {build} from '../src/rest.ts';
import {shoe} from '../src/shoe.ts';

const joint = (walk, name, t) => { const p = new Vector3(), q = new Quaternion(); read(walk, name, t, p, q); return {p, q}; };
export function sole(walk, tag, t) {
  const foot = joint(walk, 'foot' + tag, t), bend = readExtra(walk, 'toe' + tag, t);
  const point = (z, y = 0) => new Vector3(0, y - shoe.ankle, z).applyQuaternion(foot.q).add(foot.p);
  const front = new Vector3(0, shoe.spring, shoe.toe - shoe.ball).applyAxisAngle(new Vector3(1, 0, 0), -bend);
  return {back: point(shoe.heelBack), front: point(shoe.heelFront), ball: point(shoe.ball), toe: point(shoe.ball + front.z, front.y)};
}
/** Closest distance between two segments, by sampling. */
function gap(a, b, c, d, ra, rb) {
  let low = Infinity;
  for (let i = 0; i <= 12; i++) for (let k = 0; k <= 12; k++) {
    const p = a.clone().lerp(b, i / 12), q = c.clone().lerp(d, k / 12);
    low = Math.min(low, p.distanceTo(q) - (ra[0] + (ra[1] - ra[0]) * i / 12) - (rb[0] + (rb[1] - rb[0]) * k / 12));
  }
  return low;
}
export function measure(walk) {
  const m = {heelSlip: 0, ballSlip: 0, sunk: 0, clearance: Infinity, overreach: 0, kneeMin: 180, kneeMax: 0, kneeSpeed: 0, kneeJerk: 0, kneeAt: 0, jerkAt: 0,
    backwards: 0, travel: 0, legGap: Infinity, legAt: 0, handGap: Infinity, handAt: 0, rest: 0, bob: 0, slow: Infinity, fast: 0};
  const dt = 1 / 120, end = walk.plan.duration, times = Array.from({length: Math.round(end / dt) + 1}, (_, i) => i * dt);
  const leg = build.thigh + build.shin;
  for (const [side, tag] of ['L', 'R'].entries()) {
    let bend, speed;
    for (const t of times) {
      const hip = joint(walk, 'thigh' + tag, t).p, knee = joint(walk, 'shin' + tag, t).p, ankle = joint(walk, 'foot' + tag, t).p;
      if (hip.distanceTo(ankle) > leg * .9999) m.overreach++;
      const angle = 180 / Math.PI * knee.clone().sub(hip).angleTo(ankle.clone().sub(knee));
      if (angle < m.kneeMin) m.kneeMin = angle;
      m.kneeMax = Math.max(m.kneeMax, angle);
      if (bend !== undefined) {
        const v = (angle - bend) / dt;
        if (Math.abs(v) > m.kneeSpeed) { m.kneeSpeed = Math.abs(v); m.kneeAt = t; }
        if (speed !== undefined && Math.abs(v - speed) > m.kneeJerk) { m.kneeJerk = Math.abs(v - speed); m.jerkAt = t; }
        speed = v;
      }
      bend = angle;
      const s = sole(walk, tag, t), low = Math.min(s.back.y, s.front.y, s.ball.y, s.toe.y);
      m.sunk = Math.max(m.sunk, -low * 1000);
    }
    for (const plant of walk.plan.plants[side]) {
      const from = Math.max(0, plant.from), to = Math.min(end, plant.to), a = sole(walk, tag, from + .002);
      let flat;
      for (const t of times.filter(t => t > from && t < to)) {
        const s = sole(walk, tag, t);
        if (s.back.y < 2e-4) m.heelSlip = Math.max(m.heelSlip, 1000 * Math.hypot(s.back.x - a.back.x, s.back.z - a.back.z));
        if (s.ball.y < 2e-4) { flat ??= s.ball; m.ballSlip = Math.max(m.ballSlip, 1000 * Math.hypot(s.ball.x - flat.x, s.ball.z - flat.z)); }
      }
    }
    walk.plan.plants[side].slice(1).forEach((next, i) => {
      const off = walk.plan.plants[side][i].to, on = next.from, span = on - off;
      for (const t of times.filter(t => t > off + span * .2 && t < on - span * .12)) {
        const s = sole(walk, tag, t);
        // The heel comes down last on purpose, so it only counts in the middle of the swing.
        m.clearance = Math.min(m.clearance, 1000 * Math.min(t < on - span * .3 ? s.back.y : 9, s.ball.y, s.toe.y));
      }
    });
  }
  let last, top = 0, low = 9;
  const first = walk.plan.landings[0].t, final = walk.plan.landings.at(-1).t;
  for (const t of times) {
    const pelvis = joint(walk, 'pelvis', t).p;
    if (last) {
      const v = (pelvis.z - last.z) / dt;
      m.backwards = Math.max(m.backwards, -v * dt * 1000);
      if (t > first + .5 && t < final - .5) { m.slow = Math.min(m.slow, v); m.fast = Math.max(m.fast, v); }
    }
    if (t > first && t < final) { top = Math.max(top, pelvis.y); low = Math.min(low, pelvis.y); }
    last = pelvis;
    const L = ['shinL', 'footL'].map(n => joint(walk, n, t).p), R = ['shinR', 'footR'].map(n => joint(walk, n, t).p);
    const legs = gap(...L, ...R, [.047, .03], [.047, .03]);
    if (legs * 1000 < m.legGap) { m.legGap = legs * 1000; m.legAt = t; }
    for (const [side, tag] of ['L', 'R'].entries()) {
      const hand = joint(walk, 'hand' + tag, t), tip = new Vector3(0, -.15, .02).applyQuaternion(hand.q).add(hand.p);
      const hips = joint(walk, 'pelvis', t), o = side ? -1 : 1;
      const thigh = joint(walk, 'thigh' + tag, t), knee = joint(walk, 'shin' + tag, t).p;
      // Hips as two balls, thighs as tapered capsules.
      const ball = new Vector3(o * .083, -.01, -.012).applyQuaternion(hips.q).add(hips.p);
      const g = Math.min(gap(hand.p, tip, ball, ball, [.024, .012], [.088, .088]), gap(hand.p, tip, thigh.p, knee, [.024, .012], [.084, .052]));
      if (g * 1000 < m.handGap) { m.handGap = g * 1000; m.handAt = t; }
    }
  }
  m.bob = 1000 * (top - low); m.travel = joint(walk, 'pelvis', end).p.z - joint(walk, 'pelvis', 0).p.z;
  m.rest = 1000 * Math.max(...['pelvis', 'handL', 'handR', 'head'].map(n => joint(walk, n, end).p.distanceTo(joint(walk, n, end - .1).p) / .1));
  return m;
}
if (process.argv[1] === import.meta.filename) {
  const {early, solve, tuned} = await import('../src/gait.ts');
  const show = m => Object.fromEntries(Object.entries(m).map(([k, v]) => [k, +v.toFixed(3)]));
  console.table({two: show(measure(solve(tuned('two')))), full: show(measure(solve(tuned('full')))), early: show(measure(solve(early('full'))))});
}
