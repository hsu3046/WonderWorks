// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Film a page one frame at a time. The clock of the page belongs to the recorder:
// it stands still while a picture is taken, then moves on by exactly one frame.
// So the film is even however slowly the work draws, and the work needs no changes.

/** Runs in the page, before its own code. Everything that tells time there asks this clock. */
function installClock(){
 if(window.__film)return;
 const real={
   now:performance.now.bind(performance),raf:requestAnimationFrame.bind(window),caf:cancelAnimationFrame.bind(window),
   set:setTimeout.bind(window),clear:clearTimeout.bind(window),Date,
 };
 const epoch=real.Date.now()-real.now();
 let held=false,at=0,count=0,depth=0;
 const now=()=>held?at:real.now();
 performance.now=now;
 window.Date=new Proxy(real.Date,{
   construct:(D,args,as)=>Reflect.construct(D,args.length?args:[epoch+now()],as),
   apply:D=>new D(epoch+now()).toString(),
   get:(D,key)=>key==='now'?()=>Math.floor(epoch+now()):Reflect.get(D,key),
 });
 // Works measure drags and flicks with the time of the event.
 const stamps=new WeakMap();
 Object.defineProperty(Event.prototype,'timeStamp',{configurable:true,get(){
   if(!stamps.has(this))stamps.set(this,now());
   return stamps.get(this);
 }});

 // Some films follow their music. The sound itself is not recorded, only its clock matters.
 const contexts=new Map(),heard=Object.getOwnPropertyDescriptor(BaseAudioContext.prototype,'currentTime').get;
 Object.defineProperty(BaseAudioContext.prototype,'currentTime',{configurable:true,get(){
   if(!contexts.has(this))contexts.set(this,heard.call(this)-(held?at:0)/1000);
   return held?contexts.get(this)+at/1000:heard.call(this);
 }});

 // Others follow an audio file. A video file is left alone: its pictures cannot be held.
 const tracks=new Map(),played=Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype,'currentTime');
 const film=element=>element instanceof HTMLVideoElement;
 function place(track){
   const {from,since}=tracks.get(track);
   const time=track.paused?from:from+(at-since)/1000*track.playbackRate,end=track.duration;
   return !(end>0)?time:track.loop?time%end:Math.min(time,end);
 }
 const anchor=(track,from)=>tracks.set(track,{from,since:at});
 Object.defineProperty(HTMLMediaElement.prototype,'currentTime',{configurable:true,
   get(){
     if(film(this))return played.get.call(this);
     if(!tracks.has(this))anchor(this,played.get.call(this));
     return held?place(this):played.get.call(this);
   },
   set(time){played.set.call(this,time);if(!film(this))anchor(this,Number(time))},
 });
 for(const name of ['play','pause']){
   const native=HTMLMediaElement.prototype[name];
   HTMLMediaElement.prototype[name]=function(){
     if(held&&!film(this))anchor(this,this.currentTime);
     return native.call(this);
   };
 }

 // Timers wait in a list of their own. Until the clock is held, the browser rings them.
 const timers=new Map();
 function ring(id){
   const timer=timers.get(id);if(!timer)return;
   if(timer.every===undefined)timers.delete(id);
   else{timer.due=Math.max(timer.due+timer.every,held?0:now());if(!held)arm(id,timer)}
   depth++;
   try{timer.fn.apply(window,timer.args)}catch(error){reportError(error)}
   depth--;
 }
 function arm(id,timer){timer.native=real.set(()=>ring(id),Math.max(0,timer.due-now()))}
 function add(fn,delay,args,repeat){
   if(typeof fn!=='function')throw TypeError('The film clock takes functions only');
   // Browsers also hold back timers that keep starting each other.
   delay=Math.max(depth||repeat?4:1,Number(delay)||0);
   const id=++count,timer={fn,args,due:now()+delay,every:repeat?delay:undefined};
   timers.set(id,timer);if(!held)arm(id,timer);
   return id;
 }
 function drop(id){const timer=timers.get(id);if(timer){real.clear(timer.native);timers.delete(id)}}
 window.setTimeout=(fn,delay,...args)=>add(fn,delay,args,false);
 window.setInterval=(fn,delay,...args)=>add(fn,delay,args,true);
 window.clearTimeout=window.clearInterval=drop;

 let frames=new Map(),batch=new Map();
 window.requestAnimationFrame=fn=>{
   const id=++count,frame={fn};frames.set(id,frame);
   if(!held)frame.native=real.raf(time=>{if(frames.delete(id))fn(time)});
   return id;
 };
 // One callback may cancel another that is due in the same frame.
 window.cancelAnimationFrame=id=>{const frame=frames.get(id);if(frame){real.caf(frame.native);frames.delete(id)}batch.delete(id)};

 // Let promises and messages that are already on their way arrive.
 const {port1,port2}=new MessageChannel(),turns=[];
 port1.onmessage=()=>turns.shift()?.();
 const turn=()=>new Promise(done=>{turns.push(done);port2.postMessage(0)});

 // Transitions and animations from style sheets run on the browser's clock, so stop and move them by hand.
 const styles=new Map();
 function move(ms){
   for(const motion of document.getAnimations()){
     if(!styles.has(motion)){
       if(motion.playState!=='running'||motion.timeline!==document.timeline)continue;
       // One that began since the last picture begins now.
       const from=ms===0?Number(motion.currentTime)||0:0;
       motion.pause();motion.currentTime=from;styles.set(motion,from);
       continue;
     }
     const time=styles.get(motion)+ms*motion.playbackRate,end=motion.effect?.getComputedTiming().endTime??Infinity;
     styles.set(motion,time);
     if(time<end)motion.currentTime=time;
     else{styles.delete(motion);motion.finish()}
   }
 }

 window.__film={
   /** Stop the clock. What was waiting stays in line. */
   hold(){
     at=real.now();held=true;
     for(const timer of timers.values())real.clear(timer.native);
     for(const frame of frames.values())real.caf(frame.native);
     for(const context of contexts.keys())contexts.set(context,heard.call(context)-at/1000);
     for(const track of tracks.keys())anchor(track,played.get.call(track));
     move(0);
     return [...document.querySelectorAll('video')].some(video=>!video.paused&&!video.ended);
   },
   /** Move on by ms: timers in their order, then one animation frame. */
   async step(ms){
     if(!held)this.hold(); // a frame that was loaded late
     const until=at+ms;
     for(;;){
       let id,due=until;
       for(const [key,timer] of timers)if(timer.due<=due&&(id===undefined||timer.due<due)){id=key;due=timer.due}
       if(id===undefined)break;
       at=Math.max(at,due);ring(id);await turn();
     }
     at=until;move(ms);
     batch=frames;frames=new Map();
     for(const {fn} of batch.values())try{fn(at)}catch(error){reportError(error)}
     await turn();
   },
 };
}

