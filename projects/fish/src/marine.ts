// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { seafloor } from './seafloor';
import { seabedHeight } from './geometry';
import * as T from 'three/webgpu';
import { attribute, float, instanceIndex, normalWorld, positionGeometry, positionLocal, positionWorld, sin, texture, uv } from 'three/tsl';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { nativeShader } from './native-shader';
import { waterFog, causticField, waterNoise, waterCloud } from './shaders';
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

// Sample the bind pose so the grain, fin margins and pores follow the skeleton.
const reefSkin=nativeShader<'vec3'>(`
fn reefSkin(local:vec3<f32>, dye:vec3<f32>, atlas:vec2<f32>) -> vec3<f32>{
  // Cross two projections to avoid stretched grain on the curved shoulder.
  let q=vec2<f32>(local.z+.31*local.x,local.x+.79*local.y);
  let r=vec2<f32>(local.z-.32*local.y,local.x-.85*local.y);
  let footprint=max(length(dpdx(local)),length(dpdy(local)));
  let detail=1.-smoothstep(.001,.009,footprint);
  let marbling=.55*waterCloud(q*14.)+.45*waterCloud(r*16.)-.5;
  let specks=waterNoise(q*82.+waterNoise(r*68.)*.65)-.5;
  let grain=(waterNoise(q*392.)+waterNoise(r*359.)-1.)*detail;
  let back=smoothstep(-.15,.049,local.y+marbling*.033);
  let fins=smoothstep(.18,.35,abs(local.x))+smoothstep(.12,.31,local.y);
  let slate=mix(vec3<f32>(1.12,1.11,1.03),vec3<f32>(.48,.67,.79),back);
  let line=local.y+.075+.048*local.z*local.z+.006*marbling;
  let lateral=(1.-smoothstep(.001,.005,abs(line)))*(1.-smoothstep(.36,.59,abs(local.z)));
  let freckle=smoothstep(.26,.45,specks)*(.5+detail*.5);
  let mottling=1.+.79*marbling+.16*specks+.27*grain-.24*freckle;
  let skin=dye*slate*mix(1.,mottling,.42+.58*back)*(1.-.31*fins);
  // The two eyes sit on different islands in the original 2048px reef atlas.
  let left=(atlas-vec2<f32>(.42184,.25651))/.0031;
  let right=(atlas-vec2<f32>(.33713,.32349))/.0035;
  let eye=select(left,right,dot(right,right)<dot(left,left));
  let radius=length(eye);
  let iris=smoothstep(.56,.79,radius)*(1.-smoothstep(.82,1.13,radius));
  let glint=1.-smoothstep(.04,.26,length(eye+vec2<f32>(.21,.35)));
  let pupil=vec3<f32>(.006,.011,.013)+vec3<f32>(.28,.25,.17)*iris+vec3<f32>(.92,1.,1.)*glint;
  let mask=(1.-smoothstep(1.2,1.57,radius))*(1.-smoothstep(.004,.017,footprint));
  return mix(skin*(1.+.26*lateral),pupil,mask);
}`,[waterNoise,waterCloud]);

// Size, cruising height, horizontal radii, starting angle, angular velocity.
const giants=[
  ['whale',WHALE_SCALE,15.65,22,14,-.41,.074],
  ['manta',2.32,11.9,23,18,1.53,-.093],
  ['reef',1.82,5.7,24,19,-1.04,.10],
] as const;
// Stagger species around the channel rather than starting along the same radial line.
const schools=[
  ['kihada',6,1.54,8.4,20,15,1.28,-.129],
  ['shimaaji',12,.85,11.4,20,16,-1.46,.095],
  ['tsubameuo',5,.79,5.8,18,16,2.61,.064],
  ['nanyouhagi_lo',8,.62,4.2,17,15,-.64,.048],
  ['kiirohagi_lo',7,.52,3.8,18,15,.65,-.044],
  ['kakurekumanomi_lo',5,.34,3.2,14,17,-.18,.028],
] as const;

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
    const skin=id==='reef'?reefSkin({local:positionGeometry,dye,atlas:uv()}):dye;
    mat.colorNode=pigment({p:positionWorld,n:normalWorld,dye:skin,eye:u.eye,t:u.time,fog:u.fog,strength:u.caustics});
    mesh.material.dispose();
    return {asset,mesh:mesh as T.Mesh,mat};
  };
  const aim=new T.Vector3(),target=new T.Vector3(),dummy=new T.Object3D();
  const large=await Promise.all(giants.map(async([id,size,y,rx,rz,start,speed])=>{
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
      root.position.set(rx*Math.sin(a),y+.82*Math.sin(2*a),rz*Math.cos(a));
      aim.set(rx*Math.cos(a),1.64*Math.cos(2*a),-rz*Math.sin(a)).normalize().multiplyScalar(Math.sign(speed));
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
  const groups=await Promise.all(schools.map(async([id,podSize,size,y,rx,rz,start,speed])=>{
    // Share geometry and a draw call across separated groups of the same species.
    const count=podSize*3;
    const {mesh,mat}=await load(id);
    const geometry=mesh.geometry;
    geometry.computeBoundingBox();
    const length=geometry.boundingBox!.getSize(new T.Vector3()).x;
    geometry.scale(1/length,1/length,1/length);
    const sides=new T.InstancedBufferAttribute(new Float32Array(count*3),3);
    geometry.setAttribute('flank',sides);
    // positionLocal includes each instance transform. Bend along its own lateral axis.
    const aft=float(.5).sub(positionGeometry.x).max(0);
    const beat=u.time.mul(4.2).add(float(instanceIndex).mul(2.4)).sub(aft.mul(5.3));
    mat.positionNode=positionLocal.add(attribute('flank','vec3').mul(sin(beat).mul(aft.pow(2).mul(.115).add(.006))));
    const batch=new T.InstancedMesh(geometry,mat,count);
    batch.name=id;batch.frustumCulled=false;scene.add(batch);
    return (t:number)=>{
      for(let i=0;i<count;i++){
        const pod=Math.floor(i/podSize),seed=i*2.4;
        const a=start+speed*t*(1+.16*pod)+pod*2.094+(i%podSize-(podSize-1)/2)*size*1.13/rx;
        // Three cruising bands keep outer schools away from the ledges at radius 36.
        const ring=pod===1?1.45:pod===2?.84:1.12;
        const depth=pod===1?4.1:pod===2?-.55:0;
        const width=1.12*Math.sin(seed+t*.31),s=size*(.93+.14*Math.cos(seed));
        dummy.position.set((rx*ring+width)*Math.sin(a),y+depth+.64*Math.cos(seed+t*.54)+.52*Math.sin(3*a),(rz*ring+width)*Math.cos(a));
        dummy.rotation.set(0,Math.atan2(rz*Math.sin(a)*speed,rx*Math.cos(a)*speed),-.12*Math.sin(seed+t*.54),'YXZ');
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
