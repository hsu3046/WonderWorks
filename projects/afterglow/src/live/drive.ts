// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {advance, centreCar, neutral, type Vehicle} from './motor';
import {createDrive} from './gpu';
import {clamp,type View} from './route';

export async function loadDrive(canvas:HTMLCanvasElement, signal:AbortSignal, fail:(reason:unknown)=>void,
  tick:()=>void,car:Vehicle) {
  const gpu=await createDrive(canvas,signal,fail,car);
  const input=neutral();
  const view:View={time:0,yaw:0,pitch:0,sun:7.6};
  let paused=true,active=false,request=0,last=0,scale=1;
  let deadline=0;
  let fixedSun:number|undefined;
  let reset=true,settle=0,measured=0,samples=0;
  const target=matchMedia('(pointer:coarse)').matches?1000/30:1000/60;
  function schedule() {
    if(active&&!request&&!signal.aborted&&!document.hidden)request=requestAnimationFrame(render);
  }
  function invalidate() {
    settle=8;
    schedule();
  }
  function render(now:number) {
    request=0;
    if(!active||signal.aborted||document.hidden)return;
    // Keep the simulation clock in wall time even on 90/120 Hz displays.
    if(!paused&&last&&now<deadline-1){schedule();return;}
    deadline=!paused&&last&&Math.abs(now-deadline)<target?deadline+target:now+target;
    const ms=last===0?0:now-last;
    last=now;
    if(!paused){
      advance(car,input,Math.min(.12,ms*.001));
      view.time=car.clock;
      // Only adjust resolution after sustained load.
      if(ms>0&&ms<150&&!reset){
        measured+=ms;samples++;
        if(samples>=48){
          if(measured/samples>target*1.23)scale=Math.max(.55,scale-.1);
          else if(measured/samples<target*1.04)scale=Math.min(1,scale+.05);
          measured=samples=0;
        }
      }
    }
    try {
      view.sun=fixedSun ?? 7.6;
      gpu.draw(view,scale,reset);
    } catch(error) {
      fail(error);
      return;
    }
    reset=false;
    tick();
    // Converge the jitter sequence when the camera comes to rest, then sleep.
    if(!paused||--settle>0)schedule();
  }
  function hide() {
    active=false;paused=true;
    cancelAnimationFrame(request);request=0;last=0;
  }
  canvas.addEventListener('ww-redraw',invalidate,{signal});
  const observer=new ResizeObserver(invalidate);
  observer.observe(canvas);
  document.addEventListener('visibilitychange',()=>{
    last=0;
    if(!document.hidden)invalidate();
  },{signal});
  signal.addEventListener('abort',()=>{hide();observer.disconnect();},{once:true});
  return {
    input,
    show(){active=true;invalidate();},
    play(){paused=false;last=0;schedule();},
    pause(){paused=true;invalidate();},
    light(value:number){fixedSun=clamp(value,2,15);invalidate();},
    look(x:number,y:number){
      view.yaw=clamp(view.yaw+x,-.58,.58);
      view.pitch=clamp(view.pitch+y,-.105,.18);
      invalidate();
    },
    reset(){centreCar(car);view.yaw=view.pitch=0;fixedSun=undefined;reset=true;invalidate();},
  };
}
