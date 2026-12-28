// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {BufferGeometry,BufferAttribute,Vector4} from 'three';

// The vertices on each level are tied to longitudes and latitudes on the
// planet. A change of course must not rebuild the ridgeline below the pilot.
export const levels=13;
export const cells=(compact:boolean)=>compact?68:104;
export const pitch=(compact:boolean)=>360/(compact?3145728:4194304);

export function terrainGrid(compact:boolean){
  const n=cells(compact),row=2*n+1,area=row*row;
  const positions=new Float32Array(area*3*levels);
  const indices=new Uint32Array((4+3*(levels-1))*n*n*6);
  let k=0;
  for(let level=0;level<levels;level++){
    for(let y=-n;y<=n;y++)for(let x=-n;x<=n;x++){
      const a=level*area+(y+n)*row+x+n,b=a+row;
      positions[a*3]=x;
      positions[a*3+1]=y;
      positions[a*3+2]=level;
      if(x===n||y===n)continue;
      if(level&&x>=-n/2&&x<n/2&&y>=-n/2&&y<n/2)continue;
      indices[k++]=a;indices[k++]=a+1;indices[k++]=b;
      indices[k++]=a+1;indices[k++]=b+1;indices[k++]=b;
    }
  }
  const g=new BufferGeometry();
  g.setAttribute('position',new BufferAttribute(positions,3));
  g.setIndex(new BufferAttribute(indices,1));
  return g;
}

export function gridOrigins(){
  return Array.from({length:levels},()=>new Vector4());
}
export function placeGrid(shifts:Vector4[],spacing:number,lon:number,lat:number){
  // Split off the integer part in double precision. floor(floor(x)/2)
  // equals floor(x/2) even west of Greenwich or south of the equator.
  let x=lon/spacing,y=lat/spacing;
  for(const shift of shifts){
    const a=Math.floor(x),b=Math.floor(y);
    shift.set(a-x,b-y,a&1,b&1);
    x*=.5;y*=.5;
  }
}
