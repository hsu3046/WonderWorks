// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {
  AnimationMixer, BufferGeometry, DataTexture, DoubleSide, FloatType, GLSL3, Group, InstancedBufferAttribute,
  InstancedMesh, Mesh, MeshStandardMaterial, Object3D, ShaderMaterial, SkinnedMesh, Sphere, Vector3,
} from 'three';
import type {Library} from './assets';
import type {Light} from './world';
import {along, fauna, flight, roosts, type Swarm} from './schools';
import {ease, type Point, type Passage} from './route';
import wing from './bat.vert.glsl?raw';
import swim from './fish.vert.glsl?raw';
import animal from './animal.frag.glsl?raw';
import light from './light.glsl?raw';

/** Sample the skinned flight cycle once. Wing poses can then be interpolated
 * independently on each instance, with a gentle roll into every turn. */
function wings(lib:Library) {
  const rig=lib.bat.scene;
  const clip=lib.flight.animations[0];
  const body: SkinnedMesh[] = [];
  rig.traverse(o => { if(o instanceof SkinnedMesh) body.push(o); });
  const mesh=body.sort((a,b)=>b.geometry.attributes.position.count-a.geometry.attributes.position.count)[0];
  const mixer=new AnimationMixer(rig);
  mixer.clipAction(clip).play();
  const count=mesh.geometry.attributes.position.count, steps=32;
  const data = new Float32Array(count*steps*4), v=new Vector3();
  for(let i=0;i<steps;i++){
    mixer.setTime(i*clip.duration/steps);
    rig.updateMatrixWorld();
    for(let j=0;j<count;j++){
      mesh.getVertexPosition(j,v).applyMatrix4(mesh.matrixWorld);
      const k=4*(i*count+j), y=v.y-2.08;
      data[k]=(v.x-.03)*.116;
      data[k+1]=(y*.39-v.z*.65)*.071;
      data[k+2]=(y*.72+v.z*.31)*.065;
    }
  }
  mixer.stopAllAction();
  mixer.uncacheRoot(rig);
  const poses=new DataTexture(data,count,steps,undefined,FloatType);
  poses.needsUpdate=true;
  return {poses,geometry:mesh.geometry};
}

type Pod={mesh:InstancedMesh; swarm:Swarm; behaviour:InstancedBufferAttribute};
export class Animals {
  readonly group=new Group();
  private readonly node = new Object3D();
  private readonly pods: Pod[]=[];
  private readonly passage: Passage;
  private readonly flock:InstancedMesh;
  private next=3.6;
  private launch=-100;
  private roost=12;
  private sign=1;
  flightSound:Point=[0,0,0];
  private alarm = {x:0,s:0,time:-9};

