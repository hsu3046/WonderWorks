// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. https://www.aib.vote
import assert from 'node:assert/strict';
import test from 'node:test';
import {CatmullRomCurve3,Vector3} from 'three';
import {CLEARINGS,ROUTE,mesas,random,terrainHeight} from '../src/landscape.ts';
import {landingPosition,spreadOf,type Obstacle,type Point} from '../src/landing.ts';
import {OPENED,SPRING_TIME,SPRUNG,TREETOPS,advanceOpen,findLandings,heightAbove,joinAt,joined,landNearest,openWay,springFrom,wishDown,wishUp,type OpenFlight,type TourPoint} from '../src/open-flight.ts';
import {RUN_SPEED,WALK_SPEED,advanceWalk,createWalkState,standing,strideAt} from '../src/walking.ts';

const route=new CatmullRomCurve3(ROUTE.map(p=>new Vector3(...p)),false,'centripetal');route.arcLengthDivisions=2000;route.updateArcLengths();
const tour:TourPoint[]=Array.from({length:401},(_,i)=>{const p=route.getPointAt(i/400),h=route.getTangentAt(i/400);return {x:p.x,y:p.y,z:p.z,t:i/400,yaw:Math.atan2(-h.x,-h.z)};});
/** Trees as dense as in the real forest, but away from the named clearings. */
const rng=random(91),trees:Obstacle[]=[];
for(const m of mesas)for(let i=0;i<90;i++){
  const a=rng()*Math.PI*2,r=Math.sqrt(rng())*m.r*1.05,x=m.x+Math.cos(a)*r,z=m.z+Math.sin(a)*r;
  if(CLEARINGS.every(c=>Math.hypot(c.x-x,c.z-z)>12))trees.push({x,z,radius:1.6,reach:2.6,height:8});
}
const sites=findLandings(trees),STEP=1/60;
const inLeaves=(p:Point):number=>Math.max(0,...trees.filter(t=>Math.abs(t.x-p.x)<4&&Math.abs(t.z-p.z)<4).map(t=>{const s=spreadOf(t,99),h=(p.y-terrainHeight(t.x,t.z))/(s.height+1);return h<1?s.reach*(1-Math.max(0,h))-Math.hypot(p.x-t.x,p.z-t.z):0;}));

test('every island has a place to land, level, dry and clear of the trees',()=>{
  for(const c of CLEARINGS)assert(sites.some(s=>s.name===c.name));
  for(const m of mesas)assert(sites.some(s=>Math.hypot(s.x-m.x,s.z-m.z)<=m.r),`no place on the island at ${m.x}, ${m.z}`);
  for(const s of sites.slice(CLEARINGS.length)){
    assert(s.y>=14&&Math.abs(s.y-terrainHeight(s.x,s.z))<1e-9);
    assert(trees.every(t=>Math.hypot(t.x-s.x,t.z-s.z)-t.reach!>=4));
    assert(sites.every(o=>o===s||Math.hypot(o.x-s.x,o.z-s.z)>8));
  }
});

test('a landing goes to the place nearest to where the squirrel is heading',()=>{
  for(let i=30;i<330;i+=12){
    const q=tour[i]!,velocity={x:-Math.sin(q.yaw)*12.4,y:-1,z:-Math.cos(q.yaw)*12.4},plan=landNearest(q,velocity,trees,sites),near=Math.min(...sites.filter(s=>s.y+6<q.y).map(s=>Math.hypot(s.x-q.x,s.z-q.z)));
    assert(Math.hypot(plan.end.x-q.x,plan.end.z-q.z)<near+120,`${i}: landed far away`);assert(plan.duration<26);
  }
});

