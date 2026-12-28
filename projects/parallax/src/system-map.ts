// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {Vector3 as V} from 'three';
import {begin,end} from './solar.ts';
import {type Contact,type Traffic} from './objects.ts';
import {contactPath,orbitalPath} from './chart-orbits.ts';
import {localProjection} from './planet-scale.ts';
import {asset} from './assets.ts';

const cyan='#98fff3',gold='#ffca8a',tau=2*Math.PI;
const shortName=(c:Contact)=>c.vehicle?.toUpperCase()??c.name;
type Mark={x:number,y:number,c:Contact,w?:number};
type Curve={epoch:number,path:V[]};

// Make a small shaded globe once per visited planet from the ship's own
// thumbnail maps. Use a schematic, fixed light so night-side flights stay legible.
function globe(c:Contact){
  const canvas=document.createElement('canvas'),d=192;
  canvas.width=canvas.height=d;
  const ctx=canvas.getContext('2d')!;
  const image=new Image();
  image.onload=()=>{
    const w=image.width,h=image.height;
    ctx.drawImage(image,0,0);
    const tex=ctx.getImageData(0,0,w,h).data;
    const out=ctx.createImageData(d,d);
    for(let y=0;y<d;y++)for(let x=0;x<d;x++){
      const a=(2*x+1)/d-1,b=1-(2*y+1)/d,r2=a*a+b*b;
      if(r2>1)continue;
      const z=Math.sqrt(1-r2);
      const i=Math.floor(w*(1.5+Math.atan2(a,z)/tau+(c.id===399?.12:0)))%w;
      const j=Math.floor(h*(.5-Math.asin(b)/Math.PI));
      const k=4*(j*w+i),l=4*(y*d+x);
      const sun=Math.max(0,.69*z+.42*b-.74*a),edge=(1-z)**3;
      for(let u=0;u<3;u++)out.data[l+u]=tex[k+u]*(.28+sun*.95)+edge*(u===0?41:94)+(u+1)*5;
      out.data[l+3]=255;
    }
    ctx.putImageData(out,0,0);
  };
  image.onerror=()=>console.warn('Chart thumbnail unavailable',c.name);
  image.src=asset(c.body!.key+'-small.webp');
  return canvas;
}

