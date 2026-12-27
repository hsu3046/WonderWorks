// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Read untextured surfaces from a local, self-contained GLB. Never follow linked resources.
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {rawModels} from './paths.mjs';
import {Box3, Vector3, Matrix4, Quaternion} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'meshoptimizer';

export const dir=rawModels;
export const sourceFile=code=>resolve(dir,code+'.glb');
export async function read(code){
 const b=readFileSync(sourceFile(code));
 const jl=b.readUInt32LE(12),d=JSON.parse(b.subarray(20,20+jl).toString());
 if(d.buffers.some(r=>r.uri))throw Error('Expected embedded geometry');
 d.images=[];d.textures=[];d.samplers=[];d.animations=[];
 d.materials=d.materials?.map(mat=>({name:mat.name}));
 // Material-only declarations no longer apply to a geometry-only parse.
 for(const key of ['extensionsUsed','extensionsRequired']){
  if(d[key])d[key]=d[key].filter(name=>!name.startsWith('KHR_materials_')&&name!=='KHR_texture_transform')
 }
 const binary=b.subarray(28+jl);
 const doc=glb(d,binary);
 const {scene}=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(doc.buffer.slice(doc.byteOffset,doc.byteOffset+doc.byteLength),'');
 scene.updateMatrixWorld(true);
 const all=[];
 scene.traverse(n=>{if(n.isMesh){
  const g=n.geometry.clone().applyMatrix4(n.matrixWorld);
  if(!g.attributes.normal)g.computeVertexNormals();
  const ix=g.index?Uint32Array.from(g.index.array):Uint32Array.from({length:g.attributes.position.count},(_,i)=>i);
  if(n.matrixWorld.determinant()<0)for(let i=0;i<ix.length;i+=3)[ix[i],ix[i+2]]=[ix[i+2],ix[i]];
  all.push({name:n.name,index:all.length,mat:n.material.name,g,ix,kind:'stone'});
 }});
 return all;
}
export function glb(d,b){
 const j=Buffer.from(JSON.stringify(d));
 const json=Buffer.alloc((j.length+3)&~3,32);j.copy(json);
 const head=Buffer.alloc(20),tail=Buffer.alloc(8);
 head.write('glTF');head.writeUInt32LE(2,4);head.writeUInt32LE(28+json.length+b.length,8);head.writeUInt32LE(json.length,12);head.write('JSON',16);
 tail.writeUInt32LE(b.length);tail.write('BIN\0',4);
 return Buffer.concat([head,json,tail,b]);
}
export function bounds(parts,filter=()=>true){
 const box=new Box3(),v=new Vector3();
 for(const a of parts){
  const p=a.g.attributes.position;
  for(const i of a.ix){v.fromBufferAttribute(p,i);if(filter(v,a))box.expandByPoint(v)}
 }
 const size=box.getSize(new Vector3()),center=box.getCenter(new Vector3());
 return {box,min:box.min,max:box.max,size,center}
}
export function transform(parts,fn){for(const a of parts)fn(a.g)}
export function turn(parts,angle,axis='Y'){transform(parts,g=>g['rotate'+axis](angle))}
export function align(parts,up){
 const rot=new Matrix4().makeRotationFromQuaternion(new Quaternion().setFromUnitVectors(up.normalize(),new Vector3(0,1,0)));
 transform(parts,g=>g.applyMatrix4(rot))
}
export function fit(parts,height,width,depth){
 const {min,size,center}=bounds(parts);
 const k=height/size.y;
 transform(parts,g=>g.translate(-center.x,-min.y,-center.z).scale(width?width/size.x:k,k,depth?depth/size.z:k))
}
export function cut(parts,keep){
 for(const a of parts){
  const p=a.g.attributes.position,ix=a.ix,v=new Vector3(),next=new Uint32Array(ix.length);let n=0;
  for(let i=0;i<ix.length;i+=3){
   const x=ix[i],y=ix[i+1],z=ix[i+2];
   v.set(p.getX(x)+p.getX(y)+p.getX(z),p.getY(x)+p.getY(y)+p.getY(z),p.getZ(x)+p.getZ(y)+p.getZ(z)).multiplyScalar(1/3);
   if(keep(v,a)) {next[n++]=x;next[n++]=y;next[n++]=z}
  }
  a.ix=next.slice(0,n);
 }
 return parts.filter(a=>a.ix.length);
}
export function profile(parts,steps=12){
 const {size,min}=bounds(parts);
 console.log('xyz min,size',...min.toArray().concat(size.toArray()).map(x=>x.toFixed(3)));
 const p=Array.from({length:steps},()=>new Box3()),v=new Vector3();
 for(const a of parts)for(const i of a.ix){
  v.fromBufferAttribute(a.g.attributes.position,i);
  p[Math.max(0,Math.min(steps-1,Math.floor((v.y-min.y)*steps/size.y)))].expandByPoint(v)
 }
 console.log(p.map((b,i)=>b.isEmpty()?'_':([b.min.x,b.max.x,b.min.z,b.max.z].map(v=>v.toFixed(2)).join(','))).join(' | '));
}
