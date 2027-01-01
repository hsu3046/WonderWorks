// SPDX-License-Identifier: GPL-3.0-only
// Local record page only. Schedule the actual visitor's mixer on a sample
// clock. A busy software renderer cannot drop or delay audio callbacks.
window.captureAmbience=async function(take='roll',seconds=30){
  const sampleRate=44100;
  const ctx=new OfflineAudioContext(2,seconds*sampleRate,sampleRate);
  const decoded=[];
  const nativeContext=window.AudioContext;
  const nativeNow=performance.now.bind(performance);
  let clock=0;
  const ready=new Promise((resolve,reject)=>{
    ctx.decodeAudioData=bytes=>{
      const job=BaseAudioContext.prototype.decodeAudioData.call(ctx,bytes);
      decoded.push(job);
      // Cave, direct and reflected falls, plus 18 one-shot recordings.
      if(decoded.length===21)Promise.all(decoded).then(resolve,reject);
      return job;
    };
  });
  // The shared mixer's start and stop methods normally drive a live audio
  // device. Bind just this recording to the offline graph instead.
  window.AudioContext=class {constructor(){return ctx;}};
  Object.defineProperties(ctx,{
    currentTime:{configurable:true,get:()=>clock},
    state:{configurable:true,get:()=> 'running'},
    resume:{configurable:true,value:async()=>{}},
    suspend:{configurable:true,value:async()=>{}},
  });
  let last=0;
  try {
    document.querySelector('#sound').click();
    await ready;
    const start=nativeNow();
    performance.now=()=>start+clock*1000;
    for(let i=0;i<seconds*60;i++){
      clock=i/60;
      window[take](i,60,false);
      last=i;
    }
  }finally{
    window.AudioContext=nativeContext;
    performance.now=nativeNow;
    for(const key of ['currentTime','state','resume','suspend','decodeAudioData'])delete ctx[key];
  }
  const tape=await ctx.startRendering();
  const left=tape.getChannelData(0),right=tape.getChannelData(1);
  const samples=new Int16Array(tape.length*2);
  let top=0;
  for(let i=0;i<tape.length;i++){
    top=Math.max(top,Math.abs(left[i]),Math.abs(right[i]));
    samples[i*2]=Math.round(32767*left[i]);
    samples[i*2+1]=Math.round(32767*right[i]);
  }
  if(!(top>.01 && top<1))throw Error('Bad output '+top);
  const bytes=new Uint8Array(samples.buffer);
  window.readAmbience=(i,n)=>btoa(String.fromCharCode(...bytes.subarray(i,i+n)));
  return {sampleRate,top,bytes:bytes.length,last};
};
