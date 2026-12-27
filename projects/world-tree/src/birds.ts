// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. (https://www.aib.vote)
import {DoubleSide,DynamicDrawUsage,Frustum,Matrix4,Sphere,InstancedBufferAttribute,InstancedMesh,Object3D,ShaderMaterial,Vector3,type PerspectiveCamera,type Scene} from 'three';
import {air} from './light';
import {flock} from './flyway';
import {birds,plumage} from './plumage';
import type {Uniforms} from './model';

const vertex=air+/* glsl */`
attribute vec3 rest,tint;
attribute float joint;
attribute vec3 perch;
attribute vec4 movement;
varying vec3 vP,vN,vColour;
varying float iridescence;
varying vec3 vLocal;
varying vec2 vVane;
mat2 swivel(float angle){float c=cos(angle),s=sin(angle);return mat2(c,s,-s,c);}
void main(){
  vec3 p=position,n=normal;
  float wings=movement.x,phase=movement.y,effort=movement.z,age=uTime+movement.w;
  float breath=sin(5.7*age),grip=perch.x,bow=perch.y;
  vColour=tint;
  iridescence=0.;vLocal=position;vVane=uv;
  if(abs(joint)==1.){
    float outer=smoothstep(.3,1.10,uv.x);
    float angle=.11+.06*outer+effort*(.77*sin(phase-uv.x*.48)+.43*outer*sin(phase-1.36));
    mat2 shoulder=swivel(angle*joint);
    mat2 wrist=swivel(-effort*outer*.241*cos(phase-.48));
    p.xy=shoulder*(p.xy-vec2(joint*.122,.07))+vec2(joint*.122,.07);
    p.yz=wrist*p.yz;
    n.xy=shoulder*n.xy;n.yz=wrist*n.yz;
    p=mix(rest,p,wings);
    n=normalize(mix(normalize(vec3(joint,.31-.63*uv.y,.04)),n,wings));
    // A golden eagle has broad, matte vanes. Its primaries catch less blue
    // along the edges than the glossy outer feathers of the smaller birds.
    float size=length(instanceMatrix[1].xyz);
    float raven=step(.5,size)*(1.-step(.73,size));
    iridescence=mix(.32+.57*uv.x,.115,step(.73,size))*(1.-.56*raven);
  }else if(joint==2.||joint==5.){
    if(joint==5.){
      float band=abs(p.y-.194+.19*(p.z-.268));
      float lengthwise=smoothstep(.117,.24,p.z);
      float width=.031*lengthwise+.004;
      float brow=1.-smoothstep(.003,.011,abs(band-width-.009));
      vColour=mix(vColour,vec3(.72,.548,.33),brow*lengthwise*step(.19,p.y));
      vColour=mix(vColour,vec3(.004,.006,.012),1.-smoothstep(width-.004,width+.004,band));
    }
    float alert=exp(-sq(length(instanceMatrix[3].xyz-uEcho.xyz)))*exp(-1.25*max(0.,uTime-uEcho.w));
    mat2 neck=swivel((.67*tanh(3.2*sin(age*1.84)+1.67*sin(age*.76))+.43*alert)*(1.-wings)*(1.-.72*bow));
    mat2 tilt=swivel(.17*sin(age*2.4)*(1.-wings)+.631*bow);
    mat2 cock=swivel(.23*pow(max(0.,sin(age*1.54)),6.)*(1.-wings));
    p-=vec3(0.,.111,.202);
    p.xy=cock*p.xy;p.yz=tilt*p.yz;p.xz=neck*p.xz;
    n.xy=cock*n.xy;n.yz=tilt*n.yz;n.xz=neck*n.xz;
    p+=vec3(0.,.111,.202);
  }else if(joint==3.){
    vec2 hip=vec2(-.12,.02);
    mat2 fold=swivel((1.-grip)*1.54);
    p.yz=fold*(p.yz-hip)+hip;n.yz=fold*n.yz;
  }else if(joint==4.){
    float flick=.13*sin(age*4.1)*(1.-wings)+.086*wings*sin(phase-1.);
    mat2 tail=swivel(flick+.227*bow+.31*pow(max(0.,sin(age*3.66)),10.)*grip);
    p.yz=tail*p.yz;n.yz=tail*n.yz;
    p.x*=1.+.35*wings;
  }
  // Pivot over the heels. The toes stay curled around the branch while
  // the torso dips and the tail comes up during a double peck.
  if(joint!=3.){
    mat2 hip=swivel(.485*bow+.055*grip*sin(3.1*age));
    p.yz=hip*p.yz;n.yz=hip*n.yz;
    p.y+=.008*breath*(1.-wings)-.045*bow-perch.z;
  }
  vP=(instanceMatrix*vec4(p,1.)).xyz;
  vN=normalize(mat3(instanceMatrix)*n);
  gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
}`;
const pixel=air+/* glsl */`
varying vec3 vP,vN,vColour;
varying float iridescence;
varying vec3 vLocal;
varying vec2 vVane;
void main(){
  vec3 n=normalize(vN),v=normalize(cameraPosition-vP);
  float down=windNoise(vec2(vLocal.x*329.+vLocal.z*194.,vLocal.y*93.+vLocal.z*44.));
  float contour=windNoise(vec2(vLocal.x*74.-vLocal.y*45.,vLocal.z*62.));
  float fibre=windNoise(vec2(vVane.x*315.+vVane.y*78.,vVane.y*21.));
  n=normalize(n+vec3(down-.5,contour-.5,fibre-.5)*.231);
  float sun=moonlight(vP+.07*n);
  float gloss=pow(max(0.,1.-abs(dot(n,v))),3.);
  float high=max(0.,dot(n,uMoon));
  vec3 c=vColour*(vec3(.16,.24,.35)+silver*high*sun*.94+vec3(.52,.26,.14)*max(dot(n,normalize(vec3(.52,.3,1.))),.0));
  c+=silver*(.019+iridescence*.063)*(.4+.6*sun)*(.51+.49*n.y);
  c+=vec3(.14,.27,.42)*gloss*(.46+.54*sun)*(iridescence>.1?.58:1.);
  float textureMix=iridescence>.1?.71+.39*fibre+.11*contour:.58+.47*down+.38*contour;
  c*=textureMix*(.82+.26*max(n.y,0.));
  c+=silver*.022*pow(max(dot(n,normalize(v+uMoon)),.0),17.);
  c+=gold*vColour*(.78*resin(vP)+pulse(vP));
  gl_FragColor=vec4(fog(c,vP),1.);
}`;

