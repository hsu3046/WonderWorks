// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// What the work calculates, as maps: how fast the water runs, where it foams, and the gusts.
import type {Chart, RevealOptions} from '../../shared/runtime/reveal';
import {riverGLSL} from './river';
import {skinGLSL} from './skin';
import type {World} from './world';

const declare = riverGLSL + skinGLSL + /* glsl */`
bool sheet(vec3 eye,vec3 way,float far,out float t){
  t=0.;
  if(way.y>-.002)return false;
  // The whole river lies between these two heights.
  float before=t=max(0.,(eye.y-1.2)/-way.y),end=min(far,(eye.y+1.8)/-way.y);
  for(int i=0;i<90&&t<end;i++){
    vec3 p=eye+way*t;
    float above=p.y-texture(tWater,riverUv(p.xz)).x;
    if(above<=0.){
      for(int k=0;k<5;k++){
        float m=.5*(before+t);p=eye+way*m;
        if(p.y>texture(tWater,riverUv(p.xz)).x)before=m;else t=m;
      }
      return true;
    }
    before=t;t+=max(.02+.004*t,above*1.1);
  }
  return false;
}
vec2 stream(vec2 p){return uMap==2?uWind.xy:texture(tWater,riverUv(p)).yz;}
vec4 chartAt(vec3 p,bool layer){
  if(uMap==2)return vec4(uWind.z*gustAt(p.xz)/uMost,.86,1.,0.);
  vec2 uv=riverUv(p.xz),rim=(.5-abs(uv-.5))*RIVER_SIZE;
  vec4 water=texture(tWater,uv);
  // Beyond the ends of the solved river the picture only repeats it, so there is nothing to show.
  float there=layer?smoothstep(0.,.05,water.w)*smoothstep(1.,2.,min(rim.x,rim.y)):0.;
  float shade=clamp(1.+dot(texture(tSlope,uv).xy,vec2(-1.1,.8)),.6,1.4);
  return vec4((uMap==0?length(water.yz):min(1.,texture(tSkin,uv).b)*100.)/uMost,there*.94,shade,0.);
}`;

export const charts = ({wind}: World): Chart[] => [
  {id: 'flow', button: 'Flow', name: 'Speed of the water', unit: 'm/s', most: () => 4},
  {id: 'foam', button: 'Foam', name: 'Foam on the water', unit: '%', most: () => 100},
  {id: 'wind', button: 'Wind', name: 'Wind', unit: 'm/s', most: () => Math.max(4, wind.now * 1.9)},
];
export const chartOptions = ({river, skin, wind, picture}: World): RevealOptions => ({...picture.finished, uniforms: {...wind.uniforms, ...river.uniforms, ...skin.uniforms}, declare});
