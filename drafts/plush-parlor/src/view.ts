// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { warm } from '../runtime/quality.ts';
import { dress, type Wardrobe } from './fabric.ts';
import { clamp, type Machine } from './machine.ts';
import { parlor,lighting } from './parlor.ts';
import { carriage } from './carriage.ts';
import { arcade } from './arcade.ts';
import { Walker } from './walk.ts';
import { bayHeight } from './bay.ts';
import { finishes,disposeTree,texture } from './parts.ts';

export async function showcase(canvas:HTMLCanvasElement,gl:WebGL2RenderingContext,wardrobe:Wardrobe,initial:Machine) {
  const renderer=new T.WebGLRenderer({canvas,context:gl,antialias:true,alpha:false});
  const camera=new T.PerspectiveCamera(32,1,.025,14),scene=new T.Scene();
  const aisle=await new T.TextureLoader().loadAsync('./aisle.webp');
  aisle.colorSpace=T.SRGBColorSpace;
  const room=arcade(aisle);scene.background=room.texture;
  const m=finishes();
  const env=lighting(renderer,scene),shop=parlor(m,wardrobe,aisle),crane=carriage(m);
  let friends=dress(initial,wardrobe),g=initial;
  scene.add(shop.group,crane.group,friends.group);
  const walker=new Walker(),{aim}=walker;
  // A tiny spot on the *visible fabric*, including ears. The small gap between shell and collision core matters here.
  const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0),0,bayHeight);
  const light=new T.Sprite(new T.SpriteMaterial({
    map:texture(96,96,ctx=>{
      const halo=ctx.createRadialGradient(48,48,0,48,48,48);
      halo.addColorStop(0,'white');halo.addColorStop(.14,'#fff8ce');halo.addColorStop(.22,'#ff072e');
      halo.addColorStop(.45,'#ff1234ba');halo.addColorStop(1,'#ff0e3100');
      ctx.fillStyle=halo;ctx.fillRect(0,0,96,96);
    }),transparent:true,depthWrite:false,depthTest:false,
  }));
  light.scale.set(.031,.031,1);light.renderOrder=22;
  const beam=new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(),new T.Vector3(0,-1,0)]),
    new T.LineDashedMaterial({color:0xff174a,transparent:true,opacity:.72,dashSize:.023,gapSize:.016,depthWrite:false}));
  beam.computeLineDistances();beam.renderOrder=8;
  scene.add(beam,light);
  function point(){
    beam.visible=light.visible=aim.laser&&g.ready&&(g.held||g.phase==='back');
    if(!beam.visible)return;
    beam.position.set(0,-.038*g.scale,0).applyQuaternion(g.head.rotation()).add(g.head.translation());
    ray.ray.origin.copy(beam.position);
    const towards=friends.toys.filter(t=>t.obj.visible).map(t=>t.obj);
    for(const obj of towards)obj.updateMatrixWorld(false);
    const hit=ray.intersectObjects(towards,false)[0];
    const hole=g.inside(beam.position);
    const y=hit?hit.point.y+.002:hole?-.029:.003;
    light.visible=!!hit||!hole;
    beam.scale.y=Math.max(0,beam.position.y-y);
    light.position.set(beam.position.x,y,beam.position.z);
  }
  let dirty=true,shadow=true;
  let width=1,height=1,samples=0,cost=16,scale=1;
  function resize() {
    width=Math.max(1,canvas.clientWidth);
    height=Math.max(1,canvas.clientHeight);
    const ratio=Math.min(2,devicePixelRatio,Math.sqrt(2250000/(width*height)))*scale;
    renderer.setDrawingBufferSize(width,height,ratio);
    camera.aspect=width/height;
    dirty=true;
  }
  function adapt(dt:number){
    if(dt<=0||dt>.12)return;
    cost=cost*.93+dt*70;
    if(++samples<110)return;
    const next=clamp(scale+(cost>23?-.085:cost<17?.045:0),.66,1);
    samples=0;
    if(Math.abs(next-scale)>.015){scale=next;resize();}
  }
  let focus=0,previousTime=0,freePlay=-1;
  function change(next:Machine){
    g=next;
    focus=previousTime=0;freePlay=-1;
    scene.remove(friends.group);friends.dispose();friends=dress(g,wardrobe);
    scene.add(friends.group);
    dirty=shadow=true;
  }
  function place(reduced:boolean,snap:boolean){
    // The player can lean toward the grip without giving up their place in the aisle.
    const near=g.phase==='lower'||g.phase==='close'||g.phase==='lift'||g.phase==='return';
    const tracking=aim.follow&&g.plays!==freePlay&&near&&aim.zoom<=1.1;
    const target=tracking?(g.phase==='return'?.68:1):0;
    const elapsed=Math.max(0,g.time-previousTime);
    const rate=tracking?3.55:g.plays===freePlay?9.5:4;
    focus=reduced?0:focus+(target-focus)*(1-Math.exp(-rate*elapsed));
    if(focus<.001)focus=0;
    previousTime=g.time;
    if(reduced||snap)walker.advance(0,true);
    walker.place(camera,{focus,x:g.x,y:g.y,z:g.z,scale:g.scale});
    room.draw(renderer,camera);
  }
  function sync(dt:number,reduced:boolean){
    const unsettled=g.dolls.some(d=>d.active&&!d.body.isSleeping());
    const moving=(!g.ready&&g.phase!=='empty')||unsettled||g.held||g.time-g.lastMotion<1.2;
    const frame=dirty||moving||shadow;
    if(frame)friends.update(dt);
    shop.sync(g,camera,reduced,frame);
    crane.sync(g,reduced);
    point();
    renderer.shadowMap.needsUpdate=shadow||moving;
    dirty=shadow=false;
  }
  function draw(dt:number,reduced:boolean,snap=false){
    adapt(dt);
    place(reduced,snap);sync(dt,reduced);
    renderer.render(scene,camera);
  }
  async function ready(){
    resize();place(true,true);sync(0,true);await warm(renderer,scene,camera);
    shadow=true;
  }
  function reset(){ walker.reset();dirty=true; }
  function free(){freePlay=g.plays;}
  function dispose(){
    friends.dispose();shop.dispose();disposeTree(scene);wardrobe.dispose();env.dispose();room.dispose();renderer.dispose();
  }
  return {ready,resize,change,draw,reset,free,dispose,aim,walker,renderer,camera,scene,room};
}