test('steering on the way down stays above the trees and still ends on the ground',()=>{
  let left=0;
  for(const [right,up] of [[-1,0],[1,0],[0,1],[0,-1],[1,-1]] as const)for(const i of [60,140,220,300]){
    const q=tour[i]!,p={x:q.x,y:q.y,z:q.z},f:OpenFlight={yaw:q.yaw,turn:0,speed:12.4,climb:-1};let fastest=0,before=f.turn;
    for(let t=0;t<14;t+=STEP){advanceOpen(f,p,wishDown(f,p,right,up),STEP);assert(heightAbove(p)>5,'too low while a key is held');assert(inLeaves(p)<=0);fastest=Math.max(fastest,Math.abs(f.turn-before)/STEP);before=f.turn;}
    assert(fastest<9,'the turn starts with a jerk');if(right<0&&f.yaw>q.yaw)left++;
    const plan=landNearest(p,{x:-Math.sin(f.yaw)*f.speed,y:f.climb,z:-Math.cos(f.yaw)*f.speed},trees,sites),end={x:0,y:0,z:0};landingPosition(plan,1,end);assert(Math.abs(end.y-terrainHeight(end.x,end.z))<1.3);
  }
  assert(left>=3,'the left key turns left');
});

test('the squirrel rises from any landing place and finds its way back to the tour',()=>{
  for(const [n,s] of sites.entries()){
    const at={x:s.x,y:s.y+.72,z:s.z},way=openWay(at,n*2.4,trees),leap=springFrom(SPRING_TIME),p={x:at.x-Math.sin(way)*leap.along,y:at.y+leap.up,z:at.z-Math.cos(way)*leap.along},f:OpenFlight={yaw:way,turn:0,...SPRUNG};
    let goal=joinAt(p,way,tour),on:ReturnType<typeof joined>=null,t=0;
    for(;t<60&&!on;t+=STEP){advanceOpen(f,p,wishUp(f,p,0,0,t,goal),STEP);assert(inLeaves(p)<=.35,`${s.name}: into the leaves after ${t.toFixed(1)} s`);if(t>2.5){goal=joinAt(p,f.yaw,tour);on=joined(p,f,tour);}}
    assert(on,`${s.name}: never came back to the tour`);
    // The tour takes over exactly where the squirrel is.
    const c=route.getPointAt(on.t),h=route.getTangentAt(on.t),level=Math.hypot(h.x,h.z);assert(Math.hypot(c.x-h.z/level*on.side-p.x,c.z+h.x/level*on.side-p.z)<1.2);assert(Math.abs(c.y+on.height-p.y)<1);
  }
});

test('the leap from the grass crouches first and opens the membrane in the air',()=>{
  assert.equal(springFrom(0).up,0);assert(springFrom(.4).up<0);assert.equal(springFrom(.4).spread,0);
  assert.equal(springFrom(OPENED).spread,1);assert.equal(springFrom(OPENED).ground,0);
  for(let t=0,last=springFrom(0);t<SPRING_TIME;t+=.01){const now=springFrom(t);assert(Math.abs(now.up-last.up)<.12&&now.along>=last.along-1e-9);last=now;}
  assert(TREETOPS>16);
});

test('Shift changes between a walk and a run, and the stride grows with the pace',()=>{
  const flat=CLEARINGS[1]!,run=(fast:boolean)=>{const state=createWalkState(0),p={x:flat.x,y:standing(flat.x,flat.z,0).y,z:flat.z};for(let i=0;i<150;i++)advanceWalk(state,p,1,0,0,STEP,false,[],fast);return state;};
  const slow=run(false),quick=run(true);assert(Math.abs(slow.speed-WALK_SPEED)<.1);assert(Math.abs(quick.speed-RUN_SPEED)<.2);
  assert(quick.stride>slow.stride*1.3);assert(slow.bounding<.01&&quick.bounding>.99);assert(strideAt(RUN_SPEED,1)>strideAt(WALK_SPEED,1)&&strideAt(WALK_SPEED,1)>strideAt(WALK_SPEED,0));
  // Stepping rates stay believable: the faster pace is mostly longer hops.
  assert(RUN_SPEED/quick.stride<WALK_SPEED/slow.stride*1.5);
});
