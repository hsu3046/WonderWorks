// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {DataTexture,FloatType,LinearFilter,LinearMipmapLinearFilter,RGBAFormat} from 'three';
import {columns,relief,rows,soleHeight,soleWidth,type Tracks} from './tracks';

export function impressions(){
  const memory=new Float32Array(4*columns*rows);
  const steps=new DataTexture(memory,columns,rows,RGBAFormat,FloatType);
  const tread=new DataTexture(relief(),soleWidth,soleHeight);
  tread.magFilter=LinearFilter;tread.minFilter=LinearMipmapLinearFilter;
  tread.generateMipmaps=true;
  steps.needsUpdate=tread.needsUpdate=true;
  let version=0;
  return {
    uniforms:{uPrints:{value:steps},uSole:{value:tread}},
    update(tracks:Tracks){
      if(tracks.revision===version)return;
      version=tracks.revision;memory.set(tracks.data);
      steps.needsUpdate=true;
    },
    dispose(){steps.dispose();tread.dispose()},
  };
}

// Evaluate the depression in the original snow shader, in world coordinates.
// It follows the terrain LOD and the moonlight without a decal or a depth bias.
export const sole=/* glsl */`
uniform highp sampler2D uPrints;
uniform sampler2D uSole;
vec4 winterBoot(vec2 p,float distanceToEye,float width){
  vec4 best=vec4(0.);
  if(distanceToEye>32.||abs(vTint.x)>1.43||p.y<12.7||p.y>224.3)return best;
  int row=int(floor(2.*p.y));
  int used=int(texelFetch(uPrints,ivec2(0,row),0).x);
  for(int i=1;i<=${columns-1};i++){
    if(i>used)break;
    vec4 mark=texelFetch(uPrints,ivec2(i,row),0);
    vec2 d=p-mark.xy;
    if(dot(d,d)>.039)continue;
    vec2 forward=vec2(mark.z,-abs(mark.w));
    vec2 outside=sign(mark.w)*vec2(-forward.y,forward.x);
    vec2 uv=vec2(dot(d,outside),dot(d,forward))/vec2(.224,.394)+.5;
    if(any(greaterThan(abs(uv-.5),vec2(.5))))continue;
    vec4 b=textureLod(uSole,uv,clamp(log2(max(.65,width*464.)),0.,5.));
    vec2 slope=mat2(outside,forward)*(b.xy*2.-1.);
    if(b.z+b.w>best.z+best.w)best=vec4(slope,b.zw);
  }
  return best*(1.-smoothstep(19.,32.,distanceToEye));
}`;
