// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three/webgpu';
import { attribute, normalWorld, positionGeometry, positionLocal, positionWorld, sin as sinNode, uv, vec3 } from 'three/tsl';
import { seabedHeight } from './geometry';
import type { OceanUniforms } from './shared';
import { nativeShader } from './native-shader';
import { waterNoise, waterFog, causticField } from './shaders';

const {sin,cos,PI}=Math;
const shellLight=nativeShader<'vec3'>(`
fn shellLight(p:vec3<f32>, local:vec3<f32>, n:vec3<f32>, dye:vec3<f32>, eye:vec3<f32>, fog:f32, t:f32, strength:f32)->vec3<f32>{
  let uv=local.xz+local.y*vec2<f32>(.21,.67);
  let fleck=waterNoise(uv*26.);
  let mottle=waterNoise(uv*5.+fleck*.42);
  let grain=waterNoise(uv*94.);
  let spots=smoothstep(.72,.82,mottle*.52+fleck*.48);
  let shell=dye*(.4+.75*mottle+.45*grain)+sqrt(dye)*spots*vec3<f32>(.68,.65,.43);
  let light=normalize(vec3<f32>(-.38,.9,-.18));
  let wet=pow(max(0.,dot(n,normalize(light+normalize(eye-p)))),35.);
  let sun=max(0.,dot(n,light))*(1.05+.72*strength*causticField(p.xz*.72+p.y*.22,t));
  return waterFog(shell*vec3<f32>(.88,1.06,1.14)*(.33+sun)+vec3<f32>(.24,.38,.42)*wet*grain,p,eye,fog);
}`,[waterNoise,waterFog,causticField]);

// The rim is widest behind the eyes. The teeth on each cheek taper toward the back.
function carapace(){
  const shell=new T.SphereGeometry(1,96,32);
  const p=shell.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const cheek=Math.atan2(z,Math.abs(x));
    const tooth=cheek>-.14&&cheek<.95?(.5+.5*cos(cheek*30))**3:0;
    const edge=Math.exp(-y*y*12);
    const lobe=cos(11*x+2*z)*cos(7*z)+.38*sin(28*z+3*x);
    p.setXYZ(i,x*(.97+.17*z+edge*(.065+.105*tooth)),
      y*(y<0?.62:1+.078*lobe)+edge*.13,z*(1+.14*Math.abs(x))+.06*edge*tooth);
  }
  shell.computeVertexNormals();
  return shell;
}

// A tapered, ridged shell segment with narrow sockets at either end.
function segment(){
  const profile=[[.05,-1],[.55,-.96],[.94,-.82],[1,-.6],[.91,.28],[.73,.75],[.49,.97],[.04,1]];
  return new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),10);
}

