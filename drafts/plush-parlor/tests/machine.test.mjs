// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import test from 'node:test';
import assert from 'node:assert/strict';
import R from '@dimforge/rapier3d-compat';
import {Vector3} from 'three';
import {Machine,angle,DT,field,home,openAngle,railSpeed} from '../src/machine.ts';
import {bayHeight,foundationCount} from '../src/bay.ts';
import {pulleyY} from '../src/suspension.ts';
import {kinds,prizes,stock,initialSeed} from '../src/prizes.ts';
import {createLoop} from '../src/loop.ts';
import {forceFactor} from '../src/padding.ts';
import {Stuffing} from '../src/stuffing.ts';
import {input,filmLength,hold,slip} from '../tools/plan.mjs';
import {attempt} from '../tools/run.mjs';
import {play} from '../tools/trial.mjs';

await R.init();
function setup(t,...args) {
  const m=new Machine(...args);t.after(()=>m.dispose());return m;
}
const loose=(kind='cat')=>[{kind,scale:1,x:.045,y:.093,z:.065,pitch:-.06,roll:0,yaw:0}];
const tick=(m,n)=>{for(let i=0;i<n;i++)m.step();};
const maxDepth=fill=>{
  let max=0;
  for(let i=0;i<fill.image.length;i+=4){
    max=Math.max(max,.25*Math.hypot(fill.image[i]-128,fill.image[i+1]-128,fill.image[i+2]-128));
  }
  return max;
};

