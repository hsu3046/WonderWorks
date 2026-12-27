// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import R from '@dimforge/rapier3d-compat';
import {Machine,DT} from '../src/machine.ts';
import {Stuffing} from '../src/stuffing.ts';
import {hold} from './plan.mjs';
await R.init();
const [right=hold[0]/60,back=hold[1]/60,focus='0']=process.argv.slice(2);
const m=new Machine();
const d=m.dolls[+focus];
const fill=new Stuffing();
function measure(){
  const offsets=fill.image,stats=[];
  let top=0;
  for(let j=0;j<offsets.length;j+=4){
    const delta=Array.from(offsets.slice(j,j+3)).map(x=>(x-128)*.25);
    const len=Math.hypot(...delta);
    if(len>.062){
      const k=j/4;
      const v=[k%9,Math.floor(k/9)%12,Math.floor(k/108)].map(x=>(x-4)*24);
      stats.push({len,delta,v});
      top=Math.max(len,top);
    }
  }
  stats.sort((a,b)=>b.len-a.len);
  const max=stats[0];
  console.log(m.time.toFixed(2),m.phase,d.body.translation().y.toFixed(3),top.toFixed(2),max&&max.v.join(','),max&&max.delta.join(','),stats.length,Math.round(m.lastContact*100)/100);
}
fill.fit(d,m,0);measure();
const advance=t=>{for(let j=0;j<Math.round(t/DT);j++){m.step();if(j%2&&d.active)fill.fit(d,m,DT*2);if(j%15===1&&d.active)measure();}};
m.press('right');advance(+right);m.release();m.press('back');advance(+back);m.release();
for(let i=0;!m.ready&&m.phase!=='empty'&&i<60;i++)advance(.25);
console.log(m.x,m.z,m.wins);
fill.texture.dispose();
m.dispose();
