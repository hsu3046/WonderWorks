import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as THREE from 'three';
import {RenderGate,realtimeOptions,postPlan,ResolutionBudget,resizePreview} from '../src/core/realtime.js';
import {clusterIndex,splitFoliage,prepareGeometryLOD} from '../src/core/geometry-lod.js';
import {encodeSDF,decodeSDF,sdfKey} from '../src/core/sdf-cache.js';

test('offline and original preview retain full quality path',()=>{
  for(const mode of ['still','render'])assert.equal(realtimeOptions(new URLSearchParams(),mode,'preview').enabled,false);
  assert.equal(realtimeOptions(new URLSearchParams('opt=0'),'dev','preview').enabled,false);
  assert.equal(realtimeOptions(new URLSearchParams(),'dev','final').enabled,false);
  assert.equal(realtimeOptions(new URLSearchParams(),'dev','preview').enabled,true);
});
test('reflection/shadow refresh on movement, rate-limit animation and retain paused content',()=>{
  const gate=new RenderGate(50);
  assert.equal(gate.needs(0,1,'camera-a'),true);
  assert.equal(gate.needs(16,2,'camera-a'),false);
  assert.equal(gate.needs(20,2,'camera-b'),true);
  assert.equal(gate.needs(1000,2,'camera-b'),false);
  assert.equal(gate.needs(1001,3,'camera-b'),true);
  gate.invalidate();assert.equal(gate.needs(1002,3,'camera-b'),true);
});
test('post graph distinguishes no effects, clarity only, bloom and both',()=>{
  assert.deepEqual(postPlan(0,0),{down:0,up:false,local:false});
  assert.deepEqual(postPlan(0,.5),{down:4,up:false,local:true});
  assert.deepEqual(postPlan(.06,0),{down:7,up:true,local:false});
  assert.deepEqual(postPlan(.06,.5),{down:7,up:true,local:true});
});
test('SDF binary cache losslessly roundtrips typed geometry and rejects corruption',()=>{
  const g=new THREE.SphereGeometry(1,12,8);g.setAttribute('color',new THREE.BufferAttribute(new Float32Array(g.attributes.position.count*3).fill(.375),3));
  const data=encodeSDF(g),copy=decodeSDF(THREE,data);
  for(const name of ['position','normal','color'])assert.deepEqual(copy.attributes[name].array,g.attributes[name].array);
  assert.deepEqual([...copy.index.array],[...g.index.array]);
  assert.throws(()=>decodeSDF(THREE,data.slice(0,-4)));
  const bad=data.slice(0);new Uint32Array(bad,0,1)[0]=0;assert.throws(()=>decodeSDF(THREE,bad));
  assert.notEqual(sdfKey('x',null,[0,0,0],[1,1,1],.01,{}),sdfKey('x',null,[0,0,0],[1,1,1],.02,{}));
});
test('index LOD keeps source attributes immutable and emits valid nondegenerate faces',()=>{
  const g=new THREE.SphereGeometry(1,64,32), before=g.attributes.position.array.slice();
  const low=clusterIndex(g,.12);
  assert.ok(low.count<g.index.count);assert.ok(low.count>0);assert.deepEqual(g.attributes.position.array,before);
  for(let i=0;i<low.count;i+=3){const [a,b,c]=low.array.subarray(i,i+3);assert.ok(a<before.length/3&&b<before.length/3&&c<before.length/3);assert.notEqual(a,b);assert.notEqual(b,c);assert.notEqual(a,c);}
});
test('spatial batches preserve every foliage transform and paired shader attribute',()=>{
  const root=new THREE.Group(),g=new THREE.PlaneGeometry(1,1),n=2050;
  const custom=new Float32Array(n),m=new THREE.InstancedMesh(g,new THREE.MeshBasicMaterial(),n);m.name='leaves_maple_far';
  for(let i=0;i<n;i++){m.setMatrixAt(i,new THREE.Matrix4().makeTranslation(i*.1,0,0));custom[i]=i;}
  g.setAttribute('aFol',new THREE.InstancedBufferAttribute(custom,1));root.add(m);
  const cells=splitFoliage(root);assert.ok(cells.length>1);assert.equal(cells.reduce((s,c)=>s+c.total,0),n);
  const seen=new Set();for(const {mesh} of cells)for(let i=0;i<mesh.count;i++){const id=mesh.geometry.attributes.aFol.getX(i);seen.add(id);assert.ok(Math.abs(mesh.instanceMatrix.array[i*16+12]-id*.1)<.0001);}
  assert.equal(seen.size,n);
});


test('adaptive resolution has bounded scale and cooldown rather than frame-by-frame resizing',()=>{
  const b=new ResolutionBudget();for(let i=0;i<44;i++)assert.equal(b.observe(90,i*100),1);
  assert.equal(b.observe(90,4500),.9);
  for(let i=0;i<30;i++)assert.equal(b.observe(90,4600+i*10),.9);
  for(let i=0;i<600;i++)b.observe(90,9000+i*100);
  assert.equal(b.scale,.65);assert.equal(b.observe(NaN,80000),.65);
});

test('responsive preview preserves aspect within one pixel and stays within the 1080p budget', async () => {
  const {previewSize} = await import('../src/core/realtime.js');
  for(const [w,h,dpr] of [[390,844,3],[844,390,2],[1280,720,1],[3840,2160,2],[320,480,1]]) {
    const [x,y] = previewSize(w,h,dpr);
    assert.ok(x*y<=1920*1080 && x<=2*w && y<=2*h);
    assert.ok(Math.abs(x*h-y*w) <= Math.max(w,h));
  }
  assert.deepEqual(previewSize(1352,695,2),[2008,1032]);
  assert.deepEqual(previewSize(0,0,2),[2,2]);
});

