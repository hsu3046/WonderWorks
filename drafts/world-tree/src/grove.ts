// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {Mesh,Points,Scene,WebGLRenderer,type Material} from 'three';
import {materials,Light} from './light';
import {plantForest} from './forest';
import {valley,creek} from './valley';
import {night} from './sky';
import {ranges} from './fjell';
import {snow} from './weather';
import {congregation} from './congregation';
import {darkroom} from './lens';
import {spirits} from './spirits';
import {guardians} from './hart';
import {glade} from './glade';
import {hang} from './carving';
import {View,type Pose} from './flight';
import {clamp,smooth} from './land';
import {makePick,pollen} from './echo';
import type {Ear} from './sound';
import {settled} from '../runtime/quality';

export async function grow(renderer:WebGLRenderer,progress:(p:string)=>void) {
  const scene=new Scene(),maps=await materials();
  const light=new Light(maps);
  progress('숲에 눈이 쌓이는 중…');
  await new Promise(requestAnimationFrame);
  const pools=glade(scene,light.uniforms);
  const floor=valley(scene,light.uniforms,pools);
  const grove=plantForest(scene,light.uniforms);
  guardians(scene,light.uniforms);
  progress('달빛이 가지 사이로 드는 중…');
  await light.expose(renderer,scene);
  ranges(scene,light.uniforms);
  night(scene,light.uniforms);
  const river=creek(scene,light.uniforms,floor);
  const carving=hang(scene,light.uniforms,grove);
  const keepers=spirits(scene,light.uniforms,carving.feature);
  const swarm=congregation(scene,light.uniforms,grove);
  const flakes=snow(scene,light.uniforms);
  const find=makePick(grove,carving.feature);
  pollen(scene,light.uniforms);
  const view=new View(carving.feature), camera=view.camera;
  const lens=darkroom(renderer,scene,camera,light);
  const stats={...grove.stats,ornaments:carving.count,spirits:keepers.count,swarm,flakes};
  let calls=0,side=0,force=true;
  function resize(width:number,height:number,density:number){
    const limit=renderer.capabilities.maxTextureSize/Math.max(width,height);
    renderer.setDrawingBufferSize(width,height,Math.min(limit,density));
    view.size(width/height);
    lens.resize();force=true;
  }
  function draw(t:number,dt:number,instant=false,shot?:Pose) {
    view.update(t,dt,instant,shot);
    lens.focus.set(...view.focus);
    light.tick(t);
    keepers.update(t);
    river.update(renderer,camera,t,force||dt===0||!!shot||view.moving);
    lens.render();
    force=false;
  }
  function hear():Ear{
    const {x,y,z}=camera.position;
    const wind=light.wind.now*light.wind.gust(x,z);
    const high=smooth(6,152,y);
    return {wind,high,water:(1-high)*smooth(21,82,z),branch:clamp(1-Math.abs(67-z)/62),calls,side};
  }
  function call(x:number,y:number,t:number){
    const p=find(x,y,camera);
    light.echo.value.set(p.x,p.y,p.z,t);
    keepers.beckon(p,t);
    side=clamp(x,-1,1);calls++;force=true;
    return p;
  }
  async function prepare(){
    view.update(0,0,false);
    keepers.update(0);
    await lens.prepare();
    draw(0,0);
    await settled(renderer.getContext() as WebGL2RenderingContext);
  }
  function dispose(){
    const used=new Set<Material>();
    scene.traverse(o=>{
      if(o instanceof Mesh||o instanceof Points){
        o.geometry.dispose();
        if('isInstancedMesh' in o && 'dispose' in o && typeof o.dispose==='function')o.dispose();
        for(const mat of Array.isArray(o.material)?o.material:[o.material])used.add(mat);
      }
    });
    for(const mat of used)mat.dispose();
    for(const tex of Object.values(maps))tex.dispose();
    light.dispose();river.dispose();lens.dispose();
    renderer.dispose();scene.clear();
  }
  return {view,resize,draw,prepare,hear,call,dispose,stats};
}
export type World=Awaited<ReturnType<typeof grow>>;
