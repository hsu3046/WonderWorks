// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// What the work calculates, as maps: how deep the fog lies, how it runs, and the gusts.
import type {Chart, RevealOptions} from '../../shared/runtime/reveal';
import {fogGLSL} from './fog';
import type {World} from './world';

const declare = fogGLSL + /* glsl */`
// The top of the fog layer, without the small shapes that the picture adds to it.
bool sheet(vec3 eye,vec3 way,float far,out float t){
  float roof=uDrift.y+26.,before;t=0.;
  if(eye.y<texture(tLayer,mapUv(eye.xz)).x)return false;
  if(eye.y>roof){if(way.y>=0.)return false;t=(eye.y-roof)/-way.y;}
  before=t;
  for(int i=0;i<96&&t<min(far,2600.);i++){
    vec3 p=eye+way*t;
    float above=p.y-texture(tLayer,mapUv(p.xz)).x;
    if(above<=0.){
      for(int k=0;k<6;k++){
        float m=.5*(before+t);p=eye+way*m;
        if(p.y>texture(tLayer,mapUv(p.xz)).x)before=m;else t=m;
      }
      return true;
    }
    before=t;t+=max(.4+.006*t,above*.6);
  }
  return false;
}
vec2 stream(vec2 p){return uMap==2?uWind.xy:texture(tLayer,mapUv(p)).zw;}
vec4 chartAt(vec3 p,bool layer){
  vec4 l=texture(tLayer,mapUv(p.xz));
  // Gusts far away are finer than a pixel. Only their average is left there.
  if(uMap==2)return vec4(uWind.z*mix(gustAt(p.xz),1.,smoothstep(250.,900.,distance(p,uEye)))/uMost,.86,1.,0.);
  float there=smoothstep(.15,1.2,l.y)*(layer?1.:smoothstep(-.5,.5,l.x-p.y)),shade=1.,line=0.;
  if(layer){
    const vec2 e=vec2(4.,0.);
    vec2 rise=vec2(texture(tLayer,mapUv(p.xz+e)).x-texture(tLayer,mapUv(p.xz-e)).x,texture(tLayer,mapUv(p.xz+e.yx)).x-texture(tLayer,mapUv(p.xz-e.yx)).x)/8.;
    shade=clamp(1.+dot(rise,vec2(-1.3,-1.)),.62,1.35);
  }
  if(uMap==1)return vec4(length(l.zw)/uMost,there*.94,shade,0.);
  // A line for every ten metres.
  float v=l.y*.1,wide=fwidth(v);
  line=(1.-smoothstep(.5,1.5,abs(fract(v-.5)-.5)/max(wide,1e-5)))*step(.5,v)*smoothstep(.5,.2,wide);
  return vec4(l.y/uMost,there*.94,shade,line);
}`;

export const charts = ({fog, wind}: World): Chart[] => [
  {id: 'depth', button: 'Depth', name: 'Depth of the fog', unit: 'm', most: () => fog.level + 10},
  {id: 'flow', button: 'Flow', name: 'Speed of the fog', unit: 'm/s', most: () => 2},
  {id: 'wind', button: 'Wind', name: 'Wind', unit: 'm/s', most: () => Math.max(4, wind.now * 1.9)},
];
export const chartOptions = ({fog, wind, picture}: World): RevealOptions => ({...picture.finished, uniforms: {...wind.uniforms, ...fog.uniforms}, declare});
