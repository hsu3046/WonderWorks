// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// A centre ray alone misses a leaf crossing just one corner of the lens.
// Collect the camera positions first, then query their neighbourhoods.
import { withChrome } from './browser.mjs';
import { filmLength, simulationTime } from '../src/clock.ts';
import { end, samples } from '../src/track.ts';
import { writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const movie = Array.from({ length: filmLength * 60 }, (_, i) => simulationTime(i / 60));
const preview = Array.from({ length: 900 }, (_, i) => simulationTime((i * filmLength) / 900));
const instants = [
  ...new Set([...movie, ...preview, ...Array.from({ length: samples * end + 1 }, (_, i) => i / samples)]),
].sort((a, b) => a - b);
await withChrome(async tab => {
  const { page, open, dir } = await tab();
  await open('?proof=1');
  const stats = await page.evaluate(times => {
    window.show(0);
    const { T, engine, camera, scene, direct, target, tracks } = window.audit;
    scene.updateMatrixWorld(true);
    const grid = new Map(),
      sweep = new T.Box3(),
      reports = [];
    let reach = 0;
    const cell = x => Math.floor(x / 5),
      key = (x, y, z) => (x * 512 + y) * 512 + z;
    for (const aspect of [32 / 9, 21 / 9, 16 / 9, 1, 3 / 4, 9 / 16, 390 / 844, 0.4]) {
      camera.aspect = aspect;
      const report = { aspect, count: 0, closest: null, blocked: 0, first: null };
      reports.push(report);
      for (const t of times) {
        direct(camera, tracks, t, target);
        const p = camera.position.clone(),
          k = key(cell(p.x), cell(p.y), cell(p.z));
        let entry = grid.get(k);
        if (!entry) {
          entry = { bounds: new T.Box3(), views: [] };
          grid.set(k, entry);
        }
        entry.bounds.expandByPoint(p);
        sweep.expandByPoint(p);
        // Conservative radius enclosing all four corners of the near plane.
        const focus = p.distanceTo(target),
          near = Math.max(0.35, Math.min(focus * 0.045, 5));
        const radius = near * Math.hypot(1, Math.tan((camera.fov * Math.PI) / 360) * Math.hypot(1, aspect));
        reach = Math.max(reach, radius);
        entry.views.push({ p, t, radius, report, dist: Infinity });
        report.count++;
      }
    }
    const vec = () => new T.Vector3(),
      projected = vec(),
      bounds = new T.Box3(),
      tri = new T.Triangle();
    reach += 1;
    let triangles = 0;
    scene.traverse(o => {
      if (!o.isMesh || o.isInstancedMesh || o.material.alphaTest > 0 || o.material.transparent) return;
      for (let p = o; p; p = p.parent) if (p === engine.moving) return;
      const name = (o.material.map?.name || '') + '#' + (o.material.color?.getHexString() ?? 'other');
      const g = o.geometry,
        pos = g.attributes.position,
        idx = g.index;
      const point = (i, v) => v.fromBufferAttribute(pos, idx ? idx.getX(i) : i).applyMatrix4(o.matrixWorld);
      for (let i = 0; i < (idx ? idx.count : pos.count); i += 3) {
        triangles++;
        point(i, tri.a);
        point(i + 1, tri.b);
        point(i + 2, tri.c);
        bounds.setFromPoints([tri.a, tri.b, tri.c]).expandByScalar(reach);
        const lo = bounds.min,
          hi = bounds.max;
        if (!sweep.intersectsBox(bounds)) continue;
        for (let x = cell(lo.x); x <= cell(hi.x); x++)
          for (let y = cell(lo.y); y <= cell(hi.y); y++)
            for (let z = cell(lo.z); z <= cell(hi.z); z++) {
              const entry = grid.get(key(x, y, z));
              if (!entry || !entry.bounds.intersectsBox(bounds)) continue;
              for (const v of entry.views) {
                if (!bounds.containsPoint(v.p)) continue;
                tri.closestPointToPoint(v.p, projected);
                const distance = v.p.distanceTo(projected);
                if (distance < v.dist) {
                  v.dist = distance;
                  v.mat = name;
                }
              }
            }
      }
    });
    for (const item of grid.values())
      for (const v of item.views) {
        if (!Number.isFinite(v.dist)) continue;
        const r = v.report,
          hit = { t: v.t, distance: v.dist, margin: v.dist - v.radius, mat: v.mat };
        if (!r.closest || hit.margin < r.closest.margin) r.closest = hit;
        if (hit.margin < 0) {
          r.blocked++;
          if (!r.first || v.t < r.first.t) r.first = hit;
        }
      }
    return { triangles, reports };
  }, instants);
  await writeFile(dir + '/lens-path.json', JSON.stringify(stats, null, 2) + '\n');
  for (const r of stats.reports)
    console.log(
      r.aspect.toFixed(3),
      r.count,
      r.blocked,
      r.closest?.mat,
      r.closest?.margin.toFixed(3),
      r.closest?.t.toFixed(4),
    );
  for (const r of stats.reports) assert.equal(r.blocked, 0, 'Fixed object reaches the near plane at ' + r.aspect);
});
