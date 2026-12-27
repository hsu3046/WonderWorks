// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import R from '@dimforge/rapier3d-compat';
import { Machine, angle, home, DT } from '../src/machine.ts';
await R.init();
export function play(m,x,z,trace=false) {
  const before=m.wins.length;
  for(const [axis,keep] of [['right',()=>m.x<x],['back',()=>m.z>z]]) {
    if(!m.press(axis))throw Error('Start '+axis+' during '+m.phase);
    while(m.held&&keep())m.step();
    m.release();
  }
  // A stationary toy on the third layer can sit higher than a lifted one.
  // Track height above the deck and displacement from each start separately.
  const start=m.dolls.map(d=>d.body.translation().y);
  let phase='', y=1, v=0, high=0,rise=0;
  for(let t=0;!m.ready&&m.phase!=='empty'&&t<1500;t++){
    m.step();
    y=Math.min(y,m.y);
    for(const [i,d] of m.dolls.entries()){
      if(!d.active)continue;
      const height=d.body.translation().y;
      high=Math.max(high,height);
      rise=Math.max(rise,height-start[i]);
      v=Math.max(v,d.body.linvel().y);
    }
    if (trace&&(phase!==m.phase||t%24===0)){
      const p=m.dolls.filter(d=>d.active).map(d=>d.body.translation());
      console.log((t*DT).toFixed(2),m.phase,m.y.toFixed(3),m.command.toFixed(2),...m.fingers.map(f=>angle(f).toFixed(2)),m.lastContact.toFixed(2),p.filter(p=>Math.hypot(p.x-m.x,p.z-m.z)<.1).map(p=>[p.x,p.y,p.z].map(x=>x.toFixed(3)).join(' ')));
      phase=m.phase;
    }
  }
  return [m.wins.slice(before).map(w=>w.kind).join(' ')||'-',...[x,z,y,high,v,rise].map(a=>+a.toFixed(3))];
}
if (import.meta.main){
  const [e='mix',target='0',sx,sz]=process.argv.slice(2);
  const start=performance.now();
  const m=new Machine(e);
  console.log('ready',Math.round(performance.now()-start),'ms',home);
  const positions=m.dolls.map(d=>d.body.collider(0).translation());
  console.table(positions.map((p,i)=>({kind:m.dolls[i].kind,x:+p.x.toFixed(3),y:+p.y.toFixed(3),z:+p.z.toFixed(3),g:Math.round(m.dolls[i].mass*1000)})));
  if(target==='all'){
    m.dispose();
    for (const [i,p] of positions.entries()){
      const g=new Machine(e);
      console.log(i,...play(g,p.x,p.z));g.dispose();
    }
  }else{
    const p=positions[+target];
    console.log(play(m,sx?+sx:p.x,sz?+sz:p.z,true));m.dispose();
  }
  console.log('elapsed',Math.round(performance.now()-start),'ms');
}
