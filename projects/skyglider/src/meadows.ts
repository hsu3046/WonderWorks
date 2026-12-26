// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. https://www.aib.vote
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {CLEARINGS,noise,random,smooth,terrainHeight} from './landscape.ts';
import {createGroundDetailLOD,growIn} from './prop-lod.ts';
import {occupiedByScenery,SCENERY_SITES} from './local-scenery-layout.ts';
import {inStream} from './streams.ts';
import {renderedTerrainHeight} from './terrain-surface.ts';
import {inAir} from './mood.ts';
import {partUnder} from './underfoot.ts';

export const MEADOWS=[{x:-32,z:61,r:25},{x:10,z:60,r:22},{x:-118,z:-98,r:31},{x:120,z:-134,r:34},{x:-19,z:-271,r:27},{x:40,z:-351,r:32},{x:96,z:-392,r:33}] as const;
export function meadowCoverage(x:number,z:number){
  let cover=0;
  for(const m of MEADOWS){const d=Math.hypot(x-m.x,(z-m.z)*1.16)+(noise(x*.09,z*.09)-.5)*7;cover=Math.max(cover,1-smooth(m.r*.45,m.r,d));}
  for(const c of CLEARINGS)cover*=smooth(5,12,Math.hypot(x-c.x,z-c.z));
  return cover;
}
export const meadowGLSL=`
float meadowNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(fract(sin(dot(i,vec2(127.1,311.7)))*43758.5453),fract(sin(dot(i+vec2(1.,0.),vec2(127.1,311.7)))*43758.5453),f.x),mix(fract(sin(dot(i+vec2(0.,1.),vec2(127.1,311.7)))*43758.5453),fract(sin(dot(i+1.,vec2(127.1,311.7)))*43758.5453),f.x),f.y);}
float meadowCoverage(vec2 p){float cover=0.;float variation=(meadowNoise(p*.09)-.5)*7.;
${MEADOWS.map(m=>`cover=max(cover,1.-smoothstep(${m.r*.45},${m.r.toFixed(1)},length((p-vec2(${m.x.toFixed(1)},${m.z.toFixed(1)}))*vec2(1.,1.16))+variation));`).join('\n')}
${CLEARINGS.map(c=>`cover*=smoothstep(5.,12.,distance(p,vec2(${c.x.toFixed(1)},${c.z.toFixed(1)})));`).join('\n')}
return cover;}
`;

