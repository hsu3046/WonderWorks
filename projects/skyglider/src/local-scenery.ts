// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. https://www.aib.vote
import * as T from 'three';
import type {LocalAssets} from './assets';
import {FLOWER_BEDS,SCENERY_SITES,occupiedByScenery,type LocalModel} from './local-scenery-layout.ts';
import {boulderGeometry} from './ground.ts';
import {cliffPoint} from './lanterns.ts';
import {MODEL_EXTENTS} from './scenery-scale.ts';
import {inClearing,random} from './landscape.ts';
import {seeThrough} from './underfoot.ts';
import {SHEET,createTufts,type Tuft} from './meadows.ts';
import {inAir} from './mood.ts';
import {createGroundDetailLOD,growIn} from './prop-lod.ts';
import {renderedTerrainHeight} from './terrain-surface.ts';
import {createWoodlandRill} from './woodland-rill.ts';

/** Chimney mouths in each model's own units, measured from the base centre. */
const CHIMNEY={cottage:[.43,1.84,.04],'mushroom-house':[-.51,1.84,-.06],treehouse:[.26,1.68,-.06]} as const;

const LEDGES:ReadonlyArray<{mesa:number;angle:number;y:number;model:'cottage'|'mushroom-house';size:number;turn:number}>=[
 {mesa:3,angle:.42,y:7.5,model:'cottage',size:9,turn:.1},{mesa:3,angle:.62,y:13,model:'mushroom-house',size:7,turn:-.2},{mesa:3,angle:.82,y:6.5,model:'cottage',size:7,turn:.25},
 {mesa:2,angle:-1.28,y:15,model:'cottage',size:9.4,turn:.5},{mesa:2,angle:-1.10,y:8.5,model:'mushroom-house',size:7,turn:.3},
 {mesa:1,angle:1.18,y:12,model:'mushroom-house',size:7.6,turn:-.4},{mesa:4,angle:-.72,y:14,model:'cottage',size:9.6,turn:.2},{mesa:4,angle:-.58,y:22,model:'mushroom-house',size:6.4,turn:0},
];

export interface ModelShape {parts:Array<{geometry:T.BufferGeometry;material:T.Material}>;width:number;height:number;depth:number;scale:number;}
/** Painted models keep their colour picture; its alpha marks window panes, which warm up at dusk. */
function paintedMaterial(source:T.Material|T.Material[],glow:number){
 const map=(Array.isArray(source)?source[0]:source) as T.MeshStandardMaterial,material=new T.MeshLambertMaterial({map:map.map??null,side:T.DoubleSide});
 material.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   #ifdef USE_MAP
   float pane=smoothstep(.08,.70,1.-sampledDiffuseColor.a);
   diffuseColor.rgb*=1.-pane*.85*uNight;
   totalEmissiveRadiance+=pane*mix(vec3(.55,.26,.06),vec3(${(2.35*glow).toFixed(2)},${(.98*glow).toFixed(2)},${(.20*glow).toFixed(2)}),uNight);
   #endif`);};
 return inAir(seeThrough(material));
}
/** Let a painted model shine by itself after dark. The key keeps its program apart from the plain painted one. */
export function lit(material:T.Material,name:string,light:string){
 const before=material.onBeforeCompile,key=material.customProgramCacheKey();
 material.onBeforeCompile=(s,r)=>{before.call(material,s,r);s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`outgoingLight+=uNight*diffuseColor.rgb*${light};\n#include <opaque_fragment>`);};
 material.customProgramCacheKey=()=>`${key}|${name}`;
}
/** Bake node transforms once; all copies share compact geometry, textures and materials. */
export function shapeModel(source:T.Group,size:number,axis:'x'|'y',glow=1):ModelShape{
 source.updateMatrixWorld(true);const bounds=new T.Box3().setFromObject(source),c=bounds.getCenter(new T.Vector3()),extent=bounds.getSize(new T.Vector3()),scale=size/extent[axis];
 if(!Number.isFinite(scale)||scale<=0)throw new Error('The supplied scenery has invalid bounds.');
 const parts:ModelShape['parts']=[];
 source.traverse(o=>{if(o instanceof T.Mesh){const g=(o.geometry as T.BufferGeometry).clone().applyMatrix4(o.matrixWorld);g.translate(-c.x,-bounds.min.y,-c.z);g.scale(scale,scale,scale);parts.push({geometry:g,material:paintedMaterial(o.material as T.Material,glow)});}});
 return {parts,width:extent.x*scale,height:extent.y*scale,depth:extent.z*scale,scale};
}

