// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {DataTexture,FloatType,LinearFilter,LinearMipmapLinearFilter,RGBAFormat} from 'three';
import {deerSites} from './land';
import {beds,columns,relief,rows,soleHeight,soleWidth,type Tracks} from './tracks';

function stamp(kind:keyof typeof beds){
  const map=new DataTexture(relief(kind),soleWidth,soleHeight);
  map.magFilter=LinearFilter;map.minFilter=LinearMipmapLinearFilter;
  map.generateMipmaps=true;map.needsUpdate=true;
  return map;
}
export function impressions(){
  const memory=new Float32Array(4*columns*rows);
  const steps=new DataTexture(memory,columns,rows,RGBAFormat,FloatType);
  const tread=stamp('boot'),paw=stamp('paw'),hoof=stamp('hoof');
  steps.needsUpdate=true;
  let version=0;
  return {
    uniforms:{uPrints:{value:steps},uSole:{value:tread},uPaw:{value:paw},uCleft:{value:hoof}},
    update(tracks:Tracks){
      if(tracks.revision===version)return;
      version=tracks.revision;memory.set(tracks.data);
      steps.needsUpdate=true;
    },
    dispose(){steps.dispose();tread.dispose();paw.dispose();hoof.dispose()},
  };
}

// Resolve all depressions against the same powder. Reproject once into
// the hollow at low viewing angles, keeping the near wall in front.
export const sole=/* glsl */`
uniform highp sampler2D uPrints;
uniform sampler2D uSole,uPaw,uCleft;
vec4 impression(sampler2D field,vec2 extent,mat2 axes,vec2 d,float width,vec2 ray){
  vec2 uv=(d*axes)/extent+.5;
  if(any(greaterThan(abs(uv-.5),vec2(.5))))return vec4(0.);
  float mip=clamp(log2(max(.65,width*80./extent.x)),0.,5.);
  vec4 b=textureLod(field,uv,mip);
  if(b.z+b.w<=.001)return vec4(0.);
  vec2 offset=(ray*axes)/extent*(.009*b.w-.024*b.z);
  vec4 inset=textureLod(field,uv+offset,mip);
  b=mix(b,inset,.74);
  vec2 slope=axes*((b.xy*255.-128.)/127.);
  return vec4(slope,b.zw);
}
vec4 crossing(vec2 p,float width,vec2 ray){
  // A fox crossed the track. The redirection at each step follows
  // the tangent of its winding trail. Alternate inside and outside paws.
  if(p.y>215.31&&p.y<226.2&&p.x>20.&&p.x<29.){
    float t=(p.y-215.31)*2.63,id=floor(t),z=(id+.5)/2.63;
    float salt=windHash(vec2(.9,id))-.5;
    float x=21.37+.42*z+1.48*sin(z*.245)+.121*(mod(id,2.)-.5)+.147*salt;
    vec2 q=vec2(p.x-x,(fract(t)-.5)/2.63-.155*salt);
    if(abs(q.x)>.119)return vec4(0.);
    float angle=atan(.42+.36*cos(.245*z))+.19*salt;
    vec2 f=-vec2(sin(angle),cos(angle));
    mat2 axes=mat2(vec2(-f.y,f.x)*(mod(id,2.)*2.-1.),f);
    return impression(uPaw,vec2(${beds.paw})*(1.+.21*salt),axes,q,width,ray)*(.96+.21*salt);
  }
  float along=p.y-${deerSites[1][1].toFixed(2)};
  if(along<.4||along>13.||abs(p.x)>8.)return vec4(0.);
  float id=floor(along*1.88),d=(id+.5)/1.88;
  float a=windHash(vec2(id,71.))-.5;
  float x=${deerSites[1][0].toFixed(3)}-1.84*sin(d*.51)+.39*d-.21+(mod(id,2.)-.5)*.38;
  vec2 q=vec2(p.x-x-.14*a,along-d-.095*a);
  if(abs(q.x)>.17)return vec4(0.);
  float yaw=atan(.39-.94*cos(d*.51))+.12*a;
  vec2 f=-vec2(sin(yaw),cos(yaw));
  return impression(uCleft,vec2(${beds.hoof})*(1.+.16*a),mat2(-f.y,f.x,f),q,width,ray)*(.88+.17*a);
}
vec4 impressions(vec2 p,float distanceToEye,float width){
  if(distanceToEye>32.||p.y<12.7||p.y>226.2)return vec4(0.);
  vec3 eye=cameraPosition-vP;
  vec2 ray=eye.xz/max(eye.y,.58*distanceToEye);
  float fade=1.-smoothstep(19.,32.,distanceToEye);
  vec4 best=crossing(p,width,ray);
  if(abs(vTint.x)>1.43||p.y>224.3)return best*fade;
  int row=int(floor(2.*p.y));
  int used=int(texelFetch(uPrints,ivec2(0,row),0).x);
  for(int i=1;i<=${columns-1};i++){
    if(i>used)break;
    vec4 mark=texelFetch(uPrints,ivec2(i,row),0);
    vec2 d=p-mark.xy;
    if(dot(d,d)>.039)continue;
    vec2 forward=vec2(mark.z,2.-abs(mark.w));
    vec2 outside=sign(mark.w)*vec2(-forward.y,forward.x);
    vec4 b=impression(uSole,vec2(${beds.boot}),mat2(outside,forward),d,width,ray);
    if(b.z+.23*b.w>best.z+.23*best.w)best=b;
  }
  return best*fade;
}`;