export function avifauna(scene:Scene,uniforms:Uniforms){
  const all=flock(),dummy=new Object3D();
  const mat=new ShaderMaterial({uniforms,vertexShader:vertex,fragmentShader:pixel,side:DoubleSide});
  const frustum=new Frustum(),clip=new Matrix4(),bounds=new Sphere();
  const transforms=birds.map(species=>{
    const group=all.filter(bird=>bird.kind===species);
    const levels=[false,true].map(distant=>{
    const g=plumage(species,distant);
    const movement=new InstancedBufferAttribute(new Float32Array(group.length*4),4).setUsage(DynamicDrawUsage);
    const grip=new InstancedBufferAttribute(new Float32Array(group.length*3),3).setUsage(DynamicDrawUsage);
    g.setAttribute('perch',grip);g.setAttribute('movement',movement);
    const mesh=new InstancedMesh(g,mat,group.length);
    mesh.name='Winter flyway · '+species+(distant?' #far':'');
    mesh.layers.set(1);
    mesh.frustumCulled=false;
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    scene.add(mesh);
    return {mesh,movement,grip};
    });
    return {group,levels};
  });
  let beat=0,flutter=0,perched=0,from=0;
  const point=new Vector3();
  function update(time:number,camera:PerspectiveCamera,height:number){
    frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    const screen=height*.5*camera.projectionMatrix.elements[5];
    let best=225;flutter=perched=0;
    let id=0;
    for(const {group,levels} of transforms){
      for(const {mesh} of levels)mesh.count=0;
      for(const bird of group){
        const flight=bird.at(time);
        const dist=flight.p.distanceToSquared(camera.position);
        if(dist<best){
          best=dist;
          const volume=1/(1+.103*dist);
          from=point.copy(flight.p).applyMatrix4(camera.matrixWorldInverse).normalize().x;
          flutter=volume*flight.wings*flight.effort;
          beat=id*1e5+Math.floor(flight.phase/6.283185);
          perched=(bird.kind==='waxwing'||bird.kind==='bullfinch')?(1-flight.wings)*volume:0;
        }
        id++;
        // Offscreen birds still call. Only the visible flock spends vertices,
        // with the flight feathers resolving again through the binoculars.
        bounds.center.copy(flight.p);bounds.radius=bird.size*1.82;
        if(!frustum.intersectsSphere(bounds))continue;
        const size=bird.size*screen/Math.sqrt(Math.max(.01,dist));
        if(size<.6)continue;
        const {mesh,grip,movement}=levels[size>45?0:1];
        const i=mesh.count++;
        dummy.position.copy(flight.p);
        dummy.rotation.set(-flight.pitch,flight.yaw,-flight.bank,'YXZ');
        dummy.scale.setScalar(bird.size);dummy.updateMatrix();
        mesh.setMatrixAt(i,dummy.matrix);
        grip.setXYZ(i,flight.grip,flight.bow??0,flight.press??0);
        movement.setXYZW(i,flight.wings,flight.phase,flight.effort,bird.seed);
      }
      for(const {mesh,movement,grip} of levels){
        mesh.visible=mesh.count>0;
        if(mesh.visible)grip.needsUpdate=movement.needsUpdate=mesh.instanceMatrix.needsUpdate=true;
      }
    }
  }
  return {count:all.length,update,hear:()=>({beat,flutter,perched,from})};
}
