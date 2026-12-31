// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {FIELDS, LOCAL, LOCAL_NORTH, REGIONAL, type Ground} from './relief.ts';

type Span = readonly [number,number];
const full:Span=[460,4450];

// Find a conservative vertical range for each quadtree square once,
// including the texels outside it used for bilinear interpolation. The
// GPU only mixes these heights, and may lower a lake bed by up to 5.5 m.
export function bounds(ground:Ground){
  const cache=new Map<number,Span>();
  return (x:number,z:number,size:number):Span=>{
    if(size>320||x< -24900||z< -24900||x+size>24900||z+size>24900)return full;
    if(size<40){
      size=40;x=Math.floor(x/40)*40;z=Math.floor(z/40)*40;
    }
    // Each coordinate has fewer than 2048 cells. Multiples of 40 are
    // exact, so a cell and its parent never share a key.
    const key=(x+z*2048+size*4194304)/40;
    const known=cache.get(key);
    if(known)return known;
    let lo=65535,hi=0;
    function include(samples:Uint16Array,step:number,n:number,left:number,top:number,stride=n,offset=0){
      if(x+size<left||z+size<top||x>left+n*step||z>top+n*step)return;
      const x0=Math.max(0,Math.floor((x-left)/step)-1);
      const z0=Math.max(0,Math.floor((z-top)/step)-1);
      const x1=Math.min(n-1,Math.ceil((x+size-left)/step));
      const z1=Math.min(n-1,Math.ceil((z+size-top)/step));
      for(let j=z0;j<=z1;j++){
        const row=offset+j*stride;
        for(let i=row+x0;i<=row+x1;i++){
          const v=samples[i];if(v<lo)lo=v;if(v>hi)hi=v;
        }
      }
    }
    include(ground.regional,40,REGIONAL,-25000,-25000);
    include(ground.local,10,LOCAL,-10000,-10000-LOCAL_NORTH);
    for(let i=0;i<FIELDS.length;i++){
      const [cx,cz]=FIELDS[i];
      include(ground.patches,2,1000,cx-1000,cz-1000,2000,(i&1)*1000+(i>>1)*2000000);
    }
    const result:Span=[lo*.25-9,hi*.25+3];
    if(cache.size>=32768)cache.clear();
    cache.set(key,result);
    return result;
  };
}
