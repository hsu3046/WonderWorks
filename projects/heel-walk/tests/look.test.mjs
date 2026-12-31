// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict';
import test from 'node:test';
import {Vector3} from 'three';
import {tailor} from '../src/figure.ts';
import {chains, makeNails, makeSkin, SCALE, skin} from '../src/hand.ts';
import {makePump} from '../src/pump.ts';
import {CLOSER, rest} from '../src/rest.ts';
import {Rig} from '../src/rig.ts';
import scalp from '../src/scalp.json' with {type: 'json'};
import {combed, middle, reader, towards, whereIs} from '../src/scalp.ts';
import {shoe} from '../src/shoe.ts';

test('the legs are slim, close together and keep their hems', () => {
  // The leg as it was modelled, further out than the joint it hangs from now.
  const hip = rest('thighL'); hip.x += CLOSER;
  const wide = y => { const [a, b] = [-.08, .08].map(x => tailor(new Vector3(hip.x + x, hip.y + y, hip.z)).x); return [(b - a) / .16, a]; };
  for (const y of [-.15, -.2, -.25, -.3]) { const [left, inner] = wide(y); assert.ok(left < .85, `the thigh keeps ${left} of its width`); assert.ok(inner > .004 && inner < .016, `the inside of the leg is ${inner} m from the middle at ${y}`); }
  assert.ok(wide(-.8)[0] > .99, 'the hem no longer fits the ankle');
  const chest = new Vector3(.1, hip.y + .3, .05); assert.deepEqual(tailor(chest.clone()), chest);
  // Both sides are taken in alike, and no point changes sides.
  const l = tailor(new Vector3(.02, hip.y - .2, .03)), r = tailor(new Vector3(-.02, hip.y - .2, .03));
  assert.ok(Math.abs(l.x + r.x) < 1e-9 && l.x > 0);
});
for (const right of [1, -1]) test(`the ${right > 0 ? 'right' : 'left'} shoe stands on the floor that the walk was solved for`, () => {
  const parts = makePump(right), point = new Vector3(), floor = -shoe.ankle; let low = Infinity, ball = false, heel = false, tip = -Infinity;
  for (const {geometry} of parts) {
    const at = geometry.getAttribute('position');
    for (let i = 0; i < at.count; i++) {
      point.fromBufferAttribute(at, i); assert.ok(Number.isFinite(point.x + point.y + point.z));
      low = Math.min(low, point.y); tip = Math.max(tip, point.z);
      if (point.y < floor + 2e-4) { ball ||= Math.abs(point.z - shoe.ball) < .012; heel ||= point.z > shoe.heelBack - .002 && point.z < shoe.heelFront + .002; }
    }
  }
  assert.ok(Math.abs(low - floor) < 2e-4, `the sole is ${(low - floor) * 1000} mm off the floor`);
  assert.ok(ball && heel, 'the ball or the heel does not touch the floor');
  assert.ok(Math.abs(tip - shoe.toe) < .004, `the toe ends at ${tip} m`);
  for (const of of ['leather', 'lining', 'sole', 'metal', 'rubber', 'thread']) assert.ok(parts.some(part => part.of === of), `no ${of}`);
});
test('the hands are small, with slim fingers no longer than the palm', () => {
  const [thumb, , long] = chains, whole = (long.points[3].x + long.thick[3]) * SCALE; assert.ok(whole > .136 && whole < .148, `the hand is ${whole} m long`);
  for (const {name, points, thick} of chains.slice(1)) { const slim = (points[0].distanceTo(points[3]) + thick[3]) / (thick[1] * 2); assert.ok(slim > 6, `the ${name} finger is only ${slim} times as long as it is thick`); }
  assert.ok(thumb.points[3].distanceTo(long.points[0]) > 25, 'the thumb touches the palm');
  const free = long.points[0].distanceTo(long.points[3]) + long.thick[3] - 13, palm = long.points[0].x + 13; assert.ok(free / palm > .68 && free / palm < .82, `the middle finger is ${free / palm} times as long as the palm`);
  // Every point of the skin is held by bones whose shares add up, and lies on the skin.
  const {geometry, weight} = makeSkin(), at = geometry.getAttribute('position'); assert.ok(at.count < 12000);
  for (let i = 0; i < at.count; i += 7) { assert.ok(Math.abs(skin(at.getX(i) / SCALE, at.getY(i) / SCALE, at.getZ(i) / SCALE)) < .8); assert.ok(Math.abs(weight[i * 4] + weight[i * 4 + 1] + weight[i * 4 + 2] + weight[i * 4 + 3] - 1) < 1e-5); }
  // Nails lie on the fingers and never sink into them.
  const nails = makeNails().geometry.getAttribute('position'), top = nails.count / 10; let deep = Infinity; for (let n = 0; n < 5; n++) for (let i = 0; i < top; i++) { const k = n * top * 2 + i; deep = Math.min(deep, skin(nails.getX(k) / SCALE, nails.getY(k) / SCALE, nails.getZ(k) / SCALE)); }
  assert.ok(deep > -.05, `a nail lies ${-deep} mm under the skin`);
  const [l, r] = Rig.hands; for (const name of ['along', 'ahead', 'palm']) assert.ok(Math.abs(l[name].x + r[name].x) + Math.abs(l[name].y - r[name].y) + Math.abs(l[name].z - r[name].z) < 1e-3, `${name} is not the same on both sides`);
});
test('the scalp is smooth and strands lie side by side on it', () => {
  const {line, high} = reader(scalp), d = new Vector3();
  assert.ok(scalp.high.every(Number.isFinite) && scalp.line.every(Number.isFinite));
  assert.ok(line(0) > 140, 'the hair starts behind the forehead'); assert.ok(line(90) < 90, 'the hair grows on the ear'); assert.ok(line(180) < 65, 'the hair grows on the neck');
  for (let turn = 0; turn < 360; turn += 5) for (let far = 0; far < line(turn) - 6; far += 5) {
    assert.ok(Math.abs(high(turn, far) - high(turn, far + 5)) < .006, `a step in the hair at ${turn}, ${far}`);
    const [t, f] = whereIs(towards(turn, Math.max(5, far), d)); assert.ok(Math.abs((t - turn + 540) % 360 - 180) < 1e-3 && Math.abs(f - Math.max(5, far)) < 1e-3);
  }
  for (let far = 0; far < 150; far += 10) for (let turn = 0; turn < 179; turn++) assert.ok(combed(turn + 1, far) > combed(turn, far), `strands cross at ${turn}, ${far}`);
  assert.ok(towards(0, 90, d).multiplyScalar(high(0, 90)).add(middle).y < 1.6);
});
