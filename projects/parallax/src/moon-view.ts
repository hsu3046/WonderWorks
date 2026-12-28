// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import type {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {ImprovedNoise} from 'three/addons/math/ImprovedNoise.js';
import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';
import {binary,asset} from './assets';
import {begin,end,sun} from './solar';
import {seeded,type Traffic} from './objects';
import type {Natural} from './moons';

// The four small irregular moons without global maps get representative,
// repeatable silhouettes and impact bowls. Their positions still use SPK.
function irregular(id:number){
  const g=new T.SphereGeometry(1,160,96);
  g.deleteAttribute('uv');g.deleteAttribute('normal');
  const mesh=mergeVertices(g),p=mesh.getAttribute('position');
  const random=seeded(id),noise=new ImprovedNoise(),v=new T.Vector3();
  const pits=Array.from({length:id===607?155:68},()=>{
    const z=random()*2-1,a=random()*2*Math.PI,t=Math.sqrt(1-z*z);
    return {x:t*Math.cos(a),y:t*Math.sin(a),z,r:.053+.21*random()**2};
  });
  const stretch=id===607?1.23:id===808?1.055:1.13;
  for(let i=0;i<p.count;i++){
    const {x,y,z}=v.fromBufferAttribute(p,i);
    let r=1+.063*noise.noise(2*x+id,2*y,2*z)+.023*noise.noise(8*x,8*y,8*z)+.011*noise.noise(27*x,27*y,27*z);
    for(const crater of pits){
      const d2=2*(1-x*crater.x-y*crater.y-z*crater.z)/(crater.r*crater.r);
      if(d2>1.65)continue;
      const rim=.043*Math.exp(-22*(d2-.95)**2);
      r+=crater.r*(rim-Math.max(0,1-d2)*(id===607?.4:.25));
    }
    p.setXYZ(i,x*r*stretch,y*r/stretch,z*r);
  }
  mesh.computeVertexNormals();
  return mesh;
}
const surface=`
  varying vec3 pt,n;
  varying vec2 tex;
  uniform sampler2D albedo;
  uniform bool mapped,haze,partial;
  uniform vec3 light,eye,tint,host;
  uniform float size,solar;
  float hash(vec3 p){
    p=fract(p*.1031);
    p+=dot(p,p.yzx+31.7);
    return fract((p.x+p.y)*p.z);
  }
  float noise(vec3 p){
    vec3 i=floor(p),u=fract(p);
    u=u*u*(3.-2.*u);
    vec3 d=vec3(1.,0.,0.);
    return mix(mix(mix(hash(i),hash(i+d),u.x),mix(hash(i+d.yxz),hash(i+d+d.yxz),u.x),u.y),
       mix(mix(hash(i+d.zyx),hash(i+d.zyx+d),u.x),mix(hash(i+d.zyx+d.yxz),hash(i+1.),u.x),u.y),u.z);
  }
  void main(){
    vec3 N=normalize(n),V=normalize(eye-pt);
    float limb=1.-max(0.,dot(N,V));
    float facing=dot(light,N);
    vec3 h=host-pt;
    float pen=length(h)*solar;
    float eclipse=dot(h,light)>0.?smoothstep(size-pen,size+pen,length(cross(h,light))):1.;
    vec3 base;
    if(haze){
      // Titan's opaque atmospheric bands are a visual approximation.
      float v=noise(pt*vec3(3.,18.,3.))*.09+.075*pt.y;
      base=mix(tint*(.92+v),vec3(.66,.78,.96),.56*pow(limb,3.1));
      facing=.82*facing+.18;
    }else{
      // Voyager coverage is incomplete for several hemispheres. Fill only
      // black no-data texels, preserving the mapped terrain elsewhere.
      base=texture2D(albedo,tex).rgb;
      if(!mapped||partial){
        float terrain=.43+.23*noise(pt*5.)+.22*noise(pt*18.)+.15*noise(pt*68.);
        terrain+=.14*(noise(pt*288.)-.5)*(1.-smoothstep(.001,.014,length(fwidth(pt))));
        float coverage=textureLod(albedo,tex,5.3).g;
        float mask=mapped?smoothstep(.025,.33,coverage)*smoothstep(.02,.17,max(max(base.r,base.g),base.b)):0.;
        base=mix(tint*terrain,base,mask);
      }
    }
    float direct=pow(max(0.,facing),.64)*eclipse;
    vec3 color=base*(vec3(.135,.15,.185)+1.12*direct);
    color-=.72*max(color-.84,0.);
    color+=pow(limb,3.)*vec3(.055,.073,.09)*(haze?2.:.55);
    gl_FragColor=vec4(color,1.);
  }`;
