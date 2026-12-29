// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { surface, type Lamps } from './light.ts';
import { Circuit, type Point3 } from './tracks.ts';
import { eagle, spottedRay } from './eagle.ts';
import { tau } from './dimensions.ts';

export const loader = () => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);

const skeletonVertex=/* glsl */`
#include <skinning_pars_vertex>
uniform float uVariety;
varying vec3 vNormal;
varying vec3 vWorld;
varying vec2 vUV;
void main(){
  vec3 transformed=position;
  vec3 objectNormal=normal;
  if(uVariety<2.) {
    // The rolled tips of a manta's cephalic fins curve towards the mouth.
    float tip=smoothstep(.463,.647,position.z)*smoothstep(.072,.11,abs(position.x));
    float side=sign(position.x);
    transformed.x-=side*tip*tip*.045;
    transformed.y-=.027*tip;
    transformed.z-=.019*tip*tip;
    objectNormal.z+=tip*(.46*objectNormal.x*side+.21*objectNormal.y);
  }
  #include <skinbase_vertex>
  #include <skinning_vertex>
  #include <skinnormal_vertex>
  vWorld=(modelMatrix*vec4(transformed,1.)).xyz;
  vNormal=normalize(mat3(modelMatrix)*objectNormal);
  vUV=uv;
  gl_Position=throughPane(vWorld);
}
`;
const skin=/* glsl */`
uniform sampler2D uSkin;
uniform float uVariety;
void main(){
  vec3 colour=pow(texture2D(uSkin,vUV).rgb,vec3(.455));
  vec3 n=normalize(vNormal);
  if(uVariety==1.) colour*=mix(.38,1.,smoothstep(-.8,.3,n.y));
  if(uVariety<2.) {
    vec3 V=normalize(cameraPosition-vWorld);
    float underside=smoothstep(.25,.918,-n.y);
    float bounce=ripple(vWorld.xz*.78-vWorld.y*.102);
    float falloff=.76+.25*max(0.,dot(n,V))+.17*bounce;
    colour*=mix(1.,falloff,underside);
    colour+=vec3(.12,.078,.03)*underside*bounce;
  }
  if(uVariety>=3.) colour*=mix(.71,1.11,sat(n.y+.42));
  gl_FragColor=vec4(lightAnimal(colour,vWorld,n,.049),1.);
}
`;

export interface Run {
  type:'manta'|'reef'|'eagle'; size:number; period:number; shift:number; bank:number; variant:number; via:Point3[];
}
const rays:Run[]=[
  {type:'manta',size:1.04,period:176/3,shift:0,bank:-.42,variant:0,via:[
    [5.41,3.23,-4.73],[1.71,2.69,-4.27],[-3.42,2.55,-4.11],[-7.52,3.46,-5.03],
    [-8.11,4.24,-10.16],[-4.54,3.84,-12.24],[4.83,4.25,-16.4],
    [9.12,3.92,-12.94],[9.12,3.55,-8.32]]},
  {type:'manta',size:.929,period:176/3,shift:.033,bank:.48,variant:0,via:[
    [-6.22,6.64,-5.49],[-2.34,7.64,-5.02],[4.34,7.52,-5.49],[9.1,6.96,-6.84],
    [7.22,5.09,-13.18],[2.55,4.45,-19.58],[-5.72,4.26,-19.44],[-10.17,5.04,-12.35],[-10.61,6.34,-8.1]]},
  {type:'manta',size:.69,period:44,shift:0,bank:.49,variant:1,via:[
    [-.31,3.69,-14.19],[4.51,4.38,-9.82],[6.23,6.2,-5.76],[4.45,7.11,-2.71],[-3.39,6.26,-2.27],
    [-5.36,4.92,-5.71],[-3.64,5.17,-10.74]]}
];
const smallRays:Run[]=Array.from({length:6},(_,i)=>({
  type:'eagle',size:.727+.103*(i%4),period:176/3,shift:[.01,.054,.19,.48,.69,.82][i],
  bank:i%2?.35:-.29,variant:2,via:[
    [-5.71,1.47,-2.61],[-1.15,1.32,-2.13],[5.55,1.49,-2.22],[9.41,1.45,-4.12],[10.28,1.98,-10.44],
    [8.91,1.78,-14.81],[3.08,1.39,-16.8],[-6.20,1.4,-16.5],[-8.04,1.71,-8.74]]
}));
const sharks:Run[]=Array.from({length:6},(_,i)=>({
  type:'reef',size:.71+.134*(i%5),period:88,shift:[.014,.17,.28,.48,.65,.86][i],bank:.12,variant:3,via:[
    [1.41,1.63,-6.27],[-4.4,2.41,-6.82],[-5.46,2.17,-10.53],[-3.21,2.29,-15.03],[-.1,2.77,-20.27],
    [5.43,2.79,-19.64],[7.36,2.94,-12.48],[7.23,2.02,-7.67],[4.74,1.5,-6.17]]
}));

