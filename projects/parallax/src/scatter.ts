// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import {rad} from './solar.ts';
import {cloudTop,positionOn,vertical,type Surface,type Terrain} from './terrain.ts';
import {seeded} from './objects.ts';

// Small, illustrative scree. Each cell belongs to the body, not the camera.
// The measured grid remains the reference for the altimeter and ground guard.
const common=`
uniform vec3 origin,light;
uniform int kind,region;
attribute vec3 site,axis;
attribute vec4 shape;
varying vec3 relative,normalAt;
varying float variation,factor,solar;
varying vec2 vertexUV;

void main(){
  vec3 base=origin+site;
  float d=length(base);
  float reach=shape.w;
  float size=shape.x*(1.-smoothstep(reach*.64,reach,d));
  vec3 north=normalize(cross(axis,vec3(0.,1.,0.)));
  vec3 east=cross(north,axis);
  float a=shape.y*91.;
  vec3 right=cos(a)*north+sin(a)*east;
  vec3 front=cross(axis,right);
  solar=dot(axis,light);
  normalAt=axis;
  factor=1.-smoothstep(reach*.6,reach,d);
  variation=shape.y;
  vertexUV=uv*2.-1.;
  #ifdef SHADOW
    vec3 planarLight=light-axis*solar;
    vec3 dir=length(planarLight)>.005?normalize(planarLight):front;
    float stretch=1.+shape.z*min(3.7,length(planarLight)/max(.13,solar));
    vec3 off=dir*(vertexUV.x*stretch*1.28-(stretch-1.)*.54)+cross(dir,axis)*vertexUV.y*1.4;
    relative=base+size*(off+axis*.092);
  #else
    float seed=fract(dot(position,vec3(39.9,65.21,2.42))+shape.y*17.);
    vec3 p=position*(.83+seed*.35);
    vec3 ground=right*(p.x+p.y*(shape.y-.5)*.38)+front*p.z*(.53+.46*variation);
    relative=base+(ground+axis*(p.y+.05)*shape.z)*size;
  #endif
  vec4 clip=projectionMatrix*modelViewMatrix*vec4(relative,1.);
  clip.z=clip.w*(1.-.1*(.009+.58/(.18+length(relative))));
  gl_Position=size>0.?clip:vec4(0.,0.,-2.,1.);
}`;

const material=`
uniform vec3 light;
uniform int kind,region;
varying vec3 relative,normalAt;
varying float variation,factor,solar;
varying vec2 vertexUV;
void main(){
  #ifdef SHADOW
    float d=dot(vertexUV,vertexUV);
    if(d>=1.)discard;
    float sun=smoothstep(.01,.27,solar);
    float dark=.14+.51*sun;
    gl_FragColor=vec4(.006,.009,.019,dark*factor*(1.-smoothstep(.22,1.,d)));
  #else
    vec3 n=normalize(cross(dFdx(relative),dFdy(relative)));
    float lit=pow(max(0.,dot(light,n)),.8)*smoothstep(-.1,.22,solar);
    vec3 albedo=kind==4?vec3(.56,.31,.18):kind==2?vec3(.72,.42,.16):
       region==4?vec3(.57,.335,.21):kind==399?vec3(.39,.38,.355):vec3(.41,.405,.4);
    if(region==1)albedo=mix(albedo,vec3(.81,.85,.93),smoothstep(.53,.86,dot(n,normalAt)+variation*.25));
    float fill=(kind==301||kind==1)?.089:.305;
    vec3 col=albedo*(.69+.56*variation)*(vec3(1.07,.98,.89)*lit+vec3(.8,.91,1.13)*fill*(.23+.77*smoothstep(-.17,.12,solar)));
    gl_FragColor=vec4(col,1.);
  #endif
}`;

