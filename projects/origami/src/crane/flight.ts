// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as THREE from 'three';
import {paperFrame} from './view.ts';
import {smooth} from './lesson.ts';

// Horizontal lanes, time of entry, apparent scale and paper colour.
// Late arrivals cross the space vacated by the leading pair.
const formation = [
 [0,0,1,0xffffff],
 [-.36,.25,.57,0x345e83],[.39,.45,.66,0xd79833],
 [-.72,.77,.41,0xa84e72],[.73,1.04,.43,0x438679],
 [-.10,1.21,.50,0xf4e9d3],[.20,1.67,.39,0x766198],
 [-.52,1.91,.62,0xd86a45],[.58,2.17,.55,0x37536a],
 [-.81,2.50,.35,0xbf9539],[-.27,2.81,.44,0x60887d],
 [.04,3.11,.64,0x944559],[.78,3.28,.48,0xf5e3c4],
 [.43,3.62,.43,0x527cad],[-.46,3.84,.36,0xdf863a]
] as const;
export const flightDuration=10;

// Derive the local axes from the actual pointed back and wing tips.
// The two morph targets rotate only the free ends about the shoulders.
function flightGeometry(){
 const frame=paperFrame(1);
 const g=new THREE.BufferGeometry();
 const position=new THREE.BufferAttribute(frame.positions,3);
 const normal=new THREE.BufferAttribute(frame.normals,3);
 const uv=new THREE.BufferAttribute(frame.uv,2);
 g.setAttribute('position',position);
 g.setAttribute('normal',normal);
 g.setAttribute('uv',uv);
 function corner(u:number){
  for(let i=0;i<uv.count;i++)if(uv.getX(i)===u&&uv.getY(i)===u)return new THREE.Vector3().fromBufferAttribute(position,i);
  throw Error('Missing flight landmark.');
 }
 const a=corner(1),b=corner(0),centre=a.clone().lerp(b,.5);
 const lateral=a.clone().sub(b).normalize();
 const forward=corner(.5).sub(centre).cross(lateral).normalize();
 g.morphAttributes.position=[];
 g.morphAttributes.normal=[];
 for(const stroke of [-.42,.83]){
  const points=position.clone(),normals=normal.clone();
  for(let i=0;i<position.count;i++){
   const p=new THREE.Vector3().fromBufferAttribute(position,i).sub(centre);
   const distance=p.dot(lateral);
   if(Math.abs(distance)<=.54)continue;
   const sign=Math.sign(distance),angle=sign*stroke;
   p.addScaledVector(lateral,-sign*.54).applyAxisAngle(forward,angle).addScaledVector(lateral,sign*.54).add(centre);
   const n=new THREE.Vector3().fromBufferAttribute(normal,i).applyAxisAngle(forward,angle);
   points.setXYZ(i,p.x,p.y,p.z);
   normals.setXYZ(i,n.x,n.y,n.z);
  }
  g.morphAttributes.position.push(points);
  g.morphAttributes.normal.push(normals);
 }
 return g;
}

export function createFlight(){
 const geometry=flightGeometry(),root=new THREE.Group();
 const birds=formation.map(([, , ,color])=>{
  const material=new THREE.MeshStandardMaterial({color,roughness:.94,side:THREE.DoubleSide});
  const bird=new THREE.Mesh(geometry,material);
  root.add(bird);
  return bird;
 });
 const initial=new THREE.Quaternion(),pose=new THREE.Quaternion(),angles=new THREE.Euler();
 function start(camera:THREE.PerspectiveCamera,position:THREE.Vector3,texture:THREE.Texture){
  root.position.copy(position);
  root.quaternion.copy(camera.quaternion);
  initial.copy(camera.quaternion).invert();
  birds[0]!.material.map=texture;
  root.visible=true;
 }
 function update(camera:THREE.PerspectiveCamera,time:number){
  const halfHeight=camera.position.distanceTo(root.position)*Math.tan(THREE.MathUtils.degToRad(camera.fov/2));
  const halfWidth=halfHeight*camera.aspect;
  const launch=smooth(time/1.85);
  birds.forEach((bird,i)=>{
   const [lane,delay,size]=formation[i]!;
   const age=time-delay;
   const t=Math.max(0,age/(i===0?7.1:5.35));
   bird.visible=age>=0&&t<=1;
   if(!bird.visible)return;
   const beat=age*(3.8+i%4*.43)+i*1.7;
   const lift=i===0?launch:1;
   const sweep=Math.sin(beat)*(.62+.11*(i%4))+.06;
   bird.morphTargetInfluences![0]=lift*Math.max(0,-sweep);
   bird.morphTargetInfluences![1]=lift*Math.max(0,sweep);
   // Converge on the sun above the centre, clear of the two titles.
   const climb=smooth((t-.46)/.50);
   const x=lane*(1-.56*climb)+(.065*Math.sin(t*5+i)+.20*climb)*lift;
   const y=(i===0?1.32*t*(.58+.42*t):-1.32+2.64*t)+.026*Math.sin(beat-.8)*lift;
   bird.position.set(x*halfWidth,y*halfHeight,0);
   const span=Math.min(halfHeight,halfWidth)*.247*size*(1-.72*t);
   const scale=THREE.MathUtils.lerp(1,span,lift);
   const shape=(i%3-1)*.16*lift;
   bird.scale.set(scale*(1+shape),scale,scale*(1-shape));
   // Bank independently, looking up into the sky as the flock recedes.
   pose.setFromEuler(angles.set(1.31+.24*Math.cos(i*2+age*.7),.36*Math.sin(i*3+age*.54),-.34+.23*Math.sin(i+age*.87),'ZXY'));
   bird.quaternion.copy(initial).slerp(pose,lift);
  });
 }
 return {root,start,update};
}
