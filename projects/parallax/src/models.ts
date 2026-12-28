// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {seeded} from './objects';

const pi=Math.PI;
function paint(w:number,h:number,draw:(ctx:CanvasRenderingContext2D)=>void){
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
  draw(canvas.getContext('2d')!);
  const t=new T.CanvasTexture(canvas);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;
  return t;
}
const rand=seeded(901);
const cell=paint(1024,512,ctx=>{
  ctx.fillStyle='#95a3b5';ctx.fillRect(0,0,1024,512);
  for(let j=0;j<10;j++)for(let i=0;i<20;i++){
    const x=i*51.2,y=j*51.2;
    ctx.fillStyle='hsl('+(214+rand()*22)+' 55% '+(19+rand()*11)+'%)';
    ctx.beginPath();ctx.roundRect(x+1,y+1,49,49,4);ctx.fill();
    ctx.fillStyle='#9cb6cf99';
    for(let k=0;k<3;k++)ctx.fillRect(x+9+k*16,y,1,51);
    ctx.fillStyle='#b3ddff25';
    for(let k=0;k<13;k++)ctx.fillRect(x+1,y+3+3.6*k,48,.7);
  }
  for(let i=1;i<5;i++){ctx.fillStyle='#0a0d18';ctx.fillRect(204.8*i-2,0,4,512)}
});
const foil=paint(512,512,ctx=>{
  ctx.fillStyle='#a7a7a7';ctx.fillRect(0,0,512,512);
  for(let i=0;i<3800;i++){
    const x=rand()*512,y=rand()*512,l=10+rand()*66;
    ctx.save();ctx.translate(x,y);ctx.rotate(rand()*pi);
    const grad=ctx.createLinearGradient(0,-l*.23,0,l*.24);
    grad.addColorStop(0,'#77777700');grad.addColorStop(.46,'#333333ad');
    grad.addColorStop(.52,'#ffffffaa');grad.addColorStop(1,'#cccccc00');
    ctx.fillStyle=grad;ctx.beginPath();ctx.moveTo(-l,0);ctx.lineTo(0,-l*.26);ctx.lineTo(l,0);ctx.lineTo(0,l*.26);ctx.fill();ctx.restore();
  }
});
function metal(color:number,shine=25,specular=0x6a727b){
  return new T.MeshPhongMaterial({color,shininess:shine,specular,side:T.DoubleSide});
}
const silver=metal(0x9ea9b5,47),black=metal(0x151a22,18,0x3a4248),white=metal(0xbdc4c9,28,0x202020);
const copper=metal(0xaa6225),gold=metal(0xdb8521,27,0x955619),gray=metal(0x4d5661);
gold.map=foil;gold.bumpMap=foil;gold.bumpScale=.075;
const film=metal(0xe5e8f0,18,0xccd3ef);film.map=foil;film.bumpMap=foil;film.bumpScale=.08;
const solar=metal(0xabcafa,32,0x182a51);solar.map=cell;
const glass=metal(0x182859,80,0x99ccef);
const light=new T.MeshBasicMaterial({color:0xb5edff});
const box=new T.BoxGeometry(),cylinder=new T.CylinderGeometry(1,1,1,28),ball=new T.SphereGeometry(1,24,16);
type Material=T.Material;

// All dimensions in metres. Batch the rigid parts by finish.
class Kit {
  group=new T.Group();
  part(geo:T.BufferGeometry,mat:Material,x:number,y:number,z:number,w=1,h=1,d=1,rx=0,ry=0,rz=0){
    const m=new T.Mesh(geo,mat);m.position.set(x,y,z);m.scale.set(w,h,d);
    m.rotation.set(rx,ry,rz);this.group.add(m);return m;
  }
  block(mat:Material,x:number,y:number,z:number,w:number,h:number,d:number){return this.part(box,mat,x,y,z,w,h,d)}
  pipe(mat:Material,a:number[],b:number[],radius:number){
    const start=new T.Vector3().fromArray(a),end=new T.Vector3().fromArray(b);
    const p=start.clone().lerp(end,.5);
    const m=this.part(cylinder,mat,p.x,p.y,p.z,radius,start.distanceTo(end),radius);
    m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),end.sub(start).normalize());
  }
  panel(x:number,y:number,z:number,width:number,height:number){
    this.block(black,x,y,z,width,.999*height,.074);
    for(const sign of [-1,1]){
      this.part(new T.PlaneGeometry(width-.06,height-.06),solar,x,y,z+sign*.041);
      this.block(silver,x+sign*width*.5,y,z,.042,height,.11);
      this.block(silver,x,y+sign*height*.5,z,width,.04,.11);
    }
    this.block(gray,x,y,z,width,.025,.099);
  }
  finish(){
    const batches=new Map<Material,T.BufferGeometry[]>();
    this.group.updateMatrixWorld(true);
    this.group.traverse(child=>{
      if(!(child instanceof T.Mesh))return;
      const m=child.material as Material;
      if(!batches.has(m))batches.set(m,[]);
      const geo=child.geometry.index?child.geometry.toNonIndexed():child.geometry.clone();
      batches.get(m)!.push(geo.applyMatrix4(child.matrixWorld));
    });
    const group=new T.Group();
    for(const [material,parts] of batches)group.add(new T.Mesh(mergeGeometries(parts),material));
    return group;
  }
}

