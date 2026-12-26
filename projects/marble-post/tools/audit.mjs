// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { withChrome } from './browser.mjs';
import { cue } from '../src/cues.ts';
await withChrome(async tab => {
  const { page, open } = await tab({ width: +(process.env.W || 1200), height: +(process.env.H || 800) });
  await open('?proof=1');
  if (process.env.FPS) {
    const info = await page.evaluate(async n => {
      const canvas = document.querySelector('canvas'),
        gl = canvas.getContext('webgl2');
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      const timings = [],
        visits = [];
      for (let i = 0; i < n; i++) {
        await new Promise(requestAnimationFrame);
        const prev = performance.now();
        const r = window.show(((i * 24) / n + 0.3) % 24);
        visits.push([prev, r.calls, r.triangles]);
        timings.push(performance.now() - prev);
      }
      const gap = visits
        .slice(1)
        .map(([t], i) => t - visits[i][0])
        .sort((x, y) => x - y);
      timings.sort((x, y) => x - y);
      return [
        dbg && gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL),
        canvas.width,
        canvas.height,
        'ms/frame median,p95,avg fps',
        gap[n >> 1],
        gap[Math.floor(0.95 * n)],
        (n * 1e3) / (visits.at(-1)[0] - visits[0][0]),
        'ms CPU',
        timings[n >> 1],
        timings[Math.floor(n * 0.95)],
      ];
    }, Number(process.env.FPS));
    console.log(info);
  }
  if (!process.env.ONLYFPS) {
    const info = await page.evaluate(
      async ([start, end, step, c]) => {
        const { T, camera, scene, engine, tracks, direct, target } = window.audit;
        const dir = new T.Vector3(),
          spot = new T.Vector3(),
          ray = new T.Raycaster();
        const world = [];
        scene.traverse(o => {
          if (!o.isMesh || o.material.transparent || o.material.alphaTest > 0.1) return;
          o.geometry.computeBoundingBox();
          world.push(o);
        });
        const items = [];
        for (let i = 0; i * step < end - start; i++) {
          const t = start + i * step;
          const who =
            t < c.first
              ? 'poppy'
              : t < c.blue
                ? ''
                : t < c.pan + 0.066
                  ? 'tide'
                  : t < c.strike
                    ? 'honey'
                    : t < c.green
                      ? ''
                      : t < c.scale + 0.245
                        ? 'jade'
                        : t < c.button + 0.013
                          ? 'coach'
                          : t > c.button + 0.219
                            ? 'letter'
                            : '';
          if (!who) continue;
          engine.position(t);
          direct(camera, tracks, t, target);
          scene.updateMatrixWorld();
          const object = engine.actors[who];
          spot.copy(object.position);
          if (who === 'coach') spot.y += 2.4;
          const screen = spot.clone().project(camera);
          dir.copy(spot).sub(camera.position);
          const dist = dir.length();
          ray.set(camera.position, dir.normalize());
          ray.far = dist - (who === 'coach' ? 0.1 : 1.645);
          const hits = ray.intersectObjects(world, false);
          const block = hits.find(hit => !object.children.includes(hit.object));
          if (Math.abs(screen.x) > 0.88 || Math.abs(screen.y) > 0.8 || block) {
            items.push([
              Number(t.toFixed(3)),
              who,
              +screen.x.toFixed(2),
              +screen.y.toFixed(2),
              block
                ? [
                    block.object.material.color?.getHexString(),
                    +block.distance.toFixed(2),
                    ...block.point.toArray().map(x => +x.toFixed(1)),
                  ]
                : 'edge',
            ]);
          }
        }
        return items;
      },
      [Number(process.env.FROM ?? 0), Number(process.env.TO ?? 24), Number(process.env.STEP ?? 0.05), cue],
    );
    console.log(
      info.length,
      info
        .map(r => r.join(' '))
        .join('\n')
        .slice(0, 3800),
    );
  }
});
