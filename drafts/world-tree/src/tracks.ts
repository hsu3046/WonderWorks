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
  private stamp(z:number,side:number,facing?:number){
    const hand=this.count%2===0?1:-1;
    const bearing=facing??Math.atan2(trailX(z-.17)-trailX(z+.17),.34);
    const offset=hand*(.086+.012*Math.sin(2.3*this.count));
    const x=trailX(z)+side+offset*Math.cos(bearing);
    z+=offset*Math.sin(bearing);
    this.recent.unshift({x,z});
    if(this.recent.length>6)this.recent.pop();
    const toe=bearing+.098*hand+.038*Math.cos(5.73*this.count);
    // Bias the cosine so its sign survives a half turn. The sign bit of
    // the packed value identifies the left or right boot at every yaw.
    const dx=Math.sin(toe),dz=hand*(2+Math.cos(toe));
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
  move(from:number,to:number,oldSide:number,side:number,zAt:(m:number)=>number,facing?:number){
    const range=to-from,across=side-oldSide;
    if(!range&&!across)return;
    const travel=facing===undefined?Math.hypot(range,across*1.58):
      Math.hypot(trailX(zAt(to))-trailX(zAt(from))+across,zAt(to)-zAt(from));
    let d=stride-this.phase;
    while(d<=travel+1e-10){
      const f=Math.min(1,d/travel);
      this.stamp(zAt(from+f*range),oldSide+f*across,facing);
      d+=stride;
    }
    this.phase=clamp(travel+stride-d,0,stride);
  }
}

// Heights, in metres, are differentiated before filtering. The packed
// channels describe two slopes, snow compressed down and snow pushed up.
// A footprint changes what catches the moon, never the colour of the light.
export const soleWidth=128,soleHeight=224;
export const beds={
  boot:[.224,.394],paw:[.140,.156],hoof:[.204,.246],
} as const;
type Track=keyof typeof beds;
const bell=(x:number)=>Math.exp(-x*x);
function boot(x:number,y:number,clump:number){
  const heel=.043+.005*smooth(-.13,-.091,y);
  const radius=heel+(.049+.008*Math.sin((y+.041)*14)-heel)*smooth(-.079,.021,y);
  const arch=bell((y+.027)*29);
  const u=x-.006*arch+.008*smooth(.052,.14,y);
  const limit=radius-(u<0?.017:.005)*arch;
  const end=Math.max(0,y-.081,-.094-y)*1.062;
  const edge=Math.hypot(u,end)-limit;
  const split=smooth(.003,.011,Math.abs(y+.041));
  const rib=Math.abs(Math.sin((y-.39*Math.abs(u)+.003*clump)*145));
  const grip=smooth(.16,.77,rib)*(1-smooth(.038,.051,Math.abs(u)))*smooth(.002,.006,Math.abs(u+.004));
  const press=.016+split*(.004+.006*grip)+.0035*bell((y+.097)*25);
  return {edge,press};
}
function paw(x:number,y:number){
  // Two long central toes, staggered outer toes and the three lobes of
  // the metacarpal pad. Keep a little loose powder between the pads.
  const u=Math.abs(x),v=y+.0016*Math.sin(x*72);
  const toe=Math.min(Math.hypot(u-.0098,(v-.023)*.70)-.0081,
    Math.hypot(u-.026-.17*(v-.009),(v-.008)*.75)-.0078);
  const heel=Math.min(Math.hypot((u-.011)*.88,v+.020)-.0108,
    Math.hypot(x*.82,v+.013)-.0126);
  const print=Math.min(heel,toe);
  const edge=Math.hypot(x*1.08,y-.002)-.034;
  const press=.004+.012*(1-smooth(-.0036,.0031,print));
  return {edge:Math.min(print,edge),press};
}
function hoof(x:number,y:number){
  // Splayed heel bulbs taper into two inward curving hoof tips.
  const t=smooth(-.054,.066,y);
  const u=Math.abs(x+.0016*Math.sin(53*y))-.025+.011*t;
  const v=Math.max(0,-.034-y,y-.039)*.67;
  const claw=Math.hypot(u,v)-.020+.009*t*t;
  const edge=Math.min(claw,Math.hypot(x*1.2,y*.83)-.048);
  return {edge,press:.008+.019*(1-smooth(-.005,.004,claw))};
}
export function relief(kind:Track='boot'){
  const w=soleWidth,h=soleHeight;
  const elevation=new Float32Array(w*h),map=new Uint8Array(w*h*4);
  const dx=beds[kind][0]/w,dy=beds[kind][1]/h;
  const shape={boot,paw,hoof}[kind],scale=kind==='paw'?.48:kind==='hoof'?.73:1;
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const k=j*w+i,x=(i+.5-w*.5)*dx,y=(j+.5-h*.5)*dy;
    const u=x/scale,v=y/scale;
    const drift=noise(u*31+4,v*34-7),clump=noise(92*u+3,v*81),grain=noise(u*235,v*252);
    const {edge,press}=shape(x,y,clump);
    const d=edge/scale+.004*drift+.0035*clump+.0021*grain;
    const mask=smooth(0,6,Math.min(i,j,w-i-1,h-j-1));
    const dent=mask*(1-smooth(-.014,.009+.005*drift,d))*press*(1+.093*clump+.068*grain);
    const snow=smooth(.04,.73,.27+.42*drift+.45*clump+.34*grain);
    // Scattered, broken clods collect preferentially ahead of the toe.
    // Never build a circular ridge around the entire silhouette.
    const rush=.72+.38*smooth(.008,.108,v)+.21*bell((v+.123)*36);
    const ridge=mask*scale*.0104*rush*snow*bell((d-.011-.005*drift)/(.012+.004*clump));
    elevation[k]=ridge-dent;
    map[k*4+2]=Math.round(clamp(dent/.032)*255);
    map[k*4+3]=Math.round(clamp(ridge/.011)*255);
  }
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const k=j*w+i;
    const left=elevation[k-Math.min(i,2)],right=elevation[k+Math.min(w-i-1,2)];
    const back=elevation[k-w*Math.min(j,2)],front=elevation[k+w*Math.min(h-j-1,2)];
    map[4*k]=Math.round(127.5+127*Math.tanh((left-right)/(5.2*dx)));
    map[4*k+1]=Math.round(127.5+127*Math.tanh((back-front)/(5.2*dy)));
  }
  return map;
}
