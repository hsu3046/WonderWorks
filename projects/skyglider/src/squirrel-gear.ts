// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. https://www.aib.vote
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {noise,smooth} from './landscape.ts';

/** The neckerchief lies in the plane through nape and throat; the satchel rides on the withers behind it. */
const NECK=new T.Vector3(0,.315,-.500),NECK_DOWN=new T.Vector3(0,-.73,-.683).normalize(),NECK_FORWARD=new T.Vector3(1,0,0).cross(NECK_DOWN).normalize();
const SATCHEL=new T.Vector3(0,.472,-.035);

/** Hair is pressed flat under the band and the bag, so neither has to float above the coat. */
export function gearClearance(p:T.Vector3):number {
  const off=Math.abs(p.clone().sub(NECK).dot(NECK_FORWARD)),band=p.distanceTo(NECK)<.55?smooth(.060,.125,off):1;
  const bag=Math.max(smooth(.22,.29,Math.abs(p.x)),smooth(.15,.22,Math.abs(p.z-SATCHEL.z)),smooth(.44,.36,p.y));
  return Math.min(band,bag);
}

/** Closed thin shell over a parametric sheet: front, back and rim. */
function shell(rows:number,cols:number,thickness:number,at:(u:number,v:number,out:T.Vector3)=>void):T.BufferGeometry {
  const grid:T.Vector3[]=[],p=new T.Vector3(),du=new T.Vector3(),dv=new T.Vector3(),normal=new T.Vector3(),e=.002;
  const positions:number[]=[],indices:number[]=[],stride=cols+1,count=(rows+1)*stride;
  for(const side of [1,-1])for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    const u=i/cols,v=j/rows;at(u,v,p);at(Math.min(1,u+e),v,du);at(Math.max(0,u-e),v,normal);du.sub(normal);at(u,Math.min(1,v+e),dv);at(u,Math.max(0,v-e),normal);dv.sub(normal);
    normal.crossVectors(du,dv).normalize();const vertex=p.clone().addScaledVector(normal,side*thickness*.5);grid.push(vertex);vertex.toArray(positions,positions.length);
    if(i<cols&&j<rows){const a=(side>0?0:count)+j*stride+i,b=a+stride;if(side>0)indices.push(a,a+1,b,b,a+1,b+1);else indices.push(a,b,a+1,b,b+1,a+1);}
  }
  const rim:number[]=[];for(let i=0;i<cols;i++)rim.push(i);for(let j=0;j<rows;j++)rim.push(j*stride+cols);for(let i=cols;i>0;i--)rim.push(rows*stride+i);for(let j=rows;j>0;j--)rim.push(j*stride);
  rim.forEach((a,k)=>{const b=rim[(k+1)%rim.length]!;indices.push(a,a+count,b,b,a+count,b+count);});
  const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));geometry.setIndex(indices);geometry.computeVertexNormals();return geometry;
}

function tint(geometry:T.BufferGeometry,color:string|((p:T.Vector3,out:T.Color)=>void)):T.BufferGeometry {
  const points=geometry.getAttribute('position'),colors=new Float32Array(points.count*3),out=new T.Color(),p=new T.Vector3();
  for(let i=0;i<points.count;i++){if(typeof color==='string')out.set(color);else color(p.fromBufferAttribute(points,i),out);out.toArray(colors,i*3);}
  geometry.setAttribute('color',new T.BufferAttribute(colors,3));geometry.deleteAttribute('uv');return geometry.index?geometry.toNonIndexed():geometry;
}
function merge(parts:T.BufferGeometry[]):T.BufferGeometry {
  const merged=mergeGeometries(parts);for(const part of parts)part.dispose();
  if(!merged)throw new Error('The squirrel satchel could not be assembled.');return merged;
}

