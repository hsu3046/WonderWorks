// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// A winter adaptation of Mountain Fog's bent cards. Each spray has an arch, twist, a
// windward face and a separate tip. Needles share a normal/AO atlas with the woodland.
import {InstancedBufferAttribute, InstancedBufferGeometry, PlaneGeometry, type Object3D} from 'three';
import {air} from './light';
import {surface, V, type Uniforms} from './model';

const vertex = air + /* glsl */`
attribute vec4 origin,axis,span,colour;
varying vec3 vP,vAxis,vSpan,vLook;
varying vec2 vLeaf,vUv;
varying vec4 vData;
void main(){
  float s=uv.x,t=uv.y-.5, kind=colour.w;
  vec3 p=origin.xyz;
  vAxis=normalize(axis.xyz);
  vSpan=normalize(span.xyz);
  vLook=normalize(cross(vAxis,vSpan));
  float gust=gustAt(p.xz);
  vec2 wind=uWind.xy*uWind.z*gust;
  float phase=dot(p,vec3(.24,.34,.17))+uTime*1.58;
  float drift=.7+.22*sin(phase)+.08*sin(phase*2.18);
  if(kind<2.){
    // A bent, forked whorl. Its edges hang lower than its midrib under the load.
    p+=axis.xyz*s+span.xyz*t;
    p.y+=axis.w*s*(1.-s)*4. - abs(t)*abs(t)*span.w;
    p.xz+=wind*drift*(.021+.003*length(axis.xyz))*s*s;
    p.y+=s*(sin(phase*2.6+5.*s)*.019-.016)*gust;
    vLeaf=vec2(.5,.75-kind*.25)+uv*vec2(.5,.25);
  } else {
    // Distant firs and the tufts on a snowy bank hinge at the ground.
    p+=axis.xyz*t+span.xyz*s;
    p.xz+=wind*drift*(.005+.004*length(span.xyz))*s*s;
    vec2 f=vec2(uv.y,uv.x);
    vLeaf=kind<4.?vec2(.25*(kind-2.),.5)+f*vec2(.25,.5):
          vec2(.25*(kind-4.),0.)+f*.25;
  }
  vP=p;vUv=uv;vData=colour;
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`;

const pixel = air + /* glsl */`
uniform sampler2D tLeaf,tDetail;
varying vec3 vP,vAxis,vSpan,vLook;
varying vec2 vLeaf,vUv;
varying vec4 vData;
void main(){
  vec4 a=texture2D(tLeaf,vLeaf);
  vec3 b=texture2D(tDetail,vLeaf).xyz;
  float level=clamp(log2(1.+length(fwidth(vLeaf)*2048.))*.25,0.,1.);
  float cut=mix(.41,.21,level);
  if(a.a<cut)discard;
  if(uCasting){gl_FragColor=vec4(0.);return;}
  float kind=vData.w;
  vec2 dv=b.xy*2.-1.;
  vec3 f=vLook*(gl_FrontFacing?1.:-1.);
  vec3 n=normalize(vAxis*dv.x+vSpan*dv.y+f*sqrt(max(.08,1.-dot(dv,dv))));
  float open=vData.x*(.36+.64*b.z)*(.53+.47*vUv.x);
  vec3 v=normalize(cameraPosition-vP);
  float direct=moonlight(vP),rim=pow(max(dot(-v,uMoon),0.),6.);
  float variance=windNoise(vP.xz*1.9+vP.y*.6);
  // Snow adheres to the ridges of each spray. Needles below stay a deep blue-green.
  float upper=kind<2.?(.56+.35*vLook.y-abs(vUv.y-.5)*.87-.19*vUv.x):(.5+.45*dv.y);
  float salt=upper*.57+.39*b.z+.29*variance+.18*vData.z;
  float frost=smoothstep(.79,1.02,salt)*vData.y;
  vec3 green=mix(vec3(.005,.020,.021),a.rgb*vec3(.24,.46,.50),.63);
  green*=1.+.16*vData.z;
  float diffuse=max(0.,dot(n,uMoon));
  vec3 leaf=green*(.4+.6*open+direct*(1.75*diffuse+rim*1.4+.22));
  vec3 snow=vec3(.043,.104,.17)*(.25+.76*open)
            +vec3(.145,.28,.43)*direct*(.24+.76*diffuse+.31*rim)*(.46+.54*open);
  float warm=resin(vP);
  float flash=pulse(vP);
  if(kind>=2.&&kind<4.){
    leaf=mix(leaf,vec3(.012,.037,.058),.8);
    frost=mix(frost,smoothstep(.69,.91,salt),.78);
    snow*=vec3(.58,.70,.81);
  }
  vec3 c=mix(leaf,snow,frost);
  c+=gold*(warm*(.061+.31*frost)*(.58+.42*variance)+flash*(.081+.23*frost));
  c+=silver*direct*pow(max(dot(n,normalize(v+uMoon)),0.),28.)*.065;
  gl_FragColor=vec4(fog(c,vP),1.);
}`;

export class Sprays {
  private readonly pos:number[]=[];
  private readonly axis:number[]=[];
  private readonly span:number[]=[];
  private readonly colour:number[]=[];
  get count() { return this.pos.length/4; }
  add(origin:V, end:V, side:V, arch:number, sag:number, open:number, snow:number, seed:number, kind:number) {
    this.pos.push(origin.x,origin.y,origin.z,0);
    this.axis.push(end.x-origin.x,end.y-origin.y,end.z-origin.z,arch);
    this.span.push(side.x,side.y,side.z,sag);
    this.colour.push(open,snow,seed,kind);
  }
  upright(base:V,height:number,width:number,a:number,kind:number,light:number,lean=0) {
    this.add(base,base.clone().add(new V(Math.cos(a)*width,0,Math.sin(a)*width)),
      new V(lean,height,lean*.34),0,0,light,1,Math.sin(a)*.6+.52,kind);
  }
  build(scene:Object3D, uniforms:Uniforms, name:string, segments=2, rows=2) {
    const grid=new PlaneGeometry(1,1,segments,rows);
    const geo=new InstancedBufferGeometry();
    geo.index=grid.index;
    for(const [key,attr] of Object.entries(grid.attributes)) geo.setAttribute(key,attr);
    for(const [key,values] of Object.entries({origin:this.pos,axis:this.axis,span:this.span,colour:this.colour}))
      geo.setAttribute(key,new InstancedBufferAttribute(Float32Array.from(values),4));
    geo.instanceCount=this.count;
    const mesh=surface(scene,name,geo,uniforms,vertex,pixel);
    mesh.frustumCulled=false;
    mesh.renderOrder=1;
    grid.dispose();
    return mesh;
  }
}
