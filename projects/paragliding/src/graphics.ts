// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import {compile,settled} from '../runtime/quality';
import {environment,sky,weather} from './air';
import {Alps} from './alps';
import type {Assets} from './assets';
import {vessels} from './boats';
import {villages} from './chalets';
import {drift} from './drift';
import type {Flight} from './flight';
import {Lens} from './lens';
import {outcrops} from './outcrops';
import {Rig} from './pilot';
import {forest,meadow} from './pines';
import {soaring} from './soaring';
import {Sun} from './sun';
import {View} from './view';
import {Lakes} from './water';

export function graphics(renderer:T.WebGLRenderer,a:Assets,debug=false){
  const scene=new T.Scene();
  const sun=new Sun();
  const env=environment(a,sun);
  const rig=new Rig(env);
  const pilot=new T.Scene();pilot.add(rig);
  const view=new View();
  const alps=new Alps(scene,env,a.ground);
  const fauna=soaring(scene,env,a);
  const windborne=drift(scene,env);
  const trees=forest(scene,env,sun,a);
  const grass=meadow(scene,env,a);
  const cliffs=outcrops(scene,env,sun,a);
  const houses=villages(scene,env,sun,a.towns);
  const ships=vessels(scene,env);
  const water=new Lakes(scene,env,alps);
  const lens=new Lens(renderer);
  sky(scene,env);
  renderer.autoClear=false;
  renderer.info.autoReset=false;
  const gl=renderer.getContext() as WebGL2RenderingContext;
  const model=gl.getExtension('WEBGL_debug_renderer_info');
  const software=model && /SwiftShader|llvmpipe|software|lavapipe/i.test(gl.getParameter(model.UNMASKED_RENDERER_WEBGL));
  const mobile=matchMedia('(pointer: coarse)').matches;
  let aspect=1,scale=1,frames=0,total=0;
  // Only the framebuffer and reflection pass follow frame timing. A pause,
  // photo or transient frame drop must never repopulate the landscape.
  const compact=!debug&&(mobile||!!software);
  let low=compact;
  let post=true;
  let active=false;
  const canvas=renderer.domElement;
  const ratioFor=(w:number,h:number)=>Math.min(devicePixelRatio||1,1.6,
    Math.sqrt((mobile?1340000:2300000)/Math.max(1,w*h)));
  function resize(w=innerWidth,h=innerHeight,quality=scale){
    w=Math.max(1,w);h=Math.max(1,h);
    scale=quality;
    aspect=w/h;
    const ratio=ratioFor(w,h)*scale;
    const x=Math.max(1,Math.round(w*ratio)),y=Math.max(1,Math.round(h*ratio));
    if(canvas.width===x&&canvas.height===y)return;
    renderer.setSize(x,y,false);
    lens.resize(x,y);
  }

  function adapt(dt:number,playing:boolean) {
    if(debug)return;
    active=playing;
    let next=scale;
    if(!playing){
      frames=total=0;
      next=1;
    }else if(software){
      const pixels=innerWidth*innerHeight*ratioFor(innerWidth,innerHeight)**2;
      next=Math.min(1,Math.sqrt(245000/Math.max(1,pixels)));
    }else{
      frames++;total+=Math.min(.15,dt);
      if(frames>=42){
        const mean=total/frames;
        if(mean>.028)next=Math.max(.58,scale-.145);
        else if(mean<.018)next=Math.min(1,scale+.045);
        frames=total=0;
      }
    }
    low=mobile||(!!software&&playing)||next<(low?.81:.69);
    post=!(playing && (software||next<.63));
    if(next!==scale)resize(innerWidth,innerHeight,next);
  }

  function populate(f:Flight,dt:number){
    rig.detail(low&&active,view.first);
    view.update(f,rig,dt,aspect);
    const camera=view.world;
    weather(env,f);
    fauna(f);
    windborne(f,view.reduced);
    houses(camera.position,compact);
    grass.update(camera.position,f.clearance,compact);
    const rocks=cliffs(camera.position,compact);
    const garden=trees.update(camera.position,compact);
    ships.update(f.time,camera.position);
    sun.update(renderer,env.uPilot.value,env.uSun.value,rocks||garden);
  }
  function photograph(f:Flight){
    alps.update(view.world,f.clearance,compact?(software?43:60):119);
    // Keep the scene in a single colour space during quality changes.
    // A direct-to-screen path recompiles every material on first flight.
    renderer.setRenderTarget(lens.image);
    renderer.clear();
    renderer.render(scene,view.world);
    renderer.clearDepth();
    renderer.render(pilot,view.close);
    renderer.setRenderTarget(null);
    lens.develop(post);
  }
  function draw(f:Flight,dt=0){
    renderer.info.reset();
    populate(f,dt);
    water.reflect(renderer,view.world,pilot,low);
    photograph(f);
  }

  async function programs(objects:T.Scene,camera:T.Camera){
    if(renderer.extensions.has('KHR_parallel_shader_compile')){
      return compile(renderer,objects,camera,lens.image);
    }
    // With a synchronous compiler, give the driver time to finish before
    // querying locations. Keep the same target as the actual flight.
    const target=renderer.getRenderTarget();
    renderer.setRenderTarget(lens.image);
    try{renderer.compile(objects,camera)}finally{renderer.setRenderTarget(target)}
    await settled(gl);
    for(const program of renderer.info.programs??[]){
      program.getUniforms();
      program.getAttributes();
    }
  }
  async function warm(f:Flight,progress:(fraction:number)=>void){
    resize();
    // Queue the largest maps separately. Otherwise the first reflected
    // landscape forces all texture uploads, mip generation and shader
    // compilation to finish during a single frame on the main thread.
    const maps=Object.values(a).filter(x=>x instanceof T.Texture);
    let pixels=0;
    for(const [index,texture] of maps.entries()){
      renderer.initTexture(texture);
      pixels+=texture.image.width*texture.image.height;
      if(pixels>=8000000||index===maps.length-1){
        progress(.5*(index+1)/maps.length);
        await settled(gl);
        pixels=0;
      }
    }
    await programs(pilot,view.close);
    progress(.56);
    await programs(scene,view.world);
    progress(.68);
    renderer.info.reset();
    populate(f,0);
    await settled(gl);
    progress(.75);
    water.reflect(renderer,view.world,pilot,low);
    await settled(gl);
    progress(.88);
    photograph(f);
    await settled(gl);
  }
  function dispose(){
    // The caster and its visible object share a mesh buffer. Conversely,
    // an inactive detail level isn't necessarily attached to either scene.
    const resources=new Set<{dispose():void}>();
    for(const part of [alps,rig,ships,trees,grass]){
      for(const resource of part.resources)resources.add(resource);
    }
    for(const root of [scene,sun.casters,pilot]){
      root.traverse(obj=>{
        if(obj instanceof T.Mesh || obj instanceof T.Line){
          for(const m of Array.isArray(obj.material)?obj.material:[obj.material])resources.add(m);
          resources.add(obj.geometry);
          if(obj instanceof T.InstancedMesh)resources.add(obj);
        }
      });
    }
    for(const item of Object.values(a))if(item instanceof T.Texture)resources.add(item);
    for(const item of resources)item.dispose();
    water.dispose();sun.dispose();lens.dispose();renderer.dispose();
  }
  return {view,renderer,draw,warm,resize,adapt,dispose};
}
export type Graphics=ReturnType<typeof graphics>;
