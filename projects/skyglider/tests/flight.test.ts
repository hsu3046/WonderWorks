// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. https://www.aib.vote
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {CatmullRomCurve3,Quaternion,Vector3} from 'three';
import {PERCH,LAUNCH,CLIMB_DURATION,CLIMB_TOP,CLIMB_TRUNK,TOP_BRANCH,ROUTE,RUN_BRANCH,BRANCH_CLEARANCE,branchTop,terrainHeight} from '../src/landscape.ts';
import {CLIMB_SIDE_AT,CLIMB_TOP_AT,RELEASE_AT,ROUTE_DIVISIONS,DEPARTURE_EXIT_VELOCITY,departurePosition,departureOrientation} from '../src/departure.ts';
import {CROUCH_TIME,LAUNCH_TIME} from '../src/glider-pose.ts';

test('entire guided route clears the terrain, including between control points',()=>{
  const path=new CatmullRomCurve3(ROUTE.map(p=>new Vector3(...p)),false,'centripetal');path.arcLengthDivisions=ROUTE_DIVISIONS;path.updateArcLengths();
  let minimum=Infinity;const p=new Vector3();
  for(let i=0;i<=2000;i++){
    path.getPointAt(i/2000,p);const clearance=p.y-terrainHeight(p.x,p.z);minimum=Math.min(minimum,clearance);
    assert.ok(Number.isFinite(clearance));assert.ok(clearance>3,`unsafe route at ${i/2000}: clearance ${clearance}`);
  }
  assert.ok(minimum<40,'route must stay near scenery rather than bypassing it from far above');
  // A coarse length table made the glide surge and stall by a third between control points.
  const step=1/(82*60),q=path.getPointAt(0),even=path.getLength()*step;let last=even;
  for(let i=1;i<=82*60;i++){const now=path.getPointAt(Math.min(1,i*step),p).distanceTo(q);assert.ok(Math.abs(now-even)<even*.04,`even speed at ${i/60}s`);assert.ok(Math.abs(now-last)*60<.4,`no jerk at ${i/60}s`);last=now;q.copy(p);}
});

test('approach, climbing, takeoff and home share exact handoff positions',()=>{
  const start=ROUTE[0]!,end=ROUTE[ROUTE.length-1]!;
  const first=departurePosition(0),last=departurePosition(CLIMB_DURATION);
  assert.deepEqual([first.x,first.y,first.z],[PERCH.x,PERCH.y,PERCH.z]);
  assert.deepEqual([last.x,last.y,last.z],start);assert.deepEqual(start,[LAUNCH.x,LAUNCH.y,LAUNCH.z]);
  assert.deepEqual(end,[PERCH.x,PERCH.y,PERCH.z]);
  let previous=first;for(let t=.01;t<=CLIMB_DURATION;t+=.01){const p=departurePosition(t);assert.ok(Math.hypot(p.x-previous.x,p.y-previous.y,p.z-previous.z)<.16);assert.ok(p.y>terrainHeight(p.x,p.z)+3);previous=p;}
});

test('the terrain is finite at edges and spans both water and elevated ground',()=>{
  let low=Infinity,high=-Infinity;
  for(let z=-645;z<=205;z+=7.5)for(let x=-400;x<=400;x+=7.5){const y=terrainHeight(x,z);assert.ok(Number.isFinite(y));low=Math.min(low,y);high=Math.max(high,y);}
  assert.ok(low<0&&low>-20);assert.ok(high>100&&high<125);
});

test('the running start follows the rendered branch surface between bounds',()=>{
  const a=new Vector3(...RUN_BRANCH.a),b=new Vector3(...RUN_BRANCH.b),axis=b.clone().sub(a),length=axis.length();axis.normalize();
  for(let i=0;i<=140;i++){
    const p=departurePosition(i/100),foot=new Vector3(p.x,p.y-BRANCH_CLEARANCE,p.z).sub(a),along=foot.dot(axis),radius=RUN_BRANCH.rootRadius+(RUN_BRANCH.tipRadius-RUN_BRANCH.rootRadius)*along/length;
    assert.ok(along>0&&along<length);assert.ok(Math.abs(foot.addScaledVector(axis,-along).length()-radius)<1e-9,'feet must meet the branch instead of following an unrelated floating arc');
  }
});

