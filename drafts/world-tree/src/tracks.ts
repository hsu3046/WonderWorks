// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {clamp,noise,smooth,trailX} from './land.ts';

export const stride=.72;
const depth=.20,slots=12;
export const columns=slots+1,rows=452;
export const band=(z:number)=>clamp(Math.floor(z*2),0,rows-1);

// The path winds across X but is monotone along Z. Half-metre bands store
// overlapping prints, including a stamp straddling a boundary. The GPU reads
// just the band under the pixel, irrespective of the length of the walk.
export class Tracks {
  readonly data=new Float32Array(4*columns*rows);
  private readonly first=new Uint8Array(rows);
  // Aim the optional glance at the way we actually came, including
  // sideways or backward steps. An arbitrary seek clears only this hint.
  private readonly recent:{x:number;z:number}[]=[];
  private phase=0;
  count=0;
  revision=0;
  lift(){this.phase=0;this.recent.length=0}
  behind(x:number,z:number){
    let pick:typeof this.recent[number]|undefined,score=Infinity;
    for(const point of this.recent){
      const r=Math.hypot(point.x-x,point.z-z);
      if(r<.29||r>3.8)continue;
      const difference=Math.abs(r-1.87);
      if(difference<score){score=difference;pick=point}
    }
    return pick;
  }
  clear(){
    this.data.fill(0);this.first.fill(0);
    this.count=0;this.lift();this.revision++;
  }
  private stamp(z:number,side:number){
    const hand=this.count%2===0?1:-1;
    const bearing=Math.atan2(trailX(z-.17)-trailX(z+.17),.34);
    const offset=hand*(.086+.012*Math.sin(2.3*this.count));
    const x=trailX(z)+side+offset*Math.cos(bearing);
    z+=offset*Math.sin(bearing);
    this.recent.unshift({x,z});
    if(this.recent.length>6)this.recent.pop();
    const toe=bearing+.098*hand+.038*Math.cos(5.73*this.count);
    const dx=Math.sin(toe),dz=hand*Math.cos(toe);
    for(let row=band(z-depth);row<=band(z+depth);row++){
      const start=row*columns*4;
      const n=this.data[start];
      let slot=n;
      for(let i=0;i<n;i++){
        const k=start+4*(1+i);
        if((this.data[k]-x)**2+(this.data[k+1]-z)**2<.043**2){slot=i;break}
      }
      if(slot===slots){
        slot=this.first[row];this.first[row]=(slot+1)%slots;
      }else if(slot===n)this.data[start]++;
      const k=start+4*(1+slot);
      this.data[k]=x;this.data[k+1]=z;this.data[k+2]=dx;this.data[k+3]=dz;
    }
    this.revision++;this.count++;
  }
  // Interpolate every heel strike within the actual movement interval. A
  // slow frame, a quick wheel motion and a complete lateral step all work.
  move(from:number,to:number,oldSide:number,side:number,zAt:(m:number)=>number){
    const range=to-from,across=side-oldSide;
    if(!range&&!across)return;
    const travel=Math.hypot(range,across*1.58);
    let d=stride-this.phase;
    while(d<=travel+1e-10){
      const f=Math.min(1,d/travel);
      this.stamp(zAt(from+f*range),oldSide+f*across);
      d+=stride;
    }
    this.phase=clamp(travel+stride-d,0,stride);
  }
}

// A winter boot molded in fresh powder. Red and green store slope in the
// lateral and longitudinal directions. Blue is compaction, alpha displaced
// snow on the lip. Both feet share one filtered, mirrored relief map.
export const soleWidth=128,soleHeight=224;
export function relief(){
  const w=soleWidth,h=soleHeight;
  const elevation=new Float32Array(w*h),map=new Uint8Array(w*h*4);
  const dx=.224/w,dy=.394/h;
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const k=j*w+i,x=(i+.5-w*.5)*dx,y=(j+.5-h*.5)*dy;
    const grain=noise(x*211,y*167),clump=noise(88*x+3,y*79);
    const heel=.044+.006*smooth(-.13,-.091,y);
    const broad=.05+.009*Math.sin((y+.041)*14.);
    const radius=heel+(broad-heel)*smooth(-.079,.021,y);
    const arch=Math.exp(-(((y+.027)*29)**2));
    const offset=.006*arch-.008*smooth(.052,.14,y);
    const u=x-offset;
    const limit=radius-(u<0?.017:.005)*arch;
    const end=Math.max(0,y-.081,-.094-y)*1.062;
    const d=Math.hypot(u,end)-limit+.0027*clump+.00156*grain;
    const outside=smooth(-.012,.012,d);
    // Separate heel block, seams between the sole lugs and worn diagonal treads.
    const split=smooth(.004,.012,Math.abs(y+.041));
    const ribs=Math.abs(Math.sin((y-.39*Math.abs(u)+.002*clump)*151.));
    const lug=smooth(.23,.76,ribs)*(1-smooth(.038,.05,Math.abs(u)));
    const mid=smooth(.002,.006,Math.abs(u+.004));
    const tread=split*(.53+.47*lug*mid);
    const dent=(1-outside)*(.020+.009*tread+.0013*grain+.002*clump);
    const ridge=Math.exp(-(((d-.013)/(.009+.0028*clump))**2))*(.007+.002*grain+.001*clump);
    elevation[k]=ridge-dent;
    map[k*4+2]=Math.round(clamp(dent*30)*255);
    map[k*4+3]=Math.round(clamp(ridge*94)*255);
  }
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const k=j*w+i;
    const left=elevation[k-Math.min(i,2)],right=elevation[k+Math.min(w-i-1,2)];
    const back=elevation[k-w*Math.min(j,2)],front=elevation[k+w*Math.min(h-j-1,2)];
    map[4*k]=Math.round(127.5+127*Math.tanh((left-right)/(6*dx)));
    map[4*k+1]=Math.round(127.5+127*Math.tanh((back-front)/(6*dy)));
  }
  return map;
}
