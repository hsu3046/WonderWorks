// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {Vector3 as V,type PerspectiveCamera} from 'three';
import {AU,type Contact,type Traffic} from './objects';
import {chartRadius,solarPoint} from './planet-nav';
import {orbitalPath,contactPath} from './chart-orbits';
import {PlanetScale,parentOf} from './planet-scale';
import {systemMap} from './system-map';

const tau=Math.PI*2, cyan='#94f6f3',amber='#ffc281';
export const planetColors=['#ffd385','#d9c6a0','#fbd39b','#63caff','#c9cdd6','#ff8964','#ebbe8e','#ffe4ae','#98e5e8','#83adff'];
type Spot={x:number,y:number,c:Contact};
const scales=['태양권','지구권','근거리'];
export function radar(node:HTMLCanvasElement,traffic:Traffic,select:(c:Contact)=>void){
  const ctx=node.getContext('2d')!,selector=document.getElementById('scales')!;
  const scope=new PlanetScale(traffic),local=systemMap(ctx,traffic);
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let changed=-Infinity,presented=-1,reference:Contact|undefined;
  let last=-Infinity,pathEpoch=-Infinity,subject:Contact|undefined;
  const spots:Spot[]=[];
  const size=320,R=chartRadius;
  node.width=node.height=size*2;
  const circle=(x:number,y:number,r:number,color:string,fill=false,width=1)=>{
    ctx.beginPath();ctx.arc(x,y,r,0,tau);
    if(fill){ctx.fillStyle=color;ctx.fill()}else{ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke()}
  };
  const line=(x:number,y:number,u:number,v:number,color:string,width=1)=>{
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
  };
  function sync(){
    const planet=scope.region??scope.center;
    selector.children[1].textContent=(scope.zoom===1?scope.center:planet).name+'권';
    Array.from(selector.children).forEach((el,i)=>el.setAttribute('aria-pressed',String(scope.zoom===i)));
    last=-Infinity;
  }
  function mode(n:number){scope.view(n);sync()}
  for(const [i,label] of scales.entries()){
    const b=document.createElement('button');b.textContent=label;b.onclick=()=>mode(i);selector.append(b);
  }
  mode(0);
  node.onwheel=e=>{e.preventDefault();e.stopPropagation();mode(scope.zoom+(e.deltaY>0?-1:1))};
  node.onclick=e=>{
    const rect=node.getBoundingClientRect();
    const x=(e.clientX-rect.left)*size/rect.width-size/2,y=(e.clientY-rect.top)*size/rect.height-size/2;
    if(scope.zoom===1){
      const item=local.pick(x,y);
      if(item)select(item);
      return;
    }
    const dist=(s:Spot)=>Math.hypot(s.x-x,s.y-y);
    // A planet remains clickable through the ship and the small-body cloud.
    const score=(s:Spot)=>dist(s)-(s.c.body?10:s.c===traffic.cluster?5:0);
    const hit=spots.filter(s=>dist(s)<14).sort((a,b)=>score(a)-score(b))[0];
    if(hit)select(hit.c);else mode(scope.zoom+1);
  };
  const paths=new Map<Contact,V[]>();
  let selectedOrbit:V[]=[],selectedEpoch=-Infinity;
  const trail:{at:V,ms:number}[]=[];
  let previousZoom=0,previousEpoch=0;

  function draw(eye:V,camera:PerspectiveCamera,target:Contact,now:number,tracking:boolean,guide?:Contact){
    scope.update(eye);
    const {zoom,center}=scope;
    if(presented!==zoom||reference!==center){
      if(presented>=0&&!reduced.matches)changed=now;
      if(zoom!==1)local.hide();
      sync();trail.length=0;presented=zoom;reference=center;
      node.setAttribute('aria-label',(zoom===1?center.name+' 중심 지도':scales[zoom]+' 지도')+' · 물체를 눌러 목표 선택');
    }
    if(now-last<32)return;
    last=now;
    ctx.setTransform(2,0,0,2,size,size);ctx.clearRect(-160,-160,320,320);spots.length=0;
    const field=eye.distanceToSquared(traffic.cluster.p)<150;
    const range=field?16:1;
    const ref=zoom===0?traffic.planets[0].p:eye;
    const forward=camera.getWorldDirection(new V());
    const right=new V(1,0,0).applyQuaternion(camera.quaternion);
    const project=(p:V)=>{
      if(zoom===0)return solarPoint(p,ref);
      const px=p.x-ref.x,py=p.y-ref.y,pz=p.z-ref.z;
      const x=right.x*px+right.y*py+right.z*pz;
      const y=-(forward.x*px+forward.y*py+forward.z*pz);
      const d=Math.hypot(x,y);
      const rad=R*Math.asinh(d/(range*.03))/Math.asinh(.35/.03);
      return {x:x*rad/(d||1),y:y*rad/(d||1),rad};
    };
    const bg=ctx.createRadialGradient(0,0,12,0,0,151);
    bg.addColorStop(0,'#0a2030ce');bg.addColorStop(.82,'#05131ebe');bg.addColorStop(1,'#081922e8');
    ctx.fillStyle=bg;ctx.beginPath();ctx.arc(0,0,151,0,tau);ctx.fill();
    circle(0,0,151,'#a2edff63');circle(0,0,R,'#a2eaff38');
    for(let i=0;i<120;i++){
      const a=tau*i/120,dx=Math.cos(a),dy=Math.sin(a);
      const r=i%10===0?140:i%5===0?143:146;
      line(dx*r,dy*r,dx*149,dy*149,i%10===0?'#ccf6ffca':'#a3daeb69',i%10===0?1.5:.8);
    }
    for(let i=0;i<4;i++){
      ctx.beginPath();ctx.arc(0,0,155,i*Math.PI/2-.18,i*Math.PI/2+.18);ctx.lineWidth=1.5;ctx.strokeStyle='#b2f4ffab';ctx.stroke();
    }
    ctx.save();ctx.beginPath();ctx.arc(0,0,R,0,tau);ctx.clip();
    line(-R,0,R,0,'#91deff2b');line(0,-R,0,R,'#91deff2b');
    if(zoom===1){
      const progress=1-.46*Math.max(0,1-(now-changed)/550)**3;
      local.draw(center,eye,forward,target,tracking,now,progress);
      ctx.restore();
      return;
    }
    if(Math.abs(traffic.last-pathEpoch)>21600000){
      pathEpoch=traffic.last;
      for(const world of traffic.planets.slice(1))paths.set(world,orbitalPath(traffic.sky,world.body!,pathEpoch));
    }
    const trace=(points:V[],color:string)=>{
      const relative=new V();
      ctx.beginPath();
      for(const pt of points){
        const p=project(relative.copy(pt).add(ref));
        ctx.lineTo(p.x,p.y);
      }
      ctx.closePath();ctx.strokeStyle=color;ctx.lineWidth=.85;ctx.stroke();
    };
    if(zoom===0){
      for(const [world,points] of paths){
        if(world.id!==301)trace(points,world===target?amber+'a0':'#aadeff48');
      }
    }else for(const d of [.025,.05,.1,.2])circle(0,0,R*Math.asinh(d/.03)/Math.asinh(.35/.03),'#aadeff48');
    if(subject!==target||Math.abs(selectedEpoch-traffic.last)>60000){
      subject=target;selectedOrbit=contactPath(target,traffic);selectedEpoch=traffic.last;
    }
    if(selectedOrbit.length&&zoom===0&&target.kind==='rock'){
      trace(selectedOrbit,amber+'94');
    }
    const dots=zoom===0?traffic.rocks:field?traffic.fragments:[...traffic.nearby,...traffic.passage.visible.filter(c=>c.opacity>.48)];
    for(let i=0;i<dots.length;i+=zoom===0?3:1){
      const c=dots[i],p=project(c.p);
      if(p.rad>R)continue;
      ctx.fillStyle=c.kind==='sat'?'#93e7ff75':c.kind==='rock'?'#e9dbba55':'#ffac6888';
      const w=zoom===2?2.7:1;
      ctx.fillRect(p.x-w/2,p.y-w/2,w,w);
      spots.push({...p,c});
    }
    const named=zoom===0?traffic.planets.filter(c=>c.id!==301):field?[traffic.cluster]:traffic.nearby.slice(0,4);
    if(zoom===0)named.push(traffic.cluster);
    if((zoom===2||!target.flyby&&target.id!==301)&&!named.includes(target)&&project(target.p).rad<R && !(zoom===0&&target.kind!=='rock'&&!target.body))named.push(target);
    const ship=project(eye);
    // The map is nonlinear. The heading is the local tangent of a projected ray.
    const lead=project(eye.clone().addScaledVector(forward,zoom===0?15000:.0001));
    const a=zoom===2?-Math.PI/2:Math.atan2(lead.y-ship.y,lead.x-ship.x);
    const sx=ship.x*Math.min(1,R/(ship.rad||1)),sy=ship.y*Math.min(1,R/(ship.rad||1));
    if(previousZoom!==zoom||previousEpoch!==traffic.epoch){
      trail.length=0;previousZoom=zoom;previousEpoch=traffic.epoch;
    }
    if(zoom<2){
      const prev=trail.at(-1);
      if(!prev||Math.hypot(ship.x-prev.at.x,ship.y-prev.at.y)>1.1){
        trail.push({at:new V(ship.x,ship.y),ms:now});
      }
      while(trail.length>120||trail.length&&now-trail[0].ms>14000)trail.shift();
      for(let i=1;i<trail.length;i++){
        const u=trail[i-1].at,v=trail[i].at;
        ctx.globalAlpha=.7*i/trail.length;
        if(u.distanceTo(v)<20)line(u.x,u.y,v.x,v.y,cyan,1.65);
      }
      ctx.globalAlpha=1;
    }
    const goal=project(target.p);
    ctx.setLineDash([3,4]);
    if(zoom===2)line(sx,sy,goal.x,goal.y,amber+'94');
    else if(zoom===0&&!tracking){
      // Forecast a straight flight in world space. The orbit map compresses
      // radii, so the actual forward path generally curves across the chart.
      const span=Math.max(AU*.95,eye.distanceTo(ref)*.85);
      const point=new V();ctx.beginPath();ctx.moveTo(sx,sy);
      for(let j=1;j<=44;j++){
        const p=project(point.copy(eye).addScaledVector(forward,j/44*span));
        ctx.lineTo(p.x,p.y);
      }
      ctx.lineWidth=1;ctx.strokeStyle=cyan+'b8';ctx.stroke();
    }else{
      const waypoint=new V();
      ctx.beginPath();ctx.moveTo(sx,sy);
      for(let j=1;j<=48;j++){
        const p=project(waypoint.lerpVectors(eye,target.p,j/48));
        ctx.lineTo(p.x,p.y);
      }
      ctx.lineWidth=1;ctx.strokeStyle=amber+'bb';ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.save();ctx.translate(sx,sy);ctx.rotate(a);
    const cone=ctx.createRadialGradient(0,0,0,0,0,83);
    cone.addColorStop(0,'#5ff9ee88');cone.addColorStop(1,'#45e7f500');
    ctx.fillStyle=cone;ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,83,-.48,.48);ctx.fill();ctx.restore();

    const occupied:{x:number,y:number,w:number}[]=[];
    ctx.font='500 11px -apple-system, sans-serif';ctx.textBaseline='middle';
    const priority=zoom===0&&(guide??(tracking?traffic.planets.find(c=>c.id===parentOf(target)):undefined));
    if(priority&&named.includes(priority)){
      named.splice(named.indexOf(priority),1);named.unshift(priority);
    }
    const centres=zoom===0?named.map(c=>({...project(c.p),c})):[];
    for(const c of named){
      const where=project(c.p);if(where.rad>R)continue;
      let {x,y}=where;
      const idx=traffic.planets.indexOf(c);
      const color=idx>=0?planetColors[idx]:amber;
      const r=idx===0?6:idx===6||idx===7?4.4:3.2;
      const offset=zoom===0&&!!c.body&&Math.hypot(x-sx,y-sy)<12.5;
      if(offset){
        // Keep a halo at the real projection. Move only the symbol and its
        // label to the end of a leader, clear of the ship silhouette.
        // Put the callout in free space, especially around the inner planets.
        const others=centres.filter(b=>b.c!==c);
        let u=x,v=y,best=-Infinity;
        for(const side of [1,-1])for(const rise of [-1,1,0]){
          const a=x+side*16,b=y+rise*17;
          const d=Math.min(140-Math.hypot(a,b),Math.hypot(a-sx,b-sy),
            ...others.map(p=>Math.hypot(a-p.x,b-p.y)));
          if(d>best){best=d;u=a;v=b}
        }
        circle(x,y,9.5,color,false,1.35);
        line(x,y,u,v,color+'de',1.25);
        spots.unshift({x,y,c},{x:sx,y:sy,c});
        x=u;y=v;
      }
      ctx.shadowColor=color;ctx.shadowBlur=idx===0?20:6;
      circle(x,y,r,color,true);ctx.shadowBlur=0;
      if(idx===7){ctx.beginPath();ctx.ellipse(x,y,8,2.4,-.3,0,tau);ctx.strokeStyle=color;ctx.stroke()}
      if(c===traffic.cluster)circle(x,y,6,amber);
      if(c===target||c===priority)circle(x,y,8,amber);
      const name=c.vehicle?c.vehicle.toUpperCase():c===traffic.cluster?'파편군':c.name.length>12?c.name.slice(0,9)+'…':c.name;
      const w=ctx.measureText(name).width;
      for(const [dx,dy] of [[8,0],[-w-8,0],[-w/2,13],[-w/2,-13],[8,-10],[-w-8,12],[-w-8,-12],[8,12]]){
        const l=x+dx,t=y+dy;
        if(Math.hypot(Math.max(Math.abs(l),Math.abs(l+w)),t)>140)continue;
        if(occupied.some(v=>Math.abs(t-v.y)<12&&l<v.x+v.w+3&&l+w>v.x-3))continue;
        if(centres.some(v=>v.c!==c&&Math.abs(t-v.y)<9&&v.x>l-6&&v.x<l+w+6))continue;
        if(Math.abs(t-sy)<10&&sx>l-10&&sx<l+w+10)continue;
        ctx.fillStyle=c===target||c===priority?amber:'#d4e8f3';
        ctx.shadowBlur=5;ctx.shadowColor='#02060a';ctx.fillText(name,l,t);ctx.shadowBlur=0;
        occupied.push({x:l,y:t,w});spots.unshift({c,x:l+w/2,y:t});break;
      }
      spots.unshift({x,y,c});
    }
    ctx.restore();
    ctx.save();ctx.translate(sx,sy);ctx.rotate(a);
    ctx.beginPath();ctx.moveTo(10,0);ctx.lineTo(-6,-6);ctx.lineTo(-3,0);ctx.lineTo(-6,6);ctx.closePath();
    ctx.strokeStyle='#02151e';ctx.lineWidth=2.2;ctx.stroke();ctx.fillStyle=cyan;ctx.fill();ctx.restore();
  }
  return {
    draw,get solar(){return scope.zoom===0},next:()=>mode(scope.zoom+1),
    focus:(c:Contact)=>{scope.focus(c);sync()},
    training:(eye:V)=>{scope.update(eye);mode(2)},
    reset:()=>{scope.reset();presented=-1;local.hide();sync()}
  };
}
