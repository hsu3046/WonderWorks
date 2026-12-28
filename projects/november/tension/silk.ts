// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { Kind, type Web } from './vendor/web';
import type { Look } from './vendor/versions';

// Screen-space ribbons keep subpixel threads visible on high-density displays.
export function createSilk(scene:T.Scene,canvas:HTMLCanvasElement) {
  const viewport=new T.Vector2(), tint=new T.Color(), light=new T.Vector3();
  const width={value:1}, glint={value:1}, ratio={value:1};
  const material=new T.ShaderMaterial({
    uniforms:{viewport:{value:viewport},tint:{value:tint},light:{value:light},width,glint,ratio},
    transparent:true, depthWrite:false,
    vertexShader:`
      attribute vec3 startPoint,endPoint;
      attribute float weight;
      uniform vec2 viewport;
      uniform vec3 light;
      uniform float ratio;
      varying float offset,shine,thickness;
      void main(){
        vec4 a=modelViewMatrix*vec4(startPoint,1.);
        vec4 b=modelViewMatrix*vec4(endPoint,1.);
        // Clip the centreline before expanding it, including when passing through the web.
        float nearZ=-projectionMatrix[3][2]/(projectionMatrix[2][2]-1.);
        if(min(a.z,b.z)>nearZ){gl_Position=vec4(2.,2.,2.,1.);return;}
        if(a.z>nearZ)a=mix(a,b,(nearZ-a.z)/(b.z-a.z));
        if(b.z>nearZ)b=mix(b,a,(nearZ-b.z)/(a.z-b.z));
        vec4 p=projectionMatrix*a, q=projectionMatrix*b;
        vec2 delta=(q.xy/q.w-p.xy/p.w)*viewport;
        vec2 axis=delta/max(length(delta),.0001);
        vec4 clip=mix(p,q,position.x+.5);
        offset=position.y*3.;
        clip.xy+=vec2(-axis.y,axis.x)*offset*2.*ratio*clip.w/viewport;
        gl_Position=clip;
        vec3 tangent=normalize(b.xyz-a.xyz);
        vec3 halfVector=normalize(mat3(viewMatrix)*light-normalize(a.xyz+b.xyz));
        float alignment=dot(tangent,halfVector);
        shine=exp(-alignment*alignment*12.);
        thickness=weight;
      }`,
    fragmentShader:`
      uniform vec3 tint;
      uniform float width,glint,ratio;
      varying float offset,shine,thickness;
      void main(){
        float d=abs(offset);
        // Integrate both edges even when the entire strand fits inside one pixel.
        // Reflections change its luminance without widening its silhouette.
        float radius=.275*width*thickness;
        float aa=.62/ratio;
        float coverage=smoothstep(-aa,aa,d+radius)-smoothstep(-aa,aa,d-radius);
        float sheen=clamp(shine*glint,0.,1.);
        vec3 silk=mix(tint,vec3(1.),.15+.63*sheen);
        gl_FragColor=vec4(silk,.85*coverage*(.76+.23*sheen));
        #include <colorspace_fragment>
      }`,
  });
  const quad=new T.PlaneGeometry();
  const mesh=new T.Mesh(new T.InstancedBufferGeometry(),material);
  mesh.frustumCulled=false;
  mesh.renderOrder=1;
  scene.add(mesh);
  let segments:T.InstancedInterleavedBuffer;
  function weave(web:Web,look:Look,direction:T.Vector3) {
    tint.set(look.silk);
    light.copy(direction).normalize();
    width.value=Math.min(1.06,look.width/.0016);
    glint.value=look.glint;
    mesh.geometry.dispose();
    const geo=mesh.geometry=new T.InstancedBufferGeometry();
    geo.setIndex(quad.index);
    geo.setAttribute('position',quad.attributes.position!);
    segments=new T.InstancedInterleavedBuffer(new Float32Array(web.segments.length*7),7);
    segments.setUsage(T.DynamicDrawUsage);
    geo.setAttribute('startPoint',new T.InterleavedBufferAttribute(segments,3,0));
    geo.setAttribute('endPoint',new T.InterleavedBufferAttribute(segments,3,3));
    geo.setAttribute('weight',new T.InterleavedBufferAttribute(segments,1,6));
  }
  function update(web:Web) {
    viewport.set(canvas.width,canvas.height);
    ratio.value=Math.max(1,canvas.width/Math.max(1,canvas.clientWidth)) * (canvas.clientWidth<620 ? .83 : 1);
    let k=0;
    const data=segments.array, points=web.position;
    for(const seg of web.segments){
      if(!seg.alive)continue;
      const a=seg.a*3,b=seg.b*3;
      data[k++]=points[a]; data[k++]=points[a+1]; data[k++]=points[a+2];
      data[k++]=points[b]; data[k++]=points[b+1]; data[k++]=points[b+2];
      data[k++]=seg.kind===Kind.Frame ? 1.12 : seg.kind===Kind.Spoke ? 1.04 : seg.kind===Kind.Hub ? .76 : .92;
    }
    segments.needsUpdate=true;
    mesh.geometry.instanceCount=k/7;
  }
  return {weave,update};
}
