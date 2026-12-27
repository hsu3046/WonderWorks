// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Look through the actual post-batch buffers for competing faces. Use area,
// not pixel differences: which board wins a depth tie depends on the GPU.
import { withChrome } from './browser.mjs';
import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
await withChrome(async tab => {
  const { page, open, dir } = await tab();
  await open('?proof=1');
  const result = await page.evaluate(() => {
    window.show(0);
    const { T, scene } = window.audit;
    scene.updateMatrixWorld(true);
    const planes = new Map(),
      a = new T.Vector3(),
      b = new T.Vector3(),
      c = new T.Vector3();
    const eps = 0.00004;
    let count = 0,
      boards = 0;
    // The winding is the same within a bucket. Opposite-facing joints
    // (a side panel meeting the underside of a lid) are allowed.
    scene.traverse(o => {
      if (!o.isMesh || o.material.transparent || o.material.alphaTest > 0) return;
      const { map, color } = o.material;
      const mat = (map?.name || '') + '/' + (color?.getHexString() ?? '-');
      const wood = /wood|plank/i.test(mat);
      const {
        index,
        attributes: { position: p },
      } = o.geometry;
      const point = (j, v) => v.fromBufferAttribute(p, index ? index.getX(j) : j).applyMatrix4(o.matrixWorld);
      for (let i = 0; i < (index?.count ?? p.count); i += 3) {
        point(i, a);
        point(i + 1, b);
        point(i + 2, c);
        for (const [n, u, v] of [
          ['y', 'x', 'z'],
          ['z', 'x', 'y'],
          ['x', 'z', 'y'],
        ]) {
          if (Math.abs(a[n] - b[n]) > eps || Math.abs(a[n] - c[n]) > eps) continue;
          const cross = (b[u] - a[u]) * (c[v] - a[v]) - (b[v] - a[v]) * (c[u] - a[u]);
          if (Math.abs(cross) < 0.002) continue;
          const key = n + ':' + Number(((a[n] + b[n] + c[n]) / 3).toFixed(4)) + ':' + Math.sign(cross);
          const points = [
            [a[u], a[v]],
            [b[u], b[v]],
            [c[u], c[v]],
          ];
          if (cross < 0) points.reverse();
          const group = planes.get(key) ?? [];
          if (!group.length) planes.set(key, group);
          group.push({
            mat,
            wood,
            points,
            min: Math.min(a[u], b[u], c[u]),
            max: Math.max(a[u], b[u], c[u]),
            bot: Math.min(a[v], b[v], c[v]),
            top: Math.max(a[v], b[v], c[v]),
          });
          ++count;
          if (wood) ++boards;
          break;
        }
      }
    });
    // Clip a CCW triangle to the three inner half planes of another triangle.
    function intersection(p, q) {
      let polygon = p;
      for (let i = 0; i < 3 && polygon.length > 2; i++) {
        const [x, y] = q[i],
          [u, v] = q[(i + 1) % 3];
        const d = ([h, k]) => (u - x) * (k - y) - (v - y) * (h - x);
        const out = [];
        for (let j = 0; j < polygon.length; j++) {
          const a = polygon[j],
            b = polygon[(j + 1) % polygon.length],
            da = d(a),
            db = d(b);
          if (da >= 0) out.push(a);
          if (da >= 0 !== db >= 0) {
            const s = da / (da - db);
            out.push([a[0] + s * (b[0] - a[0]), a[1] + s * (b[1] - a[1])]);
          }
        }
        polygon = out;
      }
      if (polygon.length < 3) return 0;
      let total = 0;
      for (let i = 0; i < polygon.length; i++) {
        const [x, y] = polygon[i],
          [u, v] = polygon[(i + 1) % polygon.length];
        total += x * v - y * u;
      }
      return Math.abs(total) * 0.5;
    }
    const conflicts = new Map();
    for (const [plane, parts] of planes) {
      parts.sort((l, r) => l.min - r.min);
      for (let i = 0; i < parts.length; i++) {
        const p = parts[i];
        for (let j = i + 1; j < parts.length && parts[j].min < p.max - eps; j++) {
          const q = parts[j];
          if (q.top <= p.bot + eps || q.bot >= p.top - eps) continue;
          const area = intersection(p.points, q.points);
          if (area < 0.0001) continue;
          const id = plane + ' ' + [p.mat, q.mat].sort().join(' ');
          const row = conflicts.get(id) ?? {
            id,
            wood: p.wood || q.wood,
            area: 0,
            n: 0,
            point: [
              Math.max(p.min, q.min),
              Math.max(p.bot, q.bot),
              Math.min(p.max, q.max),
              Math.min(p.top, q.top),
            ].map(x => +x.toFixed(2)),
          };
          row.area += area;
          row.n++;
          conflicts.set(id, row);
        }
      }
    }
    const rows = [...conflicts.values()].sort((l, r) => r.area - l.area);
    for (const row of rows) row.area = +row.area.toFixed(5);
    return { count, boards, rows };
  });
  await writeFile(dir + '/surfaces.json', JSON.stringify(result, null, 2) + '\n');
  const wood = result.rows.filter(r => r.wood);
  console.log(result.count, 'axis-aligned triangles,', result.boards, 'wood,', wood.length, 'overlapping groups');
  for (const { id, area, n, point } of result.rows.slice(0, 40)) console.log(id, area, n, point.join(','));
  assert.equal(result.rows.length, 0, 'Opaque outward-facing surfaces compete for depth. See surfaces.json.');
});