export const cast=[...rays,...smallRays,...sharks];

// The large animals use staggered lanes. Their centres repeat after 176 seconds,
// with independent fin and tail cycles and a slow change in elevation.
export function lane(r:Run,i:number) {
  const course=new Circuit(r.via);
  const offset=[0,4.22,4.66][i%3];
  const moving=r.type==='eagle'?.205:r.type==='reef'?.362:.13;
  return (t:number,out:T.Vector3)=>{
    const phase=tau*t/176;
    // The low manta coasts on every second approach so the shark's tail
    // can clear the bend before the ray crosses it.
    const delay=i===0?.03*(1-Math.cos(phase)):0;
    course.at((t/r.period+r.shift-delay)*course.length,out);
    out.y+=moving*Math.cos(offset+phase*9)+.032*Math.sin(phase*56+offset);
    // Keep the tips of the wider discs clear of the undulating gravel.
    if(r.type==='eagle')out.y+=Math.max(0,r.size-.682)*.57*(1-T.MathUtils.smoothstep(out.y,1.25,1.74));
    out.x+=moving*.79*Math.sin(offset+phase*7+i);
    // A wide outside turn on the second pass keeps even the raised wing
    // beyond the sweep of the caudal fin. Smooth at both ends of the circuit.
    if(i===0) {
      const turn=Math.exp(-73*(1-Math.cos(phase-2.20)));
      out.z-=2.09*turn;
      out.y+=.388*turn;
    }
    return out;
  };
}

export async function largeFish(scene:T.Scene,lamps:Lamps,gltf:GLTFLoader) {
  const [manta,reef]=await Promise.all(['manta','reef'].map(id=>gltf.loadAsync('./fish/'+id+'.glb')));
  const disc=spottedRay();
  const programs=cast.map((r,i)=>{
    const source=r.type==='reef'?reef:manta;
    const model=r.type==='eagle'?eagle(disc,lamps,i*1.32):clone(source.scene);
    const root=new T.Group();
    const swimTo=lane(r,i);
    const offset=[0,4.22,4.66][i%3];
    model.traverse(m=>{
      if(!(m instanceof T.SkinnedMesh))return;
      m.frustumCulled=false;
      const map=(m.material as T.MeshStandardMaterial).map;
      if(!map)throw Error('Missing animal pigment');
      m.material=surface(lamps,skin,{vertexShader:skeletonVertex,side:T.DoubleSide,
        uniforms:{uSkin:{value:map},uVariety:{value:r.variant}}});
    });
    model.scale.setScalar(r.size);
    root.add(model);
    scene.add(root);
    const cycle=()=>{
      if(r.type==='eagle')return;
      const mixer=new T.AnimationMixer(model);
      const swim=source.animations.find(clip=>clip.name==='swim');
      if(!swim)throw Error('Missing swim cycle');
      const beating=mixer.clipAction(swim).play();
      const glide=source.animations.find(clip=>clip.name==='glide');
      const coast=glide?mixer.clipAction(glide).play():null;
      return (t:number,turn:number,lift:number)=>{
        const glideWeight=coast ? .21+.182*turn:0;
        beating.setEffectiveWeight(1-glideWeight);
        coast?.setEffectiveWeight(glideWeight);
        mixer.setTime((t+offset)*(r.type==='manta'?.865:1.03)+.13*lift);
      };
    };
    const swim=cycle();
    const next=new T.Vector3(), prev=new T.Vector3(), direction=new T.Vector3();
    const bank=new T.Quaternion(), forward=new T.Vector3(0,0,1);
    return (t:number)=>{
      swimTo(t,root.position);
      swimTo(t+.719,next);
      swimTo(t-.719,prev);
      direction.subVectors(next,prev).normalize();
      const lift=Math.cos(offset+t*.32);
      const turn=Math.sin(offset+.236*t+i);
      root.lookAt(next.copy(root.position).add(direction));
      // A tilted disc reads as a turning animal. Roll follows the turn, not the wing cycle.
      const roll=r.bank*(.52*Math.cos(.36*t+offset)+.61*Math.cos(t/r.period*tau*3+i));
      root.quaternion.multiply(bank.setFromAxisAngle(forward,roll));
      swim?.(t,turn,lift);
      if(i<7) {
        lamps.uShadow.value[i+2].set(root.position.x,root.position.z,root.position.y,-r.size*(r.type==='eagle'?.79:1.99));
        lamps.uDirection.value[i+2].set(direction.z,-direction.x).normalize();
      }
    };
  });
  return (time:number)=>{for(const move of programs)move(time)};
}
