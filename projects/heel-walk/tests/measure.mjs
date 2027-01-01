// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Read a solved walk back from its joints, as the page does, and measure what an eye would object to.
import {Euler, Quaternion, Vector3} from 'three';
import {BEAT, read, readExtra} from '../src/gait.ts';
import {build} from '../src/rest.ts';
import {shoe} from '../src/shoe.ts';

const joint = (walk, name, t) => { const p = new Vector3(), q = new Quaternion(); read(walk, name, t, p, q); return {p, q}; };
const up = new Vector3(0, 1, 0);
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
  const {stretches, turn} = walk.plan, still = turn ? stretches[0].last + 3.8 * 60 / 126 : walk.plan.duration;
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
      const from = Math.max(0, plant.from), to = Math.min(end, plant.to);
      // The way that each point goes while it touches the floor. When she turns round only the ball may touch it.
      for (const [point, slip] of [['back', 'heelSlip'], ['ball', 'ballSlip']]) {
        let was, way = 0;
        for (const t of times.filter(t => t > from && t < to)) { const p = sole(walk, tag, t)[point], on = p.y < 2e-4; if (on && was) way += 1000 * Math.hypot(p.x - was.x, p.z - was.z); was = on ? p : undefined; }
        m[slip] = Math.max(m[slip], way);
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
  for (const t of times) {
    const pelvis = joint(walk, 'pelvis', t).p;
    if (last) {
      const v = pelvis.clone().sub(last).applyAxisAngle(up, -readExtra(walk, 'turned', t)).z / dt;
      // In her poses the weight may go to the leg behind.
      if (!turn || t < stretches[0].last + 1 || t > turn.to) m.backwards = Math.max(m.backwards, -v * dt * 1000);
      if (stretches.some(({first, last}) => t > first + .5 && t < last - .5)) { m.slow = Math.min(m.slow, v); m.fast = Math.max(m.fast, v); }
      m.travel += Math.abs(v) * dt;
    }
    if (stretches.some(({first, last}) => t > first && t < last)) { top = Math.max(top, pelvis.y); low = Math.min(low, pelvis.y); }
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
  m.bob = 1000 * (top - low);
  // In her pose she stops, but she still breathes: the hips stand still, the hands and the head may move a few millimetres a second.
  const speed = names => 1000 * Math.max(...names.map(n => joint(walk, n, still).p.distanceTo(joint(walk, n, still - .1).p) / .1));
  m.rest = speed(['pelvis', 'thighL', 'footL', 'footR']); m.restAbove = speed(['handL', 'handR', 'head']);
  return m;
}
/** How much the upper body gives way on the runway, between the second landing and the last but one, and how smoothly. Degrees, mm, m/s². */
export function measureAbove(walk, back = false) {
  // Out and back are the same walk: seen from herself they have to measure the same, as soon as she looks ahead again after the turn.
  const {first, last} = walk.plan.stretches[back ? 1 : 0], {bend: corner, flat} = walk.plan, steps = walk.plan.landings.filter(({t, side}) => t >= first && t <= last && (!corner || flat[side].find(p => p.from === t).z > -4)), from = back ? Math.max(steps[1].t, walk.plan.stretches[0].last + walk.style.poses.at(-1).head.when[1] * BEAT) : steps[1].t, to = steps.at(-2).t, dt = 1 / 120, times = Array.from({length: Math.round((to - from) / dt)}, (_, i) => from + i * dt);
  const here = (name, t) => { const {p, q} = joint(walk, name, t), a = -(back ? walk.plan.turn.by : 0); return {p: p.applyAxisAngle(up, a), q: q.premultiply(new Quaternion().setFromAxisAngle(up, a))}; };
  const range = f => { const all = times.map(f); return Math.max(...all) - Math.min(...all); };
  const against = (name, parent, t) => new Euler().setFromQuaternion(here(parent, t).q.invert().multiply(here(name, t).q), 'YXZ');
  const deg = 180 / Math.PI, m = {hand: 0};
  m.shoulder = 1000 * range(t => { const chest = here('chest', t); return here('upperArmL', t).p.sub(chest.p).applyQuaternion(chest.q.invert()).z; });
  m.elbow = deg * range(t => against('forearmL', 'upperArmL', t).x); m.twist = deg * range(t => against('handL', 'upperArmL', t).y);
  m.chest = deg * range(t => against('chest', 'pelvis', t).y); m.head = deg * range(t => new Euler().setFromQuaternion(here('head', t).q, 'YXZ').y);
  // Bearing: a level head over hips that tip to and fro, and a chest that is carried open.
  const bearing = (name, t) => new Euler().setFromQuaternion(here(name, t).q, 'YXZ');
  m.headTip = deg * range(t => bearing('head', t).z); m.headNod = deg * range(t => bearing('head', t).x); m.hipTip = deg * range(t => bearing('pelvis', t).z);
  m.lean = deg * times.reduce((sum, t) => sum + bearing('chest', t).x, 0) / times.length;
  // Balance: how far the head and the hips go from side to side in millimetres, and how far the neck is ahead of the hips.
  const place = (name, t) => here(name, t).p;
  m.headAside = 1000 * range(t => place('head', t).x); m.hipAside = 1000 * range(t => place('pelvis', t).x);
  m.neckAhead = 1000 * times.reduce((sum, t) => sum + place('neck', t).z - place('pelvis', t).z, 0) / times.length;
  // Where the hips are between the two ankles as a foot lands. 0 is over the foot behind, 1 over the one in front.
  const landings = steps.slice(2, -2), tag = side => side ? 'R' : 'L';
  m.between = landings.reduce((sum, {t, side}) => { const front = place('foot' + tag(side), t).z, behind = place('foot' + tag(1 - side), t).z; return sum + (place('pelvis', t).z - behind) / (front - behind); }, 0) / landings.length;
  // The knee behind bends from the moment the other foot lands, and never straightens again before its own foot has left.
  const bend = (s, t) => deg * place('shin' + s, t).sub(place('thigh' + s, t)).angleTo(place('foot' + s, t).sub(place('shin' + s, t)));
  m.stiff = Math.max(...landings.map(({t, side}) => { let top = 0, back = 0; for (let k = 0; k <= 24; k++) { const now = bend(tag(1 - side), t + k * walk.style.plan.overlap / 24); top = Math.max(top, now); back = Math.max(back, top - now); } return back; }));
  // The leg in front: how far its knee is bent as the heel comes down, and the most it gives while it takes the weight.
  m.landBend = Math.max(...landings.map(({t, side}) => bend(tag(side), t)));
  m.loadBend = Math.max(...landings.map(({t, side}, i) => { const long = (steps[i + 3].t - t) / 2; return Math.max(...Array.from({length: 21}, (_, k) => bend(tag(side), t + long * k / 20))); }));
  // The leg that swings to the front is straight well before its heel comes down: how far its knee is bent 0.05 seconds earlier.
  m.reachBend = Math.max(...landings.map(({t, side}) => bend(tag(side), t - .05)));
  m.stride = Math.min(...landings.map(({t, side}) => place('foot' + tag(side), t + .1).z - place('foot' + tag(1 - side), t - .06).z));
  // As the toe leaves, the shoe must go on forwards. Metres a second lost before it speeds up again.
  m.halt = Math.max(...landings.map(({t, side}) => {
    const h = 1 / 240, off = t + walk.style.plan.overlap; let top = 0, lost = 0;
    for (let k = t - .1; k < off + .08; k += h) { const v = (place('foot' + tag(1 - side), k + h).z - place('foot' + tag(1 - side), k).z) / h; top = Math.max(top, v); lost = Math.max(lost, top - v); }
    return lost;
  }));
  // The beat: soon after a landing the hips go a touch too far, then they hold. 1 is a plain wave without a beat.
  const tip = t => Math.abs(deg * Math.asin(new Vector3(1, 0, 0).applyQuaternion(here('pelvis', t).q).y));
  m.beat = Math.min(...landings.slice(0, -1).map(({t}, i) => {
    const long = landings[i + 1].t - t, some = (from, to) => Array.from({length: 13}, (_, k) => tip(t + (from + (to - from) * k / 12) * long));
    return Math.max(...some(.2, .5)) / (some(.6, .8).reduce((a, b) => a + b) / 13);
  }));
  // From the front: how far apart the knees get, and how far a knee is outside the line from its hip to its ankle.
  m.kneesApart = 1000 * Math.max(...times.map(t => place('shinL', t).x - place('shinR', t).x));
  m.bow = 1000 * Math.max(...times.flatMap(t => ['L', 'R'].map(s => {
    const [hip, knee, ankle] = ['thigh', 'shin', 'foot'].map(n => place(n + s, t));
    return (s === 'L' ? 1 : -1) * (knee.x - ankle.x - (hip.x - ankle.x) * (knee.y - ankle.y) / (hip.y - ankle.y));
  })));
  m.offBend = Math.min(...landings.map(({t, side}) => bend(tag(1 - side), t + walk.style.plan.overlap)));
  m.fingers = range(t => readExtra(walk, 'curlL', t));
  for (const name of ['handL', 'handR']) for (const t of times) {
    const [a, b, c] = [t - dt, t, t + dt].map(t => here(name, t).p); m.hand = Math.max(m.hand, a.add(c).addScaledVector(b, -2).length() / dt ** 2);
  }
  return m;
}
if (process.argv[1] === import.meta.filename) {
  const {solve, tuned} = await import('../src/gait.ts');
  const show = m => Object.fromEntries(Object.entries(m).map(([k, v]) => [k, +v.toFixed(3)]));
  const full = solve(tuned('full')); console.table({out: show(measureAbove(full)), back: show(measureAbove(full, true))});
  console.table({two: show(measure(solve(tuned('two')))), full: show(measure(full))});
}
