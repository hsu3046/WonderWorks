// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. https://www.aib.vote
// Paper lanterns, the cords they hang from, and the rope bridge.
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {mesas,random} from './landscape.ts';
import {seeThrough} from './underfoot.ts';
import {inAir,mood,pointScale} from './mood.ts';
import {renderedTerrainHeight} from './terrain-surface.ts';
import {FALL_SITES} from './water-layout.ts';
import {batchStaticMeshes} from './world-batches.ts';

export interface Lamp {x:number;y:number;z:number;size:number;power?:number;reach?:number;}
const Y=new T.Vector3(0,1,0);

/** A cord as a thin three-sided strip: cheap, and never thinner than it is. */
function cord(a:T.Vector3,b:T.Vector3,sag:number,radius:number,segments=6):T.BufferGeometry{
  const position:number[]=[],index:number[]=[],p=new T.Vector3(),along=b.clone().sub(a).normalize(),u=new T.Vector3().crossVectors(along,Y).normalize(),v=new T.Vector3().crossVectors(u,along);
  for(let i=0;i<=segments;i++){const t=i/segments;p.lerpVectors(a,b,t);p.y-=4*sag*t*(1-t);
    for(let j=0;j<3;j++){const w=j/3*Math.PI*2;position.push(p.x+(u.x*Math.cos(w)+v.x*Math.sin(w))*radius,p.y+(u.y*Math.cos(w)+v.y*Math.sin(w))*radius,p.z+(u.z*Math.cos(w)+v.z*Math.sin(w))*radius);
      if(i<segments){const k=i*3+j,n=i*3+(j+1)%3;index.push(k,k+3,n,n,k+3,n+3);}}}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(position,3));g.setIndex(index);g.computeVertexNormals();return g;
}
function beam(a:T.Vector3,b:T.Vector3,r0:number,r1:number,material:T.Material,segments=9){
  const delta=b.clone().sub(a),mesh=new T.Mesh(new T.CylinderGeometry(r1,r0,delta.length(),segments,1,false),material);
  mesh.position.copy(a).add(b).multiplyScalar(.5);mesh.quaternion.setFromUnitVectors(Y,delta.normalize());return mesh;
}
/** One metre tall, hung from its origin. */
function lanternGeometry():T.BufferGeometry{
  const profile=[[.05,0],[.17,-.16],[.31,-.28],[.38,-.53],[.31,-.78],[.17,-.88],[.03,-1.05]].map(([x,y])=>new T.Vector2(x!,y!));
  const g=new T.LatheGeometry(profile,7),p=g.attributes.position!,colour=new Float32Array(p.count*3);
  for(let i=0;i<p.count;i++){const y=p.getY(i),paper=y< -.2&&y> -.85;colour.set(paper?[1,.60,.25]:[.16,.075,.035],i*3);}
  g.setAttribute('color',new T.BufferAttribute(colour,3));g.deleteAttribute('uv');
  // The lathe winds downward here; flip it so that paper faces out.
  const index=g.index!;for(let i=0;i<index.count;i+=3){const a=index.getX(i);index.setX(i,index.getX(i+1));index.setX(i+1,a);}g.computeVertexNormals();return g;
}

