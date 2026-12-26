// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. https://www.aib.vote
export function random(seed: number): () => number {
  let state = seed >>> 0;
  return () => { state += 0x6d2b79f5; let t = state; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export function smooth(lo: number, hi: number, v: number): number { const t = clamp((v-lo)/(hi-lo), 0, 1); return t*t*(3-2*t); }
const hash = (x: number, z: number): number => { const n = Math.sin(x*127.1+z*311.7)*43758.5453; return n-Math.floor(n); };
export function noise(x: number, z: number): number {
  const ix=Math.floor(x), iz=Math.floor(z), u=smooth(0,1,x-ix), v=smooth(0,1,z-iz);
  const a=hash(ix,iz),b=hash(ix+1,iz),c=hash(ix,iz+1),d=hash(ix+1,iz+1);
  return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v;
}
export function fbm(x: number,z: number): number { return noise(x,z)*.55+noise(x*2.03,z*2.03)*.27+noise(x*4.11,z*4.11)*.13+noise(x*8.21,z*8.21)*.05; }
export const mesas = [
  {x:-19,z:66,r:40,h:59}, {x:-139,z:-93,r:88,h:49},
  {x:127,z:-140,r:96,h:67}, {x:-27,z:-273,r:67,h:66},
  {x:91,z:-393,r:108,h:103}, {x:-190,z:-395,r:90,h:99},
  {x:269,z:-352,r:100,h:85}, {x:-290,z:-190,r:87,h:81},
];
export function naturalHeight(x:number,z:number):number {
  let height=-11;
  // All mesas share the same local erosion field.
  const erosion=(fbm(x*.037,z*.037)-.5)*.25+(noise(x*.14,z*.14)-.5)*.035;
  const relief=(fbm(x*.027+17,z*.027)-.5)*22;
  const ridge=(noise(x*.20,z*.20)-.5)*2.7;
  for(const m of mesas){
    const dx=(x-m.x),dz=(z-m.z)*1.03;
    const edge=Math.hypot(dx,dz)/m.r+erosion;
    const top=m.h+relief;
    const cliff=1-smooth(.81,1.09,edge);
    height=Math.max(height,-11+(top+11)*cliff+ridge*smooth(.1,.8,cliff));
  }
  return height+(noise(x*.31,z*.31)-.5)*.65;
}