export function crabs(scene:T.Scene,u:OceanUniforms){
  const homes=[[-1,10,.88,-.25],[9,19,.98,.75],[-10,7,.83,-.62],[12,7,.91,.43],[-17,18,.78,-1.2],
    [-25,-6,1.06,2],[6,-17,.92,-2.5],[24,-10,1.02,1.8],[-13,-20,.8,2.9]];
  const mat=new T.MeshBasicNodeMaterial();
  mat.colorNode=shellLight({p:positionWorld,local:positionGeometry,n:normalWorld,dye:attribute('shellTint','vec3'),
    eye:u.eye,fog:u.fog,t:u.time,strength:u.caustics});
  const piece=new T.Object3D(),root=new T.Object3D(),matrix=new T.Matrix4(),d=new T.Vector3(),up=new T.Vector3(0,1,0),tint=new T.Color();
  function parts(geometry:T.BufferGeometry,perCrab:number){
    const batch=new T.InstancedMesh(geometry,mat,homes.length*perCrab);
    batch.frustumCulled=false;
    const colors=new T.InstancedBufferAttribute(new Float32Array(batch.count*3),3);
    geometry.setAttribute('shellTint',colors);
    scene.add(batch);
    let index=0,first=true;
    return {
      add(x:number,y:number,z:number,w:number,h:number,l:number,color:number){
        piece.position.set(x,y,z);piece.scale.set(w,h,l);piece.updateMatrix();
        batch.setMatrixAt(index,matrix.multiplyMatrices(root.matrix,piece.matrix));
        if(first){tint.setHex(color);colors.setXYZ(index,tint.r,tint.g,tint.b);}
        piece.quaternion.identity();index++;
      },
      flush(){
        if(first){colors.needsUpdate=true;first=false;}
        batch.count=index;batch.instanceMatrix.needsUpdate=true;index=0;
      },
    };
  }
  const armor=parts(carapace(),1),joints=parts(segment(),48),details=parts(new T.SphereGeometry(1,14,10),14);
  const shadows=new T.InstancedMesh(new T.PlaneGeometry(1,1,8,8).rotateX(-PI/2),
    new T.MeshBasicNodeMaterial({color:0x00141a,transparent:true,depthWrite:false}),homes.length);
  shadows.material.opacityNode=uv().sub(.5).length().mul(2).oneMinus().max(0).pow(1.25).mul(.87);
  shadows.material.positionNode=vec3(positionLocal.x,
    sinNode(positionLocal.x.mul(.11)).mul(.2).add(sinNode(positionLocal.z.mul(.08).add(positionLocal.x.mul(.07))).mul(.22)).sub(.407),
    positionLocal.z);
  shadows.frustumCulled=false;scene.add(shadows);
  function limb(x:number,y:number,z:number,bx:number,by:number,bz:number,r:number,color:number){
    d.set(bx-x,by-y,bz-z);
    const len=d.length();
    piece.quaternion.setFromUnitVectors(up,d.normalize());
    joints.add((x+bx)/2,(y+by)/2,(z+bz)/2,r,len*.567,r*.78,color);
  }
  return (t:number)=>{
    homes.forEach(([cx,cz,size,yaw],i)=>{
      const phase=t*.56+i*4.1,travel=.8*sin(phase),x=cx+cos(yaw)*travel,z=cz-sin(yaw)*travel;
      root.rotation.set(0,yaw+.08*cos(phase),0);root.position.set(x,0,z);
      root.scale.set(1.55*size,1,1.2*size);root.updateMatrix();shadows.setMatrixAt(i,root.matrix);
      root.position.y=seabedHeight(x,z)+.012;root.scale.setScalar(size);root.updateMatrix();
      const coat=[0xa85732,0x8a512e,0x906743][i%3];
      armor.add(0,.16,0,.325,.112,.234,coat);
      details.add(0,.112,.023,.267,.068,.211,0xb78356);
      for(const s of [-1,1]){
        for(let j=0;j<4;j++){
          const beat=travel*17+j*PI+s*1.57;
          const row=j*.122-.21,bend=.43+.054*sin(j),stride=.065*sin(beat);
          const foot=s*(bend+.22)-stride,lift=.067*Math.max(0,cos(beat))*Math.abs(cos(phase));
          const high=.23+.021*sin(beat),heel=s*(bend+.16)-stride*.6;
          limb(.18*s,.125,row*.62,bend*s,high,row,.045,coat);
          limb(bend*s,high,row,heel,.127+lift,row*1.48,.033,0x98472a);
          limb(heel,.127+lift,row*1.48,foot,.052+lift,row*1.84,.023,0xc68955);
          limb(foot,.052+lift,row*1.84,foot-s*.011,lift,row*1.94,.014,0x532e22);
        }
        // Recessed eye stalks, paired mouth plates and unequal pincers.
        limb(s*.155,.17,.155,s*.173,.222,.19,.022,0x95603c);
        details.add(s*.173,.223,.19,.022,.021,.02,0x201914);
        details.add(s*.044,.139,.222,.042,.046,.021,0xae7a52);
        const h=.161+.023*sin(t*1.95+i+s),gap=.033+.024*(.5+.5*sin(t*2.5+s+i)),r=s===1?1.1:.95;
        limb(s*.195,.128,.137,s*.405,h,.223,.061,coat);
        limb(s*.405,h,.223,s*.337,h,.332,.064,0x9e492e);
        details.add(s*.32,h,.354,.093*r,.081*r,.095*r,0xbb582d);
        for(const jaw of [-1,1]){
          limb(s*.32,h+jaw*.037,.387,s*.233,h+jaw*gap,.472,.033,0xd3905f);
          limb(s*.233,h+jaw*gap,.472,s*.163,h+jaw*(gap-.018),.483,.021,0x55312a);
        }
      }
    });
    shadows.instanceMatrix.needsUpdate=true;armor.flush();joints.flush();details.flush();
  };
}
