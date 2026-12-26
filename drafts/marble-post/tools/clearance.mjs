// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Audit the surfaces actually sent to WebGL. The collider-only tests
// cannot detect a misplaced screw, a trim, or a false support on a decal.
import { withChrome } from './browser.mjs';
import { end, samples } from '../src/track.ts';
import { filmLength, simulationTime, filmTime } from '../src/clock.ts';
import { layout, R } from '../src/plan.ts';
import { writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const movie = Array.from({ length: filmLength * 60 }, (_, i) => simulationTime(i / 60));
const poseTimes = Array.from({ length: Math.round(end * samples) + 1 }, (_, i) => i / samples);
const ids = ['poppy', 'tide', 'honey', 'jade', 'bob0', 'bob1', 'bob2', 'bob3'];
await withChrome(async tab => {
  const { page, open, dir } = await tab();
  await open('?proof=1');
  const result = await page.evaluate(
    ({ ids, r, plan, regular, frames, hz }) => {
      window.show(0);
      const { T, engine, scene, tracks } = window.audit;
      scene.updateMatrixWorld(true);
      const times = new Set([...regular, ...frames]);
      for (const id of ids) {
        const track = tracks[id].data;
        for (let i = 0; i < track.length; i += 8) times.add(track[i] / hz);
      }
      const ordered = [...times].sort((a, b) => a - b);
      const frameSet = new Set(frames);
      const { actors, moving } = engine;
      const vec = () => new T.Vector3();
      const rot = new T.Quaternion();
      function centre(id, p, t) {
        const o = actors[id];
        if (t != null) tracks[id].sample(t, p, rot);
        else {
          p.copy(o.position);
          rot.copy(o.quaternion);
        }
        if (id.startsWith('bob')) p.add(tmp.set(0, -16, 0).applyQuaternion(rot));
        return p;
      }
      const tmp = vec(),
        point = vec(),
        a = vec(),
        b = vec(),
        c = vec(),
        q = vec();
      const reach = r + 0.62;
      const bin = x => Math.floor(x / 3);
      const key = (x, y, z) => (x * 512 + y) * 512 + z;
      const cell = p => key(bin(p.x), bin(p.y), bin(p.z));
      const needed = new Set();
      for (const t of ordered) for (const id of ids) needed.add(cell(centre(id, point, t)));
      const grid = new Map(),
        bodies = new Map();
      const triangles = [],
        labels = [],
        transient = [];
      let inspected = 0;
      // Hash triangles only into cells the marbles visit. In a moving body,
      // store local triangles and transform the query into that frame instead.
      function add(geometry, matrix, name, host, physical) {
        const pos = geometry.attributes.position,
          idx = geometry.index;
        const vertices = idx ? idx.count : pos.count;
        const label = labels.length;
        labels.push({ name, host, physical });
        const field = host ? bodies.get(host).grid : grid;
        const get = (i, v) => v.fromBufferAttribute(pos, idx ? idx.getX(i) : i).applyMatrix4(matrix);
        for (let j = 0; j < vertices; j += 3) {
          get(j, a);
          get(j + 1, b);
          get(j + 2, c);
          if (!physical) inspected++;
          let k = -1;
          const x0 = bin(Math.min(a.x, b.x, c.x) - reach),
            x1 = bin(Math.max(a.x, b.x, c.x) + reach);
          const y0 = bin(Math.min(a.y, b.y, c.y) - reach),
            y1 = bin(Math.max(a.y, b.y, c.y) + reach);
          const z0 = bin(Math.min(a.z, b.z, c.z) - reach),
            z1 = bin(Math.max(a.z, b.z, c.z) + reach);
          if (!host && (y1 < -4 || y0 > 38 || x1 < -46 || x0 > 36 || z1 < -23 || z0 > 26)) continue;
          for (let x = x0; x <= x1; x++)
            for (let y = y0; y <= y1; y++)
              for (let z = z0; z <= z1; z++) {
                const hash = key(x, y, z);
                if (!host && !needed.has(hash)) continue;
                if (k < 0) {
                  k = triangles.length;
                  triangles.push({ a: a.clone(), b: b.clone(), c: c.clone(), label });
                }
                if (!field.has(hash)) field.set(hash, []);
                field.get(hash).push(k);
              }
        }
      }
      for (const id of Object.keys(actors))
        bodies.set(id, { grid: new Map(), inverse: new T.Matrix4(), bounds: new T.Box3() });
      const I = new T.Matrix4(),
        matrix = new T.Matrix4();
      scene.traverse(o => {
        if (!o.isMesh || o.material.alphaTest > 0 || o.isInstancedMesh) return;
        let obj = o;
        while (obj.parent && obj.parent !== moving) obj = obj.parent;
        let host = '';
        if (obj.parent === moving) {
          if (!actors[obj.name]) {
            if (o.geometry.type === 'CylinderGeometry') transient.push(o);
            return;
          }
          host = obj.name;
          if (ids.includes(host) && o.material.isShaderMaterial) return;
          matrix.copy(actors[host].matrixWorld).invert().multiply(o.matrixWorld);
        } else matrix.copy(o.matrixWorld);
        const mat = o.material;
        const label =
          (mat.map?.name || mat.map?.image?.width || '') + '#' + (mat.color?.getHexString() ?? 'other') + '@' + o.id;
        add(o.geometry, matrix, label, host, false);
      });
      for (const body of plan) {
        const host = body.id === 'desk' ? '' : body.id;
        for (const p of body.parts) {
          if (p.shape === 'sphere') continue;
          const [w, h, d] = p.size;
          let geom;
          if (p.mesh) {
            geom = new T.BufferGeometry();
            geom.setAttribute('position', new T.Float32BufferAttribute(p.mesh.vertices, 3));
            geom.setIndex(p.mesh.indices);
          } else if (p.shape === 'rod' || p.shape === 'wheel') geom = new T.CylinderGeometry(w, w, h, 112);
          else geom = new T.BoxGeometry(w, h, d);
          if (p.shape === 'wheel') matrix.makeRotationX(Math.PI / 2);
          else matrix.makeRotationZ(p.angle + (p.shape === 'rod' ? -Math.PI / 2 : 0));
          matrix.setPosition(...p.at);
          add(geom, matrix, p.name, host, true);
          geom.dispose();
        }
      }
      for (const { grid, bounds } of bodies.values()) {
        for (const set of grid.values())
          for (const k of set) {
            const v = triangles[k];
            bounds.expandByPoint(v.a).expandByPoint(v.b).expandByPoint(v.c);
          }
        bounds.expandByScalar(reach);
      }
      const tri = new T.Triangle(),
        points = ids.map(vec),
        records = {},
        bad = new Map(),
        flight = {},
        hover = {};
      const digits = n => +n.toFixed(5),
        xyz = v => v.toArray().map(digits);
      function interval(table, id, t, g, label, peakPoint) {
        const all = (table[id] ??= []),
          last = all.at(-1);
        if (!last || t - last.to > 1.05 / hz || last.label !== label)
          all.push({ from: t, to: t, label, peak: g, at: t, point: xyz(peakPoint) });
        const row = all.at(-1);
        row.to = t;
        if (g > row.peak) {
          row.peak = g;
          row.at = t;
          row.point = xyz(peakPoint);
        }
      }
      let minimum, nominal, mat, support, floor, designedFloor, base;
      const hit = vec();
      const patch = (r + 0.023) ** 2;
      function sampleGrid(items, p, m) {
        if (!items) return;
        for (const k of items) {
          const v = triangles[k],
            tag = labels[v.label];
          const nearest = tag.physical ? nominal : minimum;
          const dx = Math.max(0, Math.min(v.a.x, v.b.x, v.c.x) - p.x, p.x - Math.max(v.a.x, v.b.x, v.c.x));
          const dy = Math.max(0, Math.min(v.a.y, v.b.y, v.c.y) - p.y, p.y - Math.max(v.a.y, v.b.y, v.c.y));
          const dz = Math.max(0, Math.min(v.a.z, v.b.z, v.c.z) - p.z, p.z - Math.max(v.a.z, v.b.z, v.c.z));
          // A guard rail can be closer than the deck. Keep the contact
          // patches under the sphere even after finding a lateral hit.
          if (dx * dx + dy * dy + dz * dz >= Math.max(nearest, patch)) continue;
          tri.set(v.a, v.b, v.c).closestPointToPoint(p, q);
          const sq = p.distanceToSquared(q);
          if (!Number.isFinite(sq)) continue;
          const e = m.elements,
            dyWorld = e[1] * (p.x - q.x) + e[5] * (p.y - q.y) + e[9] * (p.z - q.z);
          if (dyWorld > 0.62 * r && tag.physical && sq < designedFloor) {
            designedFloor = sq;
            base = tag.host ? tag.host + '/' + tag.name : tag.name;
          }
          // A bevel may turn the normal slightly at a supporting edge.
          if (dyWorld > 0.55 * r && !tag.physical) floor = Math.min(floor, sq);
          if (sq >= nearest) continue;
          if (tag.physical) {
            nominal = sq;
            support = tag.host ? tag.host + '/' + tag.name : tag.name;
          } else {
            minimum = sq;
            mat = tag.host ? tag.host + '/' + tag.name : tag.name;
            hit.copy(q).applyMatrix4(m);
          }
        }
      }
      for (const id of ids)
        records[id] = {
          min: Infinity,
          at: 0,
          hover: 0,
          below: 0,
          solverMin: Infinity,
          movieMin: Infinity,
          standby: null,
        };
      const dynamic = [...bodies.entries()];
      for (const t of ordered) {
        engine.position(t);
        moving.updateMatrixWorld(true);
        for (const [id, o] of dynamic) o.inverse.copy(actors[id].matrixWorld).invert();
        for (let j = 0; j < ids.length; j++) centre(ids[j], points[j]);
        for (let j = 0; j < ids.length; j++) {
          const id = ids[j],
            p = points[j],
            stats = records[id];
          minimum = nominal = floor = designedFloor = reach * reach;
          mat = support = base = 'air';
          hit.set(0, 0, 0);
          sampleGrid(grid.get(cell(p)), p, I);
          for (const [peer, data] of dynamic) {
            if (peer === id) continue;
            point.copy(p).applyMatrix4(data.inverse);
            if (!data.bounds.containsPoint(point)) continue;
            sampleGrid(data.grid.get(cell(point)), point, actors[peer].matrixWorld);
          }
          // The other spherical shells have a closed-form closest point.
          for (let k = 0; k < ids.length; k++)
            if (k !== j) {
              const d = p.distanceTo(points[k]) - r,
                ds = d * d;
              if (ds < minimum) {
                minimum = ds;
                mat = ids[k];
                hit.copy(p).sub(points[k]).setLength(r).add(points[k]);
              }
              if (ds < nominal) {
                nominal = ds;
                support = ids[k];
              }
            }
          // Thin translating strings and telescoping card carriers.
          for (const rod of transient) {
            const h = (rod.geometry.parameters.height * rod.scale.y) / 2,
              axis = rod.position;
            if (Math.abs(p.x - axis.x) > reach + 1 || Math.abs(p.z - axis.z) > reach + 1) continue;
            const dy = Math.max(0, Math.abs(p.y - axis.y) - h);
            const dx = Math.max(0, Math.hypot(p.x - axis.x, p.z - axis.z) - rod.geometry.parameters.radiusTop);
            const sq = dx * dx + dy * dy;
            if (sq < minimum) {
              minimum = sq;
              mat = 'cord/carrier';
              hit.copy(axis);
            }
          }
          const gap = Math.sqrt(minimum) - r,
            design = Math.sqrt(nominal) - r;
          const key = id + ' ' + mat;
          stats.solverMin = Math.min(stats.solverMin, design);
          if (gap < stats.min)
            Object.assign(stats, { min: gap, at: t, mat, support, centre: xyz(p), surface: xyz(hit) });
          if (frameSet.has(t)) stats.movieMin = Math.min(stats.movieMin, gap);
          if (t === 0) stats.standby = gap;
          if (gap < -0.006) {
            const v = bad.get(key) ?? { id, mat, count: 0, frames: 0, min: 0 };
            v.count++;
            if (frameSet.has(t)) v.frames++;
            if (gap < v.min) Object.assign(v, { min: gap, t, support, design, centre: xyz(p), surface: xyz(hit) });
            bad.set(key, v);
            if (gap < -0.022) stats.below++;
          }
          const missingBase = Math.sqrt(designedFloor) - r < 0.008 && Math.sqrt(floor) - r > 0.02;
          if ((design < 0.008 && gap > 0.02) || missingBase) {
            stats.hover++;
            interval(hover, id, t, missingBase ? Math.sqrt(floor) - r : gap, missingBase ? base : support, p);
          }
          if (!id.startsWith('bob') && design > 0.05) interval(flight, id, t, design, 'free', p);
        }
      }
      return {
        inspected,
        poses: ordered.length,
        frames: frameSet.size,
        records,
        bad: [...bad.values()].sort((a, b) => a.min - b.min),
        hover,
        flight,
      };
    },
    { ids, r: R, plan: layout(), regular: poseTimes, frames: movie, hz: samples },
  );
  for (const row of result.bad) row.film = +filmTime(row.t).toFixed(5);
  await writeFile(
    dir + '/clearance.json',
    JSON.stringify(result, (_, v) => (typeof v === 'number' ? +v.toFixed(6) : v), 2) + '\n',
  );
  console.log('Rendered triangles', result.inspected, 'times', result.poses, 'film frames', result.frames);
  for (const [id, v] of Object.entries(result.records))
    console.log(
      id,
      'min mm',
      (10 * v.min).toFixed(3),
      'film',
      (10 * v.movieMin).toFixed(3),
      'collider',
      (10 * v.solverMin).toFixed(3),
      'start',
      (10 * v.standby).toFixed(3),
      'deep',
      v.below,
      'missing',
      v.hover,
    );
  for (const x of result.bad.slice(0, 24))
    console.log(
      x.id,
      x.mat,
      (x.min * 10).toFixed(3) + 'mm',
      x.film,
      x.support,
      x.count,
      x.frames,
      x.centre.join(','),
    );
  for (const [id, gaps] of Object.entries(result.hover))
    console.log(
      id,
      'missing',
      gaps.length,
      gaps
        .slice(0, 12)
        .map(g => g.label + '@' + filmTime(g.at).toFixed(3) + ' ' + (10 * g.peak).toFixed(3) + 'mm')
        .join(', '),
    );
  for (const [id, gaps] of Object.entries(result.flight))
    console.log(
      id,
      'free',
      gaps
        .filter(g => g.to - g.from > 0.01)
        .map(g => filmTime(g.from).toFixed(3) + '-' + filmTime(g.to).toFixed(3))
        .join(', '),
    );
  assert.equal(result.frames, movie.length);
  for (const id of ids) {
    const stats = result.records[id];
    assert.ok(stats.min >= -0.022 && stats.solverMin >= -0.022, id + ' penetrated a surface by more than 0.22 mm');
    assert.equal(stats.hover, 0, id + ' was over 0.2 mm from its intended support');
  }
});
