// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {Vector3 as V} from 'three';
import {AU,tilt,type Contact,type Traffic} from './objects.ts';

const cos=Math.cos(tilt),sin=Math.sin(tilt);
export const normal=new V(0,-sin,cos);
export const chartRadius=141;
export type ChartPoint={x:number,y:number,rad:number};
export type PlanetFix={
  body:Contact,distance:number,height:number,gap:number,alignment:number,
  course:boolean,inside:boolean
};

// This projection is shared by steering, hit testing and the chart renderer.
// An overlap here is only a bearing cue. The pilot always flies in 3-D.
export function solarPoint(p:V,sun:V):ChartPoint{
  const x=p.x-sun.x,y=-((p.y-sun.y)*cos+(p.z-sun.z)*sin);
  const d=Math.hypot(x,y);
  const rad=chartRadius*Math.pow(Math.log1p(3*d/AU)/Math.log(100),.82);
  return {x:x*rad/(d||1),y:y*rad/(d||1),rad};
}
export const gapBetween=(a:ChartPoint,b:ChartPoint)=>Math.hypot(a.x-b.x,a.y-b.y);

export function readPlanet(body:Contact,eye:V,heading:V,sun:V,ship:ChartPoint,lookAhead=0):PlanetFix{
  const delta=body.p.clone().sub(eye),distance=delta.length();
  const alignment=heading.dot(delta)/Math.max(distance,1);
  const height=normal.dot(delta);
  const point=solarPoint(body.p,sun);
  const gap=gapBetween(ship,point);
  const flat=heading.clone().projectOnPlane(normal),planar=delta.addScaledVector(normal,-height);
  const along=flat.dot(planar)/Math.max(1e-12,flat.lengthSq());
  const projectedCosine=flat.dot(planar)/Math.max(1e-12,flat.length()*planar.length());
  // Compare the true projected ray at closest approach, rather than extending
  // the icon's tangent in screen pixels through a non-linear distance scale.
  const aim=along>0?solarPoint(eye.clone().addScaledVector(heading,along),sun):undefined;
  const miss=aim?gapBetween(point,aim):Infinity;
  const nearCourse=gap<=17 || (along>0&&along<=lookAhead);
  const linedUp=alignment>.99965&&distance<Math.max(.45*AU,lookAhead);
  const crossing=nearCourse&&miss<5.8&&projectedCosine>.89&&alignment>.58;
  const inside=distance<body.r*(body.id===6?6.1:3.1);
  const course=!inside&&(crossing||linedUp);
  return {body,distance,height,gap,alignment,course,inside};
}

export class PlanetGuide {
  enabled=true;
  active=false;
  hint?:PlanetFix;
  private skipped?:Contact;
  private leaving?:Contact;
  private hold=0;
  private manual=0;
  reset(leaving?:Contact){
    this.leaving=leaving;
    this.active=false;this.hint=this.skipped=undefined;
    this.hold=this.manual=0;
  }
  release(focus?:Contact){
    if(focus?.body)this.skipped=focus;
    this.active=false;
    this.manual=.22;
  }
  // Keep a recently crossed planet available for a deliberate turn back.
  // A point behind the pilot never changes their direction by itself.
  sample(traffic:Traffic,eye:V,heading:V,dt:number,lookAhead:number,canSteer:boolean,focus?:Contact){
    this.manual=Math.max(0,this.manual-dt);
    // Releasing tracking at a moon or a spacecraft means manual inspection.
    // Its parent almost always overlaps it on the solar map. Avoid switching
    // the HUD, turning or braking until the pilot has left the immediate area.
    if(focus){
      const natural=focus.natural||focus.body?.id===301;
      const near=natural?Math.max(100,focus.r*20):focus.orbit&&focus.kind!=='rock'?5:0;
      if(near&&eye.distanceToSquared(focus.p)<near*near){
        this.hint=undefined;this.hold=0;
        return;
      }
    }
    const sun=traffic.planets[0].p,ship=solarPoint(eye,sun);
    let incoming:PlanetFix|undefined,closest:PlanetFix|undefined,blocked=false;
    for(const c of traffic.planets){
      if(c.id===301||c.id===10)continue;
      const fix=readPlanet(c,eye,heading,sun,ship,lookAhead);
      if(c===this.skipped&&(fix.gap<24||fix.course))blocked=true;
      // Ignore the departure neighbourhood. A planet beneath a station
      // should not steal the pilot's focus or send them back into orbit.
      const departing=c.id===399&&eye.distanceToSquared(traffic.origin)<1e6;
      if(c===this.leaving&&fix.gap>13)this.leaving=undefined;
      if(departing||c===this.leaving&&!fix.course)continue;
      if((fix.gap<11||fix.distance<80*c.r)&&(!closest||fix.gap<closest.gap))closest=fix;
      if(!fix.course||c===this.skipped)continue;
      if(fix.distance<10*c.r&&fix.alignment<.98)continue;
      if(!incoming||fix.distance<incoming.distance)incoming=fix;
    }
    if(!blocked)this.skipped=undefined;
    if(incoming||closest){
      this.hint=incoming??closest;this.hold=3.5;
    }else if(this.hint&&this.hold>dt){
      this.hold-=dt;this.hint=readPlanet(this.hint.body,eye,heading,sun,ship);
    }else this.hint=undefined;
    if(this.enabled&&canSteer&&!this.manual&&incoming)return incoming.body;
  }
}
