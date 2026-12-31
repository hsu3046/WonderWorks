// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import type {Ground} from './relief.ts';

const span=640;
export interface House {
  x:number; y:number; z:number; width:number; depth:number; height:number; angle:number; seed:number;
}
export class Districts {
  readonly cells=new Map<number,House[]>();

  constructor(ground:Ground,data:Int16Array) {
    if(!data.length || data.length%6) throw Error('Incomplete building footprints');
    for(let k=0;k<data.length;k+=6){
      const x=data[k]/2,z=data[k+1]/2, y=ground.height(x,z);
      const key=Math.floor(x/span)+Math.floor(z/span)*512;
      let cell=this.cells.get(key);
      if(!cell){cell=[];this.cells.set(key,cell)}
      cell.push({x,y,z,width:data[k+2]/20, depth:data[k+3]/20,
        height:data[k+4]/10,angle:data[k+5]/1000,seed:((k*8911)%48907)/48907});
    }
  }
  roof(x:number,z:number){
    const i=Math.floor(x/span)+Math.floor(z/span)*512;
    let h=0;
    for(let j=-512;j<=512;j+=512)for(let k=-1;k<=1;k++){
      const cell=this.cells.get(i+j+k);
      if(!cell)continue;
      for(const a of cell){
        const dx=x-a.x,dz=z-a.z;
        if(Math.max(Math.abs(dx),Math.abs(dz))>a.width+a.depth)continue;
        const u=Math.cos(a.angle),v=Math.sin(a.angle);
        if(Math.abs(u*dx+v*dz)<a.width && Math.abs(u*dz-v*dx)<a.depth)h=Math.max(h,a.y+a.height);
      }
    }
    return h;
  }
}
