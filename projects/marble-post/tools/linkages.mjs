// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Sweep the solid parts of the mechanisms against the assembled room.
// Test the interior of each oriented box, allowing touching faces. Rotary
// shafts inside their own bearings are intentional and are not solids here.
import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { mechanisms as bodies } from './boxes.mjs';
import { filmLength, simulationTime } from '../src/clock.ts';
import { end, samples } from '../src/track.ts';
import { withChrome } from './browser.mjs';

const movie = Array.from({ length: filmLength * 60 }, (_, i) => simulationTime(i / 60));
await withChrome(async tab => {
  const { open, page, dir } = await tab();
  await open('?proof=1');
  const result = await page.evaluate(
    ({ bodies, movie, end, hz }) => {
      window.show(0);
      const { T, scene, engine, tracks } = window.audit;
      scene.updateMatrixWorld(true);
      const vec = (...a) => new T.Vector3(...a),
        box = () => new T.Box3(),
        matrix = () => new T.Matrix4();
      const quat = new T.Quaternion(),
        pos = vec(),
        world = matrix(),
        transform = matrix();
      const regular = Array.from({ length: Math.round(end * hz) + 1 }, (_, i) => i / hz);
      const probes = [];
      let examined = 0,
        triangles = 0,
        overlaps = 0;
      for (const b of bodies) {
        const data = tracks[b.id].data,
          times = new Set([...movie, ...regular]);
        for (let j = 0; j < data.length; j += 8) times.add(data[j] / hz);
        const sorted = [...times].sort((a, b) => a - b);
        for (const part of b.parts) {
          if (part.name === 'axle') continue;
          const placement = matrix()
            .makeRotationZ(part.angle)
            .setPosition(...part.at);
          const h = vec(...part.size).multiplyScalar(0.5);
          const base = new T.Box3(h.clone().negate(), h),
            sweep = box(),
            at = box();
          const previous = matrix(),
            poses = [];
          for (const t of sorted) {
            tracks[b.id].sample(t, pos, quat);
            world.makeRotationFromQuaternion(quat).setPosition(pos);
            transform.multiplyMatrices(world, placement);
            if (poses.length && transform.equals(previous)) continue;
            previous.copy(transform);
            at.copy(base).applyMatrix4(transform);
            sweep.union(at);
            poses.push({ t, volume: at.clone(), local: transform.clone().invert() });
          }
          probes.push({ id: b.id, part: part.name, base, sweep, poses, obstacles: [] });
        }
      }
      const A = vec(),
        B = vec(),
        C = vec(),
        bb = box();
      scene.traverse(o => {
        if (!o.isMesh || o.isInstancedMesh || o.material.alphaTest > 0) return;
        for (let p = o; p; p = p.parent) if (p === engine.moving) return;
        const name = (o.material.map?.name || '') + '#' + (o.material.color?.getHexString() ?? 'other');
        const g = o.geometry,
          p = g.attributes.position,
          idx = g.index;
        const read = (v, i) => v.fromBufferAttribute(p, idx ? idx.getX(i) : i).applyMatrix4(o.matrixWorld);
        if (!g.boundingBox) g.computeBoundingBox();
        const ext = g.boundingBox.clone().applyMatrix4(o.matrixWorld);
        const local = probes.filter(q => ext.intersectsBox(q.sweep));
        if (!local.length) return;
        for (let j = 0; j < (idx?.count ?? p.count); j += 3) {
          read(A, j);
          read(B, j + 1);
          read(C, j + 2);
          bb.makeEmpty().expandByPoint(A).expandByPoint(B).expandByPoint(C);
          let info;
          for (const q of local) {
            if (!bb.intersectsBox(q.sweep)) continue;
            if (!info) {
              triangles++;
              info = { name, bb: bb.clone(), face: new T.Triangle(A.clone(), B.clone(), C.clone()) };
            }
            q.obstacles.push(info);
          }
        }
      });
      const probe = box(),
        face = new T.Triangle(),
        failures = new Map(),
        centre = vec();
      for (const q of probes) {
        const guard = q.base.clone().expandByScalar(-0.022);
        for (const { volume, t, local } of q.poses) {
          examined++;
          for (const obj of q.obstacles) {
            if (!volume.intersectsBox(obj.bb)) continue;
            face.a.copy(obj.face.a).applyMatrix4(local);
            face.b.copy(obj.face.b).applyMatrix4(local);
            face.c.copy(obj.face.c).applyMatrix4(local);
            if (!guard.intersectsTriangle(face)) continue;
            overlaps++;
            let low = 0.022,
              high = Math.min(q.base.max.x, q.base.max.y, q.base.max.z);
            for (let i = 0; i < 10; i++) {
              const mid = 0.5 * (low + high);
              if (probe.copy(q.base).expandByScalar(-mid).intersectsTriangle(face)) low = mid;
              else high = mid;
            }
            const key = q.id + '/' + q.part + ' ' + obj.name,
              previous = failures.get(key);
            if (!previous || low > previous.depth) {
              const point = obj.face.closestPointToPoint(volume.getCenter(centre), vec());
              failures.set(key, {
                key,
                t: +t.toFixed(5),
                depth: low,
                mm: +(low * 10).toFixed(3),
                where: point.toArray().map(n => +n.toFixed(3)),
              });
            }
          }
        }
      }
      return {
        parts: probes.length,
        examined,
        triangles,
        overlaps,
        failures: [...failures.values()].sort((a, b) => b.depth - a.depth),
      };
    },
    { bodies, movie, end, hz: samples },
  );
  await writeFile(dir + '/linkages.json', JSON.stringify(result, null, 2) + '\n');
  console.log('Components', result.parts, 'swept poses', result.examined, 'nearby faces', result.triangles);
  for (const f of result.failures.slice(0, 24)) console.log(f.key, f.t, f.mm, f.where.join(','));
  assert.equal(result.overlaps, 0, 'Unexpected overlap with the room');
});
