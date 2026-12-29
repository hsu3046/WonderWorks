// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { optics } from './lens';
import { positionEye, type View } from './dimensions.ts';
import { lighting } from './light.ts';
import { suspension } from './suspension';
import { habitat } from './habitat';
import { createWhales } from './whales.ts';
import { largeFish, loader } from './animals.ts';
import { shoals } from './shoals.ts';
import { audience } from './visitors.ts';

// The gallery, the fish and the lens have distinct clocks. Panning a stopped
// scene shouldn't resample a school of fish or change its formation.
export async function exhibit(canvas: HTMLCanvasElement, eye:View, t:number, show:number, signal:AbortSignal) {
  const context=canvas.getContext('webgl2',{alpha:false,antialias:false,powerPreference:'high-performance'});
  if(!context)throw Error('WebGL 2 unavailable');
  const renderer=new T.WebGLRenderer({canvas,context,alpha:false,antialias:false});
  let fault='';
  renderer.debug.onShaderError=(gl,p,vs,fs)=>{
    fault=[gl.getProgramInfoLog(p),gl.getShaderInfoLog(vs),gl.getShaderInfoLog(fs)].join(' ').trim()||'Shader error';
  };
  const camera=new T.PerspectiveCamera(45,1,.045,90);
  const scene=new T.Scene(), lamps=lighting(), lens=optics(renderer,scene,camera);
  signal.addEventListener('abort',()=>{
    scene.traverse(o=>{
      if(o instanceof T.Mesh || o instanceof T.Points) {
        o.geometry.dispose();
        const material:T.Material=o.material;
        if(material instanceof T.ShaderMaterial){
          for(const {value} of Object.values(material.uniforms))if(value instanceof T.Texture)value.dispose();
        }
        material.dispose();
        if(o instanceof T.SkinnedMesh)o.skeleton.dispose();
      }
    });
    lens.dispose(); renderer.dispose();
  },{once:true});
  const waterHeight=suspension(scene,lamps);
  function resize(scale=1) {
    const w=Math.max(1,innerWidth),h=Math.max(1,innerHeight);
    const ratio=Math.min(2,devicePixelRatio,Math.sqrt(2400000/(w*h)))*scale;
    renderer.setDrawingBufferSize(w,h,ratio);
    lens.resize(canvas.width,canvas.height);
    camera.aspect=w/h;
    waterHeight(canvas.height);
  }
  const gltf=loader();
  const whales=createWhales(scene,lamps);
  const [,animate,school,visitors]=await Promise.all([
    habitat(scene,lamps),largeFish(scene,lamps,gltf),shoals(scene,lamps,gltf,whales),audience(scene,lamps,gltf)
  ]);
  signal.throwIfAborted();
  let last=NaN;
  function pose(time:number,crowd:number){
    if(time!==last){
      lamps.uTime.value=time;
      animate(time);
      for(const whale of whales)whale.update(time);
      school(time);
      last=time;
    }
    visitors(eye.approach,crowd);
    positionEye(camera,eye);
  }
  resize();
  pose(t,show);
  await lens.prepare();
  signal.throwIfAborted();
  if(fault)throw Error(fault);
  return {
    resize,
    draw(time:number,crowd:number) {
      pose(time,crowd);
      lens.draw();
      if(fault)throw Error(fault);
    },
    stats:renderer.info.render
  };
}
