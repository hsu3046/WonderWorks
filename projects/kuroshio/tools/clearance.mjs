// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Compare the body paths in metres. Uses the actual local animation clips and joint weights.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as T from 'three';
import {loader,largeFish} from '../src/animals.ts';
import {lighting} from '../src/light.ts';
import {createWhales} from '../src/whales.ts';

globalThis.self=globalThis;
globalThis.ProgressEvent=class {constructor(type,init){Object.assign(this,init,{type})}};
const buffers={
  async loadAsync(id) {
    const b=await readFile(new URL('../public/'+id,import.meta.url));
    const len=b.readUInt32LE(12),doc=JSON.parse(b.subarray(20,20+len));
    doc.buffers[0].uri='data:application/octet-stream;base64,'+b.subarray(len+28).toString('base64');
    // Do not decode a WebP in Node. All animation, geometry and scale remain intact.
    delete doc.materials[0].pbrMetallicRoughness.baseColorTexture;
    const animal=await loader().parseAsync(JSON.stringify(doc),'');
    animal.scene.getObjectByProperty('isSkinnedMesh',true).material.map=new T.Texture();
    return animal;
  }
};
const scene=new T.Scene(),light=lighting();
const whales=createWhales(scene,light);
const update=await largeFish(scene,light,buffers,whales);
const models=scene.children.slice(2);
const centres=whales.map(w=>w.spine.map(()=>new T.Vector3()));
const found=new Map();
function check(label,d,t){
  if(!found.has(label)||d<found.get(label).d)found.set(label,{d:+d.toFixed(3),t:+t.toFixed(3)});
}
const n=Number(process.argv[2]||180);
const detailed=process.argv.includes('--surface');
const points=models.map(m=>m.getObjectByProperty('isMesh',true));
const local=new T.Vector3(),world=new T.Vector3();
function inspect(id,t,frame){
  const mesh=points[id],pos=mesh.geometry.attributes.position;
  const phase=mesh.material.uniforms.uPhase?.value??0;
  const near=centres.map((arr,k)=>arr.map((p,j)=>({
    p,r:Math.min(.8,.157+Math.max(0,21-j)*.084)*(k?.79:1)
  })).filter(v=>v.p.distanceTo(models[id].position)<3.05));
  for(let j=(frame+80)%23;j<pos.count;j+=23){
    local.fromBufferAttribute(pos,j);
    if(mesh.isSkinnedMesh)mesh.applyBoneTransform(j,local);
    else {
      const time=phase+t*(2.09+.078*phase)+.14*Math.sin(t*1.03+phase);
      const span=Math.max(0,Math.abs(local.x)-.105),u=span/.685;
      const angle=-.023+(.39+.47*u)*Math.sin(time-u*1.35+1.63*local.z);
      local.x=Math.sign(local.x)*(Math.min(.105,Math.abs(local.x))+span*Math.cos(angle));
      local.y+=span*Math.sin(angle)-.039*Math.sin(time);
      const aft=T.MathUtils.clamp((-local.z-.32)/1.55,0,1);
      local.x+=aft*aft*.19*Math.sin(.626*time+3.3*local.z);
      local.y+=aft*.146*Math.sin(local.z*2.47+time-.3);
    }
    world.copy(local).applyMatrix4(mesh.matrixWorld);
    const {x,y,z}=world;
    check('floor '+id,y-.34,t);
    check('window '+id,-z,t);
    check('surface '+id,10-y,t);
    if(x<-9&&z>-12&&z<-1.9)check('tunnel '+id,Math.hypot(x+13.85,y-.19)-4.13,t);
    for(const arr of near)for(const {p,r} of arr)check('trunk '+id,p.distanceTo(world)-r,t);
  }
}
for(let i=-80;i<=n*10;i++){
  const t=i/10;
  for(const [k,w] of whales.entries()){
    w.update(t);
    centres[k].forEach((p,j)=>p.setFromMatrixPosition(w.spine[j]));
  }
  update(t);
  if(detailed)scene.updateMatrixWorld(true);
  for(const [id,r] of models.entries()){
    const p=r.position;
    if(detailed)inspect(id,t,i);
    check('bottom '+id,p.y-.34,t);
    for(let a=0;a<id;a++){
      const q=models[a].position;
      check('pair '+a+'-'+id,p.distanceTo(q),t);
    }
    for(const arr of centres){
      for(const [k,q] of arr.entries()){
        const gap=p.distanceTo(q);
        check('spine '+id,gap-(k<14?.78:k<19?.51:.23),t);
      }
    }
  }
}
assert.equal(models.length,15);
assert.ok(Number.isFinite(n)&&n>=0);
for(const [label,{d,t}] of found) {
  assert.ok(Number.isFinite(d),label);
  if(label.startsWith('pair '))assert.ok(d>.75,`${label} at ${t}s • ${d}m`);
  if(/^(floor|window|trunk|surface|tunnel) /.test(label))
    assert.ok(d>0,`${label} at ${t}s • ${d}m`);
}
console.log('The closest passes',Object.fromEntries([...found].sort((a,b)=>a[1].d-b[1].d).slice(0,24)));
