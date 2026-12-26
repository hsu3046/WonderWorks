// SPDX-License-Identifier: GPL-3.0-only · © 2026 AIB Inc.
// Compare the body and BOTH shoulders of the same 86 px brush stroke.
// The sample lies several pixels inside the stroke, away from white paper.
import assert from 'node:assert/strict';
import {base,test} from './browser.mjs';
await test(async page=>{
  await page.goto(base+'tests/bench.html');
  for(const width of [1200,390]){
    await page.setViewport({width,height:900});
    const result=await page.evaluate(async()=>{
      const {Press,HZ}=await import('/src/engine.ts');
      const {Stroke}=await import('/src/brush.ts');
      const {formula,single}=await import('/src/mix.ts');
      const {papers}=await import('/src/catalog.ts');
      const el=document.querySelector('#target'),p=new Press(el);
      p.resize(1200,900);await p.prepare();p.ruling=2;
      const gl=el.getContext('webgl2');
      const setup={tool:'brush',size:43,dilute:21,flow:61,nib:2};
      const draw=(stock,ids,walking=true)=>{
        p.clear();p.stock(papers[stock]);
        const rows=ids.map((id,i)=>{
          const ink=formula(single(id));
          return {ink,s:new Stroke(setup,ink,73,true),y:91+i*143};
        });
        for(let n=0;n<=24;n++){
          for(const {s,ink,y} of rows){
            const marks=s.move({x:224+728*n/24,y,p:.5,t:n*1000/HZ});
            if(n>0)marks.push(...s.hold(1/HZ));
            p.deposit({ink,marks});
          }
          if(walking&&n<24)p.step(5/HZ);
        }
      };
      function sample(id,i){
        const pixels=new Uint8Array(470*110*4);
        gl.readPixels(345,900-91-143*i-55,470,110,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
        if(gl.getError()!==gl.NO_ERROR)throw Error('Could not read the rendered stroke');
        const mean=(start,end)=>{
          const sum=[0,0,0];
          for(let y=start;y<=end;y++)for(let x=0;x<470;x++)for(let c=0;c<3;c++)
            sum[c]+=pixels[((y+55)*470+x)*4+c];
          return sum.map(v=>Math.round(v/((end-start+1)*470)));
        };
        return [id,{body:mean(-7,6),top:mean(37,40),bottom:mean(-41,-38),bare:mean(51,54)}];
      }
      const ids=['kon','haha','sunset','kiwa'];
      const profiles=()=>{p.draw();return Object.fromEntries(ids.map(sample))};
      draw(0,ids,false);
      const wet=profiles();
      draw(0,ids);
      for(let n=0;n<128;n++)p.step(5/HZ);
      p.dry();const dry=profiles();
      draw(5,['kon']);p.dry();p.draw();
      const copy=sample('kon',0)[1];
      // A dry tap must get a shoulder too, with no need to keep the clock
      // running. A redrawing pass must not change the colour of the sheet.
      draw(0,['kon']);p.dry();p.draw();
      const blot=sample('kon',0)[1];
      await p.finish();p.dispose();
      return {grid:p.width,wet,dry,copy,blot};
    });
    const {grid,wet,dry,copy,blot}=result;
    assert.equal(grid,width===390?816:1200);
    for(const side of ['top','bottom']){
      const shift=v=>(v[side][2]-v[side][1])-(v.body[2]-v.body[1]);
      assert.ok(wet.kon[side][1]>wet.kon.body[1],'no dark border at contact');
      assert.ok(shift(wet.kon)<0,'no violet edge at contact');
      assert.ok(wet.haha[side][1]<wet.haha[side][2],'no green edge at contact');
      const {kon,haha,sunset,kiwa}=dry;
      assert.ok(kon.body[1]>kon[side][1]+26,'Kon-peki develops a deep edge');
      assert.ok(shift(kon)>9,'blue edge shifts toward violet');
      assert.ok(haha.body[2]>haha.body[1]+7&&haha[side][1]>haha[side][2]+5,'green at the fringe of blue ink');
      assert.ok(sunset[side][0]-sunset[side][1]>sunset.body[0]-sunset.body[1]+20,'an orange-red edge around amber');
      assert.ok(Math.max(...kiwa[side])-Math.min(...kiwa[side])<23,'no false rainbow on a black pigment');
      assert.ok(kon.bare.every(channel=>channel>226),'no colour halo on unused paper');
      assert.ok(shift(blot)>shift(copy)+6,'absorbent stock weakens separation');
    }
    console.log('OK · edge profiles',grid,JSON.stringify({wet:wet.kon,dry,copy,blot}));
  }
});
