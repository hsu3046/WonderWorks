// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three/webgpu';
import { cameraPosition, float, normalWorld, positionGeometry, positionLocal, positionWorld, sin, uv, vec3 } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { crabs } from './crabs';
import type { OceanUniforms } from './shared';
import { waterFog } from './shaders';

const tau=Math.PI*2;
const {sin:S,cos:C}=Math;

// A scalloped bell, four folded oral arms and a fringe of individual filaments.
function jellies(scene:T.Scene,u:OceanUniforms){
  const dome=new T.SphereGeometry(1,64,22,0,tau,0,1.77);
  const v=dome.attributes.position;
  for(let i=0;i<v.count;i++){
    const a=Math.atan2(v.getZ(i),v.getX(i));
    v.setY(i,.63*v.getY(i)+.046*C(16*a)*Math.max(0,1-v.getY(i))**3);
  }
  dome.computeVertexNormals();
  const bell=new T.MeshBasicNodeMaterial({transparent:true,depthWrite:false,side:T.DoubleSide});
  const rim=float(1).sub(normalWorld.dot(cameraPosition.sub(positionWorld).normalize()).abs()).pow(2);
  const rib=sin(uv().x.mul(16*tau)).abs().pow(16).mul(.065);
  bell.opacityNode=rim.mul(.22).add(.052).add(rib).add(uv().y.oneMinus().pow(10).mul(.14)).min(.41);
  bell.colorNode=waterFog({c:vec3(.37,.68,.74).add(rim.mul(.38)),p:positionWorld,eye:u.eye,density:u.fog});
  const threads=[];
  for(let i=0;i<24;i++){
    const angle=i*tau/20,r=i<20?.88:.28,length=i<20?1.52+.59*S(i*7):1.35;
    const path=Array.from({length:14},(_,j)=>{
      const a=j/13,theta=angle+(i<20?.1:2.2)*S(a*5);
      return new T.Vector3(r*C(theta)+.085*S(i+a*8),-.09-a*length,r*S(theta)+.05*S(i+a*12));
    });
    threads.push(new T.TubeGeometry(new T.CatmullRomCurve3(path),24,i<20?.012:.085,5,false));
  }
  const veil=mergeGeometries(threads);
  threads.forEach(g=>g.dispose());
  const silk=new T.MeshBasicNodeMaterial({transparent:true,depthWrite:false,opacity:.21});
  silk.colorNode=waterFog({c:vec3(.43,.68,.74),p:positionWorld,eye:u.eye,density:u.fog});
  const depth=positionGeometry.y.negate().max(0);
  silk.positionNode=positionLocal.add(vec3(sin(u.time.mul(.86).sub(depth.mul(3)).add(positionGeometry.z)).mul(.12).add(.16).mul(depth),0,0));
  const pods=[[-7.8,4.1,7,.78],[-9.4,3.1,6,.47],[-19,8.4,12,.62],[18.9,5.9,-7,.75],[20.6,5.2,-8,.43],[-22,9.1,-12,.86],[-23.3,8,-13,.51],[14.4,7.8,12,.66],[2,5,-25,.72]];
  const blooms=pods.map(([x,y,z,size],i)=>{
    const group=new T.Group(),cap=new T.Mesh(dome,bell),arms=new T.Mesh(veil,silk);
    group.add(cap,arms);scene.add(group);
    return (t:number)=>{
      const a=t*2.35+i*1.71,pulse=(.5+.5*S(a))**2;
      group.position.set(x+.6*S(.31*t+i),y+.46*S(.49*t+i)-.098*C(a),z+.52*C(.37*t+i));
      group.rotation.z=.18*S(t*.65+i);group.scale.setScalar(size);
      cap.scale.set(1-.22*pulse,1+.38*pulse,1-.22*pulse);
      arms.scale.set(1-.2*pulse,1+.09*S(a-.6),1-.2*pulse);
    };
  });
  return (t:number)=>blooms.forEach(move=>move(t));
}

export function seafloor(scene:T.Scene,u:OceanUniforms){
  const walk=crabs(scene,u),pulse=jellies(scene,u);
  return (t:number)=>{walk(t);pulse(t);};
}
