// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// node --test projects/gyeongbokgung/tests/ground.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import {gunzipSync} from 'node:zlib';
import {readFileSync} from 'node:fs';
import {openGround} from '../realtime/ground.js';

const raw = gunzipSync(readFileSync(new URL('../realtime/walk.bin', import.meta.url)));
const ground = openGround(raw.buffer.slice(raw.byteOffset, raw.byteOffset+raw.length));

/** Walk straight from stop to stop at 60 frames a second and return the floor below each frame. */
function route(...stops) {
  let [[x, y]] = stops;
  const floors = [];
  for (const [tx, ty] of stops.slice(1)) {
    let left = Math.hypot(tx-x, ty-y)*60/3.6*1.6 + 60;
    while (Math.hypot(tx-x, ty-y) > .1) {
      assert.ok(left-- > 0, `Stuck at ${x.toFixed(2)}, ${y.toFixed(2)} on the way to ${tx}, ${ty}`);
      const d = Math.hypot(tx-x, ty-y), s = Math.min(.06, d)/d;
      [x, y] = ground.walk(x, y, (tx-x)*s, (ty-y)*s);
      floors.push(ground.height(x, y));
    }
  }
  return floors;
}
const climbs = floors => Math.max(...floors.slice(1).map((z, i) => Math.abs(z-floors[i])));

test('from outside the gate, through the court and up into the throne hall', () => {
  const floors = route([0,-110],[0,-88.6],[0,-60],[0,-36],[0,-20],[0,-5]);
  assert.ok(Math.abs(floors[0]) < .4);
  assert.ok(floors.at(-1) > 3.4 && floors.at(-1) < 3.7);
  assert.ok(climbs(floors) < .25, 'No step is a jump: ' + climbs(floors));
});
test('over each of the three bridges to the pavilion', () => {
  for (const y of [105,126,147]) {
    const floors = route([-58,y],[-79,y],[-79,126],[-84,126]);
    assert.ok(Math.min(...floors) > .5, 'The visitor stays above the water');
  }
});
test('terraces, walls, the pond and people stop a visitor', () => {
  const far = (x, y, dx, dy) => {
    for (let i = 0; i < 900; i++) [x, y] = ground.walk(x, y, dx*.06, dy*.06);
    return [x, y, ground.height(x, y)];
  };
  for (const [dx, dy] of [[1,0],[-1,0],[0,-1]]) assert.ok(far(12,-22,dx,dy)[2] > 2.5, 'Off the upper terrace');
  assert.ok(far(40,-30,1,0)[0] < 57.3, 'Through the gallery wall');
  assert.ok(far(-150,66,0,1)[1] < 72, 'Into the pond');
  assert.ok(ground.room(-11.5,-40.5) < .3, 'Through an official');
});
test('the tour can be left anywhere, always with room to walk on', () => {
  // First and last camera of each scene, from film.py.
  const scenes = [[[18,-128,28],[8,-114,21]],[[0,-92.5,2.4],[0,-72.2,2.2]],[[-24,-66,1.7],[-16.75,-61.9,1.9]],
    [[9.9,-43.1,2.6],[5.8,-36,5]],[[0,-12.4,5.2],[0,-4.5,5.3]],[[1.8,-2.4,6.8],[-.6,-1.3,7.2]],
    [[-73.9,77.1,5.7],[-71,86.8,4.4]],[[-83.6,125,3.1],[-97.2,126.6,2.9]],
    [[-141,73.7,1.1],[-124,74.6,2.4]],[[-58.5,81.4,15.9],[-48.7,73.1,28.3]]];
  scenes.forEach(([a, b], scene) => {
    for (let k = 0; k <= 1; k += .125) {
      const [x, y, z] = a.map((v, i) => v+(b[i]-v)*k), [nx, ny] = ground.arrive(x, y, z);
      assert.ok(ground.room(nx, ny) >= .6, `Scene ${scene+1}: no room at ${nx}, ${ny}`);
      if (scene===6) {
        assert.ok(Math.abs(ny-105)<1 && nx>-78 && nx<-64.5, `Not on the bridge: ${nx}, ${ny}`);
        route([nx,ny],[-84,105.6]);
        route([nx,ny],[-59,105.6]);
      }
    }
  });
});
