// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The dedicated, local recording build is driven by a frame clock. Production
// omits this whole module. It uses exactly the same world and shaders.
import type {Simulation} from './simulation';
import type {Sound} from '../runtime/sound';
import type {Listening} from './sound';
import {ease} from './route';
import {travel} from './journey';

export function inspect(sim:Simulation,sound:Sound<Listening>) {
  const {renderer,view}=sim;
  renderer.info.autoReset=false;
  function shot(s:number, yaw=0, pitch=0, y=0, time=0, x=0, lamp=1) {
    view.visit(s);
    view.look(yaw,pitch);
    view.x+=x;
    view.y+=y;
    sim.time=time;
    sim.lamp=lamp!==0;
    renderer.info.reset();
    sim.draw();
    return [renderer.info.render.calls, renderer.info.render.triangles, view.x,view.y];
  }
  // The short reel uses the visitor's camera on the route. Evaluate missed
  // instants too, so droplets and fish behave identically after a resume.
  let frame=-1;
  function roll(to:number,fps:number,draw=true) {
    if(to<=frame)throw Error('Film time must increase');
    while(frame<to){
      const t=++frame/fps;
      let s:number, yaw=0, pitch=0, height=0;
      if(t<6){
        const u=t/6;
        s=8.25*u;
        yaw=-.022*Math.sin(u*Math.PI);
        pitch=-.126*Math.sin(u*Math.PI);
        height=.05*Math.sin(u*Math.PI);
      }else if(t<9){
        const u=(t-6)/3;
        s=12.1+3.45*u;
        height=-1.68-.92*ease(0,.97,u);
        yaw=.27-.38*u;
        pitch=-.43+.32*u;
      }else if(t<12.5){
        const u=(t-9)/3.5;
        s=69.3+4.8*u;
        yaw=.147*u;
        pitch=-.053-.19*u;
        height=.38*u;
      }else if(t<18){
        const u=(t-12.5)/5.5;
        s=116.6+6.25*u;
        pitch=-.025-.086*u*u;
        yaw=-.051*u;
      }else if(t<22.5){
        const u=(t-18)/4.5;
        s=159+5.85*u;
        pitch=.036+.102*u;
      }else if(t<27){
        const u=(t-22.5)/4.5;
        s=199+5.1*u;
        yaw=-.146*u;
        pitch=-.002;
      }else{
        const u=(t-27)/3;
        s=226.2+3.8*(1.-(1.-u)**1.43);
        pitch=.045-.043*u;
      }
      const cut=frame===0 || [6,9,12.5,18,22.5,27].some(second=>frame===Math.ceil(second*fps));
      view.track(s,cut?0:1/fps);
      view.look(yaw,pitch);
      view.y+=height;
      sim.time=t;
      sim.lamp=t<19.2 || t>=22.5;
      sim.world.aim.set(t>=12.5 && t<18 ? -.22*Math.sin(Math.PI*(t-12.5)/5.5) : 0,0);
      sim.pose(cut?0:1/fps);
      if(frame===Math.round(fps*2.84) && !sim.tap(.027,-.647))throw Error('Reel tap missed the lake');
      if(!draw)sound.update(true,()=>sim.listen(true));
    }
    renderer.info.reset();
    if(draw)sim.picture.draw();
  }
  function journey(to:number,fps:number,draw=true){
    const target=Math.round(to*60/fps);
    if(target<=frame)throw Error('Film time must increase');
    while(frame<target){
      const {time,lamp}=travel(view,++frame);
      sim.time=time;
      sim.lamp=lamp;
      sim.pose(1/60);
      if(!draw)sound.update(true,()=>sim.listen(true));
    }
    renderer.info.reset();
    if(draw)sim.picture.draw();
  }
  Object.assign(window,{shot,roll,journey,sim});
}