function createSatchel():T.Group {
  const group=new T.Group();group.name='Mail satchel';
  const width=.350,height=.165,depth=.215;
  const leather=(base:string)=>(p:T.Vector3,out:T.Color):void=>{
    // Worn, lighter edges and a mottled hide.
    const rub=smooth(.86,1,Math.abs(p.x)/(width*.5))*.5+smooth(.90,1,p.y/height)*.35;
    out.set(base).multiplyScalar(.86+noise(p.x*38+7,(p.z+p.y)*41)*.30).lerp(new T.Color('#a8683a'),rub*.34);
  };
  const box=new RoundedBoxGeometry(width,height,depth,5,.042);box.translate(0,height*.5,0);
  const swell=box.getAttribute('position');
  for(let i=0;i<swell.count;i++){const x=swell.getX(i),y=swell.getY(i),z=swell.getZ(i),belly=1+.10*Math.cos(x/width*Math.PI)*Math.cos(z/depth*Math.PI);swell.setY(i,y<height*.5?y:height*.5+(y-height*.5)*belly);swell.setZ(i,z*(1+.05*Math.cos(x/width*Math.PI)));}
  box.computeVertexNormals();
  // The flap leaves the front seam, rolls over the top and hangs down the rear face.
  const profile=new T.CatmullRomCurve3([[.040,-.108],[.128,-.112],[.176,-.082],[.190,-.010],[.184,.066],[.157,.112],[.108,.126],[.052,.124]].map(([y,z])=>new T.Vector3(0,y!,z!)));
  const flapWidth=(v:number):number=>width*.5+.010-.075*Math.pow(smooth(.83,1,v),2.2);
  const flapPoint=(u:number,v:number,out:T.Vector3):void=>{profile.getPointAt(Math.max(0,Math.min(1,v)),out);out.x=(u*2-1)*flapWidth(v);out.y-=Math.pow(Math.abs(u*2-1),4)*.007;};
  const flap=shell(40,18,.014,flapPoint);
  const parts=[tint(box,leather('#5e3018')),tint(flap,leather('#6d3a1e'))],up=new T.Vector3(0,1,0),from=new T.Vector3(),to=new T.Vector3(),direction=new T.Vector3(),q=new T.Quaternion();
  const outward=new T.Vector3(),centre=new T.Vector3(0,.09,0);
  // Waxed thread along the flap: real little stitches rather than a texture.
  const path=(s:number,out:T.Vector3):void=>{
    if(s<1)flapPoint(.055,.30+s*.66,out);else if(s<2)flapPoint(.055+(s-1)*.89,.962,out);else flapPoint(.945,.96-(s-2)*.66,out);
    outward.copy(out).sub(centre).setX(0).normalize();out.addScaledVector(outward,.0085);
  };
  for(let i=0;i<66;i++){
    const s=i/66*3;path(s,from);path(Math.min(2.999,s+.024),to);direction.copy(to).sub(from);const length=direction.length();if(length<.002||length>.05)continue;
    const stitch=new T.CapsuleGeometry(.0024,length*.85,1,5);stitch.applyQuaternion(q.setFromUnitVectors(up,direction.normalize()));stitch.translate((from.x+to.x)*.5,(from.y+to.y)*.5,(from.z+to.z)*.5);parts.push(tint(stitch,'#d3a26b'));
  }
  // Fastening tongue below the buckle.
  const tongue=shell(10,4,.011,(u,v,out)=>{out.set((u*2-1)*(.026-.012*smooth(.8,1,v)),.118-v*.088,.137+.004*Math.sin(v*Math.PI));});parts.push(tint(tongue,leather('#4c2512')));
  const hide=new T.Mesh(merge(parts),new T.MeshPhysicalMaterial({vertexColors:true,roughness:.52,clearcoat:.18,clearcoatRoughness:.45}));hide.name='Satchel leather';
  const frame=new T.Shape();frame.moveTo(-.036,-.028);frame.lineTo(.036,-.028);frame.lineTo(.036,.028);frame.lineTo(-.036,.028);frame.closePath();
  const hole=new T.Path();hole.moveTo(-.024,-.017);hole.lineTo(-.024,.017);hole.lineTo(.024,.017);hole.lineTo(.024,-.017);hole.closePath();frame.holes.push(hole);
  const buckle=new T.ExtrudeGeometry(frame,{depth:.006,bevelEnabled:true,bevelSize:.003,bevelThickness:.003,bevelSegments:2});buckle.translate(0,.082,.141);
  const prong=new T.CapsuleGeometry(.0034,.036,2,6);prong.translate(0,.080,.150);
  const studs=[-1,1].map(sign=>{const stud=new T.SphereGeometry(.010,10,6);stud.scale(1,1,.5);stud.translate(sign*.135,.082,.134);return stud;});
  const brass=new T.Mesh(merge([buckle,prong,...studs].map(part=>tint(part,'#d8a24a'))),new T.MeshStandardMaterial({vertexColors:true,roughness:.28,metalness:.85,envMapIntensity:1.3}));brass.name='Brass buckle';
  hide.castShadow=true;hide.receiveShadow=true;group.add(hide,brass);return group;
}

