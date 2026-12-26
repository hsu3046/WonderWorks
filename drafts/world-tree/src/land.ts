// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. (https://www.aib.vote)
// All dimensions are metres. North is -Z. Ground, roots, stones and the banks sample the same bed.
export const TAU = Math.PI * 2;
export const TREE = 154;
export const TOP = TREE + 4.6;
export const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const mix = (a: number, b: number, f: number) => a + (b - a) * f;
export function smooth(a: number, b: number, x: number) {
  const f = clamp((x-a)/(b-a));
  return f*f*(3-2*f);
}
export function random(seed: number) {
  return (a = 0, b = 1) => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return mix(a, b, seed / 4294967296);
  };
}
export type Random = ReturnType<typeof random>;
function hash(x: number, z: number) {
  let h = Math.imul(x, 1597334677) ^ Math.imul(z, 3812015801);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  return ((h ^ (h >>> 13)) >>> 0) / 2147483648 - 1;
}
export function noise(x: number, z: number) {
  const i = Math.floor(x), j = Math.floor(z);
  const u = smooth(0, 1, x - i), v = smooth(0, 1, z - j);
  return mix(mix(hash(i,j), hash(i+1,j), u), mix(hash(i,j+1),hash(i+1,j+1),u), v);
}
export function centre(z: number) {
  return 4.9 * Math.sin((z-142)*.089) + 6.8*Math.sin((z-55)*.046) + 1.7*Math.cos(z*.185);
}
export function halfWidth(z: number) {
  return (4.6 + 1.2*Math.sin(z*.174) + .85*Math.sin(z*.35) + .035*Math.max(0,z-134))*smooth(29,51,z);
}
export function bank(x: number, z: number) {
  return Math.abs(x-centre(z)) - halfWidth(z) + noise(x*.61,z*.61)*.47 + noise(x*.18+3,z*.18)*.8;
}
export function ground(x: number, z: number) {
  const r = Math.hypot(x,z), b = bank(x,z);
  const ridge = smooth(85,325,r) * smooth(10,100,Math.abs(x)+Math.max(0,30-z));
  const n = noise(x*.012,z*.012);
  const detail = noise(x*.195,z*.195)*.24 + noise(x*.46,z*.46)*.108 + noise(x*1.34,z*1.34)*.046;
  const valley = 1.0 + detail + .62*noise(x*.057,z*.057) + 1.1*noise(x*.036+12,z*.036)
    + 3*smooth(9,64,Math.abs(x))*(1.2 + n) + (1-smooth(8,52,r))*4.7
    + ridge*(17+27*n+13*noise(x*.029,z*.029)+27*noise(x*.006+10,z*.006));
  const edge = mix(-.75,.55,smooth(-1.35,1.5,b)) + detail*.68;
  return mix(valley, mix(edge,Math.max(.35,valley),smooth(1.3,9.5,b)), smooth(31,56,z));
}
export const crown = (y: number) => 43.5*Math.pow(clamp((TREE-y)/(TREE-28)), .84) + .75;
export const riverHeight = 0;
export const anchors = [
  {x:0, z:0}, {x:-42, z:149}, {x:46, z:142}, {x:-23, z:177}, {x:27, z:174},
  {x:-46, z:86}, {x:58, z:77}, {x:-69,z:-32}, {x:77,z:-24}
] as const;
