// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Finds where a visitor can stand in realtime/palace.bin and writes realtime/walk.bin.
//   node projects/gyeongbokgung/tools/walkmap.mjs [--picture map.pgm]
// The palace has no floor plan of its own. Cut every surface into 10 cm columns, then walk
// outwards from the court: a foot climbs a step, and nothing may stand between knee and head.
import {gunzipSync, gzipSync} from 'node:zlib';
import {readFileSync, writeFileSync} from 'node:fs';

const at = file => new URL('../realtime/' + file, import.meta.url);
const CELL = .1, X = -210, Y = -190, W = 3960, H = 4000;
const LOW = -.6, BIN = .1;                    // 64 bins, up to 5.8 m
const UP = .4, DOWN = .5, KNEE = .42, HEAD = 1.76;
const STORE = 2;                              // cells per stored sample
const STARTS = [[0,-60]];

const raw = gunzipSync(readFileSync(at('palace.bin')));
const bytes = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length);
const size = new DataView(bytes).getUint32(0, true);
const model = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 4, size)));
const data = bytes.slice(size + 4);

function unpack([stream, origin, step]) {
  const values = new Uint16Array(data, ...stream), out = new Float32Array(values.length);
  for (let axis = 0, i = 0; axis < 3; axis++)
    for (let j = axis, sum = 0; j < out.length; j += 3) {
      sum = (sum + values[i++]) & 65535;
      out[j] = origin[axis] + sum * step[axis];
    }
  return out;
}

/** Calls back with the height range of each triangle inside each column that it crosses. */
function columns(visit) {
  for (const [name, key, group, m] of model.objects) {
    // Birds and the four walkers on the bridge move, and the mountains are pictures. The officials in
    // the court only bow where they stand, so their robes are obstacles. Pond water is not a floor.
    if ([7, 8].includes(group) || /^(Boot|Shoulders|Head|Pond ripples|Grass)/.test(name) ||
      group === 10 && /^Pleats/.test(name)) continue;
    const [position,,,, index, parts] = model.meshes[key];
    const p = unpack(position), ids = new Uint32Array(data, ...index).slice();
    for (let i = 1; i < ids.length; i++) ids[i] += ids[i-1];
    let from = 0;
    for (const [material, count] of parts) {
      const leaves = material.includes('canopy');
      for (let i = from; i < from + count; i += 3) {
        if (leaves) break;
        const tri = [];
        for (let k = 0; k < 3; k++) {
          const j = ids[i+k]*3, [x,y,z] = [p[j],p[j+1],p[j+2]];
          tri.push([(m[0]*x + m[4]*y + m[8]*z + m[12] - X) / CELL,
            (m[1]*x + m[5]*y + m[9]*z + m[13] - Y) / CELL,
            m[2]*x + m[6]*y + m[10]*z + m[14]]);
        }
        if (Math.min(tri[0][2],tri[1][2],tri[2][2]) < LOW + 64*BIN) slice(tri, visit);
      }
      from += count;
    }
  }
}
function clip(poly, axis, edge, sign) {
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i+1) % poly.length];
    const u = (a[axis]-edge)*sign, v = (b[axis]-edge)*sign;
    if (u >= 0) out.push(a);
    if (u*v < 0) out.push(a.map((n, k) => n + (b[k]-n)*u/(u-v)));
  }
  return out;
}
const span = (poly, axis) => {
  let lo = Infinity, hi = -Infinity;
  for (const p of poly) { lo = Math.min(lo, p[axis]); hi = Math.max(hi, p[axis]); }
  return [lo, hi];
};
function slice(tri, visit) {
  const [b0, b1] = span(tri, 1);
  for (let j = Math.max(0, Math.floor(b0)); j <= Math.min(H-1, Math.floor(b1)); j++) {
    const row = Math.floor(b0) === Math.floor(b1) ? tri : clip(clip(tri, 1, j, 1), 1, j+1, -1);
    if (!row.length) continue;
    const [a0, a1] = span(row, 0);
    for (let i = Math.max(0, Math.floor(a0)); i <= Math.min(W-1, Math.floor(a1)); i++) {
      const cell = Math.floor(a0) === Math.floor(a1) ? row : clip(clip(row, 0, i, 1), 0, i+1, -1);
      if (cell.length) visit(j*W + i, ...span(cell, 2));
    }
  }
}

const masks = [new Uint32Array(W*H), new Uint32Array(W*H)];
const bin = z => Math.floor((z-LOW)/BIN);
columns((o, lo, hi) => {
  for (let b = Math.max(0, bin(lo)); b <= Math.min(63, bin(hi)); b++) masks[b >> 5][o] |= 1 << (b & 31);
});
const filled = (o, b) => b >= 0 && b < 64 && masks[b >> 5][o] >>> (b & 31) & 1;

