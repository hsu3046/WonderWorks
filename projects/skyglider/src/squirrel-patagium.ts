// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. https://www.aib.vote
import * as T from 'three';
import {noise,random,smooth} from './landscape.ts';

/** Wrist/ankle carry the open membrane; folded, it slides up to the elbow and knee and drapes along the flank. */
export interface PatagiumPose {sign:number;spread:number;fore:T.Vector3;hind:T.Vector3;elbow:T.Vector3;knee:T.Vector3;rootZ:T.Vector2;time:number;/** Rise of the shoulder and hip ends of the seam above their rest height. */rootY?:T.Vector2;}

const ROOT_X=.235,ROOT_Y=.075;
/** One analytic patch drives the skin, the groom and the tests. Its GLSL twin is below. */
export function patagiumPoint(u:number,v:number,pose:PatagiumPose,out:T.Vector3):T.Vector3 {
  const {sign,spread,fore,hind,elbow,knee,rootZ,time}=pose,bow=Math.sin(v*Math.PI),arch=Math.sin(u*Math.PI),open=smooth(0,.55,spread),fold=1-open;
  const flutter=Math.sin(v*11-time*9)*bow*u*(1-u*.25)*.014*spread,billow=arch*(.10+.90*bow)*.110*spread;
  const mix=T.MathUtils.lerp;
  const edgeX=mix(mix(elbow.x+sign*.050,fore.x,open),mix(knee.x+sign*.055,hind.x,open),v)+sign*bow*(.105*open+.085*fold);
  const edgeY=mix(mix(elbow.y-.10,fore.y,open),mix(knee.y+.02,hind.y,open),v)+bow*.115*fold;
  const edgeZ=mix(mix(elbow.z+.045,fore.z,open),mix(knee.z-.035,hind.z,open),v);
  const rise=pose.rootY?mix(pose.rootY.x,pose.rootY.y,v):0;
  return out.set(mix(sign*ROOT_X,edgeX,u),mix(ROOT_Y+rise,edgeY,u)+billow+flutter,mix(mix(rootZ.x,rootZ.y,v),edgeZ,u)+arch*spread*(v*v*.020-(1-v)*(1-v)*.030));
}
const PATCH=`
uniform vec3 wingFore,wingHind,wingElbow,wingKnee;
uniform vec2 wingRootZ,wingRootY;
uniform float wingSign,wingSpread,wingTime,wingViewport;
vec3 wingSurface(vec2 q){
  float u=q.x,v=q.y,bow=sin(v*PI),arch=sin(u*PI),open=smoothstep(0.0,.55,wingSpread),fold=1.0-open;
  float flutter=sin(v*11.0-wingTime*9.0)*bow*u*(1.0-u*.25)*.014*wingSpread,billow=arch*(.10+.90*bow)*.110*wingSpread;
  float edgeX=mix(mix(wingElbow.x+wingSign*.050,wingFore.x,open),mix(wingKnee.x+wingSign*.055,wingHind.x,open),v)+wingSign*bow*(.105*open+.085*fold);
  float edgeY=mix(mix(wingElbow.y-.10,wingFore.y,open),mix(wingKnee.y+.02,wingHind.y,open),v)+bow*.115*fold;
  float edgeZ=mix(mix(wingElbow.z+.045,wingFore.z,open),mix(wingKnee.z-.035,wingHind.z,open),v);
  return vec3(mix(wingSign*${ROOT_X},edgeX,u),mix(${ROOT_Y}+mix(wingRootY.x,wingRootY.y,v),edgeY,u)+billow+flutter,mix(mix(wingRootZ.x,wingRootZ.y,v),edgeZ,u)+arch*wingSpread*(v*v*.020-(1.0-v)*(1.0-v)*.030));
}
`;

const inner=new T.Color('#65301a'),middle=new T.Color('#874619'),edge=new T.Color('#a86226');
/** Chestnut fur by the flank warms to caramel at the rounded edge. */
function wingColor(u:number,v:number,out:T.Color):T.Color {
  return out.copy(inner).lerp(middle,smooth(.25,.72,u)).lerp(edge,smooth(.70,.97,u)*.85).lerp(inner,smooth(.68,.92,u)*Math.max(smooth(.86,.96,v),smooth(.12,.03,v))).multiplyScalar(.88+noise(u*9,v*13)*.24);
}

