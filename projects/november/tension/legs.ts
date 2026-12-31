// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { material, oval, point, rod } from '../shared/studio';
import type { spiderBody } from './spider';
import type { Web } from './vendor/web';

type Contact={edge:number;part:number};
const a=point(0,0,0),ab=a.clone(),offset=a.clone();
function nearestSilk(web:Web,target:T.Vector3,body:T.Vector3,contact:Contact,reachLimit:number){
  let best=Infinity;
  contact.edge=-1;
  for(let i=0;i<web.segments.length;i++){
    const e=web.segments[i]!;
    if(!e.alive)continue;
    a.fromArray(web.position,e.a*3);
    ab.fromArray(web.position,e.b*3).sub(a);
    offset.subVectors(target,a);
    const part=T.MathUtils.clamp(offset.dot(ab)/Math.max(ab.lengthSq(),1e-10),0,1);
    const d=offset.addScaledVector(ab,-part).lengthSq();
    if(d>=best || a.addScaledVector(ab,part).distanceToSquared(body)>reachLimit**2)continue;
    best=d;contact.edge=i;contact.part=part;
  }
}

const up=point(0,1,0),axis=point(0,0,0);
function poseLink(mesh:T.Mesh,start:T.Vector3,finish:T.Vector3){
  axis.subVectors(finish,start);
  mesh.position.copy(start).lerp(finish,.5);
  mesh.scale.y=axis.length();
  mesh.quaternion.setFromUnitVectors(up,axis.normalize());
}

export function createLegs(group:T.Group,{ chitin, coat }:ReturnType<typeof spiderBody>,amber:boolean){
  const scale=group.scale.x, reachLimit=.2*scale;
  const joint=material(amber?'#65391f':'#352d29',.66);
  const origin=point(0,0,0);
  function segment(base: number, end: number, from = origin, to = up) {
    const link = rod(group, chitin, from, to, base, end);
    coat.leg(link, base, end, from.distanceTo(to));
    return link;
  }
  const legs=Array.from({length:8},(_,i)=>{
    const side=i<4?-1:1,j=i%4;
    const y=.027-j*.008,reach=[.125,.062,-.038,-.123][j]!;
    const hip=point(side*.012,y,.019);
    const base=point(side*.029,y+reach*.13,.031);
    segment(.0046,.004,hip,base);
    return {
      base,rest:point(side*(j===1||j===2?.128:.105),y+reach,0),
      thigh:segment(.004,.0033),
      shin:segment(.0032,.002),
      toe:segment(.002,.0008),
      knee:oval(group,joint,0,0,0,.0036,.0039,.0036),
      ankle:oval(group,joint,0,0,0,.0027,.003,.0027),
      contact:{edge:-1,part:0},foot:new T.Vector3(),liftFrom:new T.Vector3(),
      phase:1,bank:(j+Number(i>=4))%2,
    };
  });
  coat.mount(group);
  let bank=0,stepTime=0;
  const target=new T.Vector3(),landing=new T.Vector3(),local=new T.Vector3();
  const turn=new T.Quaternion(),inverse=new T.Quaternion();
  return (web:Web,dt:number,travel:number,reset=false)=>{
    turn.copy(group.quaternion);
    inverse.copy(turn).invert();
    stepTime-=dt;
    const canLift=stepTime<=0;
    let lifted=false;
    for(const leg of legs){
      const {contact,foot,phase,base}=leg;
      target.copy(leg.rest).multiplyScalar(scale).applyQuaternion(turn).add(group.position);
      const current=web.segments[contact.edge];
      if(current)landing.fromArray(web.position,3*current.a).lerp(a.fromArray(web.position,3*current.b),contact.part);
      // A pulled strand can leave the leg's reach before it actually breaks.
      const lost=reset||!current?.alive||landing.distanceToSquared(group.position)>reachLimit**2;
      // Alternate sets of four feet. A planted foot follows its segment, not the body.
      if(lost || (canLift && leg.bank===bank && phase===1 && foot.distanceToSquared(target)>.034**2)){
        target.addScaledVector(axis.set(0,1,0).applyQuaternion(turn),Math.min(.028,travel*5));
        nearestSilk(web,target,group.position,contact,reachLimit);
        const e=web.segments[contact.edge];
        if(e)landing.fromArray(web.position,3*e.a).lerp(a.fromArray(web.position,3*e.b),contact.part);
        else landing.copy(group.position);
        if(lost)leg.phase=1;
        else if(landing.distanceToSquared(foot)>.01**2){
          leg.liftFrom.copy(foot);
          leg.phase=0;
          lifted=true;
        }
      }
      leg.phase=Math.min(1,leg.phase+dt/.098);
      const lift=Math.sin(leg.phase*Math.PI);
      foot.copy(leg.liftFrom).lerp(landing,T.MathUtils.smoothstep(leg.phase,0,1));
      local.subVectors(foot,group.position).clampLength(0,reachLimit).divideScalar(scale).applyQuaternion(inverse);
      local.z+=lift*.018;
      const knee=leg.knee.position,ankle=leg.ankle.position;
      ankle.copy(local).lerp(base,.15);
      ankle.z+=.016;
      knee.copy(base).lerp(ankle,.52);
      const extension=base.distanceTo(ankle);
      knee.z+=Math.sqrt(Math.max(.00012,.069**2-extension**2*.25))+lift*.009;
      poseLink(leg.thigh,base,knee);
      poseLink(leg.shin,knee,ankle);
      poseLink(leg.toe,ankle,local);
    }
    if(lifted){bank=1-bank;stepTime=.10;}
    else if(canLift)bank=1-bank;
  };
}