  constructor(lib:Library,sky:Light){
    const bat=wings(lib);
    this.passage=lib.passage;
    const body=(model:Library['chub'])=>{
      const part=model.scene.getObjectByProperty('isMesh',true);
      return part as Mesh<BufferGeometry,MeshStandardMaterial>;
    };
    const model=body(lib.chub), loach=body(lib.loach);
    const make = (flock:boolean,fish=model) => new ShaderMaterial({
      uniforms:{...sky,tBody:{value:fish.material.map},tPoses:{value:bat.poses}},
      vertexShader:light+'\n'+(flock?wing:swim),fragmentShader:light+'\n'+animal,
      glslVersion:GLSL3,side:DoubleSide,defines:flock?{BAT:1}:fish===loach?{LOACH:1}:{},
    });
    const batMaterial=make(true), fishMaterial=make(false), loachMaterial=make(false,loach);
    const pass=new BufferGeometry();
    pass.setAttribute('position',bat.geometry.attributes.position);
    pass.setIndex(bat.geometry.index);
    const beats=new InstancedBufferAttribute(new Float32Array(24),4);
    for(let i=0;i<6;i++)beats.setXYZW(i,.17*i,.89+.13*i,1,0);
    pass.setAttribute('habit',beats);
    this.flock=new InstancedMesh(pass,batMaterial,6);
    this.flock.frustumCulled=false;
    this.flock.visible=false;
    this.group.add(this.flock);
    for(const swarm of fauna(this.passage)){
      const tracks=swarm.tracks;
      if(!tracks.length) continue;
      const original=swarm.bat?bat.geometry:swarm.bottom?loach.geometry:model.geometry;
      const geo=new BufferGeometry();
      geo.setAttribute('position',original.attributes.position);
      geo.setAttribute('normal',original.attributes.normal);
      if(!swarm.bat) geo.setAttribute('uv',original.attributes.uv);
      geo.setIndex(original.index);
      const behaviour = new InstancedBufferAttribute(new Float32Array(4*tracks.length),4);
      geo.setAttribute('habit',behaviour);
      const mesh=new InstancedMesh(geo,swarm.bat?batMaterial:swarm.bottom?loachMaterial:fishMaterial,tracks.length);
      const {x,y,s,follow,rs,rx}=tracks[0];
      const pos=new Vector3(x+(follow?lib.passage.axis(s):0),y,-s);
      mesh.boundingSphere=new Sphere(pos,Math.max(rs,rx)*1.94+3.5);
      this.pods.push({mesh,swarm,behaviour});
      this.group.add(mesh);
    }
  }
  disturb(x:number,s:number,time:number) { this.alarm={x,s,time}; }
  private flyBy(time:number,eye:Vector3,dir:Vector3){
    const {flock,node,passage}=this;
    if(time>=this.next && Math.abs(dir.z)>.4){
      const sign=dir.z<0?1:-1;
      const near=roosts.find(s=>(s+eye.z)*sign>2 && (s+eye.z)*sign<12.5 && Math.abs(eye.x-passage.axis(s))<8);
      if(near!==undefined && Math.abs(eye.y-passage.height(-eye.z))<1.6){
        this.sign=sign;
        this.roost=near;
        this.launch=time;
        this.next=time+29+14*Math.random();
      }
    }
    const age=time-this.launch;
    flock.visible=age>=0 && age<3.05;
    if(!flock.visible)return;
    // Wing noise starts as the flock descends towards the listener.
    if(age>.48 && this.flightSound[2]!==this.launch){
      const a=flight(passage,this.roost,1,.4,this.sign);
      this.flightSound=[a.x,a.s,this.launch];
    }
    for(let i=0;i<6;i++){
      const t=Math.max(0,Math.min(1,(age-i*.15)/2.27));
      const a=flight(passage,this.roost,i,t,this.sign), b=flight(passage,this.roost,i,t+.003,this.sign);
      const dx=b.x-a.x,ds=b.s-a.s;
      node.rotation.set(-Math.atan2(b.y-a.y,Math.hypot(dx,ds)),Math.atan2(dx,-ds),.48*Math.sin(6*t+i),'YXZ');
      node.position.set(a.x,a.y,-a.s);
      node.scale.setScalar((.83+.048*i)*ease(0,.11,t)*(1-ease(.84,1,t)));
      node.updateMatrix();
      flock.setMatrixAt(i,node.matrix);
    }
    flock.instanceMatrix.needsUpdate=true;
  }
  update(time:number,eye:Vector3,dir:Vector3) {
    this.flyBy(time,eye,dir);
    const p=this.passage, node=this.node;
    for(const {mesh,swarm,behaviour} of this.pods){
      mesh.visible=mesh.boundingSphere!.distanceToPoint(eye)<(swarm.bat?54:25);
      if(!mesh.visible) continue;
      const wave=this.alarm;
      for(const [i,path] of swarm.tracks.entries()){
        const phase=path.phase+time*path.speed+.09*Math.sin(.72*time+path.drift);
        const a=along(p,path,phase), b=along(p,path,phase+.006*Math.sign(path.speed));
        const vx=b.x-a.x, vy=b.y-a.y, vs=b.s-a.s;
        const tilt=Math.atan2(vy,Math.hypot(vx,vs));
        let x=a.x,s=a.s,y=a.y;
        if(swarm.bat) {
          node.rotation.set(-tilt,Math.atan2(vx,-vs),path.bank*(.88+.32*Math.sin(phase*2.)),'YXZ');
          behaviour.setXYZW(i,path.drift,path.size,0,0);
        } else {
          const age = time-wave.time;
          const splash = ease(0,.27,age)*(1-ease(.25,1.68,age))*(1-ease(.4,3.2,Math.hypot(x-wave.x,s-wave.s)));
          const proximity = (1-ease(.3,1.64,Math.hypot(x-eye.x,y-eye.y,s+eye.z)));
          const fright = Math.max(proximity,splash);
          const dx=x-(splash>proximity?wave.x:eye.x),ds=s-(splash>proximity?wave.s:-eye.z);
          const away=fright*.45/Math.max(.17,Math.hypot(dx,ds));
          if(p.habitat(x+away*dx,s+away*ds)<y-.4){
            x+=dx*away; s+=ds*away; y+=fright*(swarm.bottom?.17:-.21);
          }
          node.rotation.set(.06*Math.sin(phase*4.),Math.atan2(vs,vx),tilt-.11*fright,'YXZ');
          behaviour.setXYZW(i,path.drift,path.size,swarm.pale?1:0,fright);
        }
        node.position.set(x,y,-s);
        node.scale.setScalar(path.size);
        node.updateMatrix();
        mesh.setMatrixAt(i,node.matrix);
      }
      mesh.instanceMatrix.needsUpdate=true;
      behaviour.needsUpdate=true;
    }
  }
}
