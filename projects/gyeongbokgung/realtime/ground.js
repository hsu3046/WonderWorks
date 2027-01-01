// SPDX-License-Identifier: GPL-3.0-only © 2026 AIB Inc.
// tools/walkmap.mjs finds the floors. Every sample keeps its height and the distance
// to the nearest wall, post, person or edge.

/** How close a visitor's middle comes to an obstacle, in metres. */
const BODY = .3;

export async function loadGround() {
  const file = await fetch(new URL('walk.bin', import.meta.url));
  if (!file.ok) throw Error('Palace floor HTTP ' + file.status);
  return openGround(await new Response(file.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
}

export function openGround(buffer) {
  const [left, front, cell, width, depth, low, rise, unit] = new Float32Array(buffer, 0, 8);
  const rooms = new Uint8Array(buffer, 32, width*depth);
  const heights = new Uint8Array(buffer, 32+width*depth, width*depth);
  for (const data of [rooms, heights])
    for (let i = 1; i < data.length; i++) if (i%width) data[i] += data[i-1];

  // Blend the four samples around a point.
  function read(data, x, y) {
    const u = Math.min(width-1.001, Math.max(0, (x-left)/cell-.5));
    const v = Math.min(depth-1.001, Math.max(0, (y-front)/cell-.5));
    const i = Math.floor(u), j = Math.floor(v), a = u-i, b = v-j, o = j*width+i;
    return (data[o]*(1-a)+data[o+1]*a)*(1-b) + (data[o+width]*(1-a)+data[o+width+1]*a)*b;
  }
  const room = (x, y) => read(rooms, x, y)*unit;
  const height = (x, y) => low + read(heights, x, y)*rise;

  /** Walk towards a point and slide along whatever is in the way. */
  function walk(x, y, dx, dy) {
    const parts = Math.max(1, Math.ceil(Math.hypot(dx, dy)/.06));
    for (let k = 0; k < parts; k++) {
      let nx = x+dx/parts, ny = y+dy/parts;
      for (let tries = 0; tries < 4; tries++) {
        const free = room(nx, ny);
        if (free >= BODY) break;
        const gx = room(nx+cell, ny)-room(nx-cell, ny), gy = room(nx, ny+cell)-room(nx, ny-cell);
        const size = Math.hypot(gx, gy);
        if (size < 1e-4) return [x, y];
        nx += gx/size*(BODY-free+.002);
        ny += gy/size*(BODY-free+.002);
      }
      if (room(nx, ny) < BODY-.03) return [x, y];
      x = nx; y = ny;
    }
    return [x, y];
  }
  /** The nearest place with room to stand. */
  function nearest(x, y) {
    for (let r = 0; r < 60; r += .2) {
      const n = Math.max(1, Math.ceil(r*Math.PI*2/.25));
      for (let k = 0; k < n; k++) {
        const a = k/n*Math.PI*2, px = x+Math.cos(a)*r, py = y+Math.sin(a)*r;
        if (room(px, py) > BODY+.1) return [px, py];
      }
    }
    return [0, -60];
  }
  return {room, height, walk, nearest};
}
