// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {camera, canopyLight, center, elevation, ground, instruments, joints, lap, nativeCenter, nativeGround, renderSize, shadowAngle, speed, steering, suspension, wheelbase} from '../src/live/route.ts';
import {detailDistance, forest, maskBytes, maskMipLevels, treeVisibility, vertexFloats} from '../src/live/forest.ts';

const bytes=readFileSync(new URL('../public/valley.bin',import.meta.url));
const trees=new Float32Array(bytes.buffer,bytes.byteOffset+maskBytes,(bytes.length-maskBytes)/4);

test('Native tree placements match the browser terrain and leave both lake openings clear',()=>{
  assert.ok(trees.length>8000);
  assert.equal(trees.length%4,0);
  for(let i=0;i<trees.length;i+=4){
    const z=trees[i+2],x=trees[i]-nativeCenter(z);
    assert.ok(Math.abs(nativeGround(x,z)-.4-trees[i+1])<.001);
    assert.ok(Math.abs(x)>5.5);
    assert.ok(Math.abs(trees[i+3])>=7);
    if((z>212&&z<247)||(z>454&&z<493)||z>576)assert.ok(x>0);
  }
});

test('The camera follows the right lane and stays orthonormal while looking around',()=>{
  for(let i=0;i<=960;i++){
    const time=i/24,z=time*speed,view={time,yaw:.58*Math.sin(i),pitch:.18,sun:elevation};
    const shot=camera(view);
    assert.ok(Math.abs(shot[0]-center(z)-1.22)<1e-5);
    assert.ok(Math.abs(shot[1]-ground(1.22,z)-1.38)<.02);
    for(const frame of [shot,camera(view,true)]){
      for(const a of [4,8,12])for(const b of [4,8,12]){
        const dot=frame[a]*frame[b]+frame[a+1]*frame[b+1]+frame[a+2]*frame[b+2];
        assert.ok(Math.abs(dot-Number(a===b))<1e-6);
      }
    }
  }
});

test('The live lens fits the viewport without stretching the road or the rear view',()=>{
  for(const [w,h] of [[1352,659],[1920,1080],[390,844],[1024,1024],[2560,960]]){
    const view={time:1.55,yaw:0,pitch:0,sun:elevation};
    for(const compact of [true,false]){
      const [width,height]=renderSize(w,h,2,1,compact);
      assert.ok(Math.abs(width/height-w/h)<.01);
      assert.ok(Math.max(width,height)<=(compact?1280:1920));
    }
    const front=camera(view,false,w/h),rear=camera(view,true,w/h);
    assert.ok(Math.abs(front[16]/front[17]-w/h)<1e-6);
    assert.equal(rear[16]/rear[17],2);
  }
});

test('Joints cause two small suspension responses and stay locked to the road on seek',()=>{
  for(const [distance] of joints){
    const first=distance/speed+.05;
    assert.ok(suspension(first).pitch>0);
    assert.ok(suspension(first+wheelbase/speed).pitch<0);
    assert.deepEqual(suspension(first),suspension(first));
  }
  for(let i=0;i<4800;i++){
    const ride=suspension(i/120);
    assert.ok(Math.abs(ride.pitch)<.01&&Math.abs(ride.heave)<.03&&Math.abs(ride.bank)<.006);
  }
});

test('The steering wheel follows the signed bend at the front axle without jumps',()=>{
  for(let i=1;i<=2400;i++){
    const t=i/60,z=t*speed+4;
    const before=center(z)-center(z-1),after=center(z+1)-center(z);
    if(Math.abs(after-before)>.0001)assert.equal(Math.sign(steering(t)),Math.sign(after-before));
    assert.ok(Math.abs(steering(t)-steering(t-1/60))<.003);
  }
  assert.ok(steering(25)>.24&&steering(31)<-.17);
  assert.ok(Math.abs(steering(28))<.01);
});

test('The two needles move subtly, reproduce after a seek and wrap without a jump',()=>{
  const readings=Array.from({length:2401},(_,i)=>instruments(i/60));
  for(const [dial,centre] of [-.89,-.32].entries()){
    const values=readings.map(pair=>pair[dial]);
    assert.ok(Math.max(...values)-Math.min(...values)>.055);
    assert.ok(values.every((a,i)=>Math.abs(a-centre)<.14&&(!i||Math.abs(a-values[i-1])<.004)));
    // A slow sweep alone has too few reversals. Frame noise has too many.
    const reversals=values.filter((a,i)=>(a-values[i-1])*(values[i+1]-a)<0).length;
    assert.ok(reversals>160&&reversals<400);
    assert.ok(Math.abs(values[0]-values.at(-1))<1e-7);
  }
  assert.deepEqual(readings[1560],instruments(26));
});

test('Canopy transmission opens by the lake and reproduces on a seek',()=>{
  const light=canopyLight(trees);
  const start=light(25.25);
  for(let i=1;i<=2400;i++){
    const t=i/60;
    assert.ok(light(t)>.57&&light(t)<1.23);
    assert.ok(Math.abs(light(t)-light(t-1/60))<.007);
  }
  assert.ok(light(14)>light(19)+.35&&light(30)>light(34)+.25);
  assert.equal(light(25.25),start);
});