/** Red cotton band, knot and two short tails, plus the leather mail satchel and its shoulder strap. */
export function createGear(surface:T.BufferGeometry){
  const group=new T.Group();group.name='Mail carrier kit';
  const points=surface.getAttribute('position'),normals=surface.getAttribute('normal'),p=new T.Vector3(),offset=new T.Vector3();
  // Radial section of the actual neck, so the cloth hugs whatever the sculpt does there.
  const bins=48,reach=new Float64Array(bins);
  for(let i=0;i<points.count;i++){
    offset.fromBufferAttribute(points,i).sub(NECK);if(Math.abs(offset.dot(NECK_FORWARD))>.040)continue;
    const x=offset.x,y=offset.dot(NECK_DOWN),radius=Math.hypot(x,y);if(radius>.56)continue;
    const bin=(Math.atan2(x,y)/(Math.PI*2)+1)%1*bins;for(let k=-2;k<=2;k++){const b=(Math.round(bin)+k+bins)%bins;reach[b]=Math.max(reach[b]!,radius-Math.abs(k)*.004);}
  }
  for(let pass=0;pass<5;pass++){const copy=Float64Array.from(reach);for(let i=0;i<bins;i++)reach[i]=copy[i]!*.5+(copy[(i+1)%bins]!+copy[(i+bins-1)%bins]!)*.25;}
  /** angle 0 is the throat, π the nape. */
  const section=(angle:number):number=>{const s=((angle/(Math.PI*2))%1+1)%1*bins,i=Math.floor(s)%bins;return T.MathUtils.lerp(reach[i]!,reach[(i+1)%bins]!,s-Math.floor(s));};
  const onNeck=(angle:number,out:T.Vector3,extra=0):T.Vector3=>{const r=section(angle)+extra;return out.copy(NECK).setX(Math.sin(angle)*r).addScaledVector(NECK_DOWN,Math.cos(angle)*r);};

  const cloth=new T.MeshPhysicalMaterial({vertexColors:true,roughness:.86,sheen:.45,sheenRoughness:.5,sheenColor:0xff7a5c,side:T.DoubleSide});
  const scarlet=(p:T.Vector3,out:T.Color):void=>{out.set('#a3191a').multiplyScalar(.86+noise(p.x*31+p.y*9,p.z*37)*.26);};
  const around=112,ring=18,band:number[]=[],bandIndex:number[]=[];
  for(let i=0;i<=around;i++)for(let j=0;j<=ring;j++){
    const angle=i/around*Math.PI*2,turn=j/ring*Math.PI*2,front=Math.pow(Math.max(0,Math.cos(angle)),6);
    // Rolled cotton: gathered at the knot, broader and folded over the shoulders.
    const half=T.MathUtils.lerp(.090+.012*Math.sin(angle*3+1.2),.052,front),puff=.028+.006*Math.sin(turn*3+angle*2.4)+.004*Math.sin(angle*11+turn*2);
    onNeck(angle,p,.020+Math.cos(turn)*puff+.006*Math.sin(angle*5));p.addScaledVector(NECK_FORWARD,Math.sin(turn)*half-.012);p.toArray(band,band.length);
    if(i<around&&j<ring){const a=i*(ring+1)+j,b=a+ring+1;bandIndex.push(a,b,a+1,a+1,b,b+1);}
  }
  const bandGeometry=new T.BufferGeometry();bandGeometry.setAttribute('position',new T.Float32BufferAttribute(band,3));bandGeometry.setIndex(bandIndex);bandGeometry.computeVertexNormals();
  const knotPoint=onNeck(0,new T.Vector3(),.058),knot=new T.SphereGeometry(.066,24,18),lump=knot.getAttribute('position');
  for(let i=0;i<lump.count;i++){p.fromBufferAttribute(lump,i);const fold=1+.09*Math.sin(Math.atan2(p.y,p.x)*4+p.z*30);p.set(p.x*1.08*fold,p.y*.92*fold,p.z*.80);lump.setXYZ(i,p.x,p.y,p.z);}
  knot.computeVertexNormals();knot.translate(knotPoint.x,knotPoint.y,knotPoint.z);
  const colored=tint(bandGeometry,scarlet);
  const scarf=new T.Group();scarf.name='Red neckerchief';scarf.position.copy(NECK);
  const collar=new T.Mesh(merge([colored,tint(knot,scarlet)]).translate(-NECK.x,-NECK.y,-NECK.z),cloth);collar.name='Neckerchief band';collar.castShadow=true;collar.receiveShadow=true;scarf.add(collar);
  const ends=[-1,1].map(sign=>{
    const pivot=new T.Group();pivot.position.copy(knotPoint).sub(NECK);
    const leaf=shell(16,8,.012,(u,v,out)=>{const w=.014+.066*Math.pow(Math.sin(Math.min(1,v*1.06+.03)*Math.PI*.86),.8)*(1-smooth(.86,1,v)*.8),s=u*2-1;out.set(s*w,-v*.25,.010-.020*Math.cos(s*2.2)-.022*Math.sin(v*2.6)+.010*Math.sin(v*9+s*2));});
    const mesh=new T.Mesh(tint(leaf,scarlet),cloth);mesh.name='Neckerchief end';mesh.castShadow=true;mesh.rotation.z=sign*.30;pivot.add(mesh);scarf.add(pivot);return {sign,pivot};
  });

  // One shoulder strap a side runs from the bag under the neckerchief, projected onto the fur.
  const project=(target:T.Vector3,lift:number):T.Vector3=>{
    const mean=new T.Vector3(),normal=new T.Vector3(),q=new T.Vector3();let total=0;
    for(let i=0;i<points.count;i++){q.fromBufferAttribute(points,i);const w=Math.exp(-q.distanceToSquared(target)/.0032);if(w<1e-5)continue;mean.addScaledVector(q,w);normal.addScaledVector(p.fromBufferAttribute(normals,i),w);total+=w;}
    if(total===0)return target;mean.divideScalar(total);normal.normalize();return target.addScaledVector(normal,lift-q.copy(target).sub(mean).dot(normal));
  };
  const straps:T.BufferGeometry[]=[];
  for(const sign of [-1,1]){
    const lower=onNeck(sign*1.75,new T.Vector3(),-.030);
    const start=new T.Vector3(sign*.196,.520,-.105),path=[0,.2,.4,.6,.8,1].map(t=>{const at=start.clone().lerp(lower,t);at.x+=sign*Math.sin(t*Math.PI)*.03;return project(at,T.MathUtils.lerp(.014,-.030,smooth(.45,.80,t)));});
    path[5]!.copy(lower);path[0]!.set(sign*.200,.575,-.075);const curve=new T.CatmullRomCurve3(path),tangent=new T.Vector3(),side=new T.Vector3(),normal=new T.Vector3();
    straps.push(tint(shell(26,5,.013,(u,v,out)=>{curve.getPoint(v,out);curve.getTangent(v,tangent);normal.set(sign*.62,.75,-.1);side.crossVectors(tangent,normal).normalize();out.addScaledVector(side,(u-.5)*.052);}),(q,out)=>{out.set('#4f2714').multiplyScalar(.85+noise(q.x*33,q.z*39)*.3);}));
  }
  const strap=new T.Mesh(merge(straps),new T.MeshStandardMaterial({vertexColors:true,roughness:.62,side:T.DoubleSide}));strap.name='Satchel strap';strap.castShadow=true;strap.receiveShadow=true;
  const satchel=createSatchel();satchel.position.copy(SATCHEL);satchel.scale.setScalar(1.26);group.add(satchel,strap,scarf);
  const turn=new T.Quaternion();
  return {group,update(time:number,motion:{spread:number;climb:number;run:number;walk:number;bounce:number;pitch:number;bank:number},head:T.Bone){
    const {spread,climb,run,walk,bounce,pitch,bank}=motion;
    // The bag lags the back by a beat; the cloth follows a third of the head's turn.
    satchel.position.y=SATCHEL.y+Math.max(0,bounce)*.10*run;satchel.rotation.set(.035-pitch*.55*run+Math.sin(time*7.4)*.012*spread,Math.sin(time*1.3)*.008,Math.sin(time*5.1)*.014*spread-bank*.10+Math.sin(time*6)*.02*walk);
    // Raised shoulders fill out the collar, so the cloth eases forward and wider.
    scarf.scale.set(1+spread*.12,1+spread*.05,1+spread*.05);scarf.position.copy(NECK).addScaledVector(NECK_FORWARD,spread*.022);scarf.position.y-=spread*.012;
    // On the wing the head levels off while the cloth stays down on the shoulders.
    scarf.quaternion.identity().slerp(turn.copy(head.quaternion),T.MathUtils.lerp(.34,.25,spread));
    for(const {sign,pivot} of ends){
      const beat=Math.sin(time*(spread>.3?11:1.7)+sign*1.1);
      pivot.rotation.set(-.10+climb*.95+spread*(.72+beat*.16)+run*(.25+Math.sin(time*13+sign)*.22)+beat*.03,sign*(.10+spread*.35),sign*(spread*(.22+.10*beat)+run*.12)-bank*.35);
    }
  }};
}
