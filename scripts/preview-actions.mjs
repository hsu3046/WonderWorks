// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Local-only shot list. These callbacks are never loaded on a public page.
// wait and now are the clock of the film, which may run slower than the real one.
export async function direct(id,page,wait,now){
 const click=(s,i=0)=>page.evaluate((s,i)=>{
   const b=document.querySelectorAll(s)[i];if(!b)throw Error('Missing '+s);b.click();
 },s,i);
 const press=k=>page.keyboard.press(k);
 const input=(s,x)=>page.evaluate((s,x)=>{
   const el=document.querySelector(s);el.value=String(x);el.dispatchEvent(new Event('input',{bubbles:true}));
 },s,x);
 const drag=async(x,y,dx,dy,duration=1800,down=true)=>{
   const m=page.mouse;
   await m.move(x,y);if(down)await m.down();
   const t=now();
   for(;;){
     const f=Math.min(1,(now()-t)/duration), a=(1-Math.cos(Math.PI*f))/2;
     await m.move(x+dx*a,y+dy*a);
     if(f===1)break;
     await wait(18);
   }
   if(down)await m.up();
 };
 const hide=selector=>page.addStyleTag({content:selector+'{visibility:hidden!important}'});
 await wait(850);
 const shots=[];
 const at=(s,fn,...args)=>shots.push([s,()=>fn(...args)]);
 const select=(s,css,i)=>at(s,click,css,i);
 const move=(s,...args)=>at(s,drag,...args);
 const tilt=s=>{move(s,245,300,365,150,1800);move(s+2,610,450,-365,-170,2200)};
 const type=(s,css,text)=>at(s,async()=>{for(let n=1;n<=text.length;n++){await input(css,text.slice(0,n));await wait(72)}});
 const ready=()=>page.waitForFunction(()=>document.getElementById('loading')?.hidden,{timeout:90000});
 // Works with the shared player stand still until its START button is pressed.
 const start=async()=>{
   await page.waitForFunction(()=>document.querySelector('#ww-player')?.shadowRoot.querySelector('.start'),{timeout:60000});
   await page.evaluate(()=>document.querySelector('#ww-player').shadowRoot.querySelector('.start').click());
 };
 function hold(s,key,length){
   at(s,()=>page.keyboard.down(key));at(s+length,()=>page.keyboard.up(key));
 }
 if(page.url().includes('/experiments/november/'))await page.evaluate(()=>document.body.dataset.capture='true');
 if(['cassette','prism','foil','bloom','chroma'].includes(id)){
   await page.addStyleTag({content:`
    #stage{position:fixed!important;inset:0!important;z-index:200!important;width:100vw!important;height:100vh!important;max-width:none!important;max-height:none!important;aspect-ratio:auto!important}
    body :is(header,aside,.deck,.intro,.world-heading,.stage-top,.stage-bottom,.caption,.hint,.stage-tools,.gesture,.gestures,.world-footer,.card-nav,.stage-controls,.scene-info,.stage-footer){visibility:hidden!important}
    #stage :not(canvas){visibility:hidden!important}
   `});
   await wait(420);
 }
 switch(id){
 case 'dinosaur-museum':
   // Continuous tour for a new take. The current film cuts between exhibits.
   await page.waitForFunction(()=>document.body.dataset.ready && !document.getElementById('ww-loading'),{timeout:120000});
   await hide('body>header,body>footer,#hover,#stick');
   hold(.2,'w',1.8);move(2.2,480,370,210,84,2400);at(4.8,press,'n');
   move(6,620,435,-420,-100,4300);hold(11,'w',2.6);move(14,360,380,190,45,1800);
   at(16,press,'p');move(20,470,315,290,90,4000);hold(24,'w',2.5);move(26.6,740,408,-310,-35,3000);
   break;
 case 'jiwon-cafe': {
   await page.waitForFunction(()=>window.jiwon?.state.drawCount>0&&!document.getElementById('ww-loading'));
   await hide('#text');
   // Sample the baked speech clock directly. A real audio source would finish
   // before the recorder had drawn the last frame. Leave time for a glance.
   at(0,()=>page.evaluate(()=>{
     const start=performance.now();
     function frame(now){
       const t=(now-start)/1000;
       const listening=t<5.55;
       if(!listening)window.jiwon.seek(Math.max(.001,t-5.55));
       const face=document.getElementById('face');
       if(t>.5&&t<2.5){
         const u=Math.sin(Math.PI*(t-.5)/2);
         face.dispatchEvent(new PointerEvent('pointermove',{pointerType:'mouse',clientX:600+310*u,clientY:390-81*u}));
       }
       face.dispatchEvent(new Event('ww-redraw'));
       if(t<30)requestAnimationFrame(frame);
     }
     frame(start);
   }));
   break;
 }
 case 'heel-walk': {
   // One round lasts 33 seconds. The film begins once she is lit backstage and ends as she leaves through the gate.
   await page.waitForFunction(()=>document.querySelector('#note').hidden,{timeout:90000});
   // The camera makes room for the desk, so take the desk out of the page as well.
   await page.addStyleTag({content:'.desk{display:none!important}'});
   const from=.9;
   select(0,'#angle input[value=show]');
   // A key would start the music, and the walk leans towards the beat it hears. The film keeps its own time, so press the button from the page.
   at(.02,async()=>{await input('#time',from);await click('#play')});
   // She shows all twelve outfits in one round and changes where the camera cuts, each time in the very frame that begins the new picture.
   for(const [beat,look] of [[14,3],[18,10],[22,7],[26,11],[36,4],[40.5,12],[46,8],[50,6],[53,9],[61,5],[65,2]]){
     const frame=Math.ceil((beat*60/126-from)*60+1-1e-6);
     at((frame+.5)/60,()=>page.evaluate(async look=>{
       document.querySelector(`#outfit input[value="${look}"]`).click();
       // The cloth is worked out in real time, whatever the clock of the film says.
       await new Promise(done=>{AbortSignal.timeout(2500).onabort=done});
     },look));
   }
   break;
 }
 case 'paragliding': {
   await ready();
   await click('#go');
   await press('h');
   at(6,press,'1');
   hold(8,'ArrowRight',1.1);
   at(13,press,'3');
   hold(15,'ArrowLeft',1.5);
   at(20,press,'l');
   at(22,press,'l');
   break;
 }
 case 'karst':
   // The published seven-shot film is captured by projects/karst/scripts/record.py.
   await page.waitForFunction(()=>document.body.dataset.wwMode==='live',{timeout:90000});
   await hide('#hud');
   at(0,press,'t');
   at(6,press,'l');
   move(7,520,340,260,-80,2800,false);
   at(13,press,'l');
   break;
 case 'labyrinth': {
   await page.waitForFunction(()=>window.test && !document.getElementById('ww-loading'),{timeout:90000});
   await hide('#hud,#hud *');
   await page.addScriptTag({path:import.meta.dirname+'/../projects/labyrinth/tools/tour.js'});
   at(0,()=>page.evaluate(()=>{
     const start=performance.now();
     function draw(){
       const frame=Math.min(1799,Math.round((performance.now()-start)*.06));
       window.exposeFrame(frame,true,false);
       if(frame<1799)requestAnimationFrame(draw);
     }
     draw();
   }));
   break;
 }
 case 'small-hours': {
   await ready();
   await hide('#loading,#title,#stars,#tools,#message,#wind,#end');
   // Three rooms are longer than a film. The page runs on without pictures, and the film cuts to where it is then.
   const later=seconds=>page.evaluate(async n=>{while(n-->0)await window.__film.step(1000/60)},Math.round(seconds*60));
   const enter=name=>page.evaluate(async name=>{
     const main=document.querySelector('main');
     document.querySelector(`[data-room=${name}]`).click();
     // Files and shaders keep real time, whatever the clock of the film says.
     for(let n=0;n<2400&&main.dataset.state!=='wind';n++){
       await window.__film.step(1000/60);
       await new Promise(done=>{AbortSignal.timeout(16).onabort=done});
     }
     if(main.dataset.state!=='wind')throw Error('No way into the '+name);
   },name);
   // Any key lets the spring go at once, and C lets the car drive itself.
   const arrive=(s,name,seconds)=>at(s,async()=>{await enter(name);await press('c');await later(.6);await press('c');await later(seconds)});
   const off=()=>page.evaluate(()=>document.querySelector('main').dataset.state==='drive');
   select(0,'#start');at(3,async()=>{while(!await off())await wait(20);await press('c')});
   at(6.4,later,10.1);
   arrive(10.8,'living',1.2);at(14.6,later,34.9);
   arrive(19,'bath',1);at(23.2,later,16.1);at(26.2,later,20);
   break;
 }
 case 'kuroshio': {
   await page.waitForSelector('#scene canvas');
   await hide('#hud,#notice');
   at(6,press,'1');
   at(13,press,'4');
   at(21,press,'3');
   at(27,press,'2');
   break;
 }
 case 'good-dog': {
   await page.waitForFunction(()=>document.getElementById('load').hidden,{timeout:90000});
   await hide('#ui,#ui *,body>[role=status]');
   // The wheel moves the camera by a share of its distance, so equal steps look even.
   const zoom=(s,amount,length)=>at(s,async()=>{
     const t=now();
     for(let sent=0;sent<1;){
       const f=Math.min(1,(now()-t)/length),share=f*f*(3-2*f);
       await page.mouse.wheel({deltaY:amount*(share-sent)});
       sent=share;
       await wait(18);
     }
   });
   // It runs into the pond and puts up the sparrows, swims across the picture and comes back towards the camera.
   zoom(0,-150,2200);
   at(.05,press,'Shift');hold(.1,'w',2.9);
   move(2.8,500,420,110,-35,3400);hold(3,'d',3.2);
   hold(6.3,'s',3.8);move(6.4,600,400,-60,10,2600);
   zoom(8.7,-230,2000);
   // On land it shakes the water off, runs through the grass and lies down with the sun behind it.
   zoom(13.4,240,1500);
   hold(14.2,'s',3.2);hold(14.2,'d',2.5);move(14.3,560,400,50,-10,3400);
   at(17.5,press,'Shift');
   zoom(17.7,-380,2600);
   at(18.6,press,'Space');
   move(19.4,680,400,-210,20,4600);
   move(24.4,470,420,180,-25,4800);zoom(25,200,4000);
   break;
 }
 case 'chameleon': {
   await ready();
   await hide('#hud,#hud *');
   // Keep the head and moth together in frame during both strikes.
   at(1.3,press,'h');
   move(4,540,370,76,-21,2300);
   at(7,()=>page.mouse.click(583,316));
   select(10.3,'[data-biome="autumn"]');
   move(13,530,305,-86,23,2200);
   at(16,press,'h');
   select(19.1,'[data-biome="conservatory"]');
   move(21.5,590,363,63,18,2000);
   select(24.1,'[data-biome="rainforest"]');
   at(27,press,'r');
   break;
 }
 case 'handcraft': {
   await page.waitForSelector('body[data-ready=true]');
   await page.addStyleTag({content:`
     header,#library,.transport,#viewport > :not(canvas),#viewport::after {display:none!important}
     #viewport{position:fixed!important;inset:0!important;width:100vw!important;height:100vh!important}
   `});
   await wait(350);
   // A non-looping take can stop on its last frame before the next cut.
   const take=key=>page.evaluate(key=>{
     document.querySelector('[data-key="'+key+'"]').click();
     const time=document.querySelector('#time');
     time.value='0';
     time.dispatchEvent(new Event('input',{bubbles:true}));
     document.querySelector('#play').click();
   },key);
   await take('Toss');
   for(const [time,key] of [[2.48,'Stylus'],[6.29,'Case'],[10.15,'Line'],[13.36,'CarryBar'],
     [17.76,'Loop'],[21.12,'Dial'],[24.78,'Catch'],[27.98,'Toss']])at(time,take,key);
   break;
 }
 case 'parallax':
   await ready();
   at(0.5,press,'k');
   move(10,570,380,80,20,2600);
   at(18,press,'Home');
   at(23,press,'h');
   select(24,'nav button',6);
   break;
 case 'bukchon-alley': {
   await page.waitForFunction(()=>document.body.dataset.ready!==undefined,{timeout:90000,polling:200});
   await hide('#bar,#ww-sound,#ww-signature,#ww-signature *');
   // The clock runs on a curve of its own while the camera is busy elsewhere.
   const clock=(s,from,to,length)=>at(s,async()=>{
     const t=now();
     for(;;){
       const f=Math.min(1,(now()-t)/length/1000);
       await input('#time',Math.round(from+(to-from)*f*f*(3-2*f)));
       if(f===1)break;
       await wait(60);
     }
   });
   // Walks last half as long as they did before the pace doubled, so the framing stays the same.
   hold(.3,'w',2.3);move(1,560,400,60,8,3200);
   at(5.4,press,'2');move(5.9,600,330,-70,90,2900);
   at(9.2,press,'8');move(9.7,560,420,70,-30,2700);
   at(12.8,press,'5');move(13.3,600,340,40,70,2500);
   at(16.2,press,'4');clock(16.9,317,408,4.6);
   // The streets beyond the lane have no key of their own.
   const look=id=>page.evaluate(id=>document.querySelector(`[data-view="${id}"]`).click(),id);
   at(22,look,'hill');hold(22.4,'w',1.6);
   at(25.9,look,'street');hold(26.3,'w',1.9);
   break;
 }
 case 'quarks-to-cosmos': {
   await page.waitForFunction(()=>window.zoomView?.ready()&&document.getElementById('load').classList.contains('gone'),{timeout:90000,polling:200});
   await hide('#tools,#tip,#ww-signature,#ww-signature *');
   await page.addStyleTag({content:'body[data-ww-work] #scale{top:24px}'});
   const go=(s,L,T)=>at(s,(L,T)=>page.evaluate((L,T)=>window.zoomView.fly(L,T),L,T),L,T);
   // Down to the quark, one jump back out to Earth, then on to the oldest light.
   move(.1,520,400,70,10,1100);
   // The times are where each jump starts. 0 keeps the work's own travel time.
   go(1.3,3.05,0);go(5,1,0);go(7.9,-1.85,0);go(10.9,-7.12,0);go(14.3,-14.72,0);
   go(17.6,7.28,5);at(20.5,()=>page.evaluate(()=>window.zoomView.setWay(-1)));go(20.9,11.85,0);go(23.7,21.15,0);go(26.8,27.05,0);
   move(28.7,560,400,90,8,1300);
   break;
 }
 case 'soft-serve': {
   await page.waitForSelector('#stage[data-ready]',{timeout:60000});
   await hide('#bar,#tip,#tray,#ww-signature,#ww-signature *,#ww-sound');
   // Without its controls the poster fills the whole frame.
   await page.addStyleTag({content:'#card{display:none!important}'});
   // Let the poster's shaders compile before the film starts.
   await wait(2600);
   const m=page.mouse;
   // Follow a path given as a function of progress, holding the button down.
   const path=(from,length,point)=>async()=>{
     await m.move(...from);await m.down();
     const t=now();
     for(let f=0;f<1;){f=Math.min(1,(now()-t)/length);await m.move(...point(f));await wait(16)}
     await m.up();
   };
   const ease=f=>(1-Math.cos(Math.PI*Math.min(1,Math.max(0,f))))/2,mix=(a,b,f)=>a+(b-a)*f;
   // Carry something from its shelf, shake it over the cone and let it go home.
   const shake=(from,over,length,swing,beats)=>path(from,length,f=>{
     const k=ease(f*length/700),w=Math.sin(Math.max(0,f*length-700)/1000*beats*Math.PI*2);
     return [mix(from[0],over[0]+w*swing,k),mix(from[1],over[1]+Math.abs(w)*6,k)];
   });
   const click=(s,x,y)=>at(s,()=>m.click(x,y));
   // Long drags run alongside the camera moves instead of holding them up.
   const pending=[],during=(s,fn)=>at(s,()=>{pending.push(fn())});
   at(29.9,()=>Promise.all(pending));
   // Zoom in small steps, so the wheel reads as one camera move.
   const glide=(s,factor)=>{for(let n=0;n<14;n++)at(s+n*.055,()=>m.wheel({deltaY:-Math.log(factor)/.0014/14}))};
   click(.15,254,305);click(.5,378,446);click(.8,378,446);click(.8,253,164);
   // Pull harder for the wide laps, then ease off toward the tip.
   during(1.2,path([600,130],4900,f=>[600,130+70*Math.sin(Math.PI*Math.min(1,f*1.15))-60*ease((f-.55)/.45)]));
   // Step back to the shelves for each ingredient. Both moves must end before the next jar is picked up.
   glide(1.9,1.45);glide(8.2,1/1.45);
   during(10.1,shake([813,225],[600,190],2500,46,2.4));glide(10.9,1.3);glide(12.6,1/1.3);
   during(14.4,shake([75,599],[600,180],2900,44,.8));glide(15.2,1.3);glide(17.3,1/1.3);
   move(18,600,330,280,0,1200);
   at(19.4,press,'Enter');
   move(21.1,610,330,260,40,1500);
   click(22.9,640,300);
   at(23.7,()=>page.evaluate(()=>document.querySelectorAll('#themes button')[1].click()));
   move(23.9,610,330,-180,-30,1100);
   at(25.2,()=>page.evaluate(()=>document.querySelectorAll('#themes button')[4].click()));
   move(25.5,610,330,380,6,4300);
   for(let n=1;n<=20;n++)at(26+n*.1,input,'#melt',n*3);
   break;
 }
 case 'aquarium': {
   await page.waitForSelector('#tank-controls:not([hidden])',{timeout:60000});
   await hide('#tank-controls,#status');
   // The stock loads concurrently. Select by the displayed name, not a fixed index.
   const follow=name=>page.evaluate(name=>{
     document.querySelector('#tabs button:last-child').click();
     for(let i=0;i<82;i++){
       if(document.querySelector('#species').textContent===name)return;
       document.querySelector('#next').click();
     }
     throw Error('Missing Aquarium subject: '+name);
   },name);
   const light=async index=>{
     await click('#back');
     await click('#tabs button',4);
     await click('.swatch',index);
     await click('#panel .close');
   };
   await wait(1000);
   at(3,follow,'Ocellaris clownfish');at(8.5,light,1);
   at(12,follow,'Freshwater angelfish');at(17.5,light,2);
   at(21,follow,'Pale Chub (male, blue-green)');at(26,light,0);
   break;
 }
 case 'afterglow':
   await page.waitForSelector('#start',{visible:true,timeout:60000});
   await press('c');await hide('header,nav,#dash,#hint,#ww-tools,#ww-signature');break;
 case 'koenji':
   await page.waitForSelector('#scene');await page.mouse.click(600,400);await hide('#chrome');break;
 case 'watershed':
   await page.waitForFunction(()=>document.querySelector('#status').hidden);
   await start();await hide('nav,#music');break;
 case 'canopy':
   await page.waitForFunction(()=>!document.querySelector('#opening'));
   await start();await hide('#sound');break;
 case 'christmas': case 'kyoto':
   await ready();await start();await hide('.ui,#tools,#toast,#transport,#language');break;
 case 'gyeongbokgung': {
   await page.waitForSelector('#stage[data-renderer="webgl"]',{timeout:60000});
   await hide('#ww-player,#ww-signature,#ww-sound,body>[role=status]');
   // Draw as many pixels as on a Retina display. The lattices flicker less when they are made smaller.
   await page.evaluate(()=>{Object.defineProperty(window,'devicePixelRatio',{value:2});dispatchEvent(new Event('resize'))});
   await start();
   const tell=name=>page.evaluate(name=>document.querySelector('#film').dispatchEvent(new Event(name)),name);
   const tour=seconds=>page.evaluate(seconds=>new Promise(done=>{
     const film=document.querySelector('#film');
     film.dispatchEvent(new Event('ww-return'));
     film.addEventListener('seeked',done,{once:true});
     film.currentTime=seconds;
   }),seconds);
   await tour(6);await wait(100);await tell('ww-walk');await wait(2400);
   // The page runs on without pictures between two shots, and the film cuts to where it is then.
   const later=seconds=>page.evaluate(async n=>{while(n-->0)await window.__film.step(1000/60)},Math.round(seconds*60));
   const go=async(seconds,...keys)=>{for(const k of keys)await page.keyboard.down(k);await later(seconds);for(const k of keys)await page.keyboard.up(k);await later(.5)};
   const point=async(x,y,dx,dy,length)=>drag(x,y,dx,dy,length,false);
   // Through the gate.
   hold(0,'w',5.6);
   // Up the royal steps.
   at(5.6,async()=>{await press('Shift');await go(5.1,'w');await press('Shift');await page.keyboard.down('w')});
   move(6.4,600,400,0,-95,1900);move(9,600,400,0,150,2200);
   at(11.4,()=>page.keyboard.up('w'));
   // From the middle of the court to the sky, then down to the door of the throne hall and in.
   at(11.5,async()=>{await press('Shift');await drag(600,400,0,-55,300);await go(5,'s');await press('Shift')});
   at(11.7,tell,'ww-bird');
   at(14.7,point,600,520,0,-235,1000);
   at(16,()=>page.mouse.click(600,285));
   at(18.7,press,'Shift');hold(18.75,'w',2.7);move(19,600,400,0,22,2600);
   // The tour goes on at the pond in the evening.
   at(22.3,async()=>{await tour(50.3);await later(.1)});
   break;
 }
 case 'abduction': case 'last-train':
   await input('#controls input',id==='abduction'?41:21);
   await start();await wait(120);break;
 case 'whiteout':
   await click('#controls button');
   for(let i=0;i<30;i++){
     at(i+.05,()=>page.evaluate(()=>{
       if(document.querySelector('#readout').textContent.includes('Caught'))document.querySelector('#controls button').click();
     }));
     if(i%3===1)hold(i+.2,i%2?'ArrowLeft':'ArrowRight',.61);
     if(i%5===0)hold(i+.14,'Space',.9);
   }break;
 case 'commerce-globe':
   await page.waitForFunction(()=>document.body.dataset.state==='ready'&&!document.querySelector('#ww-loading'));
   await click('#sk-launch .sk-free');
   await hide('#chrome,#chrome *,#ww-sound,#ww-signature,#ww-signature *');
   // Use the actual position to start just before Sky Ring, independent of shader warmup.
   await page.keyboard.down('w');
   await page.waitForFunction(()=>{
     const pin=document.querySelector('#rider-pin');
     return pin&&pin.transform.baseVal.getItem(0).matrix.e>=14.3;
   },{timeout:12000});
   at(.66,press,'j');           // Kickflip through the hoop.
   hold(3.9,'a',.24);           // Take the outside strip of the split kicker.
   hold(4.76,'i',.48);          // Grab, release and nosegrind along the bend.
   at(8.35,press,'l');          // Heelflip on the gap into Tide Run.
   break;
 case 'cocoon':
   await click('#controls button',1);
   await page.mouse.move(600,410);
   for(const t of [3,8,19,25])at(t,()=>page.mouse.wheel({deltaY:t===3||t===19?-600:600}));
   at(10,()=>page.mouse.click(600,410));move(13,540,420,234,90,3000);break;
 case 'cd-collection':
   for(const [i,k] of [0,1,2,3].entries()){
     const t=i*7.5;select(t,'#controls button',k);
     at(t+.3,press,'ArrowRight');at(t+.7,press,'ArrowRight');at(t+1.6,press,'Enter');
     select(t+2.6,'#controls button',5);move(t+3.4,590,395,210,70,1750);
     select(t+5.6,'#controls button',7);select(t+6.7,'#controls button',4);
   }break;
 case 'pendulum': {
   const frame=await (await page.waitForSelector('iframe')).contentFrame();
   await frame.waitForFunction(()=>window.cathedral&&document.querySelector('#status').hidden,{timeout:100000});
   await frame.addStyleTag({content:'header,#controls{visibility:hidden}'});
   break;
 }
 case 'quarantine':
   await hide('#ww-sound,#ww-signature,#ww-signature *');
   await click('#ww-game-start');hold(.2,'w',1.05);
   for(let i=0;i<45;i++){
     at(i*.62+1.05,()=>page.evaluate(()=>{
       const start=document.querySelector('#ww-game-start');if(!start.hidden)start.click();
     }));
     at(i*.62+1.16,press,'Space');
   }
   move(1.3,560,390,-66,18,670);move(6,510,390,98,-20,990);
   hold(8,'a',.5);move(11,616,410,-148,24,1100);hold(15,'s',.9);
   move(19,425,400,156,-12,850);hold(25,'d',.5);break;
 case 'membrane':
   for(let i=0;i<3;i++){
     const t=i*10;move(t+.2,780,415,295,-150,1400);move(t+2.3,435,390,-275,180,1500);
     move(t+4,570,495,75,195,1000);select(t+6,'#controls button',1);select(t+9,'#controls button',2);
   }break;
 case 'tension': {
   await page.waitForSelector('#controls .weather:nth-child(4)');
   await page.waitForFunction(()=>!document.querySelector('#ww-loading'));
   await click('#sound');
   await press('Home');
   // One 15-second camera move. Approach the dew and ease back into the opening view.
   await page.evaluate(()=>{
     const canvas=document.querySelector('#scene');
     const wheel=deltaY=>canvas.dispatchEvent(new WheelEvent('wheel',{deltaY}));
     wheel(165);
     let previous=0;
     window.startSilkShot=()=>{
       const start=performance.now();
       function frame(t){
         const phase=Math.min(1,(t-start)/15000);
         const zoom=-1180*Math.sin(phase*Math.PI)**2;
         wheel(zoom-previous);
         previous=zoom;
         if(phase<1)requestAnimationFrame(frame);
       }
       requestAnimationFrame(frame);
     };
   });
   await wait(160);
   at(0,()=>page.evaluate(()=>window.startSilkShot()));
   move(.65,600,388,96,-54,730);
   select(3,'#controls .weather',1);
   move(4.38,600,380,-130,88,810);
   select(6.7,'#controls .weather',2);
   move(8,600,365,162,72,900);
   select(10.3,'#controls .weather',3);
   move(11.7,600,380,-118,-58,680);
   select(13.85,'#controls .weather',0);
   break;
 }
 case 'shabon':
   await ready();await hide('#menuBtn,#snd,#title,#hint');
   await page.mouse.click(600,400);await wait(8600);
   for(let i=0;i<6;i++)at(.2+i*4.7,()=>page.mouse.click(420+i*64,400-i*12));
   break;
 case 'ocean':
   await ready();await hide('#hud,#settings');await wait(3200);
   for(let i=0;i<4;i++)await press('=');await wait(600);
   for(let i=0;i<3;i++)at(14+i,press,'-');
   for(let i=0;i<3;i++)at(22+i,press,'=');
   for(let i=0;i<5;i++){
     move(i*6,300,490,620,-200,3000,false);at(i*6+3.2,()=>page.mouse.click(610,390));
     move(i*6+3.3,910,300,-600,180,2000,false);
   }break;
 case 'melon':case 'citrus':
   await hide('header,.title,.controls,.readout,#technical');
   for(let i=0;i<3;i++){
     const t=i*10;select(t,'.flavor',i);select(t+.2,'#nudge');
     if(id==='citrus')move(t+1.8,610,410,182,-239,1200);
     if(id==='melon'){
       select(t+1.5,'#knife');move(t+1.8,585,180,35,490,950);select(t+3,'#hand');move(t+3.7,705,415,56,-54,1250);
       move(t+6.5,470,435,-58,-62,1200);select(t+9.8,'#reset');
     }else{
       if(i===1)select(t+4,'#mesh');
       move(t+4.4,475,435,-200,-262,1100);
       if(i===1)select(t+6.7,'#mesh');
       select(t+7,'#nudge');move(t+8,610,380,-40,-165,740);
     }
   }break;
 case 'chroma':
   for(let i=0;i<6;i++){select(5*i,'[data-mode]',[0,2,5,1,4,3][i]);select(5*i+.2,'[data-palette]',[0,3,2,1,4,5][i])}
   break;
 case 'lightning':
   await hide('header,.identity,.instruments,.stage-label,footer,.actions,.gesture,.instructions');
   at(0,input,'#branching',.93);
   for(const t of [.2,2,5,8,10,13,16,18.4,22,24,26,28.5])select(t,'#strike');
   move(2.5,600,400,240,110,2100);move(10.5,660,420,-340,-100,2200);
   move(19,480,400,210,-120,2000);break;
 case 'foliage':
   await click('#hide');
   select(0,'[data-season]',3);at(2,input,'#wind',.9);
   for(let i=0;i<100;i++)at(3+i*.055,input,'#year',.73+i*.002);
   select(9,'[data-season]',0);at(11,input,'#hour',17.5);
   select(15,'[data-tree]',2);select(15.1,'[data-season]',1);at(15.3,input,'#hour',10);
   select(22,'[data-season]',2);select(23,'[data-weather]',2);
   select(27,'[data-weather]',0);select(27.4,'[data-season]',3);break;
 case 'harbor':
   await ready();await hide('header,footer,aside,.hud,#show-ui');
   select(.4,'[data-camera=wildlife]');select(10,'[data-weather=rain]');
   select(11,'[data-camera=pier]');select(16,'[data-weather=moon]');
   select(17,'[data-camera=drift]');select(22,'[data-weather=dawn]');
   select(23,'[data-camera=overview]');break;
 case 'moonlit-river':
   await ready();await hide('#ui,#ww-sound,#ww-signature,#ww-signature *');
   // Stir the calm water, push a boulder into the current, then visit the other views.
   move(.8,190,570,300,-130,2300);move(3.4,500,470,-290,60,2200);
   move(6.3,772,296,-150,50,2600);
   select(10,'[data-view=rapids]');at(12.5,input,'#current',150);
   select(16,'[data-view=bank]');at(17.5,input,'#wind',9);
   select(22,'[data-view=moon]');for(let i=0;i<70;i++)at(24+i*.05,input,'#height',37-i*.32);
   break;
 case 'fog-mountain':
   await ready();await hide('#ui,#ww-sound,#ww-signature,#ww-signature *');
   // Part the fog from the hilltop, meet the sun at its edge, then raise it round the pines.
   move(.9,240,440,430,-60,2500);move(3.7,690,360,-420,60,2600);
   select(7.6,'[data-view=shore]');for(let i=0;i<90;i++)at(9.6+i*.05,input,'#hour',7+i*.012);
   select(15,'[data-view=pines]');for(let i=0;i<60;i++)at(16.6+i*.05,input,'#level',30+i*.12);
   select(22,'[data-view=high]');at(23.5,input,'#wind',9);
   break;
 case 'pond':
   await ready();await wait(4300);await hide('#ui,#notice');
   select(3,'[data-view=waterline]');select(8,'[data-view=dive]');
   select(16,'[data-view=lilies]');select(20,'[data-mood=rain]');
   select(23,'[data-view=garden]');select(26,'[data-mood=dusk]');break;
 case 'skyglider':
   await ready();await hide('#notice,.wings,#ww-sound,#ww-signature,#ww-signature *');
   await click('#ww-game-start');
   hold(9,'a',.7);hold(12,'d',1.2);hold(15,'w',1);hold(17,'a',1);
   at(20,press,'n');hold(23,'d',.6);at(25,press,'l');break;
 case 'crawler':
   await page.addStyleTag({content:'.browser-bar{opacity:.85}'});
   select(.15,'[data-count="3"]');at(.3,input,'#speed',2);
   for(let i=0;i<6;i++)at(i*4+.9,()=>page.mouse.click(240+60*i,560+i*16));
   select(11,'[data-mode]',1);select(18,'#reset');select(21,'[data-count="2"]');
   select(24,'[data-mode]',0);break;
 case 'golden-temple':
   await page.waitForFunction(()=>window.__READY&&document.querySelector('#controls button'),{timeout:180000});
   await hide('#controls');for(const [i,k] of ['1','3','6','8','0'].entries())at(i*6,press,k);break;

 case 'origami':
   await page.waitForSelector('#stage canvas');
   for(let i=0;i<3;i++)await click('#speed');
   await click('#play');
   at(27,click,'#colors button',3);break;
 case 'prism':
   for(const [i,k] of [0,3,1,6,8,5].entries()){
     if(i)select(i*5,'#card-next');
     select(i*5+.2,'.finish',k);tilt(i*5+.4);
   }break;
 case 'foil':
   for(const i of [0,1,2]){
     const s=i*10;select(s,'.template-card',i);select(s+.4,'#foil-options button',i);
     move(s+.6,420,400,125,80,2100);select(s+3,'#reset-view');select(s+3.8,'#toggle-card');
     move(s+5.6,400,380,-85,-30,1800);select(s+8.2,'#toggle-card');select(s+9.3,'#reset-view');
   }break;
 case 'bloom':
   for(const [s,i] of [[0,0],[10,2],[20,3]]){
     select(s,'.template',i);select(s+.1,'.palette',i===3?4:i);
     move(s+.3,380,385,320,-35,2600);select(s+3.1,'#transform');select(s+7.3,'#transform');
   }break;
 case 'cassette':
   select(2,'#play');select(6,'.swatch',2);select(9,'#rewind');
   select(12,'.swatch',3);at(14,input,'#holo',40);select(16,'#play');
   select(18,'.swatch',1);at(21,input,'#holo',97);select(24,'.swatch',0);select(27,'#reset');break;
 case 'dearly':
   select(.15,'.stamp-choice',3);at(.9,pressEnvelope);type(1.5,'#to','June');type(2.2,'#from','April');
   type(3,'textarea','I saved the last warm day of summer for you.');
   select(6.7,'[data-paper=rose]');select(8,'#send');select(12,'#letter-stack button');select(15,'#close-letter');
   select(16,'#write-tab');select(17,'.stamp-choice',4);at(17.7,pressEnvelope);select(18.6,'[data-paper=sage]');
   type(19,'#to','April');type(19.7,'#from','June');type(20.4,'textarea','Meet me by the old oak. Bring the kite.');
   select(24,'#send');select(28,'#letter-stack button');break;
 default:throw Error('No recording plan for '+id);
 }
 // The menu and player of the site belong to no film. They go last, because some works start from them.
 await hide('#ww-tools,#ww-tools *,#ww-open,#ww-signature,#ww-signature *,#ww-sound,#ww-fullscreen,#ww-player');
 async function pressEnvelope(){await page.focus('#envelope');await press('Enter')}
 return async t=>{
   for(const [s,fn] of shots.sort((a,b)=>a[0]-b[0])){
     await wait(Math.max(0,t+s*1000-now()));await fn();
   }
 };
}
