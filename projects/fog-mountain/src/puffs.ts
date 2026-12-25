// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The small shapes of fog: a block of cauliflower noise that repeats without a seam. It is
// computed on the graphics card at the start, so there is nothing to download.
import {Data3DTexture, LinearFilter, RGBAFormat, RepeatWrapping, UnsignedByteType, WebGL3DRenderTarget} from 'three';
import {pass, type Passes} from '../../shared/runtime/flow';

const SIZE = 96;

export function puffs(passes: Passes): Data3DTexture {
  const target = new WebGL3DRenderTarget(SIZE, SIZE, SIZE, {format: RGBAFormat, type: UnsignedByteType, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false});
  target.texture.wrapS = target.texture.wrapT = target.texture.wrapR = RepeatWrapping;
  const slice = {value: 0}, material = pass(/* glsl */`
    precision highp float;uniform float uSlice;in vec2 vUv;out vec4 result;
    vec3 hash(vec3 p){
      p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);
    }
    float perlin(vec3 p,float n){
      vec3 i=floor(p),f=p-i,u=f*f*f*(f*(f*6.-15.)+10.);
      float sum=0.;
      for(int k=0;k<8;k++){
        vec3 c=vec3(k&1,k>>1&1,k>>2&1),g=hash(mod(i+c,n)+n*7.)*2.-1.,w=mix(1.-u,u,c);
        sum+=dot(normalize(g),f-c)*w.x*w.y*w.z;
      }
      return sum;
    }
    float cells(vec3 p,float n){
      vec3 i=floor(p),f=p-i;float near=9.;
      for(int c=-1;c<=1;c++)for(int b=-1;b<=1;b++)for(int a=-1;a<=1;a++){
        vec3 o=vec3(a,b,c),d=o+hash(mod(i+o,n)+n*3.)-f;near=min(near,dot(d,d));
      }
      return 1.-min(1.,sqrt(near));
    }
    void main(){
      vec3 p=vec3(vUv,uSlice);
      float soft=perlin(p*3.,3.)*.55+perlin(p*6.,6.)*.28+perlin(p*12.,12.)*.14+perlin(p*24.,24.)*.07;
      float lumps=cells(p*4.,4.)*.58+cells(p*9.,9.)*.28+cells(p*18.,18.)*.14;
      float fine=perlin(p*8.,8.)*.55+perlin(p*16.,16.)*.3+perlin(p*32.,32.)*.15;
      float threads=1.-abs(perlin(p*5.,5.)*.65+perlin(p*10.,10.)*.35)*2.6;
      // Cauliflower: soft swells whose tops break into round lumps.
      float billow=clamp(.5+soft*.95+(lumps-.52)*.75,0.,1.);
      result=vec4(billow,clamp(lumps*1.25-.15,0.,1.),clamp(.5+fine*1.1,0.,1.),clamp(threads,0.,1.));
    }`, {uSlice: slice});
  for (let i = 0; i < SIZE; i++) {
    slice.value = (i + .5) / SIZE;
    passes.draw(material, target, i);
  }
  material.dispose();
  return target.texture as Data3DTexture;
}
