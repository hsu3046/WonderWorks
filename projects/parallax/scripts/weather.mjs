// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Periodic 3-D billows. Baking the cellular noise once leaves just a
// trilinear lookup at each step of the real-time cloud integrator.
import {writeFileSync} from 'node:fs';

let state=27352991;
const random=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
const size=128,volume=new Float32Array(size**3);
for(const [n,strength] of [[6,.55],[12,.247],[24,.14],[48,.063]]){
  const points=Float32Array.from({length:n**3*3},random);
  const scale=n/size;
  const wrap=i=>((i+n)%n);
  let at=0;
  for(let k=0;k<size;k++)for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const x=i*scale,y=j*scale,z=k*scale;
    const ix=Math.floor(x),iy=Math.floor(y),iz=Math.floor(z);
    let d=1.55;
    for(let w=iz-1;w<=iz+1;w++)for(let v=iy-1;v<=iy+1;v++){
      const base=(wrap(w)*n+wrap(v))*n;
      for(let u=ix-1;u<=ix+1;u++){
        const p=3*(base+wrap(u));
        const a=x-u-.1-.8*points[p],b=y-v-.1-.8*points[p+1],c=z-w-.1-.8*points[p+2];
        d=Math.min(d,a*a+b*b+c*c);
      }
    }
    volume[at++]+=strength*(1-Math.sqrt(d));
  }
}
const bytes=Uint8Array.from(volume,x=>Math.round(255*Math.min(1,Math.max(0,.54+1.53*(x-.49)))));
writeFileSync(new URL('../public/billows.bin',import.meta.url),bytes);
console.log('Cloud texture',size,'³ R8',bytes.length,'bytes');
