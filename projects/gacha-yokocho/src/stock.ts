// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Products settle into one of a dozen bins. A draw removes the top of the
// visible stack. The shallow rows behind the card stand in for the hopper.
import {mixSeed,clamp} from './layout.ts'
export const radius=.0304
export type Ball={x:number,y:number,z:number}
export function settle(count:number,seed:number){
  const pool:Ball[]=[]
  const c=.00018,limit=radius*2+c
  const inset=(p:Ball)=>{
    p.x=clamp(p.x,-.107,.107);p.z=clamp(p.z,-.122,-.031)
    p.y=clamp(p.y,.33+radius,.579-radius)
  }
  for(let i=0;i<count;i++){
    const n=seed+i*93
    pool.push({x:(i%4-1.5)*.061+.032*(mixSeed(n)-.5),y:.367+Math.floor(i/8)*.061+.015*(mixSeed(n+73)-.5),
      z:Math.floor(i/4)%2?-.041-mixSeed(n+14)*.037:-.11-mixSeed(n+217)*.028})
  }
  for(let step=0;step<400;step++){
    for(const p of pool){
      p.y-=step<86?.00142:step<134?.00025:0
      inset(p)
    }
    for(let i=0;i<count;i++)for(let j=i+1;j<count;j++){
      const a=pool[i],b=pool[j],x=a.x-b.x,y=a.y-b.y,z=a.z-b.z,d2=x*x+y*y+z*z
      if(d2>=limit*limit||!d2)continue
      const t=.502*(limit/Math.sqrt(d2)-1)
      a.x+=x*t;a.y+=y*t;a.z+=z*t
      b.x-=x*t;b.y-=y*t;b.z-=z*t
    }
  }
  pool.forEach(inset)
  return pool.sort((a,b)=>a.y-b.y)
}
