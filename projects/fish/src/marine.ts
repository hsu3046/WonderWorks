// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { seafloor } from './seafloor';
import { seabedHeight } from './geometry';
import * as T from 'three/webgpu';
import { attribute, float, instanceIndex, normalWorld, positionGeometry, positionLocal, positionWorld, sin, texture } from 'three/tsl';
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
fn reefSkin(local:vec3<f32>, dye:vec3<f32>, p:vec3<f32>, n:vec3<f32>, eye:vec3<f32>, t:f32, fog:f32, strength:f32) -> vec3<f32>{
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
  // Symmetric orbital sockets in the shark's bind pose. The brow slopes toward the snout.
  let delta=vec3<f32>(abs(local.x)-.1045,local.y+.056,local.z-.7885);
  let socket=vec2<f32>(delta.z,dot(delta.xy,vec2<f32>(-.48,.88)))/.015;
  let lid=vec2<f32>(socket.x*.85,(socket.y+.28*socket.x)*1.41);
  // Shade the upper cornea under a shallow, forward-sloping rim.
  let radius=length(lid)+.23*max(0.,lid.y+.37*lid.x);
  let fade=1.-smoothstep(.006,.029,footprint);
  let crease=exp(-pow(abs(radius-1.09)*6.,2.));
  let brow=exp(-pow(abs(radius-1.38)*4.,2.))*smoothstep(-.25,1.,lid.y);
  let shade=1.-fade*(.55*crease+.29*exp(-radius*radius*.32)-.25*brow);
  let body=pigment(p,n,skin*(1.+.26*lateral)*shade,eye,t,fog,strength);

  // Recover the moving corneal frame from the skinned surface for a view-dependent reflection.
  let dx=dpdx(socket);
  let dy=dpdy(socket);
  let orientation=sign(dx.x*dy.y-dx.y*dy.x);
  let forward=normalize((dpdx(p)*dy.y-dpdy(p)*dx.y)*orientation+vec3<f32>(1e-9));
  let up=normalize((dpdy(p)*dx.x-dpdx(p)*dy.x)*orientation+vec3<f32>(1e-9));
  let cornea=normalize(n*.95+forward*socket.x+up*socket.y);
  let view=normalize(eye-p);
  let reflection=reflect(-view,cornea);
  let catchlight=pow(max(0.,dot(reflection,normalize(vec3<f32>(-.38,.9,-.18)))),59.);
  let irisUV=socket-vec2<f32>(.10,.045);
  let irisR=length(irisUV);
  let fibres=waterNoise(irisUV/max(.01,irisR)*25.);
  let iris=smoothstep(.53,.63,irisR)*(1.-smoothstep(.66,.84,irisR));
  let globe=vec3<f32>(.001,.003,.005)+vec3<f32>(.048,.054,.047)*iris*(.46+fibres)*(.65-.36*lid.y);
  let sheen=vec3<f32>(.019,.047,.068)*smoothstep(.28,1.,reflection.y);
  let wet=(globe+sheen+vec3<f32>(.71,.87,1.)*catchlight)*(1.-.68*smoothstep(.33,.84,lid.y));
  let mask=(1.-smoothstep(.85,1.,radius))*fade;
  return mix(body,waterFog(wet,p,eye,fog),mask);
}`,[waterNoise,waterCloud,pigment]);

// Height above the bed, vertical excursion and phase are independent of the orbit.
const giants=[
  ['whale',WHALE_SCALE,22,11.5,-.41,.074,17.35,1.5,.125,-1.45],
  ['manta',2.32,23,18,.24,-.093,5.85,1.2,.21,-.45],
  ['reef',1.82,24,19,-.28,.10,12.5,1.85,.164,-1.25],
] as const;
// Each species has three cruising heights, from reef residents to open-water schools.
const schools=[
  ['kihada',6,1.54,[13.8,19.2,10.6],20,15,1.28,-.129],
  ['shimaaji',12,.85,[9.2,15.5,18.1],20,16,-1.46,.095],
  ['tsubameuo',5,.79,[7.3,11.7,5.1],18,16,2.61,.064],
  ['nanyouhagi_lo',8,.62,[6.6,4.1,8.8],17,15,-.64,.048],
  ['kiirohagi_lo',7,.52,[4.2,9.4,6.1],18,15,.65,-.044],
  ['kakurekumanomi_lo',5,.34,[2.65,5.6,3.9],14,17,-.18,.028],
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
    const lighting={p:positionWorld,n:normalWorld,dye,eye:u.eye,t:u.time,fog:u.fog,strength:u.caustics};
    mat.colorNode=id==='reef'?reefSkin({...lighting,local:positionGeometry}):pigment(lighting);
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
  const groups=await Promise.all(schools.map(async([id,podSize,size,heights,rx,rz,start,speed])=>{
    // Share geometry and a draw call across separated groups of the same species.
    const count=podSize*heights.length;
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
        const pace=speed*(1+.16*pod);
        const a=start+pace*t+pod*2.094+(i%podSize-(podSize-1)/2)*size*1.13/rx;
        const ring=pod===1?1.45:pod===2?.84:1.12;
        const width=1.12*Math.sin(seed+t*.31),s=size*(.93+.14*Math.cos(seed));
        const lift=Math.min(1.55,heights[pod]*.15);
        const dive=2*a+pod*.7,beat=seed+t*.43;
        const y=heights[pod]+lift*Math.sin(dive)+size*.51*Math.cos(beat);
        const rise=lift*2*pace*Math.cos(dive)-size*.51*.43*Math.sin(beat);
        const turn=rx*Math.cos(a),drift=rz*Math.sin(a);
        dummy.position.set((rx*ring+width)*Math.sin(a),y,(rz*ring+width)*Math.cos(a));
        dummy.rotation.set(0,Math.atan2(drift*pace,turn*pace),Math.atan2(rise,Math.hypot(turn,drift)*ring*Math.abs(pace)),'YXZ');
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