/** Columns of the painted flower sheet. */
export const SHEET={daisy:0,poppy:1,lavender:2,fern:3} as const;
export interface Tuft {x:number;y:number;z:number;s:number;angle:number;kind:number;/** Growing direction on a cliff face; straight up when absent. */lean?:T.Vector3;}
/** Crossed painted cards; the column of the sheet and a small tint travel with each instance. */
export function createTufts(tufts:readonly Tuft[],sheet:T.Texture,time:{value:number},enter:number,exit:number,name:string){
  const a=new T.PlaneGeometry(1.56,1.42,1,2).translate(0,.71,0),b=a.clone().rotateY(Math.PI/2),geometry=mergeGeometries([a,b])!;a.dispose();b.dispose();
  // Light every card from above like the turf it grows from.
  const normal=geometry.attributes.normal!;for(let i=0;i<normal.count;i++)normal.setXYZ(i,0,1,0);
  const material=new T.MeshLambertMaterial({map:sheet,alphaTest:.42,side:T.DoubleSide});
  material.onBeforeCompile=s=>{s.uniforms.uTime=time;growIn(s,enter);partUnder(s,.78,1.42);
    s.vertexShader='uniform float uTime;varying float vRoot;\n'+s.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
      vMapUv.x=(vMapUv.x*.97+.015+floor(instanceColor.r*8.+.5))*.25;`).replace('#include <begin_vertex>',`#include <begin_vertex>
      vRoot=position.y;
      transformed.x+=sin(uTime*1.1+instanceMatrix[3].x*.23+instanceMatrix[3].z*.17)*.045*position.y*position.y;`);
    s.fragmentShader='varying float vRoot;\n'+s.fragmentShader.replace('#include <color_fragment>','diffuseColor.rgb*=smoothstep(-.25,.75,vRoot)*mix(vec3(1.),vec3(.70,.80,.98),uNight);').replace('#include <normal_fragment_begin>','vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;')
      .replace('#include <opaque_fragment>','outgoingLight+=diffuseColor.rgb*.12*(1.-uNight*.8);\n#include <opaque_fragment>');};
  const mesh=new T.InstancedMesh(geometry,inAir(material),tufts.length),dummy=new T.Object3D(),column=new T.Color(),tilt=new T.Quaternion();mesh.name=name;
  tufts.forEach((l,i)=>{dummy.position.set(l.x,l.y,l.z);dummy.rotation.set(0,l.angle,0);if(l.lean)dummy.quaternion.premultiply(tilt.setFromUnitVectors(T.Object3D.DEFAULT_UP,l.lean));dummy.scale.setScalar(l.s);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);mesh.setColorAt(i,column.setRGB(l.kind/8,0,0,T.LinearSRGBColorSpace));});
  mesh.receiveShadow=true;return {mesh,updateView:createGroundDetailLOD(mesh,enter,exit),count:tufts.length};
}
/** Drifts of one flower at a time, rather than an even mixture. */
function flowerAt(x:number,z:number,pick:number){
  const drift=noise(x*.115+40,z*.115)*.72+pick*.28;return drift<.40?SHEET.daisy:drift<.53?SHEET.poppy:drift<.70?SHEET.lavender:pick<.55?SHEET.daisy:SHEET.fern;
}
export function createMeadows(sheet:T.Texture,time:{value:number}){
  const rng=random(10791),tufts:Tuft[]=[];
  for(const m of MEADOWS)for(let i=0;i<460;i++){
    const a=rng()*Math.PI*2,r=Math.sqrt(rng())*m.r,x=m.x+Math.cos(a)*r,z=m.z+Math.sin(a)*r/1.16,y=terrainHeight(x,z);
    if(meadowCoverage(x,z)<.4||y<3||Math.abs(terrainHeight(x+1,z)-y)>.7||Math.abs(terrainHeight(x,z+1)-y)>.7)continue;
    const size=.58+rng()*.55,angle=rng()*Math.PI;
    if(!occupiedByScenery(x,z,.4)&&!inStream(x,z,.3))tufts.push({x,y:y-.07,z,s:size,angle,kind:flowerAt(x,z,(size-.58)/.55)});
  }
  // Garlands around the landing places and front doors. The middle of each clearing stays open.
  const near=(cx:number,cz:number,inner:number,outer:number,count:number)=>{for(let i=0;i<count;i++){
    const a=rng()*Math.PI*2,r=inner+Math.sqrt(rng())*(outer-inner),x=cx+Math.cos(a)*r,z=cz+Math.sin(a)*r,y=renderedTerrainHeight(x,z),size=.42+rng()*.50,angle=rng()*Math.PI,pick=rng();
    if(y<3||noise(x*.16+7,z*.16)<.40||Math.abs(renderedTerrainHeight(x+1,z)-y)>.7||Math.abs(renderedTerrainHeight(x,z+1)-y)>.7||occupiedByScenery(x,z,.2)||inStream(x,z,.3))continue;
    tufts.push({x,y:y-.07,z,s:size,angle,kind:flowerAt(x,z,pick)});
  }};
  for(const c of CLEARINGS)near(c.x,c.z,4.5,24,330);
  for(const s of SCENERY_SITES)if(s.kind==='home')near(s.x,s.z,s.radius,s.radius+11,130);
  return createTufts(tufts,sheet,time,65,85,'Painted wildflowers');
}

const GRASS_REACH=30;
/** Short grass around the landing places, drawn only close by. */
export function createGrass(time:{value:number}){
  const rng=random(6607),position:number[]=[],normal:number[]=[],colour:number[]=[],index:number[]=[];
  for(let i=0;i<9;i++){
    const a=rng()*6.283,r=Math.sqrt(rng())*.34,x=Math.cos(a)*r,z=Math.sin(a)*r,turn=rng()*6.283,w=.022+rng()*.018,h=.20+rng()*.24,lean=.10+rng()*.16,c=Math.cos(turn),s=Math.sin(turn),k=position.length/3;
    position.push(x-c*w,-.04,z-s*w,x+c*w,-.04,z+s*w,x-c*w*.7-s*lean*.35,h*.62,z-s*w*.7+c*lean*.35,x+c*w*.7-s*lean*.35,h*.62,z+s*w*.7+c*lean*.35,x-s*lean,h,z+c*lean);
    for(const t of [0,0,.62,.62,1]){normal.push(0,1,0);const v=.42+.75*t;colour.push(.250*v,.285*v,.050*v);}
    index.push(k,k+1,k+3,k,k+3,k+2,k+2,k+3,k+4);
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(position,3));g.setAttribute('normal',new T.Float32BufferAttribute(normal,3));g.setAttribute('color',new T.Float32BufferAttribute(colour,3));g.setIndex(index);
  const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  material.onBeforeCompile=s=>{s.uniforms.uTime=time;growIn(s,GRASS_REACH);partUnder(s,.40,.44);s.vertexShader='uniform float uTime;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      transformed.x+=sin(uTime*1.4+instanceMatrix[3].x*.6+instanceMatrix[3].z*.4)*.22*max(position.y,0.)*max(position.y,0.);`);
    s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb*=mix(vec3(1.),vec3(.62,.78,1.06),uNight);').replace('#include <normal_fragment_begin>','vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;');};
  const places:T.Matrix4[]=[],dummy=new T.Object3D();
  for(const c of CLEARINGS)for(let i=0;i<1500;i++){
    const a=rng()*Math.PI*2,r=Math.sqrt(rng())*23,x=c.x+Math.cos(a)*r,z=c.z+Math.sin(a)*r,y=renderedTerrainHeight(x,z),s=.75+rng()*.75;
    if(y<3||Math.abs(renderedTerrainHeight(x+1,z)-y)>.8||Math.abs(renderedTerrainHeight(x,z+1)-y)>.8||occupiedByScenery(x,z,.1)||inStream(x,z))continue;
    dummy.position.set(x,y,z);dummy.rotation.y=rng()*6.283;dummy.scale.set(s,s*(.7+rng()*.5),s);dummy.updateMatrix();places.push(dummy.matrix.clone());
  }
  const mesh=new T.InstancedMesh(g,inAir(material),places.length);places.forEach((m,i)=>mesh.setMatrixAt(i,m));mesh.receiveShadow=true;mesh.name='Short grass';
  return {mesh,updateView:createGroundDetailLOD(mesh,GRASS_REACH,GRASS_REACH+6)};
}