// The level of the floor in each column, plus one. Zero is out of reach.
const level = new Uint8Array(W*H), queue = new Int32Array(W*H);
let head = 0, tail = 0;
function stand(o, from) {
  for (let b = from + Math.round(UP/BIN); b >= from - Math.round(DOWN/BIN); b--) {
    if (!filled(o, b)) continue;
    for (let k = b + Math.ceil(KNEE/BIN); k <= b + Math.ceil(HEAD/BIN); k++) if (filled(o, k)) return -1;
    return b;
  }
  return -1;
}
for (const [x, y] of STARTS) {
  const o = Math.round((y-Y)/CELL)*W + Math.round((x-X)/CELL), b = stand(o, bin(0));
  if (b < 0) throw Error(`Nobody can stand at ${x}, ${y}`);
  level[o] = b + 1; queue[tail++] = o;
}
while (head < tail) {
  const o = queue[head++], i = o % W;
  for (const n of [i && o-1, i < W-1 && o+1, o-W, o+W]) {
    if (!n || n < 0 || n >= W*H || level[n]) continue;
    const b = stand(n, level[o]-1);
    if (b >= 0) { level[n] = b + 1; queue[tail++] = n; }
  }
}
console.log('reached', (tail*CELL*CELL).toFixed(0), 'm²');

// The exact height of each floor.
const floor = new Float32Array(W*H).fill(-9);
columns((o, lo, hi) => {
  if (level[o] && hi < LOW + level[o]*BIN + 1e-6 && hi > floor[o]) floor[o] = hi;
});

// Distance to the nearest obstacle, by two passes of the eight-neighbour chamfer.
const far = new Float32Array(W*H);
// A terrace is reached from both sides, but its edge is a drop and not a way down.
const edge = o => [1, W].some(n => level[o+n] && Math.abs(floor[o] - floor[o+n]) > DOWN ||
  level[o-n] && Math.abs(floor[o] - floor[o-n]) > DOWN);
for (let o = 0; o < far.length; o++) far[o] = level[o] && !edge(o) ? 1e3 : 0;
for (const way of [1, -1]) for (let k = 0; k < far.length; k++) {
  const o = way > 0 ? k : far.length-1-k, i = o % W;
  for (const [d, n, ok] of [[1,-way,1],[1,-W*way,1],[Math.SQRT2,(-W-1)*way,1],[Math.SQRT2,(-W+1)*way,1]]) {
    const at = o + n, c = ((at % W) + W) % W;
    far[o] = Math.min(far[o], at < 0 || at >= far.length || Math.abs(c-i) > 1 ? d*ok : far[at] + d);
  }
}

const w = W/STORE, h = H/STORE, room = new Uint8Array(w*h), height = new Uint8Array(w*h);
const STEP = .025;
for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
  let sum = 0, n = 0, clear = 0;
  for (let b = 0; b < STORE; b++) for (let a = 0; a < STORE; a++) {
    const o = (j*STORE+b)*W + i*STORE+a;
    clear += far[o];
    if (level[o]) { sum += floor[o]; n++; }
  }
  const o = j*w + i;
  room[o] = Math.min(255, Math.round(clear/STORE**2*CELL*50));       // 2 cm
  height[o] = n ? Math.max(1, Math.round((sum/n - LOW)/STEP)) : 0;
}
// A foot beside a wall also reads the cells inside it, so carry the floor a little way in.
for (let pass = 0; pass < 4; pass++) {
  const old = height.slice();
  for (let o = w; o < old.length-w; o++) {
    if (old[o]) continue;
    const near = [old[o-1],old[o+1],old[o-w],old[o+w]].filter(Boolean);
    if (near.length) height[o] = Math.round(near.reduce((a, b) => a+b)/near.length);
  }
}
const header = new Float32Array([X, Y, CELL*STORE, w, h, LOW, STEP, .02]);
// Neighbours are nearly equal, so their differences pack well.
const delta = values => values.map((v, i) => v - (i % w ? values[i-1] : 0));
const packed = gzipSync(Buffer.concat([Buffer.from(header.buffer), delta(room), delta(height)]), {level:9});
writeFileSync(at('walk.bin'), packed);
console.log(w, h, packed.length, 'bytes');
const picture = process.argv.indexOf('--picture');
if (picture > 0) {
  const grey = new Uint8Array(w*h);
  for (let o = 0; o < grey.length; o++) grey[(h-1-Math.floor(o/w))*w + o%w] = room[o] ? 60 + Math.min(195, height[o]) : 0;
  writeFileSync(process.argv[picture+1], Buffer.concat([Buffer.from(`P5\n${w} ${h}\n255\n`), grey]));
}
