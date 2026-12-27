// SPDX-License-Identifier: GPL-3.0-only · © 2026 AIB Inc.
// Repeated passes should add solvent, not merely multiply the stain.
// Compare actual fields and the visible distribution of mica on the GPU.
import assert from 'node:assert/strict';
import {test,base} from './browser.mjs';

await test(async page=>{
  await page.goto(base+'tests/bench.html');
  const data=await page.evaluate(async()=>{
    const {Press,HZ}=await import('/src/engine.ts');
    const {formula,single}=await import('/src/mix.ts');
    const {Stroke}=await import('/src/brush.ts');
    const canvas=document.querySelector('#target');
    const p=new Press(canvas);p.resize(1200,900);await p.prepare();
    const gl=canvas.getContext('webgl2');
    const ink=formula(single('kon'),'silver',1.28);
    const pass=k=>{
      const s=new Stroke({tool:'brush',nib:2,size:61,flow:95,dilute:64},ink,65+k,true);
      const marks=[];
      for(let i=0;i<=42;i++){
        const u=i/42,t=k%2===0?u:1-u;
        marks.push(...s.move({x:342+516*t,y:450,p:.5,t:1000*u}));
      }
      p.deposit({ink,marks});
    };
    const buf=new Float32Array(880*480*4);
    const totals=(target,index,channel)=>{
      p.renderer.setRenderTarget(target);
      gl.readBuffer(gl.COLOR_ATTACHMENT0+index);
      gl.readPixels(160,210,880,480,gl.RGBA,gl.FLOAT,buf);
      gl.readBuffer(gl.COLOR_ATTACHMENT0);p.renderer.setRenderTarget(null);
      if(gl.getError()!==gl.NO_ERROR)throw Error('Could not read the wet patch');
      let mass=0,area=0,peak=0;
      for(let i=channel;i<buf.length;i+=4){
        const v=buf[i];mass+=v;peak=Math.max(peak,v);area+=v>.024;
      }
      return {mass,area,peak};
    };
    const water=()=>totals(p.film[p.front],0,0);
    const dye=()=>[1,2,3].reduce((sum,n)=>sum+totals(p.film[p.front],n,3).mass,0);
    const mica=()=>totals(p.surface[p.front],1,1).mass;
    const results=[];
    for(const layers of [1,2,4,6]){
      p.clear();
      for(let i=0;i<layers;i++)pass(i);
      const start=water(),colour=dye(),powder=mica();
      // Freeze evaporation, leave the conservative face exchange running.
      p.step(0);
      const merged=water();
      for(let i=0;i<96;i++)p.step(5/HZ);
      const after=water();
      results.push({layers,start,merged,after,dye:dye()/colour,mica:mica()/powder});
    }
    // A dense neutral glitter sample with the same dye underneath.
    // Isolate the reflected light in paper coordinates at fourfold zoom.
    const patch=()=>{
      p.draw();
      const a=new Uint8Array(800*560*4);
      gl.readPixels(200,170,800,560,gl.RGBA,gl.UNSIGNED_BYTE,a);
      return a;
    };
    const plate=powder=>{
      p.clear();p.light(0,0);p.view(.5,.5,4);
      p.deposit({ink:formula(single('kon'),powder,1.2),marks:[[600,450,186,0,.9,.91,1,2,0,0,13,1]]});
      p.dry();return patch();
    };
    const plain=plate('none'),lit=plate('silver');
    p.light(.78,-.52);const tilted=patch();p.light(0,0);const again=patch();
    const mask=new Uint8Array(lit.length/4);
    let changed=0,drift=0;
    for(let i=0;i<mask.length;i++){
      const j=i*4;
      mask[i]=lit[j]-plain[j]>83?1:0;
      changed+=Math.abs(lit[j]-tilted[j])>35;
      drift+=lit[j]!==again[j];
    }
    // Count components, not bright pixels. One uniform grain size cannot
    // pass this check by increasing the number or intensity of glints.
    const bins=[0,0,0,0];
    for(let i=0;i<mask.length;i++)if(mask[i]){
      const stack=[i];mask[i]=0;let area=0;
      while(stack.length){
        const v=stack.pop();area++;
        for(const d of [-800,800,-1,1]){
          if((d===-1&&v%800===0)||(d===1&&v%800===799))continue;
          const j=v+d;
          if(mask[j]){mask[j]=0;stack.push(j)}
        }
      }
      bins[area<=3?0:area<=10?1:area<=26?2:3]++;
    }
    await p.finish();p.dispose();
    return {results,bins,changed,drift};
  });
  console.log('Overpainting and mica',JSON.stringify(data,(_,v)=>typeof v==='number'?+v.toFixed(5):v));
  for(const [i,r] of data.results.entries()){
    assert.ok(Math.abs(r.merged.mass/r.start.mass-1)<.001,'no volume clipping at contact');
    assert.ok(Math.abs(r.dye-1)<.008&&Math.abs(r.mica-1)<.008,'pigment and mica stay on the sheet');
    assert.ok(r.after.area<r.start.area*1.09,'a thick overpaint stays near the outline');
    if(i){
      const earlier=data.results[i-1];
      assert.ok(r.after.area>earlier.after.area,'added liquid reaches new fibres');
      assert.ok(r.after.mass>earlier.after.mass*1.25,'each new pass stays wet longer');
    }
  }
  assert.ok(data.bins[0]>data.bins[1]&&data.bins[1]>data.bins[2]&&data.bins[2]>data.bins[3]&&data.bins[3]>=8,'fine powder to rare large scales');
  assert.ok(data.changed>1000,'the lamp changes the highlights');
  assert.equal(data.drift,0,'the same lamp recovers the exact same platelets');
});
