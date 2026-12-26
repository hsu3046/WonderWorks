// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3 as V} from 'three';
import {duration,frame,journey,bridge,stops,View} from '../src/flight.ts';
import {bank,crown,centre,ground,random,TREE,TOP} from '../src/land.ts';
import {compose} from '../src/sound.ts';
import {listen} from '../../../projects/shared/tests/mixer.mjs';

const feature=new V(-2.989882861364205,28.98182539366266,59.859955528770904);
const aspects=[320/568,390/844,1,1.5,16/9,2.4];
const close=(a,b,tolerance=1e-7)=>assert.ok(Math.abs(a-b)<tolerance,a+' differs from '+b);
test('the seed, banks, snowshed and crown are deterministic',()=>{
  const r=random(172),s=random(172);
  for(let j=0;j<900;j++){
    const a=r(-430,430),b=s(-430,430);
    assert.equal(a,b);
    const x=ground(a,j-448);
    assert.ok(Number.isFinite(x));
    assert.ok(Math.abs(ground(a+.00001,j-448)-x)<.004);
  }
  for(let z=60;z<201;z+=3){
    assert.ok(bank(centre(z),z)<0);
    assert.ok(ground(centre(z),z)<0);
  }
  for(let i=29;i<TREE;i++)assert.ok(crown(i)>crown(i+1));
  assert.ok(TOP>TREE);
});
test('all camera routes clear the terrain and remain continuous, including the loop seam',()=>{
  for(const aspect of aspects){
    const span=duration;
    const sample=t=>journey(t,feature,aspect);
    let last=sample(0).pose;
    const seen=new Set();
    for(let f=0;f<=30*span;f++){
      const {pose,place}=sample(f/30);
      const {eye,subject,wide,focus,aperture}=pose;
      seen.add(place);
      assert.ok(eye.y>ground(eye.x,eye.z)+.8,'terrain at '+f/30);
      assert.ok(eye.distanceTo(subject)>7);
      assert.ok(eye.distanceTo(last.eye)<1.9,'step at '+f/30);
      assert.ok(wide>=45&&wide<=95&&focus>8&&aperture>=0&&aperture<=1);
      last=pose;
    }
    assert.equal(seen.size,stops.length);
    close(sample(0).pose.eye.distanceTo(sample(span).pose.eye),0);
    close(sample(-.001).pose.eye.distanceTo(sample(.001).pose.eye),0,.01);
  }
});
test('the hero, the star and the ornament remain framed on phone and desktop',()=>{
  for(const aspect of aspects){
    const view=new View(feature);view.size(aspect);
    for(const [index,subject] of [[0,new V(0,TOP,0)],[0,new V(0,3,0)],[2,feature],[3,new V(0,TOP,0)],[4,new V(0,80,0)]]){
      for(const t of [0,9,18,26,33,81]){
        view.go(index,t,true);view.update(t,0,false);
        const q=subject.clone().project(view.camera);
        assert.ok(Math.max(Math.abs(q.x),Math.abs(q.y))<.96&&q.z>0&&q.z<1,'framing '+aspect+' '+index);
      }
    }
  }
});
test('direct selection, reselect and look controls have no discontinuity or runaway zoom',()=>{
  const view=new View(feature);
  view.size(1.5);
  for(let i=0;i<5;i++)for(let j=0;j<5;j++){
    const a=frame(i,feature,2.8,1.5),b=frame(j,feature,2.8,1.5);
    close(bridge(a,b,0).eye.distanceTo(a.eye),0);
    close(bridge(a,b,1).eye.distanceTo(b.eye),0);
    if(i===j)close(bridge(a,b,.5).eye.distanceTo(a.eye),0);
    for(let k=0;k<=50;k++){
      const {eye}=bridge(a,b,k/50);
      assert.ok(eye.y>ground(eye.x,eye.z)+.8,'direct route '+i+' to '+j);
    }
  }
  view.update(0,0,false);view.run(0);view.update(16,.02,false);
  assert.ok(view.touring);
  view.turn(100,-60);view.scale(1e6);view.update(16.1,0,false);
  assert.equal(view.touring,false);assert.equal(view.camera.zoom,2.57);
  assert.ok(Math.abs(view.camera.rotation.x)<1.44);
  view.scale(.0001);view.update(16.2,0,false);assert.equal(view.camera.zoom,.79);
  view.go(0,17,true);view.update(17,0,true);
  assert.equal(view.camera.zoom,1);assert.equal(view.place,0);
});
test('the five ambience layers track altitude and a single input sounds once',()=>{
  const mixer=listen(compose);
  const base={wind:1.7,high:0,water:1,branch:0,calls:3,side:-1};
  assert.equal(mixer.play(base).length,0);
  assert.equal(mixer.layers.length,5);
  assert.ok(mixer.layers[3].loudness>0);
  const high={...base,water:0,high:1,calls:4};
  const hits=mixer.play(high,0);
  assert.equal(hits.length,5);
  assert.ok(hits.every(hit=>hit.pan<0&&hit.length>0));
  assert.equal(mixer.play(high,0).length,0);
  assert.equal(mixer.layers[3].loudness,0);
  const r=random(23);
  for(let f=0;f<2400;f++){
    mixer.play({wind:r(0,5.3),high:r(),water:r(),branch:r(),calls:4+Math.floor(f/73),side:r(-1,1)});
  }
});

test('snow steps alternate, and only changes of wingbeat trigger flutter',()=>{
  const recorder=listen(compose);
  const state={wind:1.7,high:0,water:0,branch:0,calls:0,side:0,footfalls:0,flutter:0,beat:0,perched:0,from:.32};
  // Match grove.hear(), which returns a new snapshot for each mixer update.
  const emit=()=>recorder.play({...state},0);
  assert.deepEqual(emit(),[]);
  for(let i=1;i<=4;i++){
    state.footfalls=i;
    const hits=emit();
    assert.equal(hits.length,10);
    assert.ok(hits.every(h=>h.kind==='burst'&&Math.sign(h.pan)===(i%2?1:-1)));
    assert.deepEqual(emit(),[]);
  }
  state.flutter=.71;state.beat++;
  const wing=emit();
  assert.equal(wing.length,2);
  assert.ok(wing.every(h=>h.pan===state.from&&h.kind==='burst'));
  assert.deepEqual(emit(),[]);
});