test('push-off gathers at the trunk and joins the tour without position, velocity or orientation jumps',()=>{
  const epsilon=1e-5,point=(t:number)=>{const p=departurePosition(t);return new Vector3(p.x,p.y,p.z);};
  const top=point(CLIMB_TOP_AT),gather=point((CLIMB_TOP_AT+RELEASE_AT)/2),release=point(RELEASE_AT);
  assert.ok(gather.y<top.y-.05);assert.ok(Math.abs(release.y-top.y+.12)<1e-10);assert.equal(release.x,top.x);assert.equal(release.z,top.z);
  assert.ok(point(RELEASE_AT+.35).x>release.x+.4,'push off into the open side of the trunk before pitching into flight');
  for(const t of [2.4,CLIMB_SIDE_AT,CLIMB_TOP_AT,RELEASE_AT]){
    const before=point(t).sub(point(t-epsilon)).divideScalar(epsilon),after=point(t+epsilon).sub(point(t)).divideScalar(epsilon);
    assert.ok(before.distanceTo(after)<.002,`continuous velocity at stage ${t}`);
  }
  const exit=point(CLIMB_DURATION).sub(point(CLIMB_DURATION-epsilon)).divideScalar(epsilon);
  assert.ok(exit.distanceTo(DEPARTURE_EXIT_VELOCITY)<.002,'do not stop and teleport into the moving flight route');
  const q=new Quaternion(),previous=departureOrientation(0,new Quaternion());
  for(let t=.01;t<=CLIMB_DURATION;t+=.01){departureOrientation(t,q);assert.ok(previous.angleTo(q)<.14,'no abrupt facing flip');previous.copy(q);}
  const heading=DEPARTURE_EXIT_VELOCITY.clone().normalize(),forward=new Vector3(0,0,-1).applyQuaternion(departureOrientation(CLIMB_DURATION,q));
  assert.ok(Math.abs(forward.x-heading.x)<.01&&Math.abs(forward.z-heading.z)<.01);
  assert.equal(departurePosition(CLIMB_DURATION).spread,1);assert.equal(departurePosition(CLIMB_DURATION).climbing,0);
});

test('the leap rises to its top on folded arms, then sinks as the membrane fills and lifts into the glide',()=>{
  const at=(t:number)=>departurePosition(RELEASE_AT+t);let top=0,low=0;
  for(let t=0;t<CLIMB_DURATION-RELEASE_AT;t+=.01)if(at(t).y>at(top).y)top=t;
  for(let t=top;t<1.2;t+=.01)if(at(t).y<at(low||top).y)low=t;
  assert.ok(top>.35&&top<.65,`top of the arc at ${top}`);assert.equal(at(top-.06).spread,0);assert.ok(at(low).spread>.95,'full wings catch the fall');
  assert.ok(at(low).y<at(top).y-.3&&at(low).y>CLIMB_TOP.y+.3,'a small sink, still above the bough');
  let lifted=low;for(let t=low;t<CLIMB_DURATION-RELEASE_AT;t+=.01)if(at(t).y>at(lifted).y)lifted=t;assert.ok(at(lifted).y>at(low).y+.1,'then the wings lift');
  assert.ok(Math.abs(LAUNCH_TIME-(CLIMB_DURATION-CLIMB_TOP_AT))<1e-9&&Math.abs(CROUCH_TIME-(RELEASE_AT-CLIMB_TOP_AT))<1e-9,'the pose and the path share one clock');
});

test('climbing comes in surges, one to every bound, and never slips back',()=>{
  let previous=departurePosition(3),fast=0,slow=Infinity;
  for(let t=3.01;t<7;t+=.01){const p=departurePosition(t),speed=(p.travel-previous.travel)/.01;assert.ok(speed>0);if(t>3.6&&t<6.6){fast=Math.max(fast,speed);slow=Math.min(slow,speed);}previous=p;}
  assert.ok(fast>slow*1.8,`${fast} against ${slow}`);
});

test('the squirrel mounts the highest bough and gathers on its surface before taking flight',()=>{
  const top=departurePosition(CLIMB_TOP_AT),gather=departurePosition(RELEASE_AT-.1),q=departureOrientation(CLIMB_TOP_AT,new Quaternion());
  assert.ok(top.y-BRANCH_CLEARANCE>CLIMB_TRUNK.b[1],'reach the tree crown, not a point midway up the trunk');
  assert.ok(Math.abs(top.y-branchTop(TOP_BRANCH,top.x,top.z)-BRANCH_CLEARANCE)<1e-9);
  assert.deepEqual([top.x,top.y,top.z],[CLIMB_TOP.x,CLIMB_TOP.y,CLIMB_TOP.z]);
  assert.equal(top.climbing,0);assert.equal(top.ground,1);assert.equal(top.spread,0);
  assert.equal(gather.spread,0);assert.equal(gather.gait,0);
  assert.ok(new Vector3(0,1,0).applyQuaternion(q).y>.99,'stand above the bough before gathering');
});
