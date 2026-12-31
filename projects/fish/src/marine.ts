// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { seafloor } from './seafloor';
import { seabedHeight } from './geometry';
import * as T from 'three/webgpu';
import { attribute, float, instanceIndex, normalWorld, positionGeometry, positionLocal, positionWorld, sin, texture } from 'three/tsl';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { nativeShader } from './native-shader';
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

// Size, cruising height, horizontal radii, starting angle, angular velocity.
const giants=[
  ['whale',WHALE_SCALE,15.65,18,10,-.23,.088],
  ['manta',2.32,11.9,16,13,1.32,-.12],
  ['reef',1.82,5.7,17,10,-.87,.148],
] as const;
// Separate reef residents from the faster pelagic schools.
const schools=[
  ['kihada',6,1.54,7.3,16,12,.64,-.15],
  ['shimaaji',12,.85,10.9,18,9,-.94,.116],
  ['tsubameuo',5,.79,5.2,14,13,.51,.074],
  ['nanyouhagi_lo',8,.62,3.9,11,14,-.44,.062],
  ['kiirohagi_lo',7,.52,3.1,13,14,.29,-.055],
  ['kakurekumanomi_lo',5,.34,2.65,9,15,-.14,.033],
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
    mat.colorNode=pigment({p:positionWorld,n:normalWorld,dye:texture(map).rgb,eye:u.eye,t:u.time,fog:u.fog,strength:u.caustics});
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
    [.1,8,2.1,1.96,2.04,.34],[13,-5,3.6,2.8,1.86,.26],
    [-14,5,3.7,2.5,2.18,.24],[1,-15,3.3,2.45,1.9,.29],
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
        const ring=pod===1?1.46:pod===2?.83:1,depth=pod===1?3.35:pod===2?-Math.min(1.1,y*.21):0;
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