function cluster(scene:T.Scene,terrain:Terrain,compact:boolean,light:{value:T.Vector3},kind:{value:number},region:{value:number},near:boolean){
  const n=near?(compact?34:46):(compact?46:64),count=n*n;
  const site=new T.InstancedBufferAttribute(new Float32Array(3*count),3);
  const axis=new T.InstancedBufferAttribute(new Float32Array(3*count),3);
  const shape=new T.InstancedBufferAttribute(new Float32Array(4*count),4);
  const origin={value:new T.Vector3()};
  const anchor=new T.Vector3(),location=new T.Vector3(),east=new T.Vector3(),north=new T.Vector3();
  const uniforms={light,kind,region,origin};
  const meshes=[false,true].map(shadow=>{
    const source=shadow?new T.PlaneGeometry(2,2):new T.IcosahedronGeometry(1,0);
    const geom=new T.InstancedBufferGeometry();
    geom.setAttribute('position',source.getAttribute('position'));
    geom.setAttribute('uv',source.getAttribute('uv'));geom.setIndex(source.getIndex());
    geom.setAttribute('site',site);geom.setAttribute('axis',axis);geom.setAttribute('shape',shape);
    const mat=new T.ShaderMaterial({uniforms,vertexShader:common,fragmentShader:material,
      defines:shadow?{SHADOW:1}:{},side:T.DoubleSide,transparent:true,depthWrite:!shadow});
    mat.forceSinglePass=true;
    const mesh=new T.Mesh(geom,mat);
    mesh.frustumCulled=false;mesh.visible=false;mesh.renderOrder=shadow?2.1:2.2;
    scene.add(mesh);return mesh;
  });
  const metres=near?10:54;
  let host=-1;
  function populate(s:Surface){
    const b=s.b,perTurn=Math.round(b.r*2*Math.PI*1000/metres),step=360/perTurn;
    const x0=Math.floor(s.lon/step)-n/2,y0=Math.floor(s.lat/step)-n/2;
    anchor.copy(positionOn(b,s.normal,s.elevation));host=b.id;
    let fill=0;
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){
      const x=x0+i,y=y0+j,hash=Math.imul((x+perTurn)%perTurn,73856093)^Math.imul(y,19349663)^b.id;
      const random=seeded(hash);
      if(random()>(near?.62:.48))continue;
      const lon=((x+random()*.92)*step+540)%360-180,lat=(y+random()*.92)*step;
      const height=terrain.elevation(b,lon,lat);
      if(b.id===399&&height<.005)continue;
      const delta=20/b.r/1000/rad;
      const cos=Math.cos(lat*rad);
      const dx=(terrain.elevation(b,lon+delta/cos,lat)-terrain.elevation(b,lon-delta/cos,lat))/.04;
      const dz=(terrain.elevation(b,lon,lat+delta)-terrain.elevation(b,lon,lat-delta))/.04;
      const slope=Math.hypot(dx,dz);
      if(slope>1.25||b.id===399&&height<2.2&&slope<.29&&region.value!==4)continue;
      const up=vertical(lat,lon);
      location.copy(positionOn(b,up,height)).sub(anchor);
      east.set(-Math.sin(lon*rad),0,-Math.cos(lon*rad));
      north.crossVectors(up,east);
      up.addScaledVector(east,-dx).addScaledVector(north,-dz).normalize();
      const r=(near?.18+random()**2*1.1:.54+random()**3*4.8);
      const extent=(near?.13:1.06)*(n/(near?46:64))*Math.max(.27,cos);
      site.setXYZ(fill,location.x,location.y,location.z);
      axis.setXYZ(fill,up.x,up.y,up.z);
      shape.setXYZW(fill,r*.001,random(),.32+.72*random(),extent);
      fill++;
    }
    site.needsUpdate=axis.needsUpdate=shape.needsUpdate=true;
    for(const m of meshes)m.geometry.instanceCount=fill;
  }
  return (s?:Surface)=>{
    const enabled=s&&!cloudTop(s.b)&&s.clearance<(near?.13:1.06)&&Math.abs(s.lat)<72;
    for(const m of meshes)m.visible=!!enabled;
    if(!enabled||!s){host=-1;return}
    location.copy(positionOn(s.b,s.normal,s.elevation));
    if(s.b.id!==host||anchor.distanceToSquared(location)>(metres*n*.00009)**2)populate(s);
    origin.value.subVectors(anchor,s.local);
    for(const m of meshes)m.quaternion.copy(s.q);
  };
}
export function scatter(scene:T.Scene,terrain:Terrain,compact:boolean,light:{value:T.Vector3},kind:{value:number},region:{value:number}){
  const small=cluster(scene,terrain,compact,light,kind,region,true);
  const large=cluster(scene,terrain,compact,light,kind,region,false);
  return (s?:Surface)=>{small(s);large(s)};
}
