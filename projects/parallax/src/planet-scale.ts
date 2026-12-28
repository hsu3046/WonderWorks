// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {Vector3 as V} from 'three';
import {north} from './solar.ts';
import {type Contact, type Traffic, X} from './objects.ts';

// Display radii, not spheres of gravitational influence. Include the outermost
// listed moons even at apoapsis, and leave room for a departure manoeuvre.
export const zones:Record<number,number>={1:80,2:80,399:120,4:100,5:55,6:320,7:65,8:460};
export const atPlanet=(world:Contact)=>world.r*zones[world.id];
export const parentOf=(c:Contact)=>c.natural?.parent??(c.id===301||c.orbit&&c.kind!=='rock'?399:c.id);

export class PlanetScale{
  zoom=0;
  region?:Contact;
  center:Contact;
  private traffic:Traffic;
  constructor(traffic:Traffic){
    this.traffic=traffic;
    this.center=traffic.planets[3];
  }
  // Manual zoom lasts until the next region change.
  view(mode:number){
    this.zoom=(mode+3)%3;
    if(this.zoom===1&&this.region)this.center=this.region;
  }
  reset(){
    this.region=undefined;this.zoom=0;
    this.center=this.traffic.planets[3];
  }
  update(eye:V){
    const previous=this.region;
    if(previous&&eye.distanceToSquared(previous.p)<(atPlanet(previous)*1.3)**2)return;
    const current=this.traffic.planets.find(p=>zones[p.id]&&eye.distanceToSquared(p.p)<=atPlanet(p)**2);
    this.region=current;
    if(!current&&!previous)return;
    if(current)this.center=current;
    this.zoom=current?1:0;
  }
  focus(c:Contact){
    const parent=parentOf(c);
    if(c.local||c.fragment||c.flyby)this.view(2);
    else if(this.region?.id===parent)this.view(1);
    else if(this.zoom!==1||!this.region)this.view(0);
  }
}

// Equatorial bearings and true 3-D radii. Dropping the third component for
// radius would draw a polar spacecraft inside the planet. Compress altitude
// separately to resolve low orbits without losing the moons at the edge.
export function localProjection(body:Contact,ms:number,eye:V,moons:Contact[],progress=1){
  const pole=north(body.body!,ms);
  const right=X.clone().projectOnPlane(pole).normalize();
  const up=pole.clone().cross(right);
  const range=eye.distanceTo(body.p);
  const furthest=moons.reduce((d,m)=>Math.max(d,m.p.distanceTo(body.p)),body.r*6);
  const extent=Math.max(furthest*1.19,range*1.35);
  const magnify=1/(1+Math.max(0,range/body.r-1.2)/12);
  const radius=(12+38*magnify)*progress;
  const base=body.r*(body.id===399?.02:.56);
  const max=Math.log1p((extent-body.r)/base);
  const radial=(km:number)=>km<=body.r?radius*km/body.r:
    radius+(134*progress-radius)*Math.log1p((km-body.r)/base)/max;
  const v=new V();
  function project(p:V,relative=false){
    if(relative)v.copy(p);else v.subVectors(p,body.p);
    const dx=v.dot(right),dy=-v.dot(up);
    const h=Math.hypot(dx,dy),rad=radial(v.length());
    if(h<1e-7)return {x:0,y:-rad,rad};
    return {x:dx*rad/h,y:dy*rad/h,rad};
  }
  return {range,extent,radius,project,radial,altitude:Math.max(0,range-body.r)};
}