function satellite(){
  const k=new Kit();
  k.block(gold,0,0,0,2.54,2.36,2.5);
  k.block(white,0,-.85,0,2.59,.49,2.54);
  for(const s of [-1,1]){
    k.block(silver,0,s*1.2,0,2.69,.12,2.66);
    k.block(gray,s*1.24,0,1.26,.095,2.4,.08);
    k.block(white,s*1.3,0,0,.09,1.2,1.86);
    k.pipe(gray,[s*1.2,0,0],[s*2.5,0,0],.16);
    k.pipe(gold,[s*1.32,0,0],[s*1.82,0,0],.31);
    for(const t of [-1,1]){
      k.pipe(silver,[s*1.8,0,0],[s*2.42,t*1.06,0],.045);
      k.pipe(black,[s*1.3,t*.5,.99],[s*2.14,t*1.3,1.48],.031);
      k.part(ball,silver,s*2.14,t*1.3,1.48,.074,.074,.074);
    }
    for(let i=0;i<3;i++){
      const x=s*(3.5+i*2.24);
      k.panel(x,0,0,2.16,2.46);
      k.block(copper,x-s*1.095,0,0,.105,.26,.16);
      k.block(gold,x,1.265,0,2.14,.036,.049);
    }
    k.pipe(silver,[s*.9,1.22,-.85],[s*.9,2.95,-.85],.032);
    k.part(ball,white,s*.9,2.95,-.85,.099,.099,.099);
    k.block(black,s*.75,-1.38,0,.54,.25,.73);
    for(let i=0;i<5;i++)k.block(black,s*.76,-.84,1.277,.58,.022,.05).position.y+=i*.068-.14;
    for(let i=0;i<4;i++)k.block(silver,s*.85,.64,1.275,.035,.94,.06).position.x+=(i-1.5)*.17;
  }
  // Front optics, radiator, telemetry antennas and parabolic reflector.
  for(const [z,r,h,mat] of [[1.35,.63,.19,silver],[1.62,.54,.39,black],[1.85,.56,.09,silver],[1.91,.48,.04,glass],[1.94,.32,.025,black]] as const)
    k.part(cylinder,mat,0,.05,z,r,h,r,pi/2);
  k.part(ball,glass,0,.05,1.96,.26,.26,.095);
  k.part(ball,light,.72,.36,1.28,.034,.034,.034);
  k.part(cylinder,gold,0,1.47,0,.48,.45,.48);
  const dish=new Kit();
  const shape=Array.from({length:24},(_,i)=>new T.Vector2(i/21,.37*(i/21)**2));
  dish.part(new T.LatheGeometry(shape,56),white,0,0,0);
  dish.part(new T.TorusGeometry(1.1,.028,8,64),silver,0,.44,0,1,1,1,pi/2);
  for(let i=0;i<3;i++)dish.pipe(black,[Math.cos(i*2.094),.36,Math.sin(i*2.094)],[0,1,0],.026);
  dish.part(cylinder,gold,0,1,0,.11,.24,.11);dish.group.rotation.x=.87;
  dish.group.position.set(0,1.73,.16);k.group.add(dish.group);
  return k.finish();
}
function stage(){
  const k=new Kit();
  k.part(cylinder,white,0,.3,0,1.35,6.3,1.35);
  for(const h of [-2.9,-2.45,1.66,2.9,3.4])k.part(cylinder,h===2.9?black:gray,0,h,0,1.37,.14,1.37);
  k.part(cylinder,black,0,3.5,0,1.2,.18,1.2);
  k.part(ball,silver,0,3.45,0,.93,.32,.93);
  k.part(cylinder,gold,0,-3.07,0,1.19,.47,1.19);
  for(let i=0;i<8;i++){
    const x=Math.sin(i*pi/4),z=Math.cos(i*pi/4);
    k.pipe(silver,[x,-3.2,z],[x*.48,-3.92,z*.48],.048);
    k.block(black,x*1.35,.25,z*1.35,.07,5.1,.07);
    k.part(ball,copper,x*.87,-3.44,z*.87,.18,.29,.18);
  }
  k.part(new T.CylinderGeometry(.45,.91,1.42,32,1,true),gray,0,-4.32,0);
  for(let i=0;i<10;i++)k.part(new T.TorusGeometry(.48+i*.046,.028,6,32),copper,0,-3.67-i*.14,0,1,1,1,pi/2);
  return k.finish();
}
function fragment(index:number){
  const k=new Kit();
  if(index===0)k.panel(0,0,0,2.9,1.7);
  if(index===1){
    const sheet=new T.PlaneGeometry(1.37,.96,20,12);
    const pos=sheet.attributes.position;
    for(let i=0;i<pos.count;i++)pos.setZ(i,.15*Math.sin(pos.getX(i)*6)+rand()*.12);
    sheet.computeVertexNormals();k.part(sheet,film,0,0,0);
  }
  if(index===2){
    k.part(new T.CylinderGeometry(.77,.75,1.2,18,1,true,0,pi*1.15),white,0,0,0);
    k.part(new T.TorusGeometry(.77,.08,8,24,pi*1.15),black,0,.6,0,1,1,1,-pi/2);
  }
  if(index===3){
    k.block(gold,0,0,0,1.1,.75,.78);k.block(black,0,0,.42,1.2,.9,.1);
    k.pipe(silver,[.5,.3,0],[.83,.81,.24],.062);
  }
  if(index===4){
    k.part(new T.TorusGeometry(.8,.095,9,36),silver,0,0,0);
    k.block(gray,.33,.5,0,.7,.45,.36);
  }
  return k.finish();
}

