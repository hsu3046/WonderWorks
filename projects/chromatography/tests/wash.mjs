// SPDX-License-Identifier: GPL-3.0-only · © 2026 AIB Inc.
// The dilution test always paints the same place on the same sheet. Do not
// measure spread by counting blue pixels: a diluted mark starts paler.
import assert from 'node:assert/strict';
import {test,base} from './browser.mjs';
await test(async page=>{
  await page.goto(base+'tests/bench.html');
  const data=await page.evaluate(async()=>{
    const {Press,HZ}=await import('/src/engine.ts');
    const {Stroke}=await import('/src/brush.ts');
    const {formula,single}=await import('/src/mix.ts');
    const {papers}=await import('/src/catalog.ts');
    const {opening,bottle,validPage}=await import('/src/pad.ts');
    const el=document.querySelector('#target'),press=new Press(el);
    press.resize(1200,900);await press.prepare();
    const gl=el.getContext('webgl2'),r=press.renderer,ink=formula(single('kon'));
    const read=(target,k,x,y,w,h)=>{
      r.setRenderTarget(target);
      const pixels=new Float32Array(w*h*4);
      gl.readBuffer(gl.COLOR_ATTACHMENT0+k);
      gl.readPixels(x,y,w,h,gl.RGBA,gl.FLOAT,pixels);
      gl.readBuffer(gl.COLOR_ATTACHMENT0);r.setRenderTarget(null);
      if(gl.getError()!==gl.NO_ERROR)throw Error('Cannot sample the film');
      return pixels;
    };
    const volume=()=>read(press.film[press.front],0,200,300,800,300);
    function stain(){
      const field=press.film[press.front];
      const channels=[1,2,3].map(k=>read(field,k,200,300,800,300));
      const dye=new Float32Array(800*300);
      for(const a of channels)for(let i=0;i<dye.length;i++)dye[i]+=a[4*i+3];
      return dye;
    }
    const sum=a=>a.reduce((v,x)=>v+x,0);
    const tick=n=>{for(let i=0;i<n;i++)press.step(5/HZ)};
    function area(water){
      let cells=0;
      for(let i=0;i<water.length;i+=4)if(water[i]>.024)cells++;
      return cells;
    }
    function oscillations(h){
      let count=0,rough=0;
      for(let i=3204;i<h.length-3204;i+=4){
        const a=h[i-4],b=h[i+4],c=h[i-3200],d=h[i+3200];
        if(Math.min(h[i],a,b,c,d)<.25)continue;
        count++;
        if(Math.abs(h[i]-.25*(a+b+c+d))>.085)rough++;
      }
      return rough/Math.max(count,1);
    }
    function compare(paper,dilute){
      press.clear();press.stock(papers[paper]);
      const stroke=new Stroke({tool:'brush',size:42,flow:100,dilute,nib:2},ink,73);
      for(let j=0;j<=24;j++){
        const t=j/24;
        press.deposit({ink,marks:stroke.move({x:330+t*540,y:468-36*Math.sin(t*Math.PI),p:.5,t:j*1000/HZ})});
        if(j<24)tick(1);
      }
      const start=area(volume()),total=sum(stain());
      tick(32);
      const second=volume();
      tick(32);
      const later=volume();
      tick(128);press.dry();
      const dry=stain();
      return {dilute,start,one:area(second),two:area(later),
        rough:Math.max(oscillations(second),oscillations(later)),
        dry:dry.filter(v=>v>.035*(1-dilute/100)).length,error:Math.abs(1-sum(dry)/total)};
    }
    const brush=[0,35,70,90].map(d=>compare(0,d)),copy=[0,90].map(d=>compare(5,d));
    press.clear();press.stock(papers[0]);
    const point={x:600,y:450,p:.5,t:0};
    const dot=(tool,dilute,seed)=>new Stroke({tool,size:44,flow:100,dilute,nib:2},ink,seed).move(point);
    const drop=dot('drop',70,21);
    press.deposit({ink,marks:drop});
    const raw=stain(),initial=sum(raw);
    const moved=()=>stain().reduce((n,v,i)=>n+Math.abs(v-raw[i]),0)/initial;
    tick(1);const first=moved();tick(4);const early=moved();tick(16);const late=moved();
    press.clear();
    function lightness(){
      press.draw();const px=new Uint8Array(24*24*4);
      gl.readPixels(588,438,24,24,gl.RGBA,gl.UNSIGNED_BYTE,px);
      return (sum(px)/576-255)/3;
    }
    function reflectedLight(){
      const sample=(x,y)=>{
        press.light(x,y);press.draw();
        const px=new Uint8Array(120*120*4);
        gl.readPixels(540,390,120,120,gl.RGBA,gl.UNSIGNED_BYTE,px);
        return px;
      };
      // A flat wet sheet catches light on the inside, with no sharp white
      // arc at a particular side when the lamp crosses the page.
      const normal=sample(0,0),slant=sample(.86,-.78),left=sample(-.34,.36),right=sample(.34,-.36);
      press.light(-.34,.36);
      let centre=0,count=0,rim=0;
      for(let i=0;i<120*120;i++){
        const radius=Math.hypot(i%120-59.5,Math.floor(i/120)-59.5),k=4*i+1;
        if(radius<24){centre+=normal[k]-slant[k];count++}
        if(radius>30)rim=Math.max(rim,Math.abs(left[k]-right[k]));
      }
      return {centre:centre/count,rim};
    }
    const bare=lightness();
    press.deposit({ink,marks:dot('water',0,49)});
    tick(32);
    const dark=lightness(),damp=read(press.pores[press.front],0,588,438,24,24)[2],clear=sum(stain());
    const smooth=reflectedLight();
    let steps=32;
    while(steps<480&&area(volume())){tick(8);steps+=8}
    tick(12);
    const trace=lightness();
    press.dry();
    const blotted=lightness(),matte=reflectedLight();
    press.clear();press.stock(papers[5]);
    press.deposit({ink,marks:dot('water',0,49)});tick(32);
    const absorbent=reflectedLight();
    const valid=dab=>validPage({...opening(),commands:[{fill:bottle('kon'),marks:[dab]}]});
    const legacy=drop[0].slice(0,12);
    const formats=[legacy,drop[0],[...legacy,1.01],[...legacy,-.01],[...legacy,0,0]].map(valid);
    await press.finish();press.dispose();
    return {brush,copy,first,early,late,bare,dark,damp,clear,steps,trace,blotted,formats,smooth,matte,absorbent};
  });
  console.log(JSON.stringify(data,(_,v)=>typeof v==='number'?+v.toFixed(5):v));
  for(const samples of [data.brush,data.copy]){
    for(const [i,s] of samples.entries()){
      assert.ok(s.error<.01,'both components stay on the page');
      assert.ok(s.rough<.025,'no two-cell oscillation in the wash');
      if(i){
        assert.ok(s.one>samples[i-1].one,'wet area increases with water');
        assert.ok(s.dry>samples[i-1].dry,'normalised stain reaches further');
      }
    }
  }
  const pale=data.brush[3];
  assert.ok(pale.one>data.brush[0].one*1.025&&pale.one>pale.start,'a dilute wash still wets nearby fibres');
  assert.ok(pale.one<pale.start*1.05&&pale.two<pale.one*1.01,'the wet perimeter settles after contact');
  assert.ok(pale.dry<data.brush[0].dry*1.08,'a watery stroke retains the painted outline');
  assert.ok(data.first<.003&&data.early<.025&&data.late>data.early*5,'a fresh drop eases into motion');
  assert.ok(data.damp>.01&&data.dark<data.bare-8&&data.clear===0,'plain water wets paper without dye');
  assert.ok(data.steps<480&&data.trace<data.bare-3,'matte moisture outlasts the mobile film');
  assert.equal(data.blotted,data.bare,'dry paper no longer shows the water');
  assert.ok(data.smooth.centre>2&&data.smooth.centre>data.absorbent.centre*1.5,'pooled reflection follows the paper');
  assert.ok(data.smooth.rim<20,'no bevel highlight on the clear wet boundary');
  assert.ok(Math.abs(data.matte.centre)<.5,'no remaining wet gloss on dry paper');
  assert.deepEqual(data.formats,[true,true,false,false,false],'legacy and current water fields');
});
