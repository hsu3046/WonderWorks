// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {Quaternion,Vector3 as V} from 'three';
import {attitude,rad,type Body} from './solar.ts';
import type {Contact} from './objects.ts';

type GridInfo={
  key:string,width:number,height:number,step:number,
  bounds:[west:number,north:number,width:number,height:number],bytes:number
};
export type Grid=GridInfo&{data:Int16Array};
const detailKeys:Record<string,string[]>={
  earth:['everest','canyon','seorak','jeju'],moon:['copernicus'],mars:['coprates','olympus','jezero']
};
export const cloudTop=(b:Body)=>b.id>=5&&b.id<=8;
export const terrainFloor=(b:Body)=>cloudTop(b)?.5:.04;
export const mixIn=(x:number)=>x<=0?0:x>=1?1:x*x*(3-2*x);

function lookup(g:Grid,u:number,v:number,wrap:boolean){
  // Match the half-texel convention used in the terrain vertex shader.
  const {width:w,height:h,data}=g;
  const x=u*w-.5,y=Math.max(0,Math.min(h-1,v*h-.5));
  const i=Math.floor(x),j=Math.floor(y),f=x-i,t=y-j;
  const a=wrap?(i+w)%w:Math.max(0,i),b=wrap?(a+1)%w:Math.min(w-1,i+1);
  const r=j*w,s=Math.min(j+1,h-1)*w;
  return ((data[r+a]*(1-f)+data[r+b]*f)*(1-t)+(data[s+a]*(1-f)+data[s+b]*f)*t)*.001;
}

export class Terrain {
  grids=new Map<string,Grid>();
  static async decode(bytes:ArrayBuffer){
    const data=new DataView(bytes),terrain=new Terrain();
    if(data.getUint32(0)!==0x50584831)throw Error('Unknown elevation format');
    const size=data.getUint32(4,true);
    const header=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,8,size))) as GridInfo[];
    let offset=8+size;
    for(const meta of header){
      const {width:w,height:h,step}=meta,n=w*h;
      if(!n||w>4096||h>4096||offset+meta.bytes>bytes.byteLength)throw Error('Invalid elevation grid');
      const section=new Uint8Array(bytes,offset,meta.bytes);offset+=meta.bytes;
      const stream=new Blob([section]).stream().pipeThrough(new DecompressionStream('deflate'));
      const residual=new Uint8Array(await new Response(stream).arrayBuffer());
      if(residual.length!==n*2)throw Error('Truncated elevation data');
      const meters=new Int16Array(n);
      for(let y=0;y<h;y++){
        let vertical=0;
        for(let i=y*w,end=i+w;i<end;i++){
          const zig=residual[i]+residual[i+n]*256;
          vertical+=((zig>>>1)^-(zig&1))*step;
          meters[i]=vertical+(y?meters[i-w]:0);
        }
      }
      terrain.grids.set(meta.key,{...meta,data:meters});
    }
    for(const key of ['earth','moon','mars','venus','mercury','jezero-light',...Object.values(detailKeys).flat()]){
      if(!terrain.grids.has(key))throw Error('Missing terrain '+key);
    }
    return terrain;
  }
  detail(b:Body,lon:number,lat:number,margin=0){
    const names=detailKeys[b.key];
    if(names)for(const name of names){
      const g=this.grids.get(name);if(!g)continue;
      const [x,y,w,h]=g.bounds;
      if(lon>=x-margin&&lon<=x+w+margin&&lat<=y+margin&&lat>=y-h-margin)return g;
    }
  }
  elevation(b:Body,lon:number,lat:number){
    const globe=this.grids.get(b.key);
    if(!globe)return 0;
    let height=lookup(globe,lon/360+.5,.5-lat/180,true);
    const patch=this.detail(b,lon,lat);
    if(patch){
      const [x,y,w,h]=patch.bounds;
      const u=(lon-x)/w,v=(y-lat)/h;
      const t=mixIn(Math.min(u,v,1-u,1-v)*10);
      height+=(lookup(patch,u,v,false)-height)*t;
    }
    return b.id===399?Math.max(height,0):height;
  }
}

export function vertical(lat:number,lon:number){
  const c=Math.cos(lat*rad);
  return new V(c*Math.cos(lon*rad),Math.sin(lat*rad),-c*Math.sin(lon*rad));
}
// The normal and the radius vector differ on an oblate spheroid. Reconstruct
// the point from the geodetic normal, adding relief along the local vertical.
export function positionOn(b:Body,normal:V,height:number){
  const k=(b.polar/b.r)**2;
  const prime=b.r/Math.sqrt(1-(1-k)*normal.y**2);
  return new V(normal.x,normal.y*k,normal.z).multiplyScalar(prime).addScaledVector(normal,height);
}
export function surfaceAt(terrain:Terrain,b:Body,local:V){
  const h=Math.hypot(local.x,local.z),e=1-(b.polar/b.r)**2;
  let latitude=Math.atan2(local.y,h*(1-e));
  for(let i=0;i<4;i++){
    const sin=Math.sin(latitude);
    latitude=Math.atan2(local.y+e*b.r*sin/Math.sqrt(1-e*sin*sin),h);
  }
  const lon=Math.atan2(-local.z,local.x)/rad,lat=latitude/rad;
  const normal=vertical(lat,lon),base=positionOn(b,normal,0);
  const height=local.dot(normal)-base.dot(normal);
  const elevation=terrain.elevation(b,lon,lat);
  return {lon,lat,normal,height,elevation,clearance:height-elevation};
}
export function surfaceContact(terrain:Terrain,c:Contact,eye:V,ms:number){
  const b=c.body!,q=attitude(b,ms);
  const local=eye.clone().sub(c.p).applyQuaternion(q.clone().invert());
  const info=surfaceAt(terrain,b,local);
  return {...info,c,b,q,local,up:info.normal.clone().applyQuaternion(q)};
}
export type Surface=ReturnType<typeof surfaceContact>;
export function closestSurface(terrain:Terrain,contacts:Contact[],eye:V,ms:number){
  let closest:Contact|undefined,ratio=Infinity;
  for(const c of contacts){
    if(!c.body||c.id===10)continue;
    const d=eye.distanceToSquared(c.p)/(c.r*c.r);
    if(d<ratio&&d<(c.id===6?6.5:4)**2){closest=c;ratio=d}
  }
  if(closest)return surfaceContact(terrain,closest,eye,ms);
}

export function surfaceTurn(surface:Surface,next:number):Quaternion{
  return attitude(surface.b,next).multiply(surface.q.clone().invert());
}
