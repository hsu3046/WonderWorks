// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { seafloor } from './seafloor';
import { seabedHeight } from './geometry';
import * as T from 'three/webgpu';
import { attribute, float, instanceIndex, normalWorld, positionGeometry, positionLocal, positionWorld, sin, texture } from 'three/tsl';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { nativeShader } from './native-shader';
import { reefSkin, shapeReefShark } from './reef-shark';
import { waterFog, causticField } from './shaders';
import { WHALE_SCALE, type OceanUniforms } from './shared';

const pigment=nativeShader<'vec3'>(`
fn pigment(p:vec3<f32>, n:vec3<f32>, dye:vec3<f32>, eye:vec3<f32>, t:f32, fog:f32, strength:f32) -> vec3<f32> {
  let sun=normalize(vec3<f32>(-.38,.9,-.18));
  let view=normalize(eye-p);
  let light=max(0.,dot(n,sun));
  let glint=pow(max(0.,dot(n,normalize(view+sun))),42.);
  let rim=pow(1.-min(1.,abs(dot(n,view))),3.);
  let fold=causticField(p.xz*.72+p.y*.22,t);
  let colour=dye*vec3<f32>(.88,1.06,1.14)*(.38+light*(1.15+.53*fold*strength));
  return waterFog(colour+vec3<f32>(.57,.89,1.)*(.29*glint+.085*rim),p,eye,fog);
}`,[waterFog,causticField]);

// Height above the bed, vertical excursion and phase are independent of the orbit.
const giants=[
  ['whale',WHALE_SCALE,22,11.5,-.41,.074,17.35,1.5,.125,-1.45],
  ['manta',2.32,23,18,.24,-.093,5.85,1.2,.21,-.45],
  ['reef',1.82,24,19,-.28,.10,12.5,1.85,.164,-1.25],
] as const;
// Open-water schools orbit the shoal at a given height. Reef fish stay
// near individual clearings, each with its own centre and cruising depth.
type Route = number | readonly [x:number,y:number,z:number];
type School = readonly [id:string,podSize:number,size:number,routes:readonly Route[],
  rx:number,rz:number,start:number,speed:number];
const schools=[
  ['kihada',6,1.54,[13.8,19.2,10.6],20,15,1.28,-.129],
  ['shimaaji',12,.85,[9.2,15.5,18.1],20,16,-1.46,.095],
  ['tsubameuo',5,.79,[7.3,11.7,5.1],18,16,2.61,.064],
  ['nanyouhagi_lo',8,.62,[6.6,4.1,8.8],17,15,-.64,.048],
  ['kiirohagi_lo',7,.52,[4.2,9.4,6.1],18,15,.65,-.044],
  ['kakurekumanomi_lo',5,.34,[2.65,5.6,3.9],14,17,-.18,.028],
  ['tatejima_lo',2,.87,[[8,7.1,13],[-18,5,-9],[4,4.4,-19]],4,2.8,.24,-.18],
  ['fueyakko_lo',2,.67,[[-6.5,6.25,11],[16,4.7,-11],[-18,7.1,1]],3.5,2.2,-.32,.2],
  ['royalgramma_lo',3,.46,[[2.2,4.4,13],[-16,3.5,8],[11,4,-17]],2.4,1.8,.37,-.22],
  ['hatatate_lo',3,.43,[[-5,3.1,11],[18,3.3,4],[-10,3.4,-16]],2.1,1.6,-.6,.24],
  ['akanehanagoi_lo',8,.48,[[-6,7.8,14],[17,8.7,-3],[-8,6.6,-19]],4.6,3.3,-.25,.19],
  ['debasuzume_lo',9,.41,[[7.2,10.2,12],[-19,9,6],[9,7.5,-16]],4.1,2.8,.43,-.23],
] as const satisfies readonly School[];

