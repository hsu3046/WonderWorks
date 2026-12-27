// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {createMixer} from './acoustics';
import {compose,type Ear} from './sound';
import {carol,chimes,ring} from './noel';

async function sample(context:AudioContext,file:string,signal:AbortSignal){
  const src=document.getElementById('audio-'+file)?.textContent||import.meta.env.BASE_URL+'audio/'+file;
  const response=await fetch(src,{signal});
  if(!response.ok)throw Error('Audio '+file+' HTTP '+response.status);
  return context.decodeAudioData(await response.arrayBuffer());
}

// The one AudioContext remains suspended across a pause, a modal or a hidden
// tab. Toggling just the score leaves snow, wildlife and bells audible.
export function listening(master:HTMLButtonElement,music:HTMLButtonElement,
  read:()=>Ear,message:(s:string)=>void,signal:AbortSignal){
  let enabled=false,scoreOn=true,active=false,sleep=0,sequence=0;
  let bus:ReturnType<typeof start>|undefined;
  function start(){
    const context=new AudioContext(),out=context.createGain(),limiter=context.createDynamicsCompressor();
    limiter.threshold.value=-9;limiter.knee.value=6;limiter.ratio.value=14;
    limiter.attack.value=.003;limiter.release.value=.2;
    out.gain.value=0;out.connect(limiter).connect(context.destination);
    const desk=createMixer(context,out,2.36),play=compose(desk.mixer),cue=chimes();
    desk.layers(1,.25);
    let before:Ear|undefined,last=0,score:ReturnType<typeof carol>|undefined,bells:AudioBuffer|undefined;
    sample(context,'first-star.mp3',signal).then(buffer=>{
      if(!signal.aborted)score=carol(context,out,buffer,scoreOn);
    }).catch(()=>{
      if(signal.aborted)return;
      music.disabled=true;music.setAttribute('aria-pressed','false');
      message('연주곡을 열 수 없어 숲의 소리만 들려드립니다.');
    });
    sample(context,'sleigh.mp3',signal).then(buffer=>{
      if(signal.aborted)return;
      bells=buffer;
      ring(context,out,desk.echo,buffer,{offset:.043,rate:.92,length:1.5,gain:.37,pan:.15});
    }).catch(()=>{if(!signal.aborted)message('썰매 방울 소리를 열 수 없습니다.')});
    function tick(){
      if(context.state!=='running')return;
      const now=context.currentTime;
      // Filter and ambience automation does not need 120 updates a second.
      if(before&&now-last<1/64)return;
      const state=read(),prev=before??state;
      play(state,prev,before?Math.min(.1,now-last):0);
      const bell=cue(state,prev,now);
      if(bell&&bells)ring(context,out,desk.echo,bells,bell);
      before=state;last=now;
    }
    return {context,out,tick,clear:()=>{before=undefined},select:()=>score?.(scoreOn)};
  }
  function reflect(){
    master.setAttribute('aria-pressed',String(enabled));
    music.hidden=!enabled;
    music.setAttribute('aria-pressed',String(scoreOn&&!music.disabled));
    music.title=(scoreOn?'연주곡 끄기':'연주곡 켜기')+' (N)';
    master.title=(enabled?'전체 소리 끄기':'음악과 숲의 소리 켜기')+' (M)';
  }
  function failure(){
    enabled=false;reflect();
    message('이 브라우저에서 소리를 시작할 수 없습니다.');
  }
  function apply(){
    const id=++sequence;
    clearTimeout(sleep);
    if(!bus)return;
    const {context,out}=bus;
    bus.clear();
    if(enabled&&active){
      context.resume().then(()=>{
        if(id!==sequence||signal.aborted)return;
        out.gain.setTargetAtTime(.81,context.currentTime,.088);
      }).catch(()=>{if(id===sequence&&!signal.aborted)failure()});
    }else{
      out.gain.setTargetAtTime(0,context.currentTime,.032);
      sleep=window.setTimeout(()=>{
        if(id===sequence&&!signal.aborted)context.suspend().catch(failure);
      },206);
    }
  }
  master.addEventListener('click',()=>{
    try{
      if(!bus)bus=start();
      enabled=!enabled;reflect();apply();
    }catch{failure()}
  },{signal});
  music.addEventListener('click',()=>{
    if(!enabled){
      // N can reopen the existing, suspended bus. Restore its gain too,
      // even if the score was muted separately before the master switch.
      scoreOn=true;bus?.select();master.click();return;
    }
    scoreOn=!scoreOn;bus?.select();reflect();
    message(scoreOn?'첫별의 캐럴 · 음악 켜짐':'음악 꺼짐 · 숲의 소리만');
  },{signal});
  signal.addEventListener('abort',()=>{
    clearTimeout(sleep);sequence++;
    if(bus&&bus.context.state!=='closed')void bus.context.close();
  },{once:true});
  reflect();
  return (running:boolean)=>{
    if(running!==active){active=running;apply()}
    if(active&&enabled)bus?.tick();
  };
}