test('eight sewing patterns, separate sizes and a seed that only changes the restock',()=>{
  const mixed=stock('mix',initialSeed),mini=stock('mini',initialSeed),large=stock('big',initialSeed);
  assert.equal(kinds.length,8);
  assert.deepEqual([mixed.length,mini.length,large.length],[120,168,36]);
  assert.equal(new Set(mixed.map(p=>p.kind)).size,8);
  const mm=mixed.map(d=>d.scale*prizes[d.kind].length);
  assert.ok(Math.min(...mm)<=85&&Math.max(...mm)>=330);
  assert.deepEqual(mixed,stock('mix',27));assert.notDeepEqual(mixed,stock('mix',28));
  assert.ok(prizes.seal.parts[0][0]<0&&prizes.seal.parts[1][0]>0);
});
test('restock gate is gone before play and cannot touch the parked arms',t=>{
  const cases={mix:[33,38,99],mini:[37,40],big:[27,31,47,59,61,64,93,197,250,278]};
  for(const [variant,seeds] of Object.entries(cases))for(const seed of seeds){
    const m=setup(t,variant,seed);
    for(const f of m.fingers)assert.ok(Math.abs(angle(f)-.115)<1e-5);
    for(const d of m.dolls){
      const p=d.body.translation();
      assert.ok(p.y>.01&&p.y<home.y-.185*m.scale&&Math.abs(p.x)<field.side&&p.z>field.back&&p.z<field.front);
      assert.equal(m.inside(p),false);
      assert.ok(Math.abs(d.body.mass()-d.mass)<.00001);
    }
    tick(m,135);
    assert.equal(m.wins.length,0);assert.equal(m.plays,0);
  }
});
test('the last armful rests on the pile at varied angles and leaves the parked head clear',t=>{
  const m=setup(t);
  const upper=m.dolls.slice(foundationCount.mix);
  assert.equal(upper.length,34);
  const tops=upper.map(d=>d.body.collider(0).translation().y);
  assert.ok(Math.max(...tops)>.32&&tops.filter(y=>y>.18).length>=12);
  const upright=upper.map(d=>new Vector3(0,1,0).applyQuaternion(d.body.rotation()).y);
  assert.ok(upright.filter(n=>Math.abs(n)<.55).length>=8);
  assert.ok(upright.some(n=>n>.8)&&upright.some(n=>n<-.55));
  tick(m,60);
  assert.equal(m.lastContact,0);assert.equal(m.wins.length,0);
});
test('a stationary 100 g reference pushes on the floor with 0.981 N at every substep count',()=>{
  for(const iterations of [1,2,4,7,12]){
    const world=new R.World({x:0,y:-9.81,z:0});
    world.numSolverIterations=iterations;
    world.timestep=DT;
    const floor=world.createCollider(R.ColliderDesc.cuboid(.2,.01,.2));
    const ball=world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(0,.06,0).setCanSleep(false));
    const shell=world.createCollider(R.ColliderDesc.ball(.02).setMass(.100),ball);
    for(let i=0;i<210;i++)world.step();
    let normalForce=0;
    const factor=forceFactor(world);
    world.contactPair(floor,shell,c=>{
      for(let j=0;j<c.numContacts();j++)normalForce+=c.contactImpulse(j)*factor;
    });
    assert.ok(Math.abs(normalForce-.981)<.001);
    world.free();
  }
});
test('every core is centred on the corresponding pattern piece, including the two separate paws',t=>{
  for(const kind of kinds){
    const d=setup(t,'mix',27,loose(kind)).dolls[0],body=d.body;
    const inv=body.rotation();
    inv.x*=-1;inv.y*=-1;inv.z*=-1;
    for(const [i,part] of prizes[kind].parts.entries()){
      const c=body.collider(i);
      const actual=new Vector3().copy(c.translation()).sub(body.translation()).applyQuaternion(inv);
      assert.ok(actual.distanceTo(new Vector3(...part.slice(0,3)).multiplyScalar(.001))<1e-6,kind+' core '+i);
      if(c.shapeType()===R.ShapeType.RoundCuboid)assert.ok(Math.min(...Object.values(c.halfExtents()))>0);
    }
  }
});
test('keys have one owner, interruption stops the drive without releasing an axis',t=>{
  const m=setup(t,'mix',27,loose());
  assert.equal(m.press('back'),false);
  assert.equal(m.press('right'),true);assert.equal(m.press('right'),false);
  tick(m,55);m.interrupt();const x=m.x;
  tick(m,40);assert.equal(m.x,x);assert.equal(m.phase,'right');
  assert.equal(m.held,false);assert.equal(m.velocity,0);
  m.press('right');tick(m,14);m.release();m.release();assert.equal(m.phase,'back');
  assert.equal(m.press('right'),false);m.press('back');tick(m,9);m.release();
  assert.equal(m.plays,1);assert.equal(m.phase,'open');
  assert.ok(!m.press('back')&&!m.press('right'));
});
test('the larger well extends the rails but preserves the size and alignment of the exit',()=>{
  const mm=m=>Math.round(m*1000);
  assert.deepEqual([field.side*2,field.front-field.back].map(mm),[1350,752]);
  assert.deepEqual([field.lipX+field.side,field.front-field.lipZ].map(mm),[275,280]);
  assert.deepEqual([home.x+field.side,field.front-home.z].map(mm),[167,123]);
  assert.ok(Math.abs((field.front-field.back)/.627-1.2)<1e-9);
  assert.equal(bayHeight/.75,1.3);
  assert.deepEqual([home.y,pulleyY,pulleyY-home.y].map(mm),[743,906,163]);
});
test('rail limits release each button and the empty scoop returns to its own origin',t=>{
  const m=setup(t,'mix',27,loose());
  const travel=distance=>Math.ceil(distance/railSpeed/DT)+14;
  m.press('right');tick(m,travel(m.endX-home.x));assert.equal(m.x,m.endX);
  assert.equal(m.phase,'back');assert.equal(m.held,false);
  m.press('back');tick(m,travel(home.z-m.endZ));assert.equal(m.z,m.endZ);assert.equal(m.plays,1);
  tick(m,Math.ceil(12/DT));assert.equal(m.phase,'right');
  assert.deepEqual([m.x,m.y,m.z],[home.x,home.y,home.z]);assert.equal(m.wins.length,0);
});
test('the chute detects a physical crossing only once, never at the rim',t=>{
  const m=setup(t,'mix',27,loose());
  const body=m.dolls[0].body;
  assert.equal(m.inside({x:field.lipX,z:home.z}),false);
  assert.equal(m.inside({x:home.x,z:field.lipZ}),false);
  body.setTranslation({x:home.x,y:.004,z:home.z},true);m.step();assert.equal(m.wins.length,0);
  tick(m,30);assert.equal(m.wins.length,1);assert.equal(m.remaining,0);assert.equal(m.phase,'empty');
  assert.equal(m.wins[0].kind,'cat');assert.equal(body.isEnabled(),false);
  tick(m,130);assert.equal(m.wins.length,1);
});
test('vertical travel excites both directions of swing, then the unloaded claw comes to rest',t=>{
  // The small paddles clear the sides of the empty well. No rail movement or
  // prize impact is needed to get a small deflection when the hoist starts.
  const m=setup(t,'mini',27,[]);
  for(const axis of ['right','back']){assert.ok(m.press(axis));m.release();}
  const strokes={lower:[],lift:[]};
  for(let i=0;i<12/DT;i++){
    m.step();
    assert.equal(m.lastContact,0);
    assert.equal(m.x,home.x);assert.equal(m.z,home.z);
    const p=m.head.translation();
    const dx=p.x-m.x,dz=p.z-m.z;
    assert.ok(Math.hypot(dx,dz)<.007,'travel stays inside the sleeve');
    if(m.phase==='open')assert.ok(Math.hypot(dx,dz)<.00001);
    strokes[m.phase]?.push([dx,dz]);
  }
  for(const rows of Object.values(strokes))for(const i of [0,1]){
    const values=rows.map(row=>row[i]);
    assert.ok(Math.min(...values)<-.0005&&Math.max(...values)>.0005);
  }
  const end=m.head.translation();
  assert.ok(Math.hypot(end.x-m.x,end.z-m.z)<.00001);
  assert.equal(m.phase,'empty');
});
test('a supported pickup compresses the contact patch, carries by collision and rebounds before payout',t=>{
  const m=setup(t),target=m.dolls[0],fill=new Stuffing();
  const radii=()=>Array.from({length:target.body.numColliders()},(_,i)=>target.body.collider(i).roundRadius());
  const initial=radii();
  let compression=0;
  const phases=new Set();
  const loop=createLoop({step:DT,simulate:()=>m.step(),draw:(_a,dt)=>{
    phases.add(m.phase);
    if(target.active)fill.fit(target,m,dt);
  }});
  loop.redraw();const atRest=maxDepth(fill);
  m.press('right');loop.advance(hold[0]/60);m.release();m.press('back');loop.advance(hold[1]/60);m.release();
  const startY=target.body.translation().y;
  let max=0,after=Infinity,peak=0,supported=0;
  const lean=[],offset=[];
  let hingeError=0,angularRate=0;
  for(let i=0;i<548;i++){
    loop.advance(1/60);
    const pivot=m.head.translation(),q=m.head.rotation();
    if(m.phase==='lower'||m.phase==='lift'){
      lean.push(2*Math.atan2(q.z,q.w));
      offset.push(pivot.x-m.x);
    }
    for(const f of m.fingers){
      const attach=new Vector3(f.side*.061*m.scale,0,0).applyQuaternion(q).add(pivot);
      hingeError=Math.max(hingeError,attach.distanceTo(f.body.translation()));
      angularRate=Math.max(angularRate,Math.abs(f.body.angvel().z));
    }
    if(m.phase==='lift'){
      if(target.body.translation().y>startY+.055){
        assert.ok(fill.supported>.05,'support lost while airborne');
        assert.ok(fill.seats.some(p=>p.w>0));
        supported++;
      }
      max=Math.max(max,maxDepth(fill));peak=Math.max(peak,target.body.translation().y);
      compression=Math.max(compression,...radii().map((r,j)=>initial[j]-r));
    }
    if(m.phase==='release'&&target.active)after=Math.min(after,maxDepth(fill));
  }
  assert.ok(peak-startY>.46&&supported>100);
  assert.ok(max>atRest+1.8&&max>7&&max<13);assert.ok(after<max*.45);
  assert.ok(Math.max(...offset)>.001&&Math.min(...offset)<-.001&&Math.max(...offset.map(Math.abs))<.015);
  assert.ok(Math.min(...lean)<-.014&&Math.max(...lean)>.006&&Math.max(...lean.map(Math.abs))<.086);
  assert.ok(hingeError<.0006&&angularRate<3.3);
  assert.ok(compression>.002&&compression<.0055);
  assert.deepEqual(radii(),initial);
  assert.ok(Math.abs(target.body.mass()-target.mass)<1e-6);
  assert.deepEqual(m.wins.map(w=>w.kind),['cat']);assert.equal(m.remaining,119);
  assert.deepEqual([...phases],['right','back','open','lower','close','lift','return','release','reset']);
  assert.ok(m.fingers.every(f=>angle(f)<openAngle));
  fill.texture.dispose();
});
test('the dense pile finishes settling between credits and wakes on the next physical pickup',t=>{
  const m=setup(t);
  assert.deepEqual(attempt(m,...hold).wins,['cat']);
  tick(m,11/DT);
  assert.ok(m.dolls.every(d=>!d.active||d.body.isSleeping()));
  const poses=()=>m.dolls.map(d=>[d.body.translation(),d.body.rotation()]);
  const settled=poses();
  tick(m,2/DT);
  assert.deepEqual(poses(),settled);
  const next=m.dolls[1].body.collider(0).translation();
  const result=play(m,next.x,next.z);
  assert.equal(result[0],'penguin');
  assert.ok(result[6]>.4);
  assert.deepEqual(m.wins.map(w=>w.id),[0,1]);
});
test('a neighbouring aim can contact the same piece, change the pile, and leave it behind',t=>{
  const m=setup(t),d=m.dolls[0],before=m.dolls.map(item=>item.body.translation());
  const result=attempt(m,...slip);
  assert.deepEqual(result.wins,[]);assert.ok(result.lift<.31);
  const after=d.body.translation();
  assert.ok(result.lift>.08&&Math.abs(after.y-before[0].y)<.025);
  assert.ok(m.dolls.some((item,i)=>{
    const q=item.body.translation();
    return Math.hypot(q.x-before[i].x,q.z-before[i].z)>.02;
  }));
  assert.equal(m.remaining,m.dolls.length);assert.equal(m.plays,1);
});
test('a lighter and heavier fill of the same pattern have different masses and inertia',t=>{
  const m=setup(t,'mix',27,[{...loose('bear')[0],x:-.11,scale:.53},{...loose('bear')[0],x:.23,scale:1.4}]);
  const [a,b]=m.dolls;
  assert.ok(b.body.mass()>a.body.mass()*8);
  assert.ok(b.body.principalInertia().x>a.body.principalInertia().x*10);
});
test('every filling keeps its centre and inertia per mass and squared length across sizes',t=>{
  for(const kind of kinds) {
    const m=setup(t,'mix',27,[.53,.75,1,1.4].map((scale,i)=>({
      kind,scale,x:-.32+i*.204,y:.13,z:-.11,yaw:0,roll:0,pitch:0,
    })));
    const {parts}=prizes[kind];
    const grams=parts.reduce((a,p)=>a+p[6],0);
    const centre=[0,1,2].map(axis=>parts.reduce((a,p)=>a+p[axis]*p[6]/grams,0));
    // Trace of the inertia tensor is twice the mass-weighted mean squared radius.
    const expected=parts.reduce((s,[x,y,z,a,b,c,w])=>s+2*w/grams*(
      (x-centre[0])**2+(y-centre[1])**2+(z-centre[2])**2+(a*a+b*b+c*c)/5),0);
    let reference;
    for(const d of m.dolls) {
      const actual=Object.values(d.body.localCom()).map(x=>1000*x/d.scale);
      actual.forEach((x,i)=>assert.ok(Math.abs(x-centre[i])<1e-4,kind+' COM'));
      const inertia=Object.values(d.body.principalInertia())
        .map(x=>1e6*x/(d.mass*d.scale**2)).sort((a,b)=>a-b);
      assert.ok(Math.abs(inertia.reduce((a,b)=>a+b,0)-expected)<expected*1e-5,kind+' trace');
      reference??=inertia;
      inertia.forEach((x,i)=>assert.ok(x>0&&Math.abs(x-reference[i])<x*1e-5,kind+' moments'));
    }
  }
});
test('a manual pause survives menus and hidden tabs, independent of frame rate',()=>{
  let count=0,frames=0;
  const loop=createLoop({step:DT,simulate:()=>count++,draw:()=>frames++});
  loop.advance(1,1/30,true);assert.deepEqual([count,frames],[120,30]);
  loop.hold('manual');loop.hold('dialog');loop.hold('away');loop.let('dialog');loop.let('away');
  loop.advance(2);assert.equal(count,120);assert.ok(loop.held);
  loop.let('manual');loop.advance(1,1/120,true);assert.equal(count,240);
  loop.redraw();assert.equal(count,240);
});
test('all shape fields settle without residual pressure after releasing a squeeze',()=>{
  for(const kind of kinds){
    const fill=new Stuffing();
    for(let n=0;n<19;n++)fill.squeeze(true,1/60,n/60,kind);
    const peak=maxDepth(fill);assert.ok(peak>12&&peak<34);
    fill.squeeze(false,1/60,0,kind);
    assert.ok(maxDepth(fill)>peak*.5);
    for(let n=0;n<40;n++)fill.squeeze(false,1/60,n/60,kind);
    assert.ok(maxDepth(fill)<.6);
    fill.texture.dispose();
  }
});
test('repeated pressure can revisit a recovered patch without uploading unchanged grids',()=>{
  const fill=new Stuffing(),neutral=fill.image.slice(),idle=fill.texture.version;
  const press=()=>{for(let i=0;i<12;i++)fill.squeeze(true,1/60,i/60,'bear');};
  fill.squeeze(false,1/60,0,'bear');
  assert.equal(fill.texture.version,idle);
  press();
  const pressed=fill.image.slice();
  assert.notDeepEqual(pressed,neutral);
  fill.reset();assert.deepEqual(fill.image,neutral);
  const reset=fill.texture.version;
  assert.ok(reset>idle);
  fill.reset();assert.equal(fill.texture.version,reset);
  press();assert.deepEqual(fill.image,pressed);
  fill.texture.dispose();
});
test('a thumb can push one cheek in while the opposite side stays put',()=>{
  const fill=new Stuffing(),p=new Vector3(.048,.024,.048),n=new Vector3(0,0,-1);
  const idx=(i,j,k)=>4*(i+9*(j+12*k));
  for(let i=0;i<22;i++)fill.touch(p,n,1,1/60);
  const f=fill.image;
  assert.ok(f[idx(6,5,6)+2]<80);
  assert.ok(f[idx(6,5,6)+3]>80);
  assert.ok(f[idx(7,5,6)]>128&&f[idx(5,5,6)]<128);
  assert.equal(f[idx(2,5,6)+2],128);
  fill.touch(p,n,0,1/60);assert.ok(maxDepth(fill)>9);
  for(let i=0;i<50;i++)fill.touch(p,n,0,1/60);
  assert.equal(maxDepth(fill),0);fill.texture.dispose();
});
test('the recorded three-credit run is reproducible with normal inputs, including a miss between two wins',t=>{
  const m=setup(t),winners=[];
  for(let frame=0;frame<filmLength;frame++){
    for(const [,axis,down] of input.filter(([at])=>at===frame))down?m.press(axis):m.release();
    tick(m,2);
    if(m.plays>winners.length)winners.push(0);
    if(m.wins.length)winners[m.plays-1]=m.wins.length;
  }
  assert.equal(m.plays,3);assert.deepEqual(winners,[1,1,2]);assert.deepEqual(m.wins.map(w=>w.kind),['cat','penguin']);
  assert.ok(m.dolls.every(d=>!d.active||d.body.translation().y>-.12));
});
test('the small and large scoops pay out the exact aimed prize of the corresponding size',t=>{
  for(const [edition,index] of [['mini',0],['big',24]]){
    const m=setup(t,edition),p=m.dolls[index].body.collider(0).translation();
    const result=play(m,p.x,p.z);
    assert.ok(result[6]>.28,edition+' lift from the original resting place');
    assert.equal(m.wins[0]?.id,index,edition+' payout');
  }
});
test('the tall claw reaches the last row and brings a prize home from the right-hand wing',t=>{
  const deep=setup(t,'big'),wide=setup(t,'mini');
  const rear=deep.dolls[24].body.collider(0).translation();
  const front=wide.dolls[5].body.collider(0).translation();
  assert.ok(rear.z<-.33&&front.x>.42);
  assert.ok(play(deep,rear.x,rear.z)[4]>.49);
  assert.ok(play(wide,front.x,front.z)[4]>.60);
  assert.deepEqual(deep.wins.map(w=>w.id),[24]);
  assert.deepEqual(wide.wins.map(w=>w.id),[5]);
  for(const m of [deep,wide]){
    assert.equal(m.phase,'right');
    assert.deepEqual([m.x,m.z],[home.x,home.z]);
  }
});