function membraneMaterial():T.MeshStandardMaterial {
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.90,side:T.DoubleSide});
  material.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vWingUv;').replace('#include <begin_vertex>','#include <begin_vertex>\nvWingUv=uv;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vWingUv;');
    // Thin, warm skin underneath: amber where the light comes through, browner against the body.
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
if(!gl_FrontFacing){
  float thin=smoothstep(.10,.80,vWingUv.x);
  diffuseColor.rgb=mix(vec3(.30,.095,.026),vec3(.62,.215,.050),thin);
}
`).replace('#include <opaque_fragment>',`
if(!gl_FrontFacing)outgoingLight+=diffuseColor.rgb*(reflectedLight.indirectDiffuse/max(diffuseColor.rgb,vec3(.02)))*.32;
#include <opaque_fragment>`);
  };
  material.customProgramCacheKey=()=> 'squirrel-patagium-v4';return material;
}

function dorsalGroom(pose:PatagiumPose):T.Mesh {
  const nap=6200,fringe=1900,count=nap+fringe,rng=random(pose.sign<0?4031:9265),positions=new Float32Array(count*15),roots=new Float32Array(count*15),normals=new Int8Array(count*20),colors=new Uint8Array(count*20),indices=new Uint32Array(count*9);
  const base=new T.Color(),tip=new T.Color(),light=new T.Color('#be8042');
  for(let hair=0;hair<count;hair++){
    // The last strands grow out of the free edge and dissolve the outline into soft fur.
    const outer=hair>=nap,u=outer?.955+rng()*.045:.10+Math.sqrt(rng())*.89,v=outer?.01+rng()*.98:.012+rng()*.976;
    // Hair thins out where the edge meets the ankle, so no tuft sticks through the leg.
    const seat=1-smooth(.62,.86,u)*smooth(.86,.95,v),length=(outer?.050+rng()*.055:.040+rng()*.042)*seat,width=(.0016+rng()*.0014)*seat,lift=outer?.10+rng()*.16:.24+rng()*.12;
    wingColor(u+(rng()-.5)*.08,v,base).multiplyScalar(.80+rng()*.34);tip.copy(base).lerp(light,.10+rng()*.16);
    const strand=[[-width,0,0],[width,0,0],[-width*.6,length*lift,length*.48],[width*.6,length*lift,length*.48],[0,length*lift*1.15,length]];
    for(let j=0;j<5;j++){
      const k=hair*5+j,shade=j<2?base:tip;positions.set(strand[j]!,k*3);roots.set([u,v,outer?.6+rng()*.9:.10+smooth(.5,1,u)*.35],k*3);
      if(j)roots[k*3+2]=roots[hair*15+2]!;
      normals[k*4+1]=127;colors.set([Math.min(1,shade.r)*255,Math.min(1,shade.g)*255,Math.min(1,shade.b)*255,255],k*4);
    }
    const k=hair*5;indices.set([k,k+2,k+1,k+1,k+2,k+3,k+2,k+4,k+3],hair*9);
  }
  const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.BufferAttribute(positions,3));geometry.setAttribute('wingRoot',new T.BufferAttribute(roots,3));geometry.setAttribute('normal',new T.BufferAttribute(normals,4,true));geometry.setAttribute('color',new T.BufferAttribute(colors,4,true));geometry.setIndex(new T.BufferAttribute(indices,1));
  const material=new T.MeshPhysicalMaterial({vertexColors:true,roughness:.88,side:T.DoubleSide,sheen:.30,sheenRoughness:.65,sheenColor:0xc98d58});
  const viewportHeight={value:720},spread={value:pose.spread},clock={value:0},viewport=new T.Vector4();
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{wingFore:{value:pose.fore},wingHind:{value:pose.hind},wingElbow:{value:pose.elbow},wingKnee:{value:pose.knee},wingRootZ:{value:pose.rootZ},wingRootY:{value:pose.rootY??new T.Vector2()},wingSign:{value:pose.sign},wingSpread:spread,wingTime:clock,wingViewport:viewportHeight});
    shader.vertexShader=shader.vertexShader.replace('#include <common>',`#include <common>\nattribute vec3 wingRoot;${PATCH}`);
    shader.vertexShader=shader.vertexShader.replace('#include <beginnormal_vertex>',`
vec3 wingPoint=wingSurface(wingRoot.xy);
vec3 wingU=wingSurface(wingRoot.xy-vec2(.002,0.0))-wingPoint;wingU=-wingU;
vec3 wingV=wingSurface(wingRoot.xy+vec2(0.0,.002))-wingPoint;
vec3 objectNormal=normalize(cross(wingV,wingU))*wingSign;
vec3 groomFlow=normalize(normalize(wingV)+normalize(wingU)*wingRoot.z);
vec3 groomAcross=normalize(cross(objectNormal,groomFlow));
`);
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`
float groomDepth=max(.01,-(modelViewMatrix*vec4(wingPoint,1.0)).z);
float groomScale=length(modelViewMatrix[0].xyz)*projectionMatrix[1][1]*wingViewport*.5/groomDepth,groomPixels=.020*groomScale;
float groomWidth=sign(position.x)*max(abs(position.x),min(.46/groomScale,.012));
float groomDetail=mix(.45,1.0,smoothstep(.5,1.6,groomPixels));
vec3 transformed=wingPoint+objectNormal*.0012+(groomAcross*groomWidth+objectNormal*position.y+groomFlow*position.z)*groomDetail;
`);
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',T.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;',''));
  };
  material.onBeforeRender=renderer=>{spread.value=pose.spread;clock.value=pose.time;renderer.getCurrentViewport(viewport);viewportHeight.value=viewport.w;};
  material.customProgramCacheKey=()=> 'squirrel-patagium-groom-v6';
  const mesh=new T.Mesh(geometry,material);mesh.name='Dorsal patagium fur';mesh.frustumCulled=false;mesh.receiveShadow=true;return mesh;
}

