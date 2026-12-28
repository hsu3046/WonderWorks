// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { random } from '../shared/studio';

// Streaks share a gust, with different shutter trails and focus at each depth.
export function stormRain(scene:T.Scene) {
  const rand=random(140);
  const plane=new T.PlaneGeometry(1,1);
  const geo=new T.InstancedBufferGeometry();
  geo.setIndex(plane.index);
  geo.setAttribute('position',plane.getAttribute('position'));
  const seeds=new Float32Array(3400*4).map(()=>rand());
  geo.setAttribute('seed',new T.InstancedBufferAttribute(seeds,4));
  const time={value:0}, aspect={value:1}, strength={value:0};
  const drift={value:new T.Vector2()}, wind=new T.Vector3();
  const rain=new T.Mesh(geo,new T.ShaderMaterial({
    transparent:true,depthTest:false,depthWrite:false,
    uniforms:{time,aspect,strength,drift},
    vertexShader:`attribute vec4 seed;
      uniform float time,aspect;
      uniform vec2 drift;
      varying vec2 local;
      varying float depth,light;
      void main(){
        local=position.xy*2.;
        depth=pow(seed.z,3.);
        float speed=(.53+depth*2.35)*(.82+.42*seed.w);
        float lean=.19+.049*sin(time*1.48)+.021*sin(time*3.27);
        vec2 fall=(mat3(viewMatrix)*vec3(lean,-1.,.08)).xy;
        fall/=max(.35,length(fall));
        vec2 crosswind=vec2(fall.y,-fall.x);
        float width=mix(.0011,.00215,seed.w)+pow(depth,3.)*.005;
        float trail=(.012+.078*depth)*(.54+.87*seed.w);
        vec2 extent=vec2(aspect,1.)+.16;
        // Integrate the screen-space wind so camera turns cannot amplify elapsed time.
        vec2 travel=drift*speed;
        vec2 centre=(fract(seed.xy+travel/extent)-.5)*extent;
        light=(.3+.7*seed.w)*(.75+depth)*(.7+.3*sin(time*3.+seed.x*378.));
        vec2 at=centre+position.y*trail*fall+position.x*width*crosswind;
        gl_Position=vec4(at*vec2(2./aspect,2.),0.,1.);
      }`,
    fragmentShader:`uniform float strength;
      varying vec2 local;
      varying float depth,light;
      void main(){
        float taper=smoothstep(-1.,.54,local.y)*(1.-smoothstep(.57,1.,local.y));
        float profile=exp(-local.x*local.x*mix(5.,2.2,depth));
        float alpha=strength*light*profile*taper*mix(.49,.2,depth);
        gl_FragColor=vec4(.83,.91,.98,alpha);
      }`,
  }));
  rain.frustumCulled=false;
  rain.renderOrder=5;
  rain.visible=false;
  scene.add(rain);
  return (storm:boolean,dt:number,camera:T.PerspectiveCamera,reduced:boolean)=>{
    rain.visible=storm;
    if(!storm){strength.value=0;return;}
    const ratio=camera.aspect;
    aspect.value=ratio;
    geo.instanceCount=Math.min(seeds.length/4,Math.round(1720*ratio));
    const step=dt*(reduced ? .42 : 1);
    time.value+=step;
    const lean=.19+.049*Math.sin(time.value*1.48)+.021*Math.sin(time.value*3.27);
    wind.set(lean,-1,.08).transformDirection(camera.matrixWorldInverse);
    drift.value.x+=step*wind.x;
    drift.value.y+=step*wind.y;
    strength.value=Math.min(reduced?.58:1,strength.value+dt*2);
  };
}