test('sustained sub-10 fps playback reaches the existing floor in one resize and recovers gradually', () => {
  const b = new ResolutionBudget();
  let now = 5000;
  for (let i=0; i<7; i++) assert.equal(b.observe(160, now+=160), 1);
  assert.equal(b.observe(160, now+=160), .65);
  for (let i=0; i<199; i++) assert.equal(b.observe(20, now+=20), .65);
  assert.equal(b.observe(20, now+=20), .7);
  for (let i=0; i<10; i++) assert.equal(b.observe(160, now+=160), .7);
});

test('short stalls, cuts and invalid samples break the emergency downscale streak', () => {
  for (const interval of [16, 99, 0, -1, 501, Infinity, NaN]) {
    const b = new ResolutionBudget();
    let now = 5000;
    for (let i=0; i<7; i++) assert.equal(b.observe(120, now+=120), 1);
    assert.equal(b.observe(interval, now+=120), 1);
    for (let i=0; i<7; i++) assert.equal(b.observe(120, now+=120), 1);
    assert.equal(b.observe(100, now+=100), .65);
  }
});

function previewFixture() {
  const events = [];
  const renderer = {
    domElement: { width: 1280, height: 720 },
    setSize(width, height, css) {
      Object.assign(this.domElement, { width, height });
      events.push(['canvas', width, height, css]);
    },
  };
  const pipeline = {
    w: 1280, h: 720,
    setSize(w, h) {
      Object.assign(this, { w, h });
      events.push(['scene', w, h]);
    },
  };
  const ctx = { renderer, resizeTargets: [(w, h) => events.push(['reflection', w, h])] };
  return { events, resize: (w, h, scale) => resizePreview(ctx, pipeline, w, h, scale) };
}

test('adaptive scaling, pause and resume leave the canvas backing store untouched', () => {
  const { events, resize } = previewFixture();
  assert.equal(resize(1280, 720, 1), false);
  assert.equal(resize(1280, 720, .65), true);
  assert.equal(resize(1280, 720, .65), false);
  assert.equal(resize(1280, 720, 1), true);
  assert.equal(resize(1280, 720, .65), true);
  assert.deepEqual(events, [
    ['scene', 832, 468], ['reflection', 832, 468],
    ['scene', 1280, 720], ['reflection', 1280, 720],
    ['scene', 832, 468], ['reflection', 832, 468],
  ]);
});

test('a viewport change updates the canvas once and uses the current scale for offscreen targets', () => {
  const { events, resize } = previewFixture();
  assert.equal(resize(652, 1412, .9), true);
  assert.equal(resize(652, 1412, .9), false);
  assert.deepEqual(events, [
    ['canvas', 652, 1412, false], ['scene', 587, 1271], ['reflection', 587, 1271],
  ]);
  // A new viewport can already match the previous internal resolution.
  assert.equal(resize(587, 1271, 1), false);
  assert.deepEqual(events.slice(3), [['canvas', 587, 1271, false]]);
});

test('repeated non-indexed meshes save work at distance and recover near the camera',async()=>{
  const scene=new THREE.Scene();
  const source=new THREE.SphereGeometry(.2,10,7).toNonIndexed();
  const tiles=new THREE.InstancedMesh(source,new THREE.MeshBasicMaterial(),1000);
  scene.add(tiles);
  const camera=new THREE.PerspectiveCamera(45,1,.1,1000);
  const lod=await prepareGeometryLOD(scene);
  camera.position.z=100;
  lod.update(camera,720,false,true);
  assert.ok(tiles.geometry.index.count<source.attributes.position.count);
  assert.equal(tiles.geometry.attributes.position,source.attributes.position);
  camera.position.z=.4;
  lod.update(camera,720,false,true);
  assert.equal(tiles.geometry,source);
  assert.equal(source.index,null);
  lod.dispose();
});

test('distant hall fittings and small reflection details restore without losing lights',async()=>{
  const scene=new THREE.Scene(),interior=new THREE.Group();
  interior.name='interior';
  const fitting=new THREE.Mesh(new THREE.BoxGeometry()),lamp=new THREE.PointLight();
  const moss=fitting.clone();moss.name='mossClumps';
  scene.add(interior,moss);interior.add(fitting,lamp);
  const camera=new THREE.PerspectiveCamera();
  camera.position.z=100;
  const lod=await prepareGeometryLOD(scene);
  lod.update(camera,360,true,true);
  assert.ok(!fitting.visible && !moss.visible && lamp.visible);
  lod.update(camera,720,false,true);
  assert.ok(!fitting.visible && moss.visible);
  lod.update(camera,720,false,false);
  assert.ok(fitting.visible && moss.visible);
  lod.dispose();
});

test('preview probes contain two distinct RGBA16F light maps',()=>{
  const buffers=['hall','interior'].map(name=>{
    const path=new URL('../public/generated/probes/'+name+'.bin.gz',import.meta.url);
    const raw=gunzipSync(readFileSync(path));
    assert.equal(raw.length,384*512*8);
    assert.ok(raw.some(v=>v!==0));
    return raw;
  });
  assert.ok(!buffers[0].equals(buffers[1]));
});
