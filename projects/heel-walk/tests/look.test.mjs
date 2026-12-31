// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict';
import test from 'node:test';
import {Vector3} from 'three';
import {tailor} from '../src/figure.ts';
import {makePump} from '../src/pump.ts';
import {CLOSER, rest} from '../src/rest.ts';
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
