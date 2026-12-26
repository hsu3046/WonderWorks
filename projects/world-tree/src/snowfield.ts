// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {DataTexture,FloatType,LinearFilter,LinearMipmapLinearFilter,RedFormat} from 'three';
import {clamp,ground,noise,trailX} from './land.ts';

const step=.44;
function coordinate(low:number,high:number,near:number,far:number){
  const out:number[]=[];
  for(let v=low;v<high;v+=step+Math.min(8,.053*Math.max(near-v,0,v-far)))out.push(v);
  return out;
}
export const xs=coordinate(-510,510,-38,38),zs=coordinate(-516,413,0,244);
// The same float positions, diagonal and elevations as the close terrain mesh.
// Analytical ground alone can miss the face of a steep snowbank by centimetres.
const X=Float32Array.from(xs),Z=Float32Array.from(zs);
const levels=new Float32Array(X.length*Z.length);
let ready=false;
export function heights(){
  if(!ready){
    for(let j=0;j<zs.length;j++)for(let i=0;i<xs.length;i++)levels[i+j*xs.length]=ground(xs[i],zs[j]);
    ready=true;
  }
  return levels;
}
function cell(axis:Float32Array,x:number){
  let lo=0,hi=axis.length-1;
  while(hi>lo+1){
    const mid=(lo+hi)>>1;
    if(axis[mid]>x)hi=mid;else lo=mid;
  }
  return lo;
}
export function snowAt(x:number,z:number){
  const i=cell(X,x),j=cell(Z,z),k=i+j*X.length;
  const u=clamp((x-X[i])/(X[i+1]-X[i])),v=clamp((z-Z[j])/(Z[j+1]-Z[j]));
  const h=heights();
  return (1-Math.max(u,v))*h[k]+Math.abs(u-v)*h[k+(u>v?1:X.length)]+Math.min(u,v)*h[k+1+X.length];
}

// Near the trail the grid is regular, allowing three nearest fetches in
// the handful of fragments where a fir touches the snow.
const left=xs.findIndex(v=>v>=-38),north=zs.findIndex(v=>v>=0);
export const snowHeight=/* glsl */`
uniform highp sampler2D uSnowGrid;
float snowAt(vec2 p){
  vec2 g=(p-vec2(${xs[left]},${zs[north]}))/${step};
  ivec2 i=ivec2(floor(g))+ivec2(${left},${north});
  vec2 f=fract(g);
  float a=texelFetch(uSnowGrid,i,0).r;
  float b=texelFetch(uSnowGrid,i+(f.x>f.y?ivec2(1,0):ivec2(0,1)),0).r;
  float c=texelFetch(uSnowGrid,i+ivec2(1,1),0).r;
  return a*(1.-max(f.x,f.y))+b*abs(f.x-f.y)+c*min(f.x,f.y);
}`;

const w=384,h=4096,start=6,length=232,width=20;
const centres=Float32Array.from({length:h},(_,row)=>trailX(start+length*(row+.5)/h));
export const contactShade=/* glsl */`
uniform sampler2D uUnderstory;
float undergrowth(vec2 track){
  vec2 at=vec2(.5+track.x/${width}.,(track.y-${start}.)/${length}.);
  vec2 width=fwidth(at);
  if(any(greaterThan(abs(at-.5),vec2(.5))))return 0.;
  return textureLod(uUnderstory,at,log2(max(1.,length(width*vec2(${w}.,${h}.))*.65))).r;
}`;
// Filtered contact shade lives in a narrow strip along the winding path.
// No billboards or transparent disks to intersect the ground on slopes.
export class SnowBed {
  private readonly pixels=new Uint8Array(w*h);
  readonly shade=new DataTexture(this.pixels,w,h,RedFormat);
  readonly grid=new DataTexture(heights(),X.length,Z.length,RedFormat,FloatType);
  constructor(){
    this.shade.magFilter=LinearFilter;this.shade.minFilter=LinearMipmapLinearFilter;
    this.shade.generateMipmaps=true;
    this.shade.needsUpdate=this.grid.needsUpdate=true;
  }
  contact(x:number,z:number,r:number,dark:number){
    if(z<start+2||z>start+length-2||Math.abs(x-trailX(z))>=width*.5-r)return;
    const row=(z-start)*h/length-.5;
    const lo=Math.max(0,Math.floor(row-r*h/length)),hi=Math.min(h-1,Math.ceil(row+r*h/length));
    for(let j=lo;j<=hi;j++){
      const delta=((j-row)*length/h/r)**2,mid=(.5+(x-centres[j])/width)*w-.5;
      const left=Math.max(0,Math.floor(mid-r*w/width)),right=Math.min(w-1,Math.ceil(mid+r*w/width));
      for(let i=left;i<=right;i++){
        const d=delta+((i-mid)*width/w/r)**2;
        if(d>=1)continue;
        const variation=noise(i*.41,j*.46);
        const rim=Math.max(0,1-d+.35*d*variation);
        const k=j*w+i;
        this.pixels[k]=Math.max(this.pixels[k],Math.round(dark*255*rim*rim*(.85+.132*variation)));
      }
    }
  }
  dispose(){this.shade.dispose();this.grid.dispose()}
}
