// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict';
import test from 'node:test';
import {measure, measureAbove, sole} from './measure.mjs';
import {Quaternion, Vector3} from 'three';
import {BEAT, read, readExtra, solve, tuned} from '../src/gait.ts';
import {columns, pins} from '../src/rest.ts';
import {boneIndex, Rig} from '../src/rig.ts';
import {around, BEGIN, glow} from '../src/show.ts';
import {GATE, OPEN} from '../src/backstage.ts';

for (const walk of ['two', 'full']) test(`tuned walk, ${walk}`, () => {
  const m = measure(solve(tuned(walk)));
  assert.ok(m.heelSlip < 1, `heel slips ${m.heelSlip} mm`);
  assert.ok(m.ballSlip < 1, `ball slips ${m.ballSlip} mm`);
  assert.ok(m.sunk < .5, `sole ${m.sunk} mm below the floor`);
  assert.ok(m.clearance > 6, `swinging shoe passes ${m.clearance} mm above the floor`);
  assert.ok(m.overreach === 0, `${m.overreach} frames out of reach`);
  assert.ok(m.kneeMin > 4, `knee straightens to ${m.kneeMin}°`);
  assert.ok(m.kneeSpeed < 560, `knee turns at ${m.kneeSpeed}°/s`);
  // A quick, long step turns the knee quicker: at a slow 0.95 seconds a step this would be 50.
  assert.ok(m.kneeJerk < 210, `knee speed changes by ${m.kneeJerk}°/s within a frame`);
  assert.ok(m.backwards < .5, `body moves back ${m.backwards} mm`);
  assert.ok(m.legGap > 0, `lower legs overlap ${m.legGap} mm`);
  assert.ok(m.handGap > 4, `hand is ${m.handGap} mm from the hip`);
  assert.ok(m.rest < 1, `still moving at ${m.rest} mm/s at the end`);
  assert.ok(m.restAbove < 7, `hands or head still move at ${m.restAbove} mm/s at the end`);
});
for (const back of [false, true]) test(`the upper body is not carried along like luggage, ${back ? 'back' : 'out'}`, () => {
  const m = measureAbove(solve(tuned('full')), back);
  assert.ok(m.shoulder > 15, `the shoulder goes only ${m.shoulder} mm to and fro in the chest`);
  assert.ok(m.elbow > 9, `the elbow bends by only ${m.elbow}°`);
  assert.ok(m.twist > 12, `the palm turns by only ${m.twist}°`);
  assert.ok(m.head > 3 && m.head < 12, `the head turns by ${m.head}°`);
  assert.ok(m.fingers > .2, `the fingers open and close by only ${m.fingers}`);
  // The arms keep up with quicker steps, so the hands turn round quicker too.
  assert.ok(m.hand < 28, `a hand is jerked by ${m.hand} m/s²`);
});
test('she carries herself like a model on a runway', () => {
  const walk = solve(tuned('full')), m = measureAbove(walk), {landings, plants} = walk.plan;
  assert.ok(m.headTip < 2, `the head tips by ${m.headTip}°`);
  assert.ok(m.headNod < 4, `the head nods by ${m.headNod}°`);
  assert.ok(m.hipTip > 10, `the hips tip by only ${m.hipTip}°`);
  assert.ok(landings[4].t - landings[3].t < .53, 'the step has no drive');
  // The feet land on one line, and at the end the weight rests on one leg.
  const {stretches: [out, home], turn} = walk.plan, straight = ({from: t, z}) => z > -4.5 && (t < out.last || t > home.first + 2 * BEAT);
  for (const list of plants) for (const plant of list.slice(1)) if (straight(plant)) assert.ok(Math.abs(plant.x) < .03, `a foot lands ${plant.x} m beside the line`);
  assert.ok(readExtra(walk, 'load', out.last + 3 * BEAT) < .2); assert.ok(readExtra(walk, 'load', turn.leaves) > .9, 'the foot she turns on does not carry her');
});
test('the weight goes with the front foot and does not rock from side to side', () => {
  const m = measureAbove(solve(tuned('full')));
  assert.ok(Math.abs(m.lean) < 2, `the chest leans by ${m.lean}°`);
  assert.ok(m.neckAhead > -8, `the neck stays ${-m.neckAhead} mm behind the hips`);
  assert.ok(m.between > .45, `the hips are only ${m.between} of the way to the front foot as it lands`);
  assert.ok(m.headAside < 26, `the head swings ${m.headAside} mm from side to side`);
  assert.ok(m.hipAside > 40, `the hips move only ${m.hipAside} mm`);
  // The longer the step, the more the hips sink between the feet and lift again.
  assert.ok(m.stiff < 3, `the knee behind straightens by ${m.stiff}° as she pushes off`);
  assert.ok(m.beat > 1.05, `the hips answer a landing without a beat: ${m.beat}`);
  assert.ok(m.offBend > 25, `the knee behind is bent by only ${m.offBend}° as the toe leaves`);
});
test('she reaches far, with a leg that is all but straight', () => {
  const m = measureAbove(solve(tuned('full')));
  assert.ok(m.stride > .75, `a step is only ${m.stride} m long`);
  assert.ok(m.reachBend < 7, `the knee is still bent by ${m.reachBend}° just before the heel comes down`);
  assert.ok(m.landBend < 14, `the knee is bent by ${m.landBend}° as the heel comes down`);
  assert.ok(m.loadBend < 16, `the knee gives by ${m.loadBend}° under the weight`);
  assert.ok(m.halt < 1, `the shoe behind loses ${m.halt} m/s as it leaves the floor`);
});
test('from the front the legs are straight and close together', () => {
  const m = measureAbove(solve(tuned('full')));
  assert.ok(m.kneesApart < 108, `the knees are ${m.kneesApart} mm apart`);
  assert.ok(m.bow < 8, `a knee sticks out by ${m.bow} mm: the legs make an O`);
});
for (const walk of ['two', 'full']) test(`at the end of the runway she stands in one pose after the other, ${walk}`, () => {
  const w = solve(tuned(walk)), {poses} = w.style, {stretches: [{last: landed}], duration} = w.plan, q = new Quaternion(), at = (name, t) => { const p = new Vector3(); read(w, name, t, p, q); return p; };
  assert.equal(poses.length, walk === 'two' ? 1 : 6);
  // The middle of a hand against the belt of the coat, and how far the elbow is open.
  const rig = new Rig(), hand = [0, 0, 0], on = [0, 0, 0];
  const near = (tag, t) => {
    rig.pose(w, t); rig.carry(boneIndex.get('hand' + tag), new Vector3((tag === 'L' ? 1 : -1) * .55, .92, .01), hand, 0);
    return Math.min(...pins.slice(0, columns).map(pin => { rig.blend(pin.p, pin.w.map(([name, share]) => [boneIndex.get(name), share]), on, 0); return Math.hypot(...hand.map((v, i) => v - on[i])); }));
  };
  const open = (tag, t) => { const elbow = at('forearm' + tag, t); return at('upperArm' + tag, t).sub(elbow).angleTo(at('hand' + tag, t).sub(elbow)) * 180 / Math.PI; };
  assert.ok(near('L', landed - .4 * BEAT) > .15, 'a hand is there before the walk is over');
  poses.forEach(({arms, to}, n) => {
    const from = landed + (to + .2) * BEAT, until = poses[n + 1] ? landed + poses[n + 1].from * BEAT - .1 : duration;
    if (arms.some(Boolean)) assert.ok(until - from > .75, `pose ${n} lasts only ${until - from} s`);
    // One hand stays on its hip while she turns round, so everything moves but the hand against the hip.
    const turns = w.plan.turn && until > w.plan.turn.leaves;
    arms.forEach((reach, side) => {
      const tag = side ? 'R' : 'L'; if (!reach) return;
      for (let t = from; t < until; t += .1) {
        // An elbow on the hip is about square, a little less where that hip is pushed up, and hangs well below the shoulder. Folded up tight it looks like a shrug.
        const hip = reach.on[0] === 'pelvis', bend = open(tag, t), low = at('upperArm' + tag, t).y - at('forearm' + tag, t).y;
        if (hip) { assert.ok(bend > 72 && bend < 118, `the ${tag} elbow is open by ${bend}° in pose ${n}`); assert.ok(near(tag, t) > .1 && near(tag, t) < .18, `the ${tag} hand is ${near(tag, t)} m from the belt in pose ${n}`); }
        assert.ok(low > .105, `the ${tag} elbow is only ${low} m below the shoulder in pose ${n}`);
        if (!turns) for (const part of ['hand' + tag, 'pelvis']) assert.ok(at(part, t).distanceTo(at(part, t - .05)) < .001, `${part} drifts in pose ${n}`);
      }
    });
  });
  // A hand on her chest looks odd, and not decent. From the end of the walk until she walks off again both stay below the joint at her lowest ribs, on the way from one pose to the next as well.
  for (let t = landed + BEAT; t < landed + (walk === 'two' ? 5 : 20) * BEAT; t += .05) for (const tag of ['L', 'R']) { const low = at('chest', t).y - at('hand' + tag, t).y; assert.ok(low > .08, `the ${tag} hand is only ${low} m below the ribs at ${t}`); }
  // First the weight is on the leg behind, and that hip stands higher and out over its foot.
  const end = landed + 3 * BEAT; assert.ok(readExtra(w, 'load', end) < .2, 'the weight is not on the left foot');
  assert.ok(at('pelvis', end).x - at('footL', end).x > .01, 'the hip is not out over the foot'); assert.ok(at('thighL', end).y > at('thighR', end).y + .02, 'the hip that carries her is not the higher one');
  if (walk === 'two') return;
  // Then it goes to the leg in front, and after that to both. The poses must not look alike.
  assert.ok(readExtra(w, 'load', landed + 7 * BEAT) > .6 && Math.abs(readExtra(w, 'load', landed + 11.5 * BEAT) - .5) < .1, 'the weight stays where it was');
  const ways = [3, 7, 11.5, 16].map(beat => { const t = landed + beat * BEAT, chest = at('chest', t), back = q.clone().invert(); return [...['handL', 'handR'].map(name => at(name, t).sub(chest)), (at('head', t), new Vector3(0, 0, .3).applyQuaternion(q))].map(v => v.applyQuaternion(back)); });
  for (const [i, a] of ways.entries()) for (const b of ways.slice(i + 1)) assert.ok(Math.max(...a.map((v, k) => v.distanceTo(b[k]))) > .08, 'two poses look alike');
});
test('every step falls on a beat, and whole bars lie between two rounds', () => {
  const whole = value => Math.abs(value - Math.round(value)) < 1e-9;
  for (const walk of ['two', 'full']) {
    const {plan} = solve(tuned(walk));
    for (const {t} of plan.landings) assert.ok(whole(t / BEAT), `a foot lands at ${t / BEAT} beats`);
    assert.ok(whole((plan.duration - plan.again) / BEAT / 4), `${(plan.duration - plan.again) / BEAT} beats lie between two rounds`);
  }
});
test('front and back keep to her wherever she goes', () => {
  const walk = solve(tuned('full')), {turn, duration, again} = walk.plan, round = a => Math.atan2(Math.sin(a), Math.cos(a));
  for (const half of [-1, 1]) {
    for (let t = 0; t < duration; t += .05) {
      // While she goes round a corner the camera may be a little behind her, and it needs a moment after her turn.
      const off = Math.abs(round(around(walk, t, half) - readExtra(walk, 'turned', t))), turning = t > turn.from - .6 && t < turn.to + 1;
      if (!turning) assert.ok(off < .45, `the camera is ${off} beside her at ${t} s`);
      const step = Math.abs(around(walk, t + .02, half) - around(walk, t, half)) / .02; assert.ok(step < 4, `the camera flies round at ${step} at ${t} s`);
    }
    // She goes in with her back to the hall and comes out with her face to it, and the camera changes sides with her.
    assert.ok(Math.abs(Math.abs(round(around(walk, duration, half) - around(walk, again, half))) - Math.PI) < .25, 'the camera sees another side of her when a round begins again');
  }
  // Half way round it is on the side of the guests, and the side view never leaves it.
  const middle = (turn.from + turn.to) / 2 + .2; assert.ok(Math.sin(around(walk, middle, -1)) < -.8 && Math.sin(around(walk, middle, 1) + Math.PI) < -.8, 'the camera goes through the wall');
  for (let t = turn.leaves - 5; t < turn.to + 5; t += .1) assert.ok(Math.abs(round(around(walk, t, 0))) < .02, `the side view turns at ${t} s`);
});
test('she comes round a corner from backstage, turns at the end of the runway and goes back in through the gate', () => {
  const walk = solve(tuned('full')), {plan: {turn, stretches: [out], duration, again}} = walk, place = t => { const p = new Vector3(); read(walk, 'pelvis', t, p, new Quaternion()); return p; };
  const first = place(0), last = place(duration), way = t => { const v = place(t + .02).sub(place(t - .02)); return Math.atan2(v.x, v.z); }, turned = t => readExtra(walk, 'turned', t);
  assert.ok(first.x < -5 && first.z < BEGIN - 1.5, `she starts at ${first.x}, ${first.z}`); assert.ok(Math.abs(last.x) < .1 && last.z < BEGIN - .4, `she ends at ${last.x}, ${last.z}`);
  // Later rounds begin inside the gate, before the first step onto the runway, and not backstage.
  const next = place(again); assert.ok(Math.abs(next.x) < .1 && next.z < BEGIN - 1 && next.z > BEGIN - 2, `the next round begins at ${next.x}, ${next.z}`);
  // Backstage she walks along the runway's end, and she faces where she goes, there, in the bend and on the straight.
  assert.ok(Math.abs(turned(3 * BEAT) - Math.PI / 2) < .02 && Math.abs(Math.abs(turned(duration)) - Math.PI) < .02, `she faces ${turned(3 * BEAT)} and ${turned(duration)}`);
  for (let t = 3 * BEAT; t < duration - .1; t += .05) if (t < out.last - 1 || t > turn.to + 2) { const off = way(t) - turned(t); assert.ok(Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) < .3, `she walks ${off} beside her nose at ${t} s`); }
  assert.ok(place(duration).distanceTo(place(duration - .1)) > .12, 'she stops before the round is over');
  assert.ok(place(out.last + 1).z > 10.5 && place(out.last + 1).z < 11.4, `she stops at ${place(out.last + 1).z} m`);
  // On the runway she keeps to the middle, and no part of her touches the gate.
  for (let t = 0; t < duration; t += .05) { const p = place(t); if (p.z > BEGIN) assert.ok(Math.abs(p.x) < .16, `she is ${p.x} m beside the middle at ${t} s`); else if (p.z > BEGIN - 1) assert.ok(Math.abs(p.x) < OPEN - .4, `she is ${p.x} m beside the middle of the gate at ${t} s`); }
  assert.ok(GATE > 2.2); assert.ok(Math.abs(turned(turn.from)) < 1e-4); assert.ok(Math.abs(Math.abs(turned(turn.to)) - Math.PI) < .02, 'she does not turn round');
  // She turns her face past the guests and not past the wall, and looks back at them once more. They sit on the side of −x.
  const looks = t => { const q = new Quaternion(); read(walk, 'head', t, new Vector3(), q); return new Vector3(0, 0, 1).applyQuaternion(q); };
  for (let t = turn.from; t < turn.to; t += .05) assert.ok(looks(t).x < .1, `she looks at the wall at ${t} s`);
  // One step into the turn, and with the next one she is on her way: she does not stop in between, or it looks like a number of its own.
  assert.deepEqual(walk.plan.landings.filter(({t}) => t > out.last && t < turn.to + BEAT).map(({t, side}) => [Math.round(t / BEAT * 1e6) / 1e6, side]), [[47, 0], [50, 0]]);
  assert.ok(turn.to - turn.leaves < 1.7, 'the turn takes too long');
  // Hips, chest and head come round in one go each: quicker and quicker, and then slower and slower. A turn in four steps went in jerks.
  const heading = (name, t) => { const q = new Quaternion(); read(walk, name, t, new Vector3(), q); const v = new Vector3(0, 0, 1).applyQuaternion(q); return Math.atan2(v.x, v.z); };
  for (const [name, most] of [['pelvis', 230], ['chest', 250], ['head', 170]]) {
    const speeds = Array.from({length: 70}, (_, i) => { const t = turn.leaves + (turn.off - turn.leaves) * i / 69, by = heading(name, t + .02) - heading(name, t - .02); return -Math.atan2(Math.sin(by), Math.cos(by)) / .04 * 180 / Math.PI; }), top = speeds.indexOf(Math.max(...speeds));
    assert.ok(speeds[top] < most, `her ${name} turns at ${speeds[top]}°/s`);
    speeds.forEach((v, i) => { if (i) assert.ok(i <= top ? v > speeds[i - 1] - 4 : v < speeds[i - 1] + 4, `her ${name} turns in jerks`); });
  }
  for (let t = turn.from; t < turn.off + 1; t += .02) {
    const [l, r] = ['L', 'R'].map(tag => { const {back, toe} = sole(walk, tag, t); return Array.from({length: 13}, (_, i) => back.clone().lerp(toe, i / 12)); });
    assert.ok(Math.min(...l.flatMap(a => r.map(b => a.distanceTo(b)))) > .05, `one shoe is in the other at ${t} s`);
  }
  // Her eyes reach the guests half way round and stay with them while she walks off.
  for (let t = 48 * BEAT; t < 51 * BEAT; t += .05) assert.ok(looks(t).x < -.6, `she looks away from the guests at ${t} s`);
  // A foot that turns on the floor turns on its ball, with the heel up.
  walk.plan.plants.forEach((list, side) => list.filter(p => p.spin).forEach(({spin}) => { for (let t = spin.from + .05; t < spin.to; t += .01) assert.ok(sole(walk, side ? 'R' : 'L', t).back.y > .006, `a heel drags over the floor at ${t} s`); }));
  // Nobody sees her go from the last picture to the first one.
  assert.equal(glow(walk.plan, 0), 0); assert.equal(glow(walk.plan, duration), 0); assert.equal(glow(walk.plan, duration / 2), 1); assert.equal(glow(walk.plan, again, again), 0); assert.equal(glow(walk.plan, again), 1);
});