test('The road, both cameras, wheel and sunlight meet at the loop seam',()=>{
  const light=canopyLight(trees);
  for(const delta of [-90,-12,-2,-.1,0,.1,2,9,41,204]){
    assert.ok(Math.abs(center(delta)-center(delta+lap))<1e-6);
    for(const x of [-7,1.22,9])assert.ok(Math.abs(ground(x,delta)-ground(x,delta+lap))<1e-6);
  }
  for(const rear of [false,true]){
    const shot=time=>camera({time,yaw:.2,pitch:.03,sun:6.4},rear);
    const first=shot(0),last=shot(40);
    last[2]-=lap;last[3]-=40;
    assert.ok(first.every((n,i)=>Math.abs(n-last[i])<1e-6));
  }
  assert.ok(Math.abs(steering(40)-steering(0))<1e-6);
  assert.ok(Math.abs(light(40)-light(0))<1e-6);
});

test('The coarsest foliage masks still cover part of each spray after filtering',()=>{
  const step=2**(maskMipLevels-1);
  for(const [layer,threshold] of [.524,.47].entries()){
    let covered=0;
    for(let y=0;y<512;y+=step)for(let x=0;x<512;x+=step){
      let sum=0;
      for(let row=y;row<y+step;row++){
        const start=(layer*512+row)*512+x;
        for(let j=0;j<step;j++)sum+=bytes[start+j];
      }
      if(sum/(255*step*step)>=threshold)covered++;
    }
    const fraction=covered/(512/step)**2;
    assert.ok(fraction>.2&&fraction<.7);
  }
});

test('Tree silhouettes persist and fine details taper to zero before culling',()=>{
  for(const compact of [false,true]){
    const batches=forest(trees,compact).filter(b=>b.tree);
    const crowns=batches.filter(b=>!b.fine);
    assert.equal(crowns.length,12);
    assert.equal(batches.length,crowns.length*3);
    for(const crown of crowns){
      const c=crown.vertices;
      let sprays=0;
      for(let i=0;i<c.length;i+=4*vertexFloats){
        if(c[i+3]!==3&&c[i+3]!==4)continue;
        const width=offset=>Math.hypot(...[0,1,2].map(k=>c[i+offset+k]-c[i+vertexFloats+offset+k]));
        assert.ok(width(10)>=width(0)&&width(0)>0);
        sprays++;
      }
      assert.ok(sprays>0);
      // Match each tree variant by its first root, including loop copies.
      const fine=batches.filter(b=>b.fine&&b.instances[2]===crown.instances[2]);
      assert.equal(fine.length,2);
      assert.deepEqual(fine.map(b=>b.far).sort((a,b)=>a-b),[detailDistance(compact)/2,detailDistance(compact)]);
      for(const detail of fine){
        assert.ok(detail.far<crown.far);
        assert.equal(detail.instances.length,crown.instances.length);
        for(let i=0;i<detail.instances.length;i+=8){
          for(let j=0;j<7;j++)assert.equal(detail.instances[i+j],crown.instances[i+j]);
          assert.ok(Math.abs(detail.instances[i+7]*detail.far-1)<1e-6);
          assert.ok(Math.abs(crown.instances[i+7]*detailDistance(compact)-1)<1e-6);
        }
        // Opposing vertices converge on a line. Dropping this batch loses no area.
        const v=detail.vertices;
        for(let i=0;i<v.length;i+=4*vertexFloats){
          for(let axis=10;axis<13;axis++){
            assert.equal(v[i+axis],v[i+vertexFloats+axis]);
            assert.equal(v[i+2*vertexFloats+axis],v[i+3*vertexFloats+axis]);
          }
        }
      }
    }
  }
});

test('The side planes retain trees whose tips reach the image from outside',()=>{
  const view=camera({time:0,yaw:0,pitch:0,sun:elevation});
  const visible=treeVisibility(view);
  for(const sign of [-1,1]){
    const point=offset=>Float32Array.of(...[0,1,2].map(i=>
      view[i]+20*view[12+i]+sign*(20*view[16]+offset)*view[4+i]),10);
    const bounds={reach:.25,height:1.1};
    assert.ok(visible(bounds,point(2),0));
    assert.ok(!visible(bounds,point(10),0));
  }
});

test('All instanced batches have bounded indices and sorted depth ranges for culling',()=>{
  let bytes=0;
  for(const {vertices,indices,instances} of forest(trees)){
    bytes+=vertices.byteLength+indices.byteLength+instances.byteLength;
    assert.ok(vertices.every(Number.isFinite)&&instances.every(Number.isFinite));
    assert.equal(vertices.length%vertexFloats,0);
    assert.equal(instances.length%8,0);
    assert.equal(indices.length%3,0);
    assert.ok(indices.every(i=>i<vertices.length/vertexFloats));
    for(let i=10;i<instances.length;i+=8)assert.ok(instances[i]>=instances[i-8]);
  }
  assert.ok(bytes<24*1024*1024);
});

test('A moving sun redraws the shadow atlas in small, repeatable steps',()=>{
  const sun=t=>elevation+4.1*Math.sin(2*Math.PI*t/40);
  let redraws=0;
  for(let i=1;i<=2400;i++){
    const angle=sun(i/60);
    assert.ok(Math.abs(shadowAngle(angle)-angle)<=.02+1e-9);
    if(shadowAngle(angle)!==shadowAngle(sun((i-1)/60)))redraws++;
  }
  // 16.4 degrees of travel in .04 degree steps, instead of all 2400 frames.
  assert.ok(redraws>350&&redraws<=412,redraws+' redraws');
  assert.equal(shadowAngle(sun(14)),shadowAngle(sun(14)));
});
