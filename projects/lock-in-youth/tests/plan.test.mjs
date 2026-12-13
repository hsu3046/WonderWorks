// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  displayPose,
  essenceView,
  lockView,
  lockFovScale,
  testingView,
  viewCode,
  viewIndex,
  hangingPosition,
  lockCount,
  salonRing,
  laneEnd,
  move,
  shots,
  streetEnd,
  streetViews,
  views,
  walkable,
  westTower,
  westWall,
} from '../src/plan.ts';

test('all cameras start clear of walls and furniture', () => {
  assert.equal(shots.length, 11);
  assert.equal(views.length, 17);
  for (const { name, x, z, y, fov } of views) {
    assert.ok(walkable(x, z), name);
    assert.ok(y > 1 && y < 2 && fov > 20 && fov < 90);
  }
});
test('05A follows the PITERA room without renumbering the other tour stops', () => {
  const index = viewIndex('5a');
  assert.equal(views[index], essenceView);
  assert.equal(viewIndex('05A'), index);
  assert.equal(viewCode(index), '05A');
  assert.equal(views[index - 1].name, 'PITERA™ Room');
  assert.equal(views[index + 1].name, 'Serum Gallery');
  assert.equal(views[viewIndex('08')], lockView);
  for (let i = 1; i <= 16; i++) {
    const code = String(i).padStart(2, '0');
    assert.equal(viewCode(viewIndex(String(i))), code);
    assert.equal(viewIndex(code), viewIndex(String(i)));
  }
  assert.equal(viewIndex(null), 0);
  assert.equal(viewIndex('nope'), 0);
  assert.equal(viewIndex('99'), views.length - 1);
});
test('the street panoramas have distinct origins and preserve the original view numbers', () => {
  assert.equal(streetViews.length, 6);
  assert.equal(new Set(streetViews.map(({ x, z }) => [x, z].join(','))).size, streetViews.length);
  assert.deepEqual(views.slice(0, shots.length), shots);
  assert.deepEqual(
    views.slice(shots.length, shots.length + 2).map((s) => s.name),
    ['Yeonmujang-gil', 'Storefronts'],
  );
});
test('a continuous walk connects the street, two projection rooms, mirrored hall, circular salon and courtyard exit', () => {
  const route = [
    [14.5, 4],
    [14.5, -11],
    [-7.82, -11],
    [-7.82, -19.8],
    [-9.5, -21],
    [-9.5, -31.92],
    [-8.35, -31.92],
    [-8.35, -32.94],
    [4.39, -32.94],
    [4.39, -27.61],
    [2.64, -27.61],
    [2.64, -25.88],
    [-0.32, -25.88],
    [-0.32, -20.5],
    [-0.32, -16],
  ];
  let [x, z] = route[0];
  for (const [tx, tz] of route) {
    const next = move(x, z, tx - x, tz - z);
    assert.ok(Math.hypot(next.x - tx, next.z - tz) < 1e-6, `Blocked on way to ${tx}, ${tz}`);
    x = tx;
    z = tz;
  }
});
test('swept motion stops at facade, plinth, curved screen, tasting bar and counter', () => {
  assert.ok(move(3, 8, 0, -42).z > 0);
  assert.ok(move(-9.5, -26, 0, -14).z > -33);
  assert.ok(move(4.4, -27.6, 0, 8).z < -27);
  assert.ok(move(6, -25, 0, 9).z < -22);
  assert.ok(move(0.32, -21.5, -14, 0).x > -2.7);
  assert.ok(move(4, -19, 0, -4).z > -20.39);
  assert.ok(move(-1, -24, 0, -8).z > -25);
});
test('a blocked diagonal still moves along the wall', () => {
  const { x, z } = move(3, 0.29, 3, -4);
  assert.ok(Math.abs(x - 6) < 1e-6 && z > 0.25);
});

test('the cleared corner and former bollard line remain walkable', () => {
  for (const [x, z] of [
    [-21, -1.2],
    [-22.5, -1.74],
    [-24.9, -1.74],
    [-27, -1.74],
    [-29.1, 1.23],
    [-15, 10.57],
    [-5.5, 10.57],
  ])
    assert.ok(walkable(x, z), [x, z].join(', '));
  assert.equal(walkable(-19.5, -1.2), false);
  assert.equal(walkable(-11, 11), false);
});

test('the entire alley photograph and neighbouring tower clear the courtyard and its rear shell', () => {
  const outside = westWall.x - westWall.thickness / 2;
  assert.ok(laneEnd.x + laneEnd.width / 2 < outside);
  assert.ok(laneEnd.z < westWall.rear);
  // Include the projecting steel ribs of the adjacent office block.
  assert.ok(westTower.x + westTower.width / 2 + 0.075 < laneEnd.x - laneEnd.width / 2);
  assert.ok(westTower.x + westTower.width / 2 + 0.075 < outside);
});
test('both street backdrops clear the full walking area by at least one block', () => {
  for (const side of [-1, 1]) {
    const { x } = move(0, 6.4, side * streetEnd, 0);
    assert.ok(Math.abs(side * streetEnd - x) > 40);
  }
});

test('the product close-up and room view look straight at the centre label', () => {
  for (const view of [testingView, lockView]) {
    assert.equal(view.z, salonRing.z);
    assert.ok(view.x < salonRing.x);
    assert.equal(view.yaw, -90);
  }
});
test('the lock fits on phones and the foreground pairs stay clear of the frame edges', () => {
  for (const aspect of [320 / 740, 390 / 844, 9 / 16, 3 / 4, 1, 4 / 3, 16 / 9, 21 / 9]) {
    const slope = Math.tan((lockView.fov * Math.PI) / 360) * lockFovScale(aspect) * aspect;
    const distance = salonRing.x - lockView.x;
    assert.ok((distance - 0.086) * slope > 0.126);
    for (const gap of [-0.039, 0.039]) {
      const { x, z } = displayPose(Math.PI / 16 + gap);
      const radius = 0.024 * 1.03;
      const rightEdge = slope * (distance - z);
      assert.ok(aspect < 0.58 ? rightEdge < x - radius : rightEdge > x + radius);
    }
  }
});
test('both front pairs face the close-up position on the rotated island', () => {
  const shot = lockView;
  for (const side of [-1, 1])
    for (const gap of [-0.039, 0.039]) {
      const { x, z, angle } = displayPose((side * Math.PI) / 16 + gap);
      // In world space, local +Z points along -X, local +X along +Z.
      const dx = shot.x - (salonRing.x - z),
        dz = shot.z - (salonRing.z + x);
      const facing = (-Math.cos(angle) * dx + Math.sin(angle) * dz) / Math.hypot(dx, dz);
      assert.ok(facing > 0.99999);
    }
  assert.equal(displayPose(Math.PI / 2).angle, Math.PI / 2);
});

test('each suspension intersects both fittings inside the recessed ceiling', () => {
  assert.equal(lockCount, 53);
  for (let i = 0; i < lockCount; i++) {
    const { x, z, eye, start, end } = hangingPosition(i);
    assert.ok(Math.hypot(x, z) + 0.02 < salonRing.insert);
    assert.ok(start > eye && start < eye + 0.015 && end > start);
    assert.ok(end > salonRing.ceiling - 0.027 && end < salonRing.ceiling - 0.019);
  }
});
