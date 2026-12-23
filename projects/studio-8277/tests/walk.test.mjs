import assert from 'node:assert/strict';
import test from 'node:test';
import { layout, defaults } from '../src/plan.ts';
import { walkingSpace } from '../src/walk.ts';
const plan = layout(defaults);
const { X, A, F, C } = plan;
const sofa = [X - 0.886, F + 1.249, 0.94, 2.08];
const space = walkingSpace(plan, [sofa]);
const center = (A - C / 2 + sofa[0] + sofa[2] / 2) / 2;
test('a shoulder turn gets past the sofa and post from either side, also at sprint speed', () => {
  for (const direction of [-1, 1])
    for (const offset of direction === 1 ? [-0.34, 0, 0.32] : [0.02, 0.15, 0.32])
      for (const speed of [0.02, 0.205]) {
        let x = center + offset,
          z = F - 0.9 * direction;
        assert(space.clear(x, z));
        let crossed = false;
        for (let i = 0; i < 5 / speed; i++) {
          const next = space.walk(x, z, 0, direction * speed);
          assert(Math.hypot(next[0] - x, next[1] - z) <= speed + 0.0001);
          [x, z] = next;
          assert(space.clear(x, z));
          if (z > F + 0.055 && z < F + 0.34) {
            assert(Math.abs(x - center) < 0.044);
            crossed = true;
          }
          if ((z - F) * direction > 0.68) break;
        }
        assert(crossed && (z - F) * direction > 0.68, JSON.stringify({ direction, offset, speed, x, z }));
      }
});
test('a continuous wall or a gap too narrow for a side step blocks the walker', () => {
  const narrow = walkingSpace(plan, [[sofa[0] + 0.13, ...sofa.slice(1)]]);
  assert(space.walk(1, F - 1, 0, 3)[1] < F);
  assert(!narrow.clear(center + 0.065, F + 0.15));
  assert(!space.clear(A, F));
  assert(!space.clear(sofa[0], sofa[1]));
});
test('no automatic sidestep in a clear opening with furniture hidden', () => {
  const x = center - 0.2;
  assert.equal(walkingSpace(plan, []).walk(x, F - 1, 0, 2)[0], x);
});

test('the worktop on the other side of the pillar must not capture the sofa approach', () => {
  const room = walkingSpace(plan, [sofa, [A + C / 2 + 0.35, F - 0.765, 0.21, 1.06]]);
  const [x, z] = room.walk(A - 0.124, F - 3, 0, 5);
  assert(z > F + 0.6 && Math.abs(x - center) < 0.044);
});

test('the curtain opens into the office and the aisle is passable both ways', () => {
  const { office: o, Z, J, stops } = plan;
  const room = walkingSpace(
    plan,
    o.furniture.map(({ x, z, w, d }) => [x, z, w, d]),
  );
  assert(Math.abs((o.exit - J) * plan.s - 1.25) < 1e-6);
  assert(room.clear(stops[8][1], stops[8][2]));
  const x = o.ox(-1);
  const [u, z] = room.walk(x, Z - 1, 0, 3.4);
  assert(z > Z + 2.25);
  assert(room.walk(u, z, 0, -3.4)[1] < Z - 0.9);
  for (const wall of [o.cx, o.exit + 0.2]) assert(room.walk(wall, Z - 0.7, 0, 1.2)[1] < Z);
  for (const item of o.furniture) assert(!room.clear(item.x, item.z), item.id);
});
