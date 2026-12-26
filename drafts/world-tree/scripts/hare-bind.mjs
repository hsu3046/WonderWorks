// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Bind the heel and toes of the seated snow hare. Its two paws overlap
// the belly in profile but connect to the haunch only behind the hock.
// Flood the surface from each toe, crossing coincident UV seams.
import assert from 'node:assert/strict';

export function rearFeet(position,index){
  const n=position.length/3,parent=new Uint32Array(n+1);
  const seam=new Map(),seeds=[],ids=new Uint32Array(n);
  let next=0;
  const root=i=>parent[i]===i?i:parent[i]=root(parent[i]);
  const join=(a,b)=>{
    if(parent[a]&&parent[b])parent[root(b)]=root(a);
  };
  for(let i=0;i<n;i++){
    const x=position[i*3],y=position[i*3+1],z=position[i*3+2];
    if(z<-.264||z>.111||y>(z>-.102?-.373:-.4055)||Math.abs(x)<.091)continue;
    // Index zero can be a valid vertex, hence one-based indices.
    const xyz=position.subarray(i*3,i*3+3);
    const key=Array.from(xyz,x=>Math.round(x*65534)).join();
    const id=ids[i]=seam.get(key)??++next;
    seam.set(key,id);
    if(xyz[1]<-.458&&xyz[2]>-.03)seeds.push(id);
  }
  for(let i=1;i<=next;i++)parent[i]=i;
  for(let i=0;i<index.length;i+=3){
    const a=ids[index[i]],b=ids[index[i+1]],c=ids[index[i+2]];
    if(a&&b)join(a,b);
    if(a&&c)join(a,c);
    if(b&&c)join(b,c);
  }
  const groups=new Set(seeds.map(root));
  assert.equal(groups.size,2,'Both long hind paws must be isolated from the body');
  const weights=Uint8Array.from(ids,i=>i&&groups.has(root(i))?255:0);
  const count=weights.reduce((t,w)=>t+Number(w>0),0);
  assert.ok(count>740&&count<1240,'Unexpected number of articulated toe vertices '+count);
  return Buffer.from(weights);
}
