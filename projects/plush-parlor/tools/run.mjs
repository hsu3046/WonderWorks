// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// A press lasts a whole number of 60 Hz picture intervals. Each interval has two physics steps.
export function attempt(m,right,back) {
  const start=m.time,before=m.wins.length;
  const bottom={y:m.y},peaks=m.dolls.map(d=>d.body.translation().y);
  const lifts=peaks.map(()=>0);let max=0,roll=null;
  for(const [axis,count] of [['right',right],['back',back]]) {
    if(!m.press(axis))throw Error('Could not press '+axis+' in phase '+m.phase);
    for(let i=0;i<count*2;i++)m.step();
    m.release();
  }
  const x=m.x,z=m.z;
  let ticks=0;
  const changes=[];
  while(!m.ready&&m.phase!=='empty'&&ticks<1600){
    m.step();ticks++;
    if(bottom.y>m.y)bottom.y=m.y;
    m.dolls.forEach((d,i)=>{
      if(!d.active)return;
      const p=d.body.translation();
      if(p.y>peaks[i])lifts[i]=Math.max(lifts[i],p.y-peaks[i]);
      if(lifts[i]>max){max=lifts[i];roll=d.kind;}
    });
    if(m.phase!==changes.at(-1)?.p)changes.push({p:m.phase,t:+(m.time-start).toFixed(3)});
  }
  return {right,back,x:+x.toFixed(3),z:+z.toFixed(3),y:+bottom.y.toFixed(3),duration:+(m.time-start).toFixed(3),
    roll,lift:+max.toFixed(3),wins:m.wins.slice(before).map(w=>w.kind),changes};
}
if(import.meta.main){
  const {Machine}=await import('../src/machine.ts');
  const {default:R}=await import('@dimforge/rapier3d-compat');
  await R.init();
  const [mode='mix',...attempts]=process.argv.slice(2);
  const m=new Machine(mode);
  for(const a of attempts){
    const [x,z]=a.split(',').map(Number);
    const result=attempt(m,x,z);
    console.log(JSON.stringify(result));for(let j=0;j<28;j++)m.step();
  }
  m.dispose();
}
