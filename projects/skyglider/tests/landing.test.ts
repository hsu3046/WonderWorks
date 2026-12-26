// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. https://www.aib.vote
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {CatmullRomCurve3,Vector3} from 'three';
import {CLEARINGS,ROUTE,terrainHeight} from '../src/landscape.ts';
import {FOOT_HEIGHT,TOUR_SPEED,landingPose,landingPosition,planLanding} from '../src/landing.ts';
import {BOUND_STRIDE,HIND_LANDING,HOP_STRIDE,STANCE,footPhase} from '../src/glider-pose.ts';
import {SETTLE_PHASE} from '../src/walking.ts';
import {ROUTE_DIVISIONS} from '../src/departure.ts';

test('landing from the whole tour, including steering offsets, remains above terrain and ends on dry level ground',()=>{
  const route=new CatmullRomCurve3(ROUTE.map(p=>new Vector3(...p)),false,'centripetal');route.arcLengthDivisions=ROUTE_DIVISIONS;route.updateArcLengths();
  const start=new Vector3(),heading=new Vector3(),side=new Vector3(),p={x:0,y:0,z:0};
  for(let i=0;i<=80;i++)for(const offset of [-18,0,18]){
    route.getPointAt(i/80,start);route.getTangentAt(i/80,heading);side.set(-heading.z,0,heading.x).normalize();start.addScaledVector(side,offset);
    start.y=Math.max(start.y-15,terrainHeight(start.x,start.z)+4);
    const plan=planLanding(start,heading);landingPosition(plan,0,p);assert.deepEqual(p,{x:start.x,y:start.y,z:start.z});
    for(let j=0;j<=500;j++){
      landingPosition(plan,j/500,p);assert.ok(p.y-terrainHeight(p.x,p.z)>=FOOT_HEIGHT-.02,`terrain intersection at route=${i/80}, offset=${offset}, landing=${j/500}`);
      assert.ok(Number.isFinite(p.x+p.y+p.z));
    }
    assert.ok(Math.hypot(p.x-plan.end.x,p.y-plan.end.y,p.z-plan.end.z)<1e-8);
    assert.ok(plan.end.y>10);assert.ok(plan.duration>=5&&plan.duration<=17);
    const end={...p};landingPosition(plan,1-1e-4,p);assert.ok(Math.abs(p.y-end.y)<.001,'flare must approach zero vertical speed');
  }
});

test('landing pads keep feet and the surrounding camera on level terrain',()=>{
  for(const site of CLEARINGS)for(let x=-2;x<=2;x+=.5)for(let z=-2;z<=2;z+=.5)assert.equal(terrainHeight(site.x+x,site.z+z),site.y);
});

test('a planted foot of either pair cancels forward movement, then lifts and returns without a pose discontinuity',()=>{
  for(let i=0;i<=1000;i++)assert.ok([-1,1].flatMap(sign=>[true,false].map(front=>footPhase(i/1000,front,sign,0))).filter(foot=>foot.release===0).length>=2,'two feet carry a walk at any moment');
  for(const front of [true,false])for(const sign of [-1,1])for(const stride of [HOP_STRIDE,BOUND_STRIDE]){
    const landed=(front?0:HIND_LANDING)+.03,left=landed+STANCE-.06,a=footPhase(landed,front,sign),b=footPhase(left,front,sign);
    assert.equal(a.release,0);assert.equal(b.release,0);assert.ok(Math.abs((left-landed)*stride-(b.stroke-a.stroke)*stride)<1e-10);
    assert.ok(footPhase((front?0:HIND_LANDING)+STANCE+(1-STANCE)*.5,front,sign).release>.99);
    let before=footPhase(0,front,sign);
    for(let i=1;i<=2000;i++){const now=footPhase(i/1000,front,sign);assert.ok(Math.abs(now.stroke-before.stroke)<.004&&Math.abs(now.release-before.release)<.006);before=now;}
  }
});

