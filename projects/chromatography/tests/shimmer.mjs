// SPDX-License-Identifier: GPL-3.0-only · © 2026 AIB Inc.
import assert from 'node:assert/strict';
import {base,test} from './browser.mjs';

// Compare the same surface with the reflection clock held at known times.
// Count only displayed pixels. An animated highlight must coincide with mica.
await test(async page=>{
  await page.goto(base+'tests/bench.html');
  const samples=await page.evaluate(async()=>{
    const {Press}=await import('/src/engine.ts');
    const {formula,single}=await import('/src/mix.ts');
    const canvas=document.querySelector('#target'),p=new Press(canvas);
    const gl=canvas.getContext('webgl2');
    function frame(){
      const pixels=new Uint8Array(canvas.width*canvas.height*4);
      gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
      if(gl.getError()!==gl.NO_ERROR)throw Error('Unable to read the paper');
      return pixels;
    }
    const difference=(a,b)=>a.some((v,i)=>v!==b[i]);
    function dots(w){
      p.resize(w,w*3/4);
      p.ruling=0;p.draw();const blank=frame();
      p.ruling=1;p.draw();const grid=frame();
      let centres=0,changed=0,peak=0,stray=0;
      for(let k=0;k<grid.length;k+=4){
        const contrast=blank[k]-grid[k];
        if(contrast<2)continue;
        changed++;peak=Math.max(peak,contrast);
        const x=(k/4%w+.5)*1200/w,y=(Math.floor(k/4/w)+.5)*1200/w;
        const r=Math.hypot((x+12)%24-12,(y+6)%24-12);
        if(r>1.4*Math.max(1,.80*1200/w)+.01)stray++;
        if(contrast>40)centres++;
      }
      return {w,peak,centres,stray,coverage:4*changed/grid.length};
    }
    try{
      p.resize(1200,900);await p.prepare();p.clear();
      const paper=[dots(1200),dots(600),dots(400)];
      p.resize(960,720);
      const mark=[600,450,131,0,2.3,1,1,2,0,0,25,2];
      const ink=powder=>formula(single('kon'),powder,1.3);
      p.deposit({ink:ink('none'),marks:[mark]});
      p.dry();p.draw(undefined,0,.1);const plain=frame();
      p.draw(undefined,0,.83);
      const plainStill=!p.hasShimmer&&!difference(plain,frame());
      p.clear();p.deposit({ink:ink('gold'),marks:[mark]});
      p.dry();p.draw();const base=frame();
      p.draw(undefined,0,.1);await p.finish();const first=frame();
      const facets=new Uint8Array(first.length);
      p.renderer.readRenderTargetPixels(p.highlights,0,0,canvas.width,canvas.height,facets,undefined,1);
      p.glint(.83);const second=frame();
      let changed=0,strong=0,spill=0,brightened=0,faded=0;
      for(let k=0;k<first.length;k+=4){
        const delta=second[k]-first[k];
        if(!delta)continue;
        changed++;
        if(Math.abs(delta)>=32)strong++;
        if(delta>0)brightened++;else faded++;
        if(!facets[k+3])spill++;
      }
      p.glint(.1);const repeat=!difference(first,frame());
      p.draw();const clean=!difference(base,frame());
      p.back=true;p.draw(undefined,0,.1);const back=frame();
      p.draw(undefined,0,.83);const reverse=!p.hasShimmer&&!difference(back,frame());
      p.back=false;const restored=p.hasShimmer;p.clear();
      return {paper,plainStill,changed,strong,spill,brightened,faded,repeat,clean,reverse,restored,cleared:!p.hasShimmer};
    }finally{p.dispose()}
  });
  for(const {peak,centres,stray,coverage} of samples.paper){
    assert.ok(peak>45&&centres>1000&&coverage<.07&&!stray,JSON.stringify(samples.paper));
  }
  assert.ok(samples.plainStill&&samples.reverse&&samples.restored&&samples.cleared,JSON.stringify(samples));
  assert.ok(samples.brightened>30&&samples.faded>30&&samples.strong>5,JSON.stringify(samples));
  assert.equal(samples.spill,0,'only pigment containing mica may change');
  assert.ok(samples.repeat&&samples.clean,'relighting the dry sheet never alters the ink');
  console.log('OK · Dots contrast at three scales and moving light on fixed mica',samples);
});