export async function createMarine(scene:T.Scene,u:OceanUniforms){
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const maps=new Set<T.Texture>(),skeletons=new Set<T.Skeleton>();
  const load=async(id:string)=>{
    const asset=await loader.loadAsync('./marine/'+id+'.glb');
    const mesh=asset.scene.getObjectByProperty('isMesh',true) as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>;
    const map=mesh?.material.map;
    if(!map)throw Error('Missing skin for '+id);
    maps.add(map);
    const mat=new T.MeshBasicNodeMaterial({side:T.DoubleSide});
    if(mesh.material.transparent){mat.opacityNode=texture(map).a;mat.alphaTest=.36;}
    const dye=texture(map).rgb;
    if(id==='reef')shapeReefShark(mesh.geometry);
    const lighting={p:positionWorld,n:normalWorld,dye,eye:u.eye,t:u.time,fog:u.fog,strength:u.caustics};
    mat.colorNode=id==='reef'?reefSkin({...lighting,local:attribute('reefRest','vec3')}):pigment(lighting);
    mesh.material.dispose();
    return {asset,mesh:mesh as T.Mesh,mat};
  };
  const aim=new T.Vector3(),target=new T.Vector3(),dummy=new T.Object3D();
  const large=await Promise.all(giants.map(async([id,size,rx,rz,start,speed,y,lift,rate,phase])=>{
    const {asset,mesh,mat}=await load(id);
    if(!(mesh instanceof T.SkinnedMesh))throw Error('Missing skeleton for '+id);
    const skin=mesh;
    skeletons.add(skin.skeleton);
    skin.material=mat;skin.frustumCulled=false;
    const root=new T.Group();
    root.name=id;root.add(asset.scene);scene.add(root);
    asset.scene.scale.setScalar(size);
    // Kuroshio's exported spine runs from the nose toward positive X.
    if(id==='whale')asset.scene.rotation.y=Math.PI/2;
    const mixer=new T.AnimationMixer(asset.scene);
    const swim=mixer.clipAction(asset.animations[0]).play();
    const glide=id==='manta'?mixer.clipAction(asset.animations[1]).play():null;
    return (t:number,dt:number)=>{
      const a=start+t*speed;
      const dive=phase+rate*t;
      root.position.set(rx*Math.sin(a),y+lift*Math.sin(dive),rz*Math.cos(a));
      // Follow the actual tangent, including when swimming clockwise.
      aim.set(rx*speed*Math.cos(a),lift*rate*Math.cos(dive),-rz*speed*Math.sin(a)).normalize();
      root.lookAt(target.copy(root.position).add(aim));
      root.rotateZ((id==='manta'?.24:.055)*Math.sin(a*2+.7));
      if(glide){
        const weight=.38+.36*Math.cos(t*.57);
        glide.setEffectiveWeight(weight);swim.setEffectiveWeight(1-weight);
      }
      mixer.update(dt*(id==='reef'?.82:1));
      if(id==='whale'){u.whale.value.copy(root.position);u.heading.value.copy(aim);}
    };
  }));
  const floorLife=seafloor(scene,u);
  // Each eel follows a different clearing. Reuse the full Aquarium mesh and
  // its authored swimming envelope, with the tail following the head around bends.
  const eel=await load('unagi');
  const swim=eel.mesh.userData.swim as {length:number;lambda:number;freq:number;amp:number;env:number[]};
  const paths=[
    [.1,8,2.1,1.96,2.04,.34],[21,-5,2.7,3.1,1.86,.26],
    [-19,6,3.2,2.5,2.18,.24],[-5,-21,3.3,2.45,1.9,.29],
  ];
  const body=eel.mesh.geometry;
  body.scale(1/swim.length,1/swim.length,1/swim.length);
  const distance=float(.5).sub(positionGeometry.x).clamp(0,1);
  const [a0,a1,a2]=swim.env;
  const stroke=distance.mul(2*Math.PI/swim.lambda).sub(u.time.mul(Math.PI*swim.freq)).add(float(instanceIndex).mul(2.4));
  const envelope=distance.mul(distance).mul(a2).add(distance.mul(a1)).add(a0).mul(swim.amp*.74);
  const lateral=new T.InstancedBufferAttribute(new Float32Array(paths.length*3),3);
  const bend=new T.InstancedBufferAttribute(new Float32Array(paths.length),1);
  body.setAttribute('lateral',lateral);body.setAttribute('bend',bend);
  const sway=sin(stroke).mul(envelope).add(positionGeometry.x.mul(positionGeometry.x).mul(attribute('bend','float')));
  eel.mat.positionNode=positionLocal.add(attribute('lateral','vec3').mul(sway));
  const eels=new T.InstancedMesh(body,eel.mat,paths.length);
  eels.frustumCulled=false;eels.name='unagi';scene.add(eels);
  function glide(t:number){
    paths.forEach(([cx,cz,rx,rz,size,pace],i)=>{
      const a=t*pace+i*2.4+.09*Math.sin(t*.83+i);
      const x=cx+rx*Math.sin(a),z=cz+rz*Math.cos(a);
      dummy.position.set(x,seabedHeight(x,z)+.33+.105*Math.sin(3*a),z);
      dummy.rotation.set(0,Math.atan2(rz*Math.sin(a),rx*Math.cos(a)),.075*Math.cos(3*a),'YXZ');
      dummy.scale.setScalar(size);dummy.updateMatrix();eels.setMatrixAt(i,dummy.matrix);
      const e=dummy.matrix.elements;lateral.setXYZ(i,e[8],e[9],e[10]);
      bend.setX(i,-.5*size*rx*rz/Math.hypot(rx*Math.cos(a),rz*Math.sin(a))**3);
    });
    eels.instanceMatrix.needsUpdate=lateral.needsUpdate=bend.needsUpdate=true;
  }
  const groups=await Promise.all(schools.map(async([id,podSize,size,routes,rx,rz,start,speed])=>{
    // Share geometry and a draw call across separated groups of the same species.
    const count=podSize*routes.length;
    const {mesh,mat}=await load(id);
    const geometry=mesh.geometry;
    geometry.computeBoundingBox();
    const length=geometry.boundingBox!.getSize(new T.Vector3()).x;
    geometry.scale(1/length,1/length,1/length);
    const sides=new T.InstancedBufferAttribute(new Float32Array(count*3),3);
    geometry.setAttribute('flank',sides);
    // positionLocal includes each instance transform. Bend along its own lateral axis.
    const aft=float(.5).sub(positionGeometry.x).max(0);
    const beatRate=typeof routes[0]==='number'?4.2:3.8/Math.sqrt(size);
    const beat=u.time.mul(beatRate).add(float(instanceIndex).mul(2.4)).sub(aft.mul(5.3));
    mat.positionNode=positionLocal.add(attribute('flank','vec3').mul(sin(beat).mul(aft.pow(2).mul(.115).add(.006))));
    const batch=new T.InstancedMesh(geometry,mat,count);
    batch.name=id;batch.frustumCulled=false;scene.add(batch);
    return (t:number)=>{
      for(let i=0;i<count;i++){
        const pod=Math.floor(i/podSize),seed=i*2.4;
        const route=routes[pod],resident=typeof route!=='number';
        const height=resident?route[1]:route;
        const pace=speed*(1+(resident ? .07 : .16)*pod);
        const a=start+pace*t+pod*2.094+(i%podSize-(podSize-1)/2)*size*1.13/rx;
        const ring=resident?1:pod===1?1.45:pod===2?.84:1.12;
        // Stagger the small groups sideways as well as along the arc.
        const sway=seed+t*.48;
        const width=resident ? size*(1.13*Math.sin(seed)+.36*Math.sin(sway)) : 1.12*Math.sin(seed+t*.31);
        const s=size*(.93+.14*Math.cos(seed));
        const lift=resident ? .48 : Math.min(1.55,height*.15);
        const dive=2*a+pod*.7,beat=seed+t*.43;
        const y=height+lift*Math.sin(dive)+size*.51*Math.cos(beat);
        const rise=lift*2*pace*Math.cos(dive)-size*.51*.43*Math.sin(beat);
        const xRadius=rx*ring+width,zRadius=rz*ring+width;
        const sn=Math.sin(a),cs=Math.cos(a);
        dummy.position.set(xRadius*sn+(resident?route[0]:0),y,zRadius*cs+(resident?route[2]:0));
        // Follow the tangent even as the group spreads out on a tight turn.
        const radial=resident ? size*.36*.48*Math.cos(sway) : 1.12*.31*Math.cos(seed+t*.31);
        const vx=xRadius*cs*pace+radial*sn,vz=-zRadius*sn*pace+radial*cs;
        dummy.rotation.set(0,Math.atan2(-vz,vx),Math.atan2(rise,Math.hypot(vx,vz)),'YXZ');
        dummy.scale.setScalar(s);dummy.updateMatrix();batch.setMatrixAt(i,dummy.matrix);
        const e=dummy.matrix.elements; sides.setXYZ(i,e[8],e[9],e[10]);
      }
      batch.instanceMatrix.needsUpdate=true;sides.needsUpdate=true;
    };
  }));
  return {
    update(){const t=u.time.value*.5;floorLife(t);glide(t);for(const run of large)run(t,u.dt.value*.5);for(const run of groups)run(t);},
    dispose(){maps.forEach(m=>m.dispose());skeletons.forEach(s=>s.dispose());},
  };
}