/**
 * The clock of a film. Before hold() it is the ordinary one, so a page can load and warm up.
 * After it, wait() and now() count film time, and step() moves the plan and the page on together.
 */
export async function filmClock(page){
 await page.evaluateOnNewDocument(installClock);
 let held=false,at=0,busy=0;
 const waiting=[];
 // Count what the plan has asked of the page and not yet got back.
 const client=page._client(),send=client.send;
 client.send=function(...args){busy++;return send.apply(this,args).finally(()=>{busy--})};
 const turn=()=>new Promise(done=>setImmediate(done));
 /** The plan has gone as far as it can without more time. */
 async function quiet(){for(let calm=0;calm<4;calm=busy?0:calm+1)await turn()}
 const everywhere=(fn,...args)=>Promise.all(page.frames().map(frame=>frame.evaluate(fn,...args)));
 return {
   now:()=>held?at:performance.now(),
   wait:ms=>new Promise(done=>{
     if(!held)setTimeout(done,ms);
     else if(ms>0)waiting.push({due:at+ms,done});
     else done();
   }),
   async hold(){
     const playing=await everywhere(()=>window.__film?.hold());
     held=true;at=0;
     return playing.some(Boolean);
   },
   quiet,
   async step(ms){
     const until=at+ms;
     for(;;){
       waiting.sort((a,b)=>a.due-b.due);
       if(!waiting.length||waiting[0].due>until)break;
       const next=waiting.shift();at=Math.max(at,next.due);next.done();await quiet();
     }
     at=until;
     await everywhere(ms=>window.__film?.step(ms),ms);
   },
 };
}
