// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Metres, north along -Z. (0,0) is E 2640000, N 1169000 in the Swiss LV95 grid.
import {clamp, mix, smooth} from '../../../projects/fog-mountain/src/land.ts';

export const BRIENZ = 563.75, THUN = 557.75;
export const REGIONAL = 1250, LOCAL = 2000, WOODS = 1024;
// These four surveys are individual 2 km squares, in atlas order.
export const FIELDS = [[-3000,-7000],[6000,-13000],[7000,2000],[-6000,-2000]] as const;
export const LOCAL_NORTH = 5000;
export const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));
export const radians = Math.PI / 180;
export {clamp, mix, smooth};

function grid(data: Uint16Array | Uint8Array, size: number, width: number, north: number, scale: number) {
  return (x: number, z: number) => {
    const u = clamp((x / width + .5) * size - .5, 0, size - 1.0001);
    const v = clamp(((z + north) / width + .5) * size - .5, 0, size - 1.0001);
    const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * size + i;
    return mix(mix(data[k], data[k + 1], a), mix(data[k + size], data[k + size + 1], a), b) * scale;
  };
}

function detail(x: number, z: number) {
  return smooth(10000, 9200, Math.max(Math.abs(x), Math.abs(z + LOCAL_NORTH)));
}

export type Ground = ReturnType<typeof unpack>;

// Undo the two differences in survey.py. Preserve integer heights for the
// GPU, where two linearly interpolated colour channels hold one height.
export function unpack(bytes: ArrayBuffer, detailBytes: ArrayBuffer) {
  const samples = REGIONAL ** 2 + LOCAL ** 2;
  if (detailBytes.byteLength !== 8000000+4*256**2 || bytes.byteLength !== 2 * (samples + WOODS ** 2)) throw Error('Incomplete elevation model');
  function decode(n: number, offset: number, buffer=bytes) {
    const h = new Uint16Array(buffer, offset * 2, n * n);
    for (let i = n; i < h.length; i++) h[i] += h[i - n];
    for (let j = 0; j < h.length; j += n) {
      for (let i = j + 1; i < j + n; i++) h[i] += h[i - 1];
    }
    return h;
  }
  const regional = decode(REGIONAL, 0), local = decode(LOCAL, REGIONAL ** 2);
  const broad = grid(regional, REGIONAL, 50000, 0, .25);
  const close = grid(local, LOCAL, 20000, LOCAL_NORTH, .25);
  const far = grid(new Uint8Array(bytes, samples * 2, WOODS ** 2), WOODS, 50000, 0, 1 / 255);
  const near = grid(new Uint8Array(bytes, samples * 2 + WOODS ** 2), WOODS, 20000, LOCAL_NORTH, 1 / 255);

  const patches = new Uint16Array(2000*2000);
  const airborne = FIELDS.map((_, i) => {
    const values = decode(1000, i*1000000, detailBytes);
    for (let j = 0; j < 1000; j++) {
      patches.set(values.subarray(j*1000,j*1000+1000), ((i>>1)*1000+j)*2000+(i%2)*1000);
    }
    return grid(values,1000,2000,0,.25);
  });
  function heights(x: number, z: number) {
    const f = detail(x, z);
    if (f === 1) return close(x, z);
    if (f === 0) return broad(x, z);
    return mix(broad(x, z), close(x, z), f);
  }
  function height(x: number, z: number) {
    for (let i=0;i<FIELDS.length;i++) {
      const dx=x-FIELDS[i][0], dz=z-FIELDS[i][1], r=Math.max(Math.abs(dx),Math.abs(dz));
      if (r >= 995) continue;
      const h=airborne[i](dx,dz);
      return r<850 ? h : mix(h,heights(x,z),smooth(850,995,r));
    }
    return heights(x,z);
  }
  const forest=FIELDS.map((_,i)=>grid(new Uint8Array(detailBytes,8000000+i*256**2,256**2),256,2000,0,1/255));
  function woods(x: number, z: number) {
    const base=mix(far(x,z),near(x,z),detail(x,z));
    for(let i=0;i<FIELDS.length;i++){
      const dx=x-FIELDS[i][0], dz=z-FIELDS[i][1], r=Math.max(Math.abs(dx),Math.abs(dz));
      if(r<995)return mix(forest[i](dx,dz),base,smooth(850,995,r));
    }
    return base;
  }
  function slope(x: number, z: number, r = 12) {
    return {x: (height(x+r,z) - height(x-r,z)) / (2*r), z: (height(x,z+r) - height(x,z-r)) / (2*r)};
  }
  return {height, woods, slope, regional, local, patches};
}

export function isLake(x: number, z: number, h: number) {
  return (Math.abs(h - BRIENZ) < .24 && x > -7100 && x < 7050 && z < -1020 && z > -10000)
    || (Math.abs(h - THUN) < .32 && x < -8800 && z < 2000 && z > -10000);
}

/** Decode the two interleaved fields produced by basins.py. */
export function lakebed(bytes: ArrayBuffer) {
  if (bytes.byteLength !== 3400*1200*2) throw Error('Incomplete lake chart');
  const chart = new Uint8Array(bytes);
  for(let row=0; row<chart.length;row+=6800){
    for(let i=row+2;i<row+6800;i++)chart[i]+=chart[i-2];
  }
  return chart;
}
