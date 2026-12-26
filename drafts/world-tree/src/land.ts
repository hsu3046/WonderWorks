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
// A narrow, packed trail along the east bank. The windings precede placement of every
// stone, bough and animal. Knots are [z, x] in ascending order, walking north (-Z).
const knots=[
  [7,1.8],[13,1.8],[20,2.4],[25,2.6],[31,1.3],[37,1.24],[44,1.87],[52,3.5],
  [63,11.86],[73,16.71],[83,18.11],[93,20.1],[101,16.52],[113,8.02],[120,4.51],
  [132,1.78],[142,3.33],[151,5.63],[159,7.07],[166,8.48],[171,7.6],[179,5.8],
  [188,6.6],[196,10.21],[202,12.16],[208,17.24],[214,22.84],[218,23.64],
  [224,26.95],[229,27.81],[238,29.43],[250,33.1],[280,41.3],
] as const;
const slopes=knots.map((_,i)=>{
  const before=knots[Math.max(0,i-1)],after=knots[Math.min(knots.length-1,i+1)];
  return (after[1]-before[1])/(after[0]-before[0]);
});
export function trailX(z:number) {
  let a=0,b=knots.length-1;
  while(b-a>1){const m=(a+b)>>1;if(z<knots[m][0])b=m;else a=m}
  const dz=knots[b][0]-knots[a][0],t=clamp((z-knots[a][0])/dz);
  return mix(knots[a][1],knots[b][1],t*t*(3-2*t))+t*(1-t)*dz*((1-t)*slopes[a]-t*slopes[b]);
}
export function verge(x:number,z:number) {
  return z<9||z>278?1e3:Math.abs(x-trailX(z));
}
function bed(x: number, z: number) {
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
// A walking camera feels every bump. Smooth the packed strip in world metres,
// keeping separate microrelief in the snow shader as well as at the verges.
const grade=Array.from({length:1123},(_,i)=>{
  const z=i*.25;
  if(z<3)return 5;
  let h=0,w=0;
  for(let j=-6;j<=6;j++){
    const s=z+j*.46,x=trailX(s),weight=7-Math.abs(j);
    h+=weight*(.73*bed(x,s)+.135*(bed(x+.77,s)+bed(x-.77,s)));
    w+=weight;
  }
  return Math.max(.69,h/w)-.048;
});
export function trailY(z:number) {
  const i=clamp(z*4,0,grade.length-1.01),k=Math.floor(i);
  return mix(grade[k],grade[k+1],i-k);
}
function snowpack(x:number,z:number) {
  const y=bed(x,z);
  if(z<8||z>280||x< -5||x>49)return y;
  const d=Math.abs(x-trailX(z));
  if(d>4.25)return y;
  const track=trailY(z)+.081*smooth(.68,1.52,d)+.044*noise(z*.84,x*1.7)*smooth(.55,1.58,d);
  return mix(y,track,(1-smooth(1.14,3.57+noise(x*.62,z*.71)*.55,d))*smooth(8,12,z)*(1-smooth(265,280,z)));
}
// The snow beneath a resting animal is packed down over its whole silhouette.
export const denSites=[
  [215.16,-1.97,.743],[118.1,2.08,.764],
  [197.94,2.04,.47],[196.77,2.73,.44],[146.6,-1.64,.47],
  [73.17,1.94,.49],[71.81,2.53,.44],
] as const;
export const deerSites=[[11.91,166.76,3.17,.88,0],[-2.94,33,-.13,1.14,1]] as const;
const pads=[...denSites.slice(0,2).map(([z,dx,r])=>[trailX(z)+dx,z,r]),
  ...deerSites.map(([x,z,,size])=>[x,z,size*.91+.35])].map(([x,z,r])=>({x,z,r,y:snowpack(x,z)-.007}));
// Level one stretch of trampled snow per family. A single height between
// neighbouring dens avoids intersecting banks under an outstretched paw.
// Cover the entire bound plus the supporting vertices on the 44 cm grid.
const warrens=[[2,3],[4,4],[5,6]].map(([a,b])=>{
  const [z,side]=denSites[a],[end,offset]=denSites[b];
  const x=trailX(z)+side,right=trailX(end)+offset;
  const dx=right-x,dz=end-z,lengthSq=dx*dx+dz*dz;
  const y=Math.min(snowpack(x,z),snowpack(right,end))-.007;
  return {x,z,dx,dz,y,scale:lengthSq>0?1/lengthSq:0,low:Math.min(z,end)-2,high:Math.max(z,end)+2};
});
export function ground(x:number,z:number){
  const y=snowpack(x,z);
  if(x< -5||x>26||z<30||z>218)return y;
  for(const w of warrens){
    if(z<w.low||z>w.high)continue;
    const u=x-w.x,v=z-w.z,t=clamp((u*w.dx+v*w.dz)*w.scale);
    const d=Math.hypot(u-w.dx*t,v-w.dz*t);
    if(d<2){
      const edge=smooth(.37,.87,Math.abs(x-trailX(z)));
      return mix(y,w.y,edge*(1-smooth(1.05,2,d)));
    }
  }
  for(const p of pads){
    if(Math.abs(p.z-z)>p.r+.55)continue;
    const d=Math.hypot(p.z-z,p.x-x);
    if(d<p.r+.55)return mix(p.y,y,smooth(p.r,p.r+.55,d));
  }
  return y;
}
export const crown = (y: number) => 43.5*Math.pow(clamp((TREE-y)/(TREE-28)), .84) + .75;
export const riverHeight = 0;
export const anchors = [
  {x:0, z:0}, {x:-42, z:149}, {x:46, z:142}, {x:-23, z:177}, {x:27, z:174},
  {x:-46, z:86}, {x:58, z:77}, {x:-69,z:-32}, {x:77,z:-24}
] as const;