// Representative flat communications bus with two hinged, segmented wings.
function broadband(){
  const k=new Kit();
  k.block(gray,0,0,0,2.9,1.9,.29);
  k.block(black,0,0,.15,2.76,1.82,.08);
  for(let i=-2;i<=2;i++){
    k.block(white,i*.53,.38,.204,.51,.88,.039);
    for(let j=0;j<4;j++)k.block(silver,i*.53-.165+j*.11,.38,.225,.009,.81,.008);
    k.block(film,i*.53,0,-.16,.46,1.69,.085);
  }
  for(const side of [-1,1]){
    k.block(silver,0,side*.945,0,2.96,.058,.31);
    for(let i=0;i<3;i++)k.pipe(gray,[side*1.32,(i-1)*.64,0],[side*1.82,(i-1)*.72,0],.05);
    k.part(cylinder,gray,side*1.64,0,0,.12,1.72,.12);
    k.block(gold,side*1.31,.12,.17,.19,1.32,.13);
    for(let j=0;j<5;j++){
      k.panel(side*(2.41+j*1.26),0,0,1.21,2.23);
      k.block(silver,side*(1.783+j*1.26),0,0,.03,2.16,.09);
    }
    k.block(copper,side*1.59,-.68,0,.24,.17,.27);
  }
  for(let j=-1;j<=1;j++){
    k.part(cylinder,silver,j*.83,-.49,.225,.29,.08,.29,pi/2);
    k.part(cylinder,black,j*.83,-.49,.27,.264,.03,.264,pi/2);
    k.part(cylinder,glass,j*.83,-.49,.29,.18,.02,.18,pi/2);
  }
  return k.finish();
}
// Model in decimetres, normalized to the selected bounding radius by the view.
function smallSat(){
  const k=new Kit();
  k.block(black,0,0,0,.96,3,.96);
  for(const side of [-1,1]){
    for(const face of [-1,1]){
      k.block(silver,side*.48,0,face*.48,.085,3.14,.085);
      k.pipe(gray,[side*.13,1.5,.15*face],[side*1.58,2.5,face*1.12],.014);
    }
    k.block(film,0,side*1.46,0,.98,.124,.99);
    k.pipe(white,[side*.46,0,0],[side*.8,0,0],.08);
    k.panel(side*1.06,.03,0,1.02,2.87);
    k.block(gold,side*.496,-.6,0,.045,1.2,.75);
  }
  for(let j=-1;j<=1;j++){
    k.block(gold,0,.89*j,.48,.83,.85,.08);
    k.block(silver,0,.89*j+.33,.534,.73,.06,.027);
    k.part(cylinder,gray,0,.89*j,.58,.22,.12,.22,pi/2);
    k.part(cylinder,glass,0,.89*j,.65,.18,.05,.18,pi/2);
  }
  k.block(white,0,0,-.49,.85,2.5,.04);
  return k.finish();
}
function tornPanel(){
  const k=new Kit();
  const broken=new T.PlaneGeometry(1.2,1.54,7,8),p=broken.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i);
    if(x>.29&&y>-.2)p.setX(i,x-(y+.2)*(.22+rand()*.26));
    p.setZ(i,x*x*.36+rand()*.025);
  }
  broken.computeVertexNormals();k.part(broken,solar,0,0,0);
  k.block(silver,-.61,0,.14,.055,1.59,.077);
  k.block(gray,0,-.78,.05,1.23,.052,.15);
  k.pipe(copper,[-.61,-.35,.13],[-.82,-.66,.49],.013);
  k.pipe(silver,[-.82,-.66,.49],[-.8,-.92,.56],.012);
  return k.finish();
}
export function hardware(){
  return [satellite(),stage(),...Array.from({length:5},(_,i)=>fragment(i)),broadband(),smallSat(),tornPanel()];
}
