// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {Vector3 as V} from 'three';
import {altitudeKm,distance} from './objects.ts';
import {surfaceAt,cloudTop} from './terrain.ts';
import {ballisticCoefficient} from './entry.ts';
import type {Pilot} from './pilot.ts';

export function altimeter(pilot:Pilot){
  const get=(id:string)=>document.getElementById(id)!;
  const gauge=get('terrainGauge'),canvas=get('profile') as HTMLCanvasElement;
  const ctx=canvas.getContext('2d')!,levels=new Float32Array(72);
  const fill=ctx.createLinearGradient(0,0,0,96);
  fill.addColorStop(0,'#64e1c9a6');fill.addColorStop(1,'#6ae0e02a');
  let last=-Infinity,following:boolean|undefined;
  let span=1,minimum=0,maximum=1,body=0;
  return (now:number,free:boolean)=>{
    const {here:s,hold,target}=pilot.low;
    const entry=pilot.entry;
    gauge.hidden=!free||!s||s.clearance>=80&&!hold&&!entry.incoming;
    if(!s||gauge.hidden){last=-Infinity;return}
    const cloud=cloudTop(s.b);
    if(following!==hold){
      following=hold;
      for(const [id,text,key] of [['lower',hold?'목표 높이 낮추기':'기체 하강','Q'],['raise',hold?'목표 높이 높이기':'기체 상승','E']]){
        const button=get(id);
        button.title=text+' ('+key+')';
        button.setAttribute('aria-label',button.title);
      }
    }
    get('datum').textContent=s.c.name+(cloud?' · 구름 위':' · 지상고');
    get('agl').textContent=altitudeKm(Math.max(0,s.clearance));
    get('desired').textContent=hold?'목표 '+(target<1?Math.round(target*1000)+' m':distance(target)):'상하 이동';
    // Replace the profile in place, and give it back well before the flare.
    const approaching=pilot.low.gliding&&s.height>125&&s.height<=160&&pilot.speed>.01;
    const hot=(entry.incoming||approaching||entry.heat>.005)&&s.clearance>8;
    if(!hot)get('entryHeat').style.transform='scaleX(0)';
    get('entryReadout').hidden=!hot;
    canvas.hidden=get('upcoming').hidden=hot;
    if(hot){
      get('entryAngle').textContent=entry.angle.toFixed(1)+'°';
      get('entryClock').textContent=pilot.scale.toFixed(1)+'×';
      get('entryLoad').textContent=entry.pressure.toFixed(2)+' kPa';
      const hull=pilot.hull;
      get('dragValue').textContent=(entry.pressure*1000/ballisticCoefficient).toFixed(1)+' m/s²';
      get('shieldValue').textContent=Math.ceil(hull.shield)+'%';
      get('skinTemp').textContent=Math.round(hull.temperature)+' °C';
      get('entryReadout').classList.toggle('overheat',hull.flux>.71||hull.shield<20);
      get('entryHeat').style.transform='scaleX('+entry.heat.toFixed(3)+')';
      last=-Infinity;gauge.classList.remove('crest');
      return;
    }
    // A moving chart window used to jump with each change of speed or
    // visible summit. Smooth only the axes. Heights and warnings stay live.
    const dt=now-last;
    const hard=dt>300||body!==s.b.id;
    const blend=hard?1:1-Math.exp(-dt/255);
    last=now;body=s.b.id;
    const inv=s.q.clone().invert(),pos=new V();
    const dir=pilot.velocity.clone().projectOnPlane(s.up);
    if(dir.lengthSq()<.00001)dir.set(0,0,-1).applyQuaternion(pilot.rot).projectOnPlane(s.up);
    dir.normalize().applyQuaternion(inv);
    const look=Math.min(50,Math.max(.7,pilot.speed*12,s.clearance*3));
    span+=(look-span)*blend;
    let lo=s.height,hi=s.height;
    for(let i=0;i<levels.length;i++){
      pos.copy(s.local).addScaledVector(dir,span*i/(levels.length-1));
      const h=surfaceAt(pilot.traffic.terrain,s.b,pos).elevation;
      levels[i]=h;lo=Math.min(lo,h);hi=Math.max(hi,h);
    }
    minimum=Math.min(lo,minimum+(lo-minimum)*blend);
    maximum=Math.max(hi,maximum+(hi-maximum)*blend);
    const y=(h:number)=>76-56*(h-minimum)/Math.max(.09,maximum-minimum);
    const self=y(s.height);
    ctx.clearRect(0,0,376,96);
    ctx.lineWidth=1.5;ctx.strokeStyle='#74dacf';ctx.fillStyle=fill;
    ctx.beginPath();
    for(let i=0;i<levels.length;i++)ctx.lineTo(14+359*i/(levels.length-1),y(levels[i]));
    ctx.stroke();ctx.lineTo(373,96);ctx.lineTo(14,96);ctx.fill();
    ctx.strokeStyle='#d6faff90';ctx.setLineDash([6,7]);
    ctx.beginPath();ctx.moveTo(14,self);ctx.lineTo(375,self);ctx.stroke();ctx.setLineDash([]);
    ctx.fillStyle='#eaffff';ctx.beginPath();ctx.moveTo(8,self-7);ctx.lineTo(29,self);
    ctx.lineTo(8,self+7);ctx.lineTo(12,self);ctx.fill();
    if(hi>s.height){
      ctx.strokeStyle='#ffbe78';ctx.lineWidth=3;ctx.beginPath();
      for(let i=0;i<levels.length;i++){
        const x=14+359*i/(levels.length-1);
        if(levels[i]>s.height)ctx.lineTo(x,y(levels[i]));else ctx.moveTo(x,y(levels[i]));
      }
      ctx.stroke();
    }
    const high=hi-s.height;
    get('upcoming').textContent='전방 '+distance(span)+(high>.001?'  ·  '+Math.round(high*1000)+' m 높음':'');
    gauge.classList.toggle('crest',high>.001);
  };
}
