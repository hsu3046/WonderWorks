// SPDX-License-Identifier: GPL-3.0-only · © 2026 AIB Inc.
import {strict as assert} from 'node:assert';
import {test,base} from './browser.mjs';
await test(async page=>{
  await page.goto(base+'tests/bench.html');
  const results=await page.evaluate(async()=>{
    const {Press,HZ}=await import('/src/engine.ts');
    const {formula,single,trials}=await import('/src/mix.ts');
    const {papers}=await import('/src/catalog.ts');
    const {print}=await import('/src/studies.ts');
    const el=document.querySelector('#target');
    const p=new Press(el);p.resize(1200,900);await p.prepare();
    const gl=el.getContext('webgl2'),r=p.renderer;
    const calc=id=>formula(single(id));
    const sample=(index,x=460,y=310,w=280,h=280)=>{
      const pixels=new Float32Array(w*h*4);
      r.setRenderTarget(p.film[p.front]);
      gl.readBuffer(gl.COLOR_ATTACHMENT0+index);
      gl.readPixels(x,y,w,h,gl.RGBA,gl.FLOAT,pixels);
      gl.readBuffer(gl.COLOR_ATTACHMENT0);r.setRenderTarget(null);
      if(gl.getError()!==gl.NO_ERROR)throw Error('Could not read solver fields');
      return pixels;
    };
    const colors=(x=460,y=310,w=280,h=280)=>{
      p.draw();
      const data=new Uint8Array(w*h*4);
      gl.readPixels(x,y,w,h,gl.RGBA,gl.UNSIGNED_BYTE,data);
      return data;
    };
    const sum=a=>a.reduce((v,x)=>v+x,0);
    const amount=()=>{
      const a=sample(1),b=sample(2),c=sample(3);
      const arr=new Float32Array(a.length/4);
      for(let i=3;i<a.length;i+=4)arr[i>>2]=a[i]+b[i]+c[i];
      return arr;
    };
    function difference(a,b){
      let d=0;for(let i=0;i<a.length;i++)d+=Math.abs(a[i]-b[i]);return d;
    }
    const mark=(id,x=600,y=450,size=44,load=1,h=.8,vx=0,vy=0,kind=2)=>p.deposit({ink:calc(id),marks:[[x,y,size,0,load,h,1,kind,vx,vy,12,16]]});
    const steps=(n,tilt=0,rate=5)=>{for(let i=0;i<n;i++)p.step(rate/HZ,tilt,0)};
    const relativeMass=[],sizes=[],show=[],active=[];
    for(const stock of papers){
      p.stock(stock);p.clear();
      mark('chivor');
      const before=sum(amount());
      steps(48);
      active.push(sample(0,600,450,1,1)[0]);
      steps(152);p.dry();
      const after=amount();
      relativeMass.push(sum(after)/before);
      sizes.push(after.filter(a=>a>.035).length);
      p.back=true;
      const back=colors();
      show.push(sum(back)/back.length);
      p.back=false;
    }
    // Compare reflected colour with and without suspended metal, without
    // conflating either with the condition of the back of the sheet.
    const gloss=[],mica=[],reverse=[];
    for(const stock of papers){
      p.stock(stock);p.clear();p.back=false;
      const bare=colors(540,390,120,120);
      const layer={marks:[[600,450,53,0,1.72,.8,1,2,0,0,12,16]]};
      p.deposit({...layer,ink:formula(single('chivor'),'none')});p.dry();
      const dye=colors(540,390,120,120);
      p.back=true;
      reverse.push(difference(bare,colors(540,390,120,120))/bare.length);
      p.back=false;p.clear();p.deposit({...layer,ink:calc('chivor')});p.dry();
      const metal=colors(540,390,120,120);
      let red=0;
      for(let i=0;i<dye.length;i+=4)if(dye[i]>dye[i+1]+14)red++;
      gloss.push(red);mica.push(difference(dye,metal)/dye.length);
    }
    p.stock(papers[0]);
    const lifted=[],light=[];
    for(const ink of ['kon','chivor','kiwa']){
      p.clear();mark(ink);p.dry();
      p.light(-.01,.02);const direct=colors();
      p.light(.84,-.93);const grazing=colors();
      light.push(difference(direct,grazing)/direct.length);
      const old=amount();
      mark(ink,627,450,83,0,1.35,-.27,.2,3);
      steps(108,.72);
      const after=amount();lifted.push(difference(old,after)/sum(old));
    }
    const centroid=a=>{
      let mass=0,total=0;
      for(let i=0;i<a.length;i++){mass+=a[i];total+=a[i]*(i%280);}
      return total/mass;
    };
    const shift=[];
    for(const tilt of [-1,0,1]){
      p.clear();mark('kon',600,450,111,0,1.2,0,0,3);mark('kon',600,450,24,.93,.83);
      const x=centroid(amount());steps(92,tilt);shift.push(centroid(amount())-x);
    }
    function contact(wet){
      p.clear();
      if(wet) {mark('fire',600,450,105,0,1.15,0,0,3);steps(42);}
      mark('kon',551,450,37,1,.88,.96);mark('sunset',649,450,37,1,.9,-.96);
      steps(96);
      const dye=amount();
      let dose=0;for(let i=110;i<170;i++)for(let j=137;j<143;j++)dose+=dye[i*280+j];
      return dose/360;
    }
    const bridge=[contact(false),contact(true)];
    const retention=[];
    for(const ink of ['kon','chivor','rouge']){
      p.clear();mark(ink);steps(124);
      retention.push(sample(0,600,450,1,1)[0]);
    }
    p.clear();p.light(-.34,.36);
    print(p,{plate:'tide'});steps(10);
    const water=sample(0,428,400,256,256);
    let hot=0,wet=0;
    for(let y=1;y<255;y++)for(let x=1;x<255;x++){
      const j=(y*256+x)*4;
      if(water[j]<=.5) continue;
      wet++;
      if(Math.abs(water[j]*4-water[j-4]-water[j+4]-water[j-1024]-water[j+1024])>.38)hot++;
    }
    p.clear();print(p,{plate:'lilacs'});steps(104);p.dry();
    const lilacs=[0,1,2,3].map(i=>{
      const patch=colors(106+276*i,504,123,108);
      return [0,1,2].map(c=>{const values=patch.filter((_,k)=>k%4===c);values.sort();return values[values.length>>1]});
    });
    const masses=[];
    for(const [x,y] of [[600,450],[0,0],[1200,900]]){
      p.clear();
      p.deposit({ink:formula(trials[2]),marks:[[x,y,40,0,1,1.2,1,2,.2,.1,1,1]]});
      const measure=()=>[1,2,3].map(i=>sum(sample(i,Math.max(0,Math.min(1000,x-100)),Math.max(0,Math.min(700,800-y)),200,200))).reduce((a,b)=>a+b,0);
      const before=measure();steps(192);masses.push(measure()/before);
    }
    // Validate that altered or oversized saved pages are refused before replay.
    const {validateDraft,initial}=await import('/src/desk.ts');
    const {opening}=await import('/src/pad.ts');
    const bad=[{...opening(),paper:50},{...opening(),commands:[{wait:9999999,speed:1,x:0,y:0}]},
      {...opening(),commands:[{marks:[[1]],fill:opening().sample}]},{...opening(),sample:{recipe:[]}}];
    let refused=0;
    for(const d of bad){
      try{validateDraft({page:d,settings:initial()})}catch{refused++}
    }
    await p.finish();p.dispose();
    return {relativeMass,sizes,active,show,lifted,light,shift,bridge,retention,roughness:hot/wet,lilacs,masses,gloss,mica,reverse,refused};
  });
  console.log(JSON.stringify(results,(_,n)=>typeof n==='number'?+n.toFixed(5):n));
  assert.ok(results.relativeMass.concat(results.masses).every(n=>Math.abs(n-1)<.01),'stain conservation');
  assert.ok(results.sizes.at(-1)>results.sizes[0],'copy paper wicks more');
  assert.ok(results.active.at(-1)<results.active[0],'copy paper dries faster');
  assert.equal(results.refused,4,'reject corrupt pages');
  assert.ok(results.gloss[0]>results.gloss[3]+400&&results.gloss[0]>results.gloss[5]+400,'paper affects sheen');
  assert.ok(results.gloss[0]>results.gloss[2]&&results.gloss[2]>results.gloss[3],'slight sheen on Leuchtturm');
  assert.ok(results.gloss[0]>results.gloss[4]&&results.gloss[4]>results.gloss[5],'Step Forward retains some sheen');
  assert.ok(results.reverse[5]>results.reverse[0]&&results.reverse[0]>results.reverse[3],'bleed and ghost differ');
  assert.ok(results.mica.every(n=>n>.4),'mica is present on all six stocks');
  assert.ok(results.lifted[0]>results.lifted[1]&&results.lifted[1]>results.lifted[2],'resistance affects lift');
  assert.ok(results.light[1]>results.light[0],'angle-dependent finish');
  assert.ok(results.shift[0]<-5&&results.shift[2]>5,'tilt moves colour both ways');
  assert.ok(results.bridge[1]>results.bridge[0]+.12,'prewetting connects distant drops');
  assert.ok(results.retention[0]<results.retention[1]&&results.retention[1]<results.retention[2],'relative dry times');
  assert.ok(results.roughness<.04,'no numerical checkerboarding');
  const targets=[[84,34,105],[164,84,163],[149,79,145],[91,73,157]];
  for(const [n,patch] of results.lilacs.entries())patch.forEach((value,k)=>assert.ok(Math.abs(value-targets[n][k])<=20,'dry colour '+n+' channel '+k));
  assert.ok(results.lilacs[3][2]>results.lilacs[3][0]+34,'third trial shifts blue');
});
