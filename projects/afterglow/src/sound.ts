// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {duration} from './time';

type Layer = {
  clip: AudioBuffer;
  node?: AudioBufferSourceNode;
  volume?: GainNode;
  start: number;
  offset: number;
  rate: number;
};

// A shared sample clock keeps the loop seamless across the 40 s boundary.
// The score keeps its original tempo when the driver changes playback speed.
export function soundtrack(failed:(error:unknown)=>void) {
  let context:AudioContext|undefined;
  let loading:Promise<void>|undefined;
  let score:Layer|undefined,road:Layer|undefined;
  let enabled=true,playing=false,position=0,rate=1;
  let musicOffset:number|undefined;

  async function load(ctx:AudioContext,file:string):Promise<Layer>{
    const response=await fetch(new URL(file,document.baseURI));
    if(!response.ok)throw Error(file+' HTTP '+response.status);
    const clip=await ctx.decodeAudioData(await response.arrayBuffer());
    return {clip,start:0,offset:0,rate:1};
  }
  function clock(layer:Layer,now:number) {
    return (layer.offset+(now-layer.start)*layer.rate)%duration;
  }
  function stop(layer:Layer,now:number){
    if(!layer.node||!layer.volume)return;
    const gain=layer.volume.gain;
    gain.cancelScheduledValues(now);
    gain.setTargetAtTime(0,now,.009);
    layer.node.stop(now+.06);
    layer.node=undefined;
    layer.volume=undefined;
  }
  function start(ctx:AudioContext,layer:Layer,at:number,offset:number,speed:number){
    stop(layer,at);
    const node=ctx.createBufferSource();
    const volume=ctx.createGain();
    node.buffer=layer.clip;
    node.loop=true;
    node.loopEnd=duration;
    node.playbackRate.value=speed;
    volume.gain.value=0;
    volume.gain.setTargetAtTime(1,at,.012);
    node.connect(volume).connect(ctx.destination);
    node.start(at,offset%duration);
    Object.assign(layer,{node,volume,offset,start:at,rate:speed});
  }
  function refresh(seek=false){
    if(seek)musicOffset=position;
    if(!context||!score||!road)return;
    const now=context.currentTime;
    if(!enabled||!playing){
      if(score.node&&!seek)musicOffset=clock(score,now);
      stop(score,now);stop(road,now);
      return;
    }
    if(context.state!=='running')return;
    if(!score.node||seek)start(context,score,now,musicOffset??position,1);
    const delta=Math.abs(clock(road,now)-position);
    if(!road.node||seek||road.rate!==rate||Math.min(delta,duration-delta)>.16){
      start(context,road,now,position,rate);
    }
  }
  async function prepare(resume:boolean){
    if(!enabled)return;
    try{
      const ctx=context??=new AudioContext();
      // resume() must run synchronously inside a user gesture.
      const resumed=resume?ctx.resume():Promise.resolve();
      loading??=Promise.all([load(ctx,'dusk.mp3'),load(ctx,'road.mp3')]).then(layers=>{
        [score,road]=layers;
      });
      await Promise.all([resumed,loading]);
      if(enabled&&ctx.state==='running')refresh();
    }catch(error){
      loading=undefined;
      if(enabled){enabled=false;refresh();failed(error);}
    }
  }
  return {
    get enabled(){return enabled;},
    preload(){void prepare(false);},
    unlock(){return prepare(true);},
    set(active:boolean){
      enabled=active;
      if(active)void prepare(true);
      else refresh();
    },
    sync(seconds:number,running:boolean,speed:number,seek=false){
      position=seconds;playing=running;rate=speed;
      refresh(seek);
    },
    dispose(){
      enabled=false;refresh();
      void context?.close();
    },
  };
}
