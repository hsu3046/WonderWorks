// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {Mesh,Points,Scene,Vector4,WebGLRenderer,type Material} from 'three';
import {visibility} from './detail';
import {materials,Light} from './light';
import {avifauna} from './birds';
import {loadWildlife,wildlife} from './wildlife';
import {plantForest} from './forest';
import {impressions} from './imprint';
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
import {bank,clamp,smooth} from './land';
import {makePick,pollen} from './echo';
import type {Ear} from './sound';
import {settled} from '../runtime/quality';

export async function grow(renderer:WebGLRenderer,progress:(p:string)=>void) {
  const scene=new Scene(),[maps,models]=await Promise.all([materials(),loadWildlife()]);
  const light=new Light(maps);
  progress('숲에 눈이 쌓이는 중…');
  await new Promise(requestAnimationFrame);
  const floor=glade(scene,light.uniforms);
  const marks=Array.from({length:5},()=>new Vector4(0,0,1,0));
  const shade=Array.from({length:8},()=>new Vector4(0,0,1,0));
  const tracks=impressions();
  const reaches=valley(scene,{...light.uniforms,...tracks.uniforms,uTracks:{value:marks},uHoof:{value:shade}},floor);
  const grove=plantForest(scene,light.uniforms,floor.plants.bed);
  const deer=guardians(scene,light.uniforms,models[4],shade);
  deer(0);
  const fauna=wildlife(scene,light.uniforms,models,marks);
  progress('달빛이 가지 사이로 드는 중…');
  await light.expose(renderer,scene);
  const birds=avifauna(scene,light.uniforms);
  ranges(scene,light.uniforms);
  const sky=night(scene,light.uniforms,renderer.capabilities.maxTextureSize);
  const river=creek(scene,light.uniforms,reaches);
  const carving=hang(scene,light.uniforms,grove);
  const keepers=spirits(scene,light.uniforms,carving.feature);
  const swarm=congregation(scene,light.uniforms,grove);
  const flakes=snow(scene,light.uniforms);
  const find=makePick(grove,carving.feature);
  pollen(scene,light.uniforms);
  const view=new View(carving.feature), camera=view.camera;
  visibility(scene,camera);
  const lens=darkroom(renderer,scene,camera,light);
  const stats={...grove.stats,animals:fauna.count+2,birds:birds.count,ornaments:carving.count,spirits:keepers.count,swarm,flakes};
  let calls=0,side=0,force=true;
  function resize(width:number,height:number,density:number,scale=1){
    const limit=renderer.capabilities.maxTextureSize/Math.max(width,height);
    renderer.setDrawingBufferSize(width,height,Math.min(limit,density));
    view.size(width/height);
    lens.resize(scale);force=true;
  }
  function draw(t:number,dt:number,instant=false,shot?:Pose) {
    view.update(t,dt,instant,shot);
    tracks.update(view.walk.tracks);
    lens.focus.set(...view.focus);
    light.tick(t);deer(t);sky.update(renderer);
    fauna.update(t,camera,light.echo.value,light.pixels.value.y);
    birds.update(t,camera,light.pixels.value.y);keepers.update(t);
    river.update(renderer,camera,t,force||dt===0||!!shot);
    lens.render();
    force=false;
  }
  function hear():Ear{
    const {x,y,z}=camera.position;
    const shelter=.52+.48*Math.max(smooth(7,68,y),1-smooth(178,218,z));
    const wind=light.wind.now*light.wind.gust(x,z)*shelter;
    const high=smooth(6,152,y);
    const stream=1-smooth(.2,8.9,bank(x,z));
    const water=(1-high)*smooth(29,54,z)*(.04+.96*stream*stream);
    return {z,footfalls:view.walk.footfalls,...birds.hear(),...fauna.hear(),wind,high,water,branch:clamp(1-Math.abs(67-z)/62),calls,side};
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
    fauna.update(0,camera,light.echo.value,light.pixels.value.y);
    birds.update(0,camera,light.pixels.value.y);keepers.update(0);
    sky.update(renderer);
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
    floor.plants.dispose();tracks.dispose();fauna.dispose();light.dispose();river.dispose();sky.dispose();lens.dispose();
    renderer.dispose();scene.clear();
  }
  return {scene,view,resize,draw,prepare,hear,call,dispose,stats};
}
export type World=Awaited<ReturnType<typeof grow>>;