export function createLocalScenery(assets:LocalAssets,stone:T.Material,time:{value:number},shade:ReadonlyArray<readonly [number,number]>=[]){
 const group=new T.Group();group.name='Storybook buildings';const counts:Partial<Record<LocalModel,number>>={},foundations:Array<{name:string;x:number;z:number;base:number;spread:number;dimensions:{width:number;height:number;depth:number};scale:number;radius:number;min:number[];max:number[]}>=[];
 const cache=new Map<string,ModelShape>(),dummy=new T.Object3D(),chimneys:T.Vector3[]=[];
 function shape(name:LocalModel,size:number,axis:'x'|'y'){
  const key=`${name}-${size}-${axis}`;let value=cache.get(key);if(!value){value=shapeModel(assets.models[name],size,axis);cache.set(key,value);}return value;
 }
 for(const site of SCENERY_SITES){
  if(site.model==='tree')continue;
  const {parts,width,height:heightExtent,depth,scale}=shape(site.model,site.size,site.axis),samples:number[]=[];
  // Footings follow the visible triangulated terrain, rather than an approximate noise surface.
  const cos=Math.cos(site.yaw),sin=Math.sin(site.yaw),contactHeight=Math.min(1,heightExtent*.05);let foot=0;
  for(const part of parts){const p=part.geometry.attributes.position!;for(let i=0;i<p.count;i++)if(p.getY(i)<=contactHeight){const x=site.x+p.getX(i)*cos+p.getZ(i)*sin,z=site.z-p.getX(i)*sin+p.getZ(i)*cos;samples.push(renderedTerrainHeight(x,z)-p.getY(i));foot=Math.max(foot,Math.hypot(p.getX(i),p.getZ(i)));}}
  samples.push(renderedTerrainHeight(site.x,site.z));const low=Math.min(...samples),base=Math.max(...samples)-.08;
  const model=new T.Group();model.name=`Supplied ${site.model}`;model.position.set(site.x,base,site.z);model.rotation.y=site.yaw;
  for(const p of parts){const mesh=new T.Mesh(p.geometry,p.material);mesh.castShadow=true;mesh.receiveShadow=true;model.add(mesh);}group.add(model);
  if(site.model==='cottage'||site.model==='mushroom-house'||site.model==='treehouse'){const top=CHIMNEY[site.model];chimneys.push(new T.Vector3(site.x+(top[0]*cos+top[2]*sin)*scale,base+top[1]*scale,site.z+(-top[0]*sin+top[2]*cos)*scale));}
  if(site.model==='bridge'){
   // Separate stone supports leave the arch and water beneath it open.
   for(const sx of [-1,1])for(const sz of [-1,1]){const x=sx*width*.44,z=sz*depth*.40,wx=site.x+x*cos+z*sin,wz=site.z-x*sin+z*cos,bottom=renderedTerrainHeight(wx,wz)-.35,height=Math.max(.2,base-bottom),pier=new T.Mesh(boulderGeometry(sx+sz*3,3,.35),stone);pier.position.set(wx,base-height/2,wz);pier.scale.set(.85,height*.56,.85);pier.rotation.y=site.yaw;pier.receiveShadow=true;group.add(pier);}
  }else{
   // A grassy knoll closes the gap below rigid buildings on uneven hillsides, and rolls out into the slope.
   const height=base-low+.9,wide=Math.max(foot*1.12,Math.min(site.radius,foot*1.42)),knoll=new T.Mesh(new T.CylinderGeometry(foot*1.03,wide,height,36,6),stone),p=knoll.geometry.attributes.position!;
   for(let i=0;i<p.count;i++){const a=Math.atan2(p.getZ(i),p.getX(i)),r=Math.hypot(p.getX(i),p.getZ(i)),t=.5-p.getY(i)/height,wave=1+(.05*Math.sin(a*3+site.x)+.03*Math.sin(a*7+site.z))*(.35+t),round=r<foot*.9?r:foot*1.03+(wide-foot*1.03)*(t*(1.25-.25*t));p.setX(i,Math.cos(a)*round*wave);p.setZ(i,Math.sin(a)*round*wave);}
   knoll.geometry.computeVertexNormals();knoll.position.set(site.x,base-height/2+.03,site.z);knoll.receiveShadow=true;group.add(knoll);
  }
  model.updateWorldMatrix(true,true);const worldBounds=new T.Box3().setFromObject(model,true);
  foundations.push({name:site.model,x:site.x,z:site.z,base,spread:base-low,dimensions:{width,height:heightExtent,depth},scale,radius:site.radius,min:worldBounds.min.toArray(),max:worldBounds.max.toArray()});counts[site.model]=(counts[site.model]??0)+1;
 }
 // Tiny homes on ledges of the sheer cliffs, where nobody can walk or land.
 const ledges:T.Vector3[]=[];
 for(const home of LEDGES){
  const face=cliffPoint(home.mesa,home.angle,home.y),out=new T.Vector3(Math.sin(home.angle),0,Math.cos(home.angle)),{parts,height}=shape(home.model,home.size,'y'),yaw=home.angle+home.turn,cos=Math.cos(yaw),sin=Math.sin(yaw);
  const at=face.addScaledVector(out,home.size*.16),ledge=new T.Mesh(boulderGeometry(home.mesa+Math.round(home.angle*9),6,.60),stone);ledge.position.set(at.x,at.y-home.size*.36,at.z);ledge.scale.set(home.size*.66,home.size*.42,home.size*.62);ledge.rotation.y=yaw;ledge.receiveShadow=true;group.add(ledge);
  const model=new T.Group();model.name='Cliff home';model.position.copy(at);model.rotation.y=yaw;for(const p of parts){const mesh=new T.Mesh(p.geometry,p.material);mesh.castShadow=true;mesh.receiveShadow=true;model.add(mesh);}group.add(model);
  const top=CHIMNEY[home.model],scale=height/MODEL_EXTENTS[home.model][1];chimneys.push(new T.Vector3(at.x+(top[0]*cos+top[2]*sin)*scale,at.y+top[1]*scale,at.z+(-top[0]*sin+top[2]*cos)*scale));ledges.push(at.clone().addScaledVector(out,home.size*.4).setY(at.y+home.size*.4));
 }
 // Flowers gather in beds near doors and gazebos.
 const rng=random(20261003),tufts:Tuft[]=[];
 FLOWER_BEDS.forEach(([cx,cz],bed)=>{for(let i=0;i<20;i++){
  const a=i*2.399963+rng()*.5,r=Math.sqrt(rng())*2.5,x=cx+Math.cos(a)*r,z=cz+Math.sin(a)*r,s=.62+rng()*.42,angle=rng()*Math.PI;
  if(inClearing(x,z,14)||occupiedByScenery(x,z,.25))continue;
  tufts.push({x,y:renderedTerrainHeight(x,z)-.06,z,s,angle,kind:[SHEET.lavender,SHEET.daisy,SHEET.poppy][(bed+(i%5===0?1:0))%3]!});
 }});
 const beds=createTufts(tufts,assets.flowers,time,62,78,'Flower beds');group.add(beds.mesh);
 // Glowing mushrooms grow against tree trunks, inside discs that walking already avoids.
 const cap=shape('mushrooms',1.15,'y'),ring:T.Matrix4[]=[];
 for(const [x,z] of shade){
  const s=.75+rng()*.75;dummy.position.set(x,renderedTerrainHeight(x,z)-.10*s,z);dummy.rotation.set(0,rng()*6.28,0);dummy.scale.setScalar(s);dummy.updateMatrix();ring.push(dummy.matrix.clone());
 }
 const views=[beds.updateView];
 for(const p of cap.parts){
  const material=p.material as T.MeshLambertMaterial;lit(material,'mushrooms','vec3(1.9,1.0,.42)*smoothstep(.10,.45,diffuseColor.r-diffuseColor.b*.3)');
  const before=material.onBeforeCompile;material.onBeforeCompile=(s,r)=>{before.call(material,s,r);growIn(s,72);};
  const mesh=new T.InstancedMesh(p.geometry,material,ring.length);ring.forEach((m,i)=>mesh.setMatrixAt(i,m));mesh.castShadow=true;mesh.receiveShadow=true;mesh.name='Glowing mushrooms';group.add(mesh);views.push(createGroundDetailLOD(mesh,72,88));
 }
 counts.mushrooms=ring.length;
 group.add(createWoodlandRill());
 return {group,shape,chimneys,ledges,mushrooms:ring.map(m=>new T.Vector3().setFromMatrixPosition(m)),updateView:(camera:T.Vector3)=>views.forEach(update=>update(camera)),diagnostics:()=>({placed:{...counts},visibleFlowers:beds.mesh.count,foundations})};
}
