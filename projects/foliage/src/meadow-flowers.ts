// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import {random,smooth} from './state.ts';

import specimens from './meadow.json' with {type:'json'};

// Scatter over the entire visible slope. Neighbours favour the same colour,
// with smaller contrasting drifts winding through each larger patch.
export function meadowDrifts(groundY:(x:number,z:number)=>number){
 const rng=random(7291),o=new T.Object3D();
 const groups=[
  {tones:['#ff3642','#ff6840','#ff95b6'],height:1.13},
  {tones:['#fffdf2','#ffcf18','#fff5c3'],height:.91},
  {tones:['#7350ff','#4385ff','#d53bb5'],height:1.01},
 ];
 const meshes=specimens.map(data=>{
  const geometry=new T.BufferGeometryLoader().parse(data);
  geometry.computeVertexNormals();
  const mesh=new T.InstancedMesh(geometry,new T.MeshStandardMaterial({
   side:T.DoubleSide,roughness:.88,vertexColors:true,
  }),5600);
  mesh.count=0;mesh.name=data.name;mesh.receiveShadow=true;
  return mesh;
 });
 for(let i=0;i<groups.length;i++){
  const mesh=meshes[i],group=groups[i];
  for(let patch=0;patch<400;patch++){
   const a=rng()*Math.PI*2,r=patch<240?Math.sqrt(rng())*16:16+rng()*18;
   const x=r*Math.cos(a),z=r*Math.sin(a),angle=rng()*Math.PI*2;
   const tone=Math.floor(rng()*3),height=.8+.36*rng();
   for(let j=0;j<14;j++){
    const along=(rng()-.5)*3.4,across=(rng()-.5)*1.7;
    const px=x+along*Math.cos(angle)-across*Math.sin(angle);
    const pz=z+along*Math.sin(angle)+across*Math.cos(angle);
    const distance=Math.hypot(px,pz);
    if(distance<1.05)continue;
    o.position.set(px,groundY(px,pz)-.043,pz);
    o.rotation.set((rng()-.5)*.31,rng()*Math.PI*2,(rng()-.5)*.37,'YXZ');
    const width=(1.12+rng()*.78)*(1+smooth(12,28,distance)*.48);
    o.scale.set(width,(.72+rng()*.62)*height*group.height,width);
    o.updateMatrix();mesh.setMatrixAt(mesh.count,o.matrix);
    const colour=new T.Color(group.tones[rng()<.86?tone:Math.floor(rng()*3)]);
    mesh.setColorAt(mesh.count++,colour.offsetHSL((rng()-.5)*.025,0,(rng()-.5)*.095));
   }
  }
 }
 return meshes;
}