type Glint=()=>T.Mesh<T.PlaneGeometry,T.ShaderMaterial>;
export async function moonView(scene:T.Scene,traffic:Traffic,gltf:GLTFLoader,loader:T.TextureLoader,glint:Glint){
  const sphere=new T.SphereGeometry(1,144,88);
  async function appearance(m:Natural){
    if(m.parent===4){
      // The coordinates in these two NASA files are numerically in km.
      const file=await gltf.parseAsync(await binary(m.key+'.glb'),'');
      const child=file.scene.children[0];
      if(!(child instanceof T.Mesh&&child.material instanceof T.MeshStandardMaterial&&child.material.map))
        throw Error('Invalid moon model '+m.name);
      const geometry:T.BufferGeometry=child.geometry;
      geometry.scale(1/m.r,1/m.r,1/m.r);
      return {geometry,map:child.material.map};
    }
    const map=m.texture?await loader.loadAsync(asset(m.texture+'.jpg')):null;
    if(map)map.wrapS=T.RepeatWrapping;
    return {geometry:map||m.id===606?sphere:irregular(m.id),map};
  }
  const moons=await Promise.all(traffic.moons.map(async c=>{
    const m=c.natural!,parent=traffic.planets.find(p=>p.id===m.parent)!;
    const {geometry,map}=await appearance(m);
    if(map){map.colorSpace=T.NoColorSpace;map.anisotropy=4}
    const u={albedo:{value:map},mapped:{value:!!map},haze:{value:m.id===606},
      partial:{value:m.parent>=7},tint:{value:new T.Color(m.tint).convertLinearToSRGB()},
      eye:{value:new T.Vector3()},light:{value:new T.Vector3()},host:{value:new T.Vector3()},
      size:{value:parent.r/c.r},solar:{value:0}};
    const globe=new T.Mesh(geometry,new T.ShaderMaterial({uniforms:u,fragmentShader:surface,
      vertexShader:`varying vec3 pt,n;varying vec2 tex;
        void main(){pt=position;n=normal;tex=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(pt,1.);}`}));
    const sprite=glint();
    scene.add(globe,sprite);
    return {c,parent,globe,sprite,u};
  }));
  const dir=new T.Vector3(),pole=new T.Vector3(),side=new T.Vector3(),basis=new T.Matrix4(),inv=new T.Quaternion();
  return (ms:number,eye:T.Vector3,camera:T.Camera,lens:number,depthAt:(d:number)=>number)=>{
    const star=traffic.planets[0].p;
    for(const {c,parent,globe,sprite,u} of moons){
      const d=c.p.distanceTo(eye),radius=lens*c.r/d;
      globe.visible=radius>.32;
      sprite.visible=radius>.035&&radius<1.7;
      if(!globe.visible&&!sprite.visible)continue;
      const depth=depthAt(d);
      globe.position.subVectors(c.p,eye).setLength(depth);
      if(sprite.visible){
        sprite.position.copy(globe.position);sprite.quaternion.copy(camera.quaternion);
        sprite.scale.setScalar(depth*15/lens);
        sprite.material.uniforms.intensity.value=Math.min(.78,radius*3)*Math.min(1,(1.7-radius)*1.4);
      }
      if(!globe.visible)continue;
      globe.scale.setScalar(depth*c.r/d);
      // Approximate a synchronous attitude using the instantaneous orbital
      // normal. Clamp the centred time difference at the SPK range limits.
      dir.subVectors(parent.p,c.p).normalize();
      const path=traffic.sky.satelliteVector(c.id,Math.min(ms+60000,end))
        .sub(traffic.sky.satelliteVector(c.id,Math.max(ms-60000,begin)));
      pole.crossVectors(path,dir).normalize();
      side.crossVectors(dir,pole);
      globe.quaternion.setFromRotationMatrix(basis.makeBasis(dir,pole,side));
      inv.copy(globe.quaternion).invert();
      u.eye.value.subVectors(eye,c.p).divideScalar(c.r).applyQuaternion(inv);
      u.light.value.subVectors(star,c.p).normalize().applyQuaternion(inv);
      u.host.value.subVectors(parent.p,c.p).divideScalar(c.r).applyQuaternion(inv);
      u.solar.value=sun.r/c.p.distanceTo(star);
    }
  };
}
