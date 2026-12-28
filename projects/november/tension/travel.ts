// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import type {Web} from './vendor/web';

export function walker(group:T.Group) {
  return {group,node:0,path:[] as number[],part:0,speed:0,rest:0,patrolling:false,stalled:0};
}
type Walker=ReturnType<typeof walker>;
const clearance=.285;
const point=new T.Vector3(),end=new T.Vector3(),aim=new T.Vector3();

// Keep the body attached to an edge, including when the wind or a drag moves both endpoints.
function anchor(web:Web,s:Walker,out:T.Vector3) {
  out.fromArray(web.position,s.node*3);
  if(s.part && s.path.length)out.lerp(end.fromArray(web.position,s.path[0]!*3),s.part);
  return out;
}

// Find the nearest reachable perch, leaving the other spider's approach clear.
function route(web:Web,s:Walker,goal:number,occupied:T.Vector3[]) {
  const from=s.part ? s.path[0]! : s.node;
  const came=new Int32Array(web.count).fill(-1);
  came[from]=from;
  const queue=[from];
  let nearest=from,best=Infinity;
  aim.fromArray(web.position,goal*3);
  for(let i=0;i<queue.length;i++){
    const n=queue[i]!;
    const d=point.fromArray(web.position,n*3).distanceToSquared(aim);
    if(d<best){nearest=n;best=d;}
    if(n===goal)break;
    for(const idx of web.around[n]!){
      const edge=web.segments[idx]!;
      const m=edge.a===n ? edge.b : edge.a;
      if(!edge.alive || web.pinned[m] || came[m]!==-1)continue;
      came[m]=n;
      point.fromArray(web.position,m*3);
      if(!occupied.some(p=>p.distanceToSquared(point)<clearance*clearance))queue.push(m);
    }
  }
  const path:number[]=[];
  for(let n=nearest;n!==from;n=came[n]!)path.push(n);
  path.reverse();
  // Retargeting mid-strand can reverse direction, but never cuts across a gap.
  if(s.part){
    if(path[0]===s.node){s.node=from;s.part=1-s.part;}
    else path.unshift(from);
  }
  s.path=path;
}

export function approach(web:Web,spiders:Walker[],goal:number) {
  for(const s of spiders){
    s.patrolling=false;
    s.rest=1.3;
    s.stalled=0;
  }
  const target=new T.Vector3().fromArray(web.position,goal*3);
  const [lead,other]=[...spiders].sort((a,b)=>
    a.group.position.distanceToSquared(target)-b.group.position.distanceToSquared(target));
  if(!lead||!other)return;
  route(web,lead,goal,[other.group.position]);
  const reserved=lead.path.map(n=>new T.Vector3().fromArray(web.position,3*n));
  reserved.push(lead.group.position);
  route(web,other,goal,reserved);
}

// A torn segment can strand a spider even if both its endpoints are still anchored.
export function repair(web:Web,spiders:Walker[]){
  const supported=web.pinned.slice(),queue:number[]=[];
  supported.forEach((pin,i)=>{if(pin)queue.push(i);});
  for(const i of queue){
    for(const idx of web.around[i]!){
      const link=web.segments[idx]!;
      const j=link.a===i ? link.b : link.a;
      if(link.alive&&!supported[j]){supported[j]=1;queue.push(j);}
    }
  }
  for(const s of spiders){
    const next=s.path[0];
    if(next!==undefined&&!web.around[s.node]!.some(i=>{
      const e=web.segments[i]!;
      return e.alive&&(e.a===next||e.b===next);
    })){
      if(s.part>.5 && supported[next])s.node=next;
      s.part=0;s.path=[];
    }
    if(!supported[s.node]){
      const other=spiders.find(o=>o!==s)!;
      let best=Infinity;
      for(const i of queue){
        point.fromArray(web.position,i*3);
        if(point.distanceToSquared(other.group.position)<clearance**2)continue;
        const d=point.distanceToSquared(s.group.position);
        if(d<best){best=d;s.node=i;}
      }
      s.part=0;s.path=[];s.speed=0;
    }
    anchor(web,s,s.group.position);
  }
}

// Choose a nearby junction, reserving the other walker’s current route.
export function patrol(web:Web,s:Walker,other:Walker,dt:number,random:()=>number) {
  if(web.grabbed>=0)return;
  if(s.path.length){
    s.stalled=s.speed<.002 ? s.stalled+dt : 0;
    if(s.stalled<1.4)return;
  } else {
    s.rest-=dt;
    if(s.rest>0)return;
  }
  s.stalled=0;
  s.rest=.45+random()*1.65;
  const occupied=other.path.map(n=>new T.Vector3().fromArray(web.position,n*3));
  occupied.push(other.group.position);
  const angle=random()*Math.PI*2;
  const reach=.32+random()*.48;
  aim.set(Math.cos(angle)*reach,Math.sin(angle)*reach,0).add(s.group.position);
  let goal=s.node,best=Infinity;
  for(const index of web.spiral){
    const edge=web.segments[index]!;
    if(!edge.alive)continue;
    point.fromArray(web.position,edge.a*3);
    const radius=Math.hypot(point.x,point.y);
    if(radius>web.radius*.82 || point.distanceToSquared(s.group.position)<.24**2)continue;
    const d=point.distanceToSquared(aim);
    if(d<best){goal=edge.a;best=d;}
  }
  s.patrolling=true;
  route(web,s,goal,occupied);
}

// Aim along several short strands rather than chasing every vibrating junction.
export function advance(web:Web,s:Walker,other:Walker,dt:number) {
  const pos=anchor(web,s,s.group.position);
  if(!s.path.length){s.speed=0;return 0;}
  for(const n of s.path){
    aim.fromArray(web.position,3*n).sub(pos);
    if(aim.x*aim.x+aim.y*aim.y>.09**2)break;
  }
  let turn=0;
  if(aim.x*aim.x+aim.y*aim.y>.012**2){
    const error=Math.atan2(-aim.x,aim.y)-s.group.rotation.z;
    turn=Math.atan2(Math.sin(error),Math.cos(error));
    const rate=T.MathUtils.clamp(turn*7,-3.6,3.6);
    s.group.rotation.z+=rate*dt;
  }
  const pace=(s.patrolling ? .19 : .36)*(1-T.MathUtils.smoothstep(Math.abs(turn),.32,1.95));
  s.speed=T.MathUtils.damp(s.speed,pace,10,dt);
  let remaining=s.speed*dt,travel=0;
  while(remaining>0 && s.path.length){
    const next=s.path[0]!;
    end.fromArray(web.position,3*next);
    const distance=pos.distanceTo(end);
    const step=Math.min(distance,remaining);
    const fraction=distance>0 ? step/distance : 1;
    point.copy(pos).lerp(end,fraction);
    const otherPos=other.group.position;
    const gap=otherPos.distanceToSquared(point);
    if(gap<.265**2 && gap<otherPos.distanceToSquared(pos)){s.speed=0;break;}
    pos.copy(point);travel+=step;remaining-=step;
    if(step<distance){s.part+=(1-s.part)*fraction;break;}
    s.node=s.path.shift()!;s.part=0;
  }
  return travel;
}