export function createLanterns(lamps:readonly Lamp[],time:{value:number}){
  const material=new T.MeshLambertMaterial({vertexColors:true});
  material.onBeforeCompile=s=>{s.uniforms.uTime=time;
    s.vertexShader='uniform float uTime;varying float vDrop;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      vDrop=position.y;transformed.x+=sin(uTime*1.3+instanceMatrix[3].x*.7+instanceMatrix[3].z)*.10*position.y;`);
    s.fragmentShader='varying float vDrop;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      float paper=step(.5,vColor.r);float core=1.-smoothstep(0.,.42,abs(vDrop+.55));
      totalEmissiveRadiance+=paper*mix(vec3(.34,.15,.03)*(.4+core),vec3(2.6,1.18,.30)*(.45+core*.95),uNight);`);};
  const mesh=new T.InstancedMesh(lanternGeometry(),inAir(seeThrough(material),{lamp:false}),lamps.length),dummy=new T.Object3D();mesh.name='Paper lanterns';
  lamps.forEach((l,i)=>{dummy.position.set(l.x,l.y,l.z);dummy.rotation.y=i*1.7;dummy.scale.setScalar(l.size);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);});mesh.computeBoundingSphere();return mesh;
}
/** Soft light around each lantern and window. It is almost absent by day. */
export function createHalos(lamps:readonly Lamp[]){
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(lamps.flatMap(l=>[l.x,l.y-l.size*.5,l.z]),3));g.setAttribute('size',new T.Float32BufferAttribute(lamps.map(l=>l.size*(l.power??1)),1));
  const points=new T.Points(g,new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{...mood,uScale:pointScale},
    vertexShader:`attribute float size;uniform float uScale;uniform float uNight;varying float vFade;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;
      // Lift the glow just in front of its own lantern so that the paper does not cut it in half.
      gl_Position.z-=.6*gl_Position.w/max(-mv.z,1.)*.02;
      gl_PointSize=clamp(size*7.5*uScale/-mv.z,3.,150.);vFade=(.05+.95*uNight)*exp(mv.z*.0016)*clamp(gl_PointSize/9.,.45,1.);}`,
    fragmentShader:`varying float vFade;void main(){float r=length(gl_PointCoord-.5)*2.;float a=max(0.,1.-r);gl_FragColor=vec4(vec3(1.,.50,.17)*(a*a*a*.62+pow(a,9.)*.7)*vFade,1.);}`}));
  points.renderOrder=6;points.name='Lantern light';return points;
}

/** Find the cliff face at one height along a ray from the middle of a mesa. */
export function cliffPoint(index:number,angle:number,y:number):T.Vector3{
  const m=mesas[index]!,sin=Math.sin(angle),cos=Math.cos(angle);let r=m.r*.55;
  while(r<m.r*1.4&&renderedTerrainHeight(m.x+sin*r,m.z+cos*r)>y)r+=.25;
  return new T.Vector3(m.x+sin*r,y,m.z+cos*r);
}
const STRINGS:ReadonlyArray<{mesa:number;from:[number,number];to:[number,number];count:number}>=[
  {mesa:3,from:[-1.35,13],to:[-.30,27],count:10},{mesa:3,from:[.24,24],to:[1.30,41],count:11},{mesa:3,from:[1.38,38],to:[2.2,20],count:9},
  {mesa:1,from:[.80,15],to:[1.45,27],count:9},{mesa:1,from:[1.52,26],to:[2.25,13],count:9},{mesa:1,from:[-.55,30],to:[-.18,18],count:6},
  {mesa:2,from:[-1.15,14],to:[-1.75,31],count:9},{mesa:2,from:[-1.82,32],to:[-2.45,18],count:9},{mesa:2,from:[.42,18],to:[1.15,36],count:10},
  {mesa:4,from:[-1.20,30],to:[-.30,57],count:13},{mesa:4,from:[.10,54],to:[.95,30],count:12},{mesa:4,from:[1.15,28],to:[2.0,55],count:12},
  {mesa:5,from:[-.10,24],to:[.62,46],count:10},{mesa:5,from:[.62,46],to:[1.42,66],count:10},
  {mesa:6,from:[-.9,24],to:[-1.75,48],count:11},{mesa:0,from:[2.4,16],to:[3.4,32],count:8},
];
export function createCliffStrings(wood:T.Material){
  const lamps:Lamp[]=[],parts:T.BufferGeometry[]=[],posts=new T.Group();
  for(const s of STRINGS){let before:T.Vector3|null=null;
    for(let i=0;i<s.count;i++){
      const t=i/(s.count-1),angle=T.MathUtils.lerp(s.from[0],s.to[0],t),y=T.MathUtils.lerp(s.from[1],s.to[1],t)+Math.sin(t*9)*1.1,face=cliffPoint(s.mesa,angle,y);
      if(FALL_SITES.some(f=>Math.abs(face.x-f.x)<f.width*.62+1.5&&f.mesa===s.mesa&&Math.cos(angle)>.2)){before=null;continue;}
      const out=new T.Vector3(Math.sin(angle),0,Math.cos(angle)),tip=face.clone().addScaledVector(out,2.1);tip.y+=.8;
      posts.add(beam(face.clone().addScaledVector(out,-1.6).add(new T.Vector3(0,-.5,0)),tip,.16,.10,wood,5));
      lamps.push({x:tip.x,y:tip.y-.25,z:tip.z,size:1.35,reach:6.5});
      if(before)parts.push(cord(before,tip,.85,.045,6));before=tip;
    }
  }
  return {lamps,parts,posts};
}

/** The suspension bridge across the central gap: every plank follows the same catenary. */
export const ROPE_BRIDGE={a:new T.Vector3(-64,48,-84),b:new T.Vector3(47,55,-111)};
export function createRopeBridge(wood:T.Material,time:{value:number}){
  const {a,b}=ROPE_BRIDGE,length=a.distanceTo(b),dir=b.clone().sub(a).normalize(),side=new T.Vector3(-dir.z,0,dir.x),group=new T.Group(),lamps:Lamp[]=[],cords:T.BufferGeometry[]=[];
  const path=(t:number,offset:number)=>a.clone().lerp(b,t).addScaledVector(side,offset).add(new T.Vector3(0,-Math.sin(t*Math.PI)*7,0));
  const plankGeometry=new T.BoxGeometry(4,.25,length/92*.9);
  for(let i=0;i<93;i++){const p=path(i/92,0),plank=new T.Mesh(plankGeometry,wood);plank.position.set(p.x,p.y+.125,p.z);plank.rotation.y=Math.atan2(dir.x,dir.z);group.add(plank);}
  const flags:{position:number[];normal:number[];colour:number[];hang:number[]}={position:[],normal:[],colour:[],hang:[]};
  const COLOURS=[[.72,.14,.075],[.86,.46,.09],[.20,.36,.19],[.82,.66,.36],[.56,.22,.30]];
  for(const offset of [-2,2]){
    const rail=(t:number)=>path(t,offset).add(new T.Vector3(0,3.7,0));
    group.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(Array.from({length:60},(_,i)=>rail(i/59))),90,.11,5,false),wood),new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(Array.from({length:30},(_,i)=>path(i/29,offset).add(new T.Vector3(0,1.7,0)))),60,.055,4,false),wood));
    for(let i=0;i<24;i++){const t=i/23;group.add(beam(path(t,offset),path(t,offset).add(new T.Vector3(0,3.7,0)),.085,.07,wood,5));}
    for(let i=0;i<12;i++){const p=rail((i+.5+(offset>0?.25:-.25))/12);lamps.push({x:p.x,y:p.y-.08,z:p.z,size:1.25,reach:6});}
    for(let i=0;i<72;i++){
      if(i%6===3)continue;const t=(i+.5)/72,p=rail(t).addScaledVector(side,Math.sign(offset)*.13),colour=COLOURS[(i*7+(offset>0?2:0))%5]!,n=side;
      for(const [u,v,h] of [[-.42,-.05,0],[.42,-.05,0],[0,-.98,1]] as const){flags.position.push(p.x+dir.x*u,p.y+v,p.z+dir.z*u);flags.normal.push(n.x,.4,n.z);flags.colour.push(...colour);flags.hang.push(h);}
    }
  }
  for(const p of [a,b])for(const sign of [-1,1]){
    const root=p.clone().addScaledVector(side,sign*2.5);group.add(beam(root.clone().add(new T.Vector3(0,-3,0)),root.clone().add(new T.Vector3(0,6.4,0)),.62,.46,wood));
    lamps.push({x:root.x+side.x*sign*.8,y:root.y+5.9,z:root.z+side.z*sign*.8,size:1.7,reach:8});
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(flags.position,3));g.setAttribute('normal',new T.Float32BufferAttribute(flags.normal,3));g.setAttribute('color',new T.Float32BufferAttribute(flags.colour,3));g.setAttribute('hang',new T.Float32BufferAttribute(flags.hang,1));
  const cloth=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  cloth.onBeforeCompile=s=>{s.uniforms.uTime=time;s.vertexShader='uniform float uTime;attribute float hang;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfloat flutter=sin(uTime*3.1+position.x*1.3)+.5*sin(uTime*5.3+position.x*2.7);transformed.z+=hang*flutter*.16;transformed.y+=hang*abs(flutter)*.05;');s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>','outgoingLight+=diffuseColor.rgb*.22*(1.-uNight*.6);\n#include <opaque_fragment>');};
  const bunting=new T.Mesh(g,inAir(cloth));bunting.name='Bridge bunting';
  batchStaticMeshes(group);return {group,bunting,lamps,cords};
}

/** Hang a few lanterns in the trees beside clearings, and run cords from the treehouse to its neighbours. */
export function lampsInTrees(trees:ReadonlyArray<{x:number;y:number;z:number;s:number}>,centres:ReadonlyArray<{x:number;z:number;reach:number;count:number}>):Lamp[]{
  const rng=random(77),lamps:Lamp[]=[];
  for(const c of centres){
    const close=trees.map(t=>({t,d:Math.hypot(t.x-c.x,t.z-c.z)})).filter(({d})=>d<c.reach).sort((p,q)=>p.d-q.d).slice(0,c.count);
    for(const {t} of close){const a=Math.atan2(c.x-t.x,c.z-t.z)+(rng()-.5)*1.1,r=t.s*1.32;lamps.push({x:t.x+Math.sin(a)*r,y:t.y+t.s*(1.55+rng()*.5),z:t.z+Math.cos(a)*r,size:.95+rng()*.3,reach:6});}
  }
  return lamps;
}
export function mergeCords(parts:T.BufferGeometry[],wood:T.Material){const merged=mergeGeometries(parts)!;parts.forEach(g=>g.dispose());const mesh=new T.Mesh(merged,wood);mesh.name='Lantern cords';return mesh;}
export {cord};