export function createPatagium(sign:number){
  const rootY=new T.Vector2(),pose:PatagiumPose={sign,rootY,spread:0,fore:new T.Vector3(),hind:new T.Vector3(),elbow:new T.Vector3(),knee:new T.Vector3(),rootZ:new T.Vector2(),time:0},group=new T.Group();group.name=sign<0?'Left patagium':'Right patagium';
  // A close patch approximation keeps the analytically attached groom above the triangulated skin.
  const rows=36,cols=20,positions:number[]=[],uv:number[]=[],colors:number[]=[],indices:number[]=[],color=new T.Color();
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    positions.push(0,0,0);uv.push(i/cols,j/rows);wingColor(i/cols,j/rows,color).multiplyScalar(.80).toArray(colors,colors.length);
    if(i<cols&&j<rows){const a=j*(cols+1)+i,b=a+cols+1;if(sign>0)indices.push(a,b,a+1,b,b+1,a+1);else indices.push(a,a+1,b,b,a+1,b+1);}
  }
  const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3).setUsage(T.DynamicDrawUsage));geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));geometry.setIndex(indices);
  const membrane=new T.Mesh(geometry,membraneMaterial());membrane.name='Patagium skin';membrane.frustumCulled=false;membrane.castShadow=true;membrane.receiveShadow=true;group.add(membrane,dorsalGroom(pose));
  const point=new T.Vector3(),vertices=geometry.getAttribute('position');
  return {group,pose,update(time:number,spread:number,fore:T.Vector3,hind:T.Vector3,elbow:T.Vector3,knee:T.Vector3,frontZ:number,hindZ:number,frontRise=0,hindRise=0){
    pose.time=time;pose.spread=spread;pose.fore.copy(fore);pose.hind.copy(hind);pose.elbow.copy(elbow);pose.knee.copy(knee);pose.rootZ.set(frontZ,hindZ);rootY.set(frontRise,hindRise);
    // Only the small supporting patch changes on the CPU; all follicles follow it on the GPU.
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){patagiumPoint(i/cols,j/rows,pose,point);vertices.setXYZ(j*(cols+1)+i,point.x,point.y,point.z);}
    vertices.needsUpdate=true;geometry.computeVertexNormals();
  }};
}