export function systemMap(ctx:CanvasRenderingContext2D,traffic:Traffic){
  const globes=new Map<Contact,HTMLCanvasElement>(),curves=new Map<Contact,Curve>();
  const hardware=traffic.spacecraft.filter(c=>c.vehicle);
  const contacts=new Map<Contact,Contact[]>();
  for(const host of traffic.planets){
    contacts.set(host,host.id===399?[traffic.planets[4]]:traffic.moons.filter(c=>c.natural!.parent===host.id));
  }
  let host:Contact|undefined,choice:Contact|undefined,selected:Contact|undefined;
  let names:Contact[]=[],bodyRadius=0;
  const marks:Mark[]=[],debris:Mark[]=[];
  const trace:{at:V,t:number}[]=[];
  const hide=()=>{host=undefined;choice=selected=undefined};
  function pick(x:number,y:number){
    if(!host)return;
    const nearest=(items:Mark[],max:number)=>{
      let match:Contact|undefined;
      for(const m of items){
        const dist=Math.hypot(Math.max(0,Math.abs(x-m.x)-(m.w??0)*.5),y-m.y);
        if(dist<max){match=m.c;max=dist}
      }
      return match;
    };
    return nearest(marks,10)??(Math.hypot(x,y)<=bodyRadius?host:nearest(debris,3.6));
  }
  function circle(x:number,y:number,r:number,color:string,fill=false,width=1){
    ctx.beginPath();ctx.arc(x,y,r,0,tau);
    if(fill){ctx.fillStyle=color;ctx.fill()}else{ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke()}
  }
  function curve(c:Contact,ms:number){
    const old=curves.get(c);
    const period=(c.natural?.days??27.3)*86400000;
    const lifetime=c.orbit?60000:Math.min(period/10,6*3600000);
    if(old&&Math.abs(old.epoch-ms)<lifetime)return old.path;
    const start=Math.min(end-period,Math.max(begin,ms-period/2));
    const path=c.natural?Array.from({length:150},(_,i)=>traffic.sky.satelliteVector(c.id,start+period*i/150)):
      c.body?orbitalPath(traffic.sky,c.body,ms):contactPath(c,traffic);
    curves.set(c,{epoch:ms,path});return path;
  }
  function display(planet:Contact,target:Contact,tracking:boolean,nearby?:Contact){
    if(planet!==host){
      host=planet;choice=selected=undefined;
      trace.length=0;
    }
    names=[...contacts.get(planet)!];
    if(planet.id===399){
      names.push(...hardware);
      if(nearby&&!names.includes(nearby))names.push(nearby);
      if(target.orbit&&target.kind!=='rock'&&!names.includes(target))names.push(target);
    }
    const active=tracking&&names.includes(target)?target:undefined;
    if(active!==selected){selected=active;if(active)choice=active}
    if(!choice||!names.includes(choice))choice=names[0];
  }

  function draw(planet:Contact,eye:V,forward:V,target:Contact,tracking:boolean,now:number,progress:number){
    const moons=contacts.get(planet)!,earth=planet.id===399;
    const {radius,project,radial,range,extent}=localProjection(planet,traffic.last,eye,moons,progress);
    const small=ctx.canvas.clientWidth<230;
    const ship=project(eye),tip=project(eye.clone().addScaledVector(forward,planet.r*.0003));
    const a=Math.atan2(tip.y-ship.y,tip.x-ship.x);
    bodyRadius=radius;marks.length=debris.length=0;
    let closest:Contact|undefined,min=Infinity;
    if(earth){
      for(const c of traffic.spacecraft){
        const d=c.p.distanceToSquared(eye);
        if(d<min){closest=c;min=d}
        const p=project(c.p);
        if(p.rad>=138)continue;
        ctx.fillStyle=c.kind==='sat'?'#83e4f57c':'#ffb16996';
        ctx.fillRect(p.x-.63,p.y-.63,1.26,1.26);
        debris.push({x:p.x,y:p.y,c});
      }
    }
    display(planet,target,tracking,closest);
    ctx.lineWidth=.7;
    if(earth)for(const km of [7200,26500,42164])circle(0,0,radial(km),'#bde9fe43');
    if(!moons.length)for(const m of [1.5,3,6,12,24,48]){
      if(planet.r*m<extent)circle(0,0,radial(planet.r*m),'#a6e7fc40');
    }
    if(planet.id===6){
      for(const [d,w] of [[1.38,.44],[1.8,.37],[2.155,.29]]){
        circle(0,0,radial(planet.r*d),'#f2ddaf55',false,radial(planet.r*(d+w/2))-radial(planet.r*(d-w/2)));
      }
    }
    // The curves use the same 3D->radial transform as the live positions.
    for(const c of names){
      if(!c.body&&!c.natural&&c!==choice&&c!==selected)continue;
      ctx.beginPath();
      for(const pt of curve(c,traffic.last)){
        const v=project(pt,true);ctx.lineTo(v.x,v.y);
      }
      ctx.closePath();
      ctx.strokeStyle=c===selected?gold+'bf':c===choice?cyan+'9d':'#b1dcee70';
      ctx.lineWidth=c===choice||c===selected?1.1:.8;ctx.stroke();
    }
    // Recent track in planet-relative coordinates, not stale screen pixels.
    const previous=trace.at(-1),rel=eye.clone().sub(planet.p);
    if(!previous||previous.at.distanceTo(rel)>planet.r*.005)trace.push({at:rel,t:now});
    while(trace.length&&(trace.length>96||now-trace[0].t>9500))trace.shift();
    let prev=trace.length?project(trace[0].at,true):undefined;
    for(let i=1;i<trace.length;i++){
      const p=project(trace[i].at,true);
      if(prev&&Math.hypot(p.x-prev.x,p.y-prev.y)<30){
        ctx.strokeStyle=cyan;ctx.lineWidth=1.45;ctx.globalAlpha=.75*i/trace.length;
        ctx.beginPath();ctx.moveTo(prev.x,prev.y);ctx.lineTo(p.x,p.y);ctx.stroke();
      }
      prev=p;
    }
    ctx.globalAlpha=1;
    const linked=tracking&&(selected||target===planet);
    const path=linked?target.p.clone().sub(eye):forward.clone().multiplyScalar(Math.min(range*2.7,extent));
    ctx.beginPath();ctx.moveTo(ship.x,ship.y);
    const point=new V();
    for(let i=1;i<=48;i++){
      const v=project(point.copy(eye).addScaledVector(path,(i/48)**1.55));
      ctx.lineTo(v.x,v.y);if(v.rad<radius||v.rad>139)break;
    }
    ctx.setLineDash([2.8,3.8]);ctx.lineWidth=1.1;ctx.strokeStyle=linked?gold:cyan+'ae';ctx.stroke();ctx.setLineDash([]);

    if(!globes.has(planet))globes.set(planet,globe(planet));
    ctx.shadowColor='#6ecfffb5';ctx.shadowBlur=18;
    circle(0,0,radius,'#1a435e',true);ctx.shadowBlur=0;
    ctx.drawImage(globes.get(planet)!,-radius,-radius,2*radius,2*radius);
    circle(0,0,radius,tracking&&target===planet?gold:'#caefffc9',false,1.1);
    ctx.font=small?'600 13px -apple-system,sans-serif':'600 11px -apple-system,sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.fillStyle='#f7fbff';ctx.shadowColor='#000';ctx.shadowBlur=5;
    ctx.lineJoin='round';ctx.lineWidth=2.5;ctx.strokeStyle='#03101db3';
    ctx.strokeText(planet.name,0,0);ctx.fillText(planet.name,0,0);ctx.shadowBlur=0;
    ctx.save();ctx.translate(ship.x,ship.y);ctx.rotate(a);
    const cone=ctx.createRadialGradient(0,0,1,0,0,58);
    cone.addColorStop(0,'#53fff6a3');cone.addColorStop(1,'#47d5ea00');
    ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,58,-.44,.44);ctx.fillStyle=cone;ctx.fill();ctx.restore();

    const items=names.map(c=>({...project(c.p),c})).filter(m=>m.rad<140);
    const priority=(c:Contact)=>c===selected?4:c===choice?3:c.vehicle?2:c.natural||c.body?1:0;
    items.sort((a,b)=>priority(b.c)-priority(a.c));
    const occupied:Mark[]=[];
    ctx.font=small?'600 13px -apple-system,sans-serif':'500 11px -apple-system,sans-serif';
    for(const {x,y,c} of items){
      const active=c===selected,highlight=c===choice;
      const color=active?gold:highlight?cyan:c.vehicle?'#9cdef6':c.kind==='debris'?'#ffb879':'#dae8f8';
      const r=c.vehicle?2.6:c.body||c.natural?3.4:2;
      const gap=Math.hypot(x-ship.x,y-ship.y);
      marks.push({c,x,y});
      ctx.shadowBlur=6;ctx.shadowColor=color;circle(x,y,r,color,true);ctx.shadowBlur=0;
      if(active||highlight||gap<11)circle(x,y,gap<11?10:6.5,color,false,1.15);
      if(!active&&!highlight&&!c.vehicle&&!c.natural&&!c.body)continue;
      const label=shortName(c).slice(0,13),w=ctx.measureText(label).width;
      const side=x>0?-1:1,sign=y>0?-1:1;
      for(const [dx,dy] of [[side,0],[0,sign],[-side,0],[0,-sign],[side,sign],[side,-sign],[-side,sign],[-side,-sign],[side,sign*1.8],[0,sign*2.2]]){
        const u=x+dx*(w/2+8),v=y+dy*13;
        if(Math.hypot(Math.abs(u)+w/2,Math.abs(v)+4)>141)continue;
        if(Math.hypot(Math.max(0,Math.abs(u)-w/2),v)<radius+5)continue;
        if(Math.abs(u-ship.x)<w/2+11&&Math.abs(v-ship.y)<12)continue;
        if(items.some(m=>m.c!==c&&Math.abs(u-m.x)<w/2+5&&Math.abs(v-m.y)<10))continue;
        if(occupied.some(m=>Math.abs(u-m.x)<(w+m.w!)*.5+4&&Math.abs(v-m.y)<13))continue;
        const labelMark={x:u,y:v,w,c};
        occupied.push(labelMark);marks.push(labelMark);
        ctx.fillStyle='#03101dbf';ctx.beginPath();ctx.roundRect(u-w*.5-2,v-6.4,w+4,13,3);ctx.fill();
        ctx.fillStyle=color;ctx.fillText(label,u,v+.4);break;
      }
    }
    ctx.save();ctx.translate(ship.x,ship.y);ctx.rotate(a);
    ctx.beginPath();ctx.moveTo(10,0);ctx.lineTo(-7,-6.2);ctx.lineTo(-3,0);ctx.lineTo(-7,6.2);ctx.closePath();
    ctx.strokeStyle='#001c26';ctx.lineWidth=2.5;ctx.stroke();ctx.fillStyle=cyan;ctx.fill();ctx.restore();
  }
  return {draw,pick,hide};
}
