// SPDX-License-Identifier: GPL-3.0-only · © 2026 AIB Inc.
// The nib and the brush must keep different edge profiles on the same paper.
// Read the rendered sheet and the material fields independently.
import assert from 'node:assert/strict';
import {base,test} from './browser.mjs';
await test(async page=>{
  await page.goto(base+'tests/bench.html');
  for(const width of [1200,390]){
    await page.setViewport({width,height:900});
    const result=await page.evaluate(async()=>{
      const {Press,HZ}=await import('/src/engine.ts');
      const {Stroke,nibStop,penAt}=await import('/src/brush.ts');
      const {formula,single}=await import('/src/mix.ts');
      const canvas=document.querySelector('#target'),p=new Press(canvas);
      p.resize(3600,2700);await p.prepare();
      const gl=canvas.getContext('webgl2'),ink=formula(single('kon'));
      const rows=[0,1,2,3,4,null].map((nib,i)=>({nib,y:132.5+i*96}));
      const read=(target,k,channel)=>{
        p.renderer.setRenderTarget(target);
        gl.readBuffer(gl.COLOR_ATTACHMENT0+k);
        const cells=new Float32Array(4*p.width*p.height);
        gl.readPixels(0,0,p.width,p.height,gl.RGBA,gl.FLOAT,cells);
        gl.readBuffer(gl.COLOR_ATTACHMENT0);
        p.renderer.setRenderTarget(null);
        if(gl.getError()!==gl.NO_ERROR)throw Error('Cannot sample ink on the paper');
        let sum=0;
        for(let i=channel;i<cells.length;i+=4)sum+=cells[i];
        return sum;
      };
      const mass=()=>{
        const current=p.film[p.front],bound=read(current,3,3);
        return {water:read(current,0,0),dye:bound+read(current,1,3)+read(current,2,3),
          pen:read(p.pores[p.front],1,0),bound};
      };
      function draw(nib,y){
        const tool=nib===null?{tool:'brush',nib:2,size:43}:{tool:'nib',...penAt(nibStop(nib))};
        const s=new Stroke({...tool,flow:61,dilute:21},ink,73,true),marks=[];
        for(let k=0;k<=136;k++)marks.push(...s.move({x:160+6.4*k,y,p:.5,t:k*8}));
        p.deposit({ink,marks});
      }
      for(const {nib,y} of rows)if(nib!==null)draw(nib,y);
      const writing=mass();
      draw(null,rows.at(-1).y);
      const all=mass();
      for(let n=0;n<128;n++)p.step(5/HZ);
      p.dry();p.draw();
      const profiles=rows.map(({nib,y})=>{
        // Sample the centre and the darkest point across each section
        // of a line. Use the same 3× export scale on both simulation grids.
        const w=1970,h=280,px=new Uint8Array(w*h*4);
        gl.readPixels(820,Math.round((900-y)*3)-h/2,w,h,gl.RGBA,gl.UNSIGNED_BYTE,px);
        const green=(x,j)=>px[4*(j*w+x)+1];
        let centre=0,dark=0,n=0;
        for(let x=0;x<w;x+=3){
          centre+=(green(x,139)+green(x,140)+green(x,141))/3;
          let min=255;
          for(let j=0;j<h;j++)min=Math.min(min,green(x,j));
          dark+=min;n++;
        }
        return {nib,green:centre/n,contrast:(centre-dark)/n};
      });
      const dry=mass();
      // A wet brush crosses a written line. Preserve the nib tracer
      // through rewetting, movement with the tuft and final drying.
      draw(null,rows[2].y);
      p.deposit({ink,marks:[[615,rows[2].y,43,0,0,0,.79,1,0,0,12,24,.1,.88,15,0]]});
      for(let n=0;n<80;n++)p.step(5/HZ,.3);
      p.dry();const mixed=mass();
      p.clear();const cleared=mass();
      await p.finish();p.dispose();
      return {grid:p.width,profiles,writing,all,dry,mixed,cleared};
    });
    const {profiles,writing,all,dry,mixed,cleared}=result;
    console.log('Writing on grid',result.grid,JSON.stringify(result,(_,x)=>typeof x==='number'?+x.toFixed(2):x));
    const brush=profiles.at(-1);
    assert.ok(brush.contrast>80,'the brush keeps its rich margin');
    for(const pen of profiles.slice(0,-1)){
      assert.ok(pen.green<226&&pen.green>90,'the ink stays visible through the middle');
      assert.ok(pen.contrast>=0&&pen.contrast<brush.contrast*.58,'mild shading on every nib');
    }
    const penSolvent=writing.water/writing.dye,brushSolvent=(all.water-writing.water)/(all.dye-writing.dye);
    assert.ok(penSolvent<brushSolvent*.55,'less carrier per unit of dye from the nib');
    assert.ok(writing.bound/writing.dye>.45&&writing.bound/writing.dye<.62,'some dye binds on contact');
    assert.ok(Math.abs(writing.pen/writing.dye-1)<.003,'writing is traceable from the start');
    assert.ok(Math.abs(dry.dye/all.dye-1)<.01,'drying conserves colour');
    for(const state of [all,dry,mixed])assert.ok(Math.abs(state.pen/writing.pen-1)<.01,'a wash neither adds nor removes pen dye');
    assert.equal(dry.water,0);assert.equal(mixed.water,0);assert.equal(cleared.pen,0);
  }
});
