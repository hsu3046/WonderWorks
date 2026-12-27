// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Measure the shallowest separation along the 15 axes of two oriented
// boxes. Thin printed marks, axle bearings and a body's own parts are not
// independent contacts. Use the same solid envelopes as the room sweep.
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3, Matrix4, Quaternion, Box3 } from 'three';
import { mechanisms } from '../tools/boxes.mjs';
import { filmLength, simulationTime, filmTime } from '../src/clock.ts';
import { readTracks, samples, end } from '../src/track.ts';

const data = readFileSync(new URL('../public/motion.bin', import.meta.url));
const tracks = readTracks(new Float32Array(data.buffer, data.byteOffset, data.byteLength / 4));
const film = new Set(Array.from({ length: filmLength * 60 }, (_, i) => simulationTime(i / 60)));
const times = new Set([...film, ...Array.from({ length: end * samples + 1 }, (_, i) => i / samples)]);
for (const v of Object.values(tracks)) for (let i = 0; i < v.data.length; i += 8) times.add(v.data[i] / samples);
const pose = new Matrix4(),
  world = new Matrix4(),
  quat = new Quaternion(),
  pos = new Vector3();
const cross = new Vector3(),
  offset = new Vector3();
const boxes = [];
for (const { id, parts } of mechanisms)
  for (const p of parts) {
    if (p.name === 'axle') continue;
    const local = new Matrix4().makeRotationZ(p.angle).setPosition(...p.at);
    const half = new Vector3(...p.size).multiplyScalar(0.5);
    const base = new Box3(half.clone().negate(), half);
    boxes.push({
      id,
      name: p.name,
      local,
      base,
      half,
      bb: new Box3(),
      center: new Vector3(),
      axes: [new Vector3(), new Vector3(), new Vector3()],
    });
  }
function span(a, axis) {
  return (
    Math.abs(axis.dot(a.axes[0])) * a.half.x +
    Math.abs(axis.dot(a.axes[1])) * a.half.y +
    Math.abs(axis.dot(a.axes[2])) * a.half.z
  );
}
function depth(a, b) {
  offset.subVectors(a.center, b.center);
  let best = Infinity;
  const compare = axis => {
    const amount = span(a, axis) + span(b, axis) - Math.abs(offset.dot(axis));
    best = Math.min(best, amount);
    return amount > 0;
  };
  for (let i = 0; i < 3; i++) if (!compare(a.axes[i]) || !compare(b.axes[i])) return 0;
  for (const u of a.axes)
    for (const v of b.axes) {
      cross.crossVectors(u, v);
      if (cross.lengthSq() > 1e-14 && !compare(cross.normalize())) return 0;
    }
  return best;
}
test('Dominoes, tags, lever and train make contact without passing through one another', t => {
  let peak = 0,
    screen = 0,
    where = '',
    count = 0;
  for (const time of [...times].sort((x, y) => x - y)) {
    const inFilm = film.has(time);
    for (let j = 0; j < boxes.length; j++) {
      const a = boxes[j];
      tracks[a.id].sample(time, pos, quat);
      pose.makeRotationFromQuaternion(quat).setPosition(pos);
      world.multiplyMatrices(pose, a.local);
      a.bb.copy(a.base).applyMatrix4(world);
      a.center.setFromMatrixPosition(world);
      world.extractBasis(...a.axes);
      for (let i = 0; i < j; i++) {
        const b = boxes[i];
        if (a.id === b.id || !a.bb.intersectsBox(b.bb)) continue;
        count++;
        const gap = depth(a, b) * 10;
        if (inFilm) screen = Math.max(gap, screen);
        if (gap > peak) {
          peak = gap;
          where = a.id + '/' + a.name + ' against ' + b.id + '/' + b.name + ' at ' + filmTime(time).toFixed(5) + ' s';
        }
      }
    }
  }
  assert.ok(count > 0 && peak > 0);
  t.diagnostic(
    times.size +
      ' instants, ' +
      count +
      ' nearby box pairs, ' +
      peak.toFixed(4) +
      ' mm peak, ' +
      screen.toFixed(4) +
      ' mm on film, ' +
      where,
  );
  assert.ok(peak <= 0.22, 'Overlap ' + peak.toFixed(4) + ' mm at ' + where);
});