test('landing keeps the tour speed, holds the wings open to the grass, rears up and only then folds',()=>{
  const route=new CatmullRomCurve3(ROUTE.map(p=>new Vector3(...p)),false,'centripetal');route.arcLengthDivisions=ROUTE_DIVISIONS;route.updateArcLengths();
  const start=new Vector3(),heading=new Vector3(),a={x:0,y:0,z:0},b={x:0,y:0,z:0};
  for(let i=1;i<40;i++){
    route.getPointAt(i/40,start);route.getTangentAt(i/40,heading);
    const plan=planLanding(start,heading),speed=(t:number)=>{landingPosition(plan,(t-.01)/plan.duration,a);landingPosition(plan,(t+.01)/plan.duration,b);return {flat:Math.hypot(b.x-a.x,b.z-a.z)/.02,up:(b.y-a.y)/.02,x:(b.x-a.x)/.02,z:(b.z-a.z)/.02};};
    const join=speed(.05),level=Math.hypot(heading.x,heading.z);assert.ok(Math.abs(join.flat-TOUR_SPEED)<1.5,`no stop in mid-air on choosing to land: ${join.flat}`);
    assert.ok((join.x*heading.x+join.z*heading.z)/(join.flat*level)>.97,'leave along the present heading');
    for(let t=.4;t<plan.touchdown-1.5;t+=.2)assert.ok(speed(t).flat>5,'never hover on the way down');
    const touch=speed(plan.touchdown);assert.ok(touch.flat>3.4&&touch.flat<6,`the feet meet the grass at a run: ${touch.flat}`);assert.ok(touch.up>-1.6,`and softly: ${touch.up}`);
    for(let t=0;t<plan.touchdown-.1;t+=.1)assert.equal(landingPose(plan,t).spread,1,'wings stay open until the grass');
    // No jerk anywhere on the way down, and the limbs fold one pair after the other, each over a third of a second or more.
    let before=speed(.02);for(let t=.02+1/60;t<plan.touchdown;t+=1/60){const now=speed(t);assert.ok(Math.hypot(now.x-before.x,now.up-before.up,now.z-before.z)<.75,`jerk ${t}s into the landing from ${i/40}`);before=now;}
    const folding=(part:'arms'|'legs'|'spread')=>{let from=NaN,to=NaN;for(let t=plan.touchdown-1;t<plan.touchdown+1;t+=.01){const v=landingPose(plan,t)[part];if(v>.95)from=t;if(v>.05)to=t;}return {from,to};};
    const legs=folding('legs'),arms=folding('arms'),skin=folding('spread');
    assert.ok(legs.to-legs.from>.33&&arms.to-arms.from>.45&&skin.to-skin.from>.4,'nothing snaps shut');assert.ok(legs.from<arms.from&&arms.from<skin.from&&legs.to<plan.touchdown&&arms.to>plan.touchdown,'legs reach down, arms follow, the membrane last');
    const rear=landingPose(plan,plan.touchdown-.15),contact=landingPose(plan,plan.touchdown),end=landingPose(plan,plan.duration);
    assert.ok(rear.flare>.95);assert.ok(contact.hind>.9&&contact.front===0,'hind feet first');
    assert.equal(end.spread,0);assert.equal(end.flare,0);assert.equal(end.front,1);assert.ok(Math.abs(end.phase%1-SETTLE_PHASE)<1e-9,'stop with all four feet down');
  }
});

test('a landing chosen after steering turns in a wide curve instead of doubling back on the spot',()=>{
  const route=new CatmullRomCurve3(ROUTE.map(p=>new Vector3(...p)),false,'centripetal');route.arcLengthDivisions=ROUTE_DIVISIONS;route.updateArcLengths();
  const start=new Vector3(),heading=new Vector3(),side=new Vector3(),a={x:0,y:0,z:0},b={x:0,y:0,z:0},c={x:0,y:0,z:0},e=1/60;
  for(let i=1;i<54;i++)for(const offset of [-16,0,16]){
    route.getPointAt(i/54,start);route.getTangentAt(i/54,heading);side.set(-heading.z,0,heading.x).normalize();start.addScaledVector(side,offset);start.y=Math.max(start.y,terrainHeight(start.x,start.z)+4);
    const plan=planLanding(start,heading);
    for(let t=.05;t<plan.touchdown-.1;t+=1/20){
      landingPosition(plan,(t-e)/plan.duration,a);landingPosition(plan,t/plan.duration,b);landingPosition(plan,(t+e)/plan.duration,c);
      const turn=Math.atan2(c.x-b.x,c.z-b.z)-Math.atan2(b.x-a.x,b.z-a.z),rate=Math.abs(Math.atan2(Math.sin(turn),Math.cos(turn)))/e;
      assert.ok(rate<2.8,`turning ${rate} rad/s, ${t}s into the landing from ${i/54}, ${offset}`);
    }
  }
});
test('a landing from any height reaches the grass without a jump',()=>{
  for(const y of [80,120,240,320,400,500]){
    const plan=planLanding({x:-2,y,z:84},{x:0,y:0,z:-12.4}),frames=Math.ceil(plan.duration*60),a={x:0,y:0,z:0},b={x:0,y:0,z:0};
    assert.ok(plan.duration>=plan.touchdown,`From ${y} m the path ends in the air`);landingPosition(plan,0,a);
    for(let i=1;i<=frames;i++){landingPosition(plan,i/frames,b);const moved=Math.hypot(b.x-a.x,b.y-a.y,b.z-a.z);assert.ok(moved<.6,`From ${y} m the squirrel moves ${moved.toFixed(1)} m in one frame`);Object.assign(a,b);}
  }
});
