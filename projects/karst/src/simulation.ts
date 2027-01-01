// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {Raycaster, Vector2, Vector3, type WebGLRenderer} from 'three';
import type {Library} from './assets';
import {Picture} from './picture';
import {bank,ease,Explorer,stepSample,water,type Point} from './route';
import {World} from './world';
import type {Listening} from './sound';

export class Simulation {
  readonly renderer:WebGLRenderer;
  readonly world:World;
  readonly view:Explorer;
  readonly picture:Picture;
  time=0;
  lamp=true;
  private torch=.48;
  private previousFoot=0;
  private previousX=0;
  private previousS=0;
  private contacts=0;
  private pressure=0;
  private touch:Point=[0,0,-4];
  constructor(renderer:WebGLRenderer,resources:Library) {
    this.renderer=renderer;
    this.world=new World(resources);
    this.view=new Explorer(resources.passage);
    this.picture=new Picture(renderer,this.world);
  }
  size(width:number,height:number,detail:number){
    const {renderer,world,picture}=this;
    renderer.setSize(width,height,false);
    world.quality=detail;
    world.camera.aspect=width/height;
    world.camera.fov=59+17*(1-ease(.49,1.36,world.camera.aspect));
    world.camera.updateProjectionMatrix();
    picture.size(width,height);
  }
  pose(dt=0){
    const {world,view,time,picture}=this;
    const target=this.lamp?.48+1.02*ease(36,70,view.s)+.32*ease(127,163,view.s):0;
    this.torch+=(target-this.torch)*(dt?1-Math.exp(-7*dt):1);
    if(Math.abs(this.torch-target)<.0005)this.torch=target;
    world.update(view,time,this.torch);
    const dx=view.x-this.previousX, ds=view.s-this.previousS;
    const travel=Math.hypot(dx,ds), height=view.y-water(view.s);
    // One contact drives the wave, droplets, swimming fish and audio together.
    // Reframing, descending and holding a button against a wall are silent.
    if(dt>0 && travel>.00001 && travel<1.3 && view.footfall>this.previousFoot && height>.16 &&
        (height<1.6 || view.y-view.passage.at(view.x,view.s)<2.12)){
      const n=++this.contacts;
      this.pressure=.16+.84*stepSample(n,2);
      if(height<1.6){
        const side=(n%2?1:-1)*(.105+.10*stepSample(n,3));
        const reach=.36+.17*stepSample(n,4);
        const x=view.x+(reach*dx+side*ds)/travel;
        const s=view.s+(reach*ds-side*dx)/travel;
        const power=(.69+.22*ease(.48,1.8,travel/dt)+.15*(1-ease(.75,1.52,height)))
          *(.62+.45*this.pressure);
        picture.ring(x,-s,time,-power);
        world.splashes.add(x,-s,time,power);
        world.animals.disturb(x,s,time);
      }
    }
    this.previousFoot=view.footfall;
    this.previousX=view.x;
    this.previousS=view.s;
    world.splashes.update(time);
    world.air.update(time,world.camera.position,picture);
  }
  draw(dt=0){
    this.pose(dt);
    this.picture.draw();
  }
  listen(walking:boolean):Listening{
    const {view:v}=this;
    // Direct sound is screened once we round the nose of a rock divide.
    // Keep it continuous during free exploration and on either approach.
    const dx=bank(v.s);
    const screen=ease(5,12,Math.abs(dx))*ease(.35,.8,dx?(v.x-v.passage.axis(v.s))/dx:0);
    return {x:v.x,y:v.y,s:v.s,yaw:v.yaw,water:water(v.s),screen,drop:this.world.air.lastDrop,touch:this.touch,walking,footfall:this.contacts,pressure:this.pressure,
      wings:this.world.animals.flightSound,ceiling:v.passage.at(v.x,v.s,1)-v.y};
  }
  /** Accept only a direct line of sight to a visible stretch of water. */
  tap(x:number,y:number){
    const {world,view,picture,time}=this;
    const ray=new Raycaster();
    ray.setFromCamera(new Vector2(x,y),world.camera);
    const h=water(view.s);
    const distance=(h-ray.ray.origin.y)/ray.ray.direction.y;
    if(!(distance>.04 && distance<45))return false;
    const hit=ray.ray.at(distance,new Vector3());
    if(h!==water(-hit.z))return false;
    ray.far=distance-.004;
    if(world.blocked(ray))return false;
    picture.ring(hit.x,hit.z,time,1.18);
    world.splashes.add(hit.x,hit.z,time,.87);
    world.animals.disturb(hit.x,-hit.z,time);
    this.touch=[hit.x,-hit.z,time];
    return true;
  }
}
