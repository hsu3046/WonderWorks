// SPDX-License-Identifier: GPL-3.0-only · © 2026 AIB Inc.
// Separate the three clocks: drawing, development, and travel through air.
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {writeFile} from 'node:fs/promises';
import {base,test} from './browser.mjs';
await test(async page=>{
  await page.goto(base+'tests/bench.html');
  const result=await page.evaluate(async capture=>{
    const {Press,HZ}=await import('/src/engine.ts');
    const {Pad,opening}=await import('/src/pad.ts');
    const {Stroke}=await import('/src/brush.ts');
    const {Drop,flight}=await import('/src/drop.ts');
    const {formula,single}=await import('/src/mix.ts');
    const el=document.querySelector('#target'),p=new Press(el);
    p.resize(1200,900);await p.prepare();
    const gl=el.getContext('webgl2'),ink=formula(single('kon'));
    const setup={tool:'brush',nib:2,size:43,dilute:21,flow:61};
    const pen=new Stroke(setup,ink,73,true),marks=[];
    for(let j=0;j<=24;j++)marks.push(...pen.move({x:220+730*j/24,y:450,p:.5,t:1000*j/HZ}));
    const edge=()=>{
      p.draw();
      const data=new Uint8Array(470*4*4);
      gl.readPixels(343,487,470,4,gl.RGBA,gl.UNSIGNED_BYTE,data);
      return Math.round(data.reduce((t,v,i)=>t+(i%4===1?v:0),0)/(470*4));
    };
    const clocks=[];
    for(const speed of [1,5,12]){
      p.clear();p.deposit({marks,ink});
      const pad=new Pad(p,opening());pad.wet=true;
      const trace=[edge()];
      for(let i=1;i<=(speed===1?384:96);i++){
        pad.move(speed,0,0);
        if([4,16,32,64,96,192,384].includes(i))trace.push(edge());
      }
      clocks.push(trace);
    }
    // Selecting Instant dry on a wet wash fixes it at the current outline.
    p.clear();p.deposit({marks,ink});
    for(let i=0;i<HZ;i++)p.step(1/HZ);
    const switched=[edge()];
    const switchedPad=new Pad(p,opening());switchedPad.wet=true;
    switchedPad.dry();switched.push(edge());
    for(let i=0;i<HZ;i++)switchedPad.move(12,0,0);
    switched.push(edge());
    const region=(target,k,channel)=>{
      const w=244,h=222,out=new Float32Array(w*h*4);
      p.renderer.setRenderTarget(target);
      gl.readBuffer(gl.COLOR_ATTACHMENT0+k);
      gl.readPixels(600-w/2,450-h/2,w,h,gl.RGBA,gl.FLOAT,out);
      gl.readBuffer(gl.COLOR_ATTACHMENT0);p.renderer.setRenderTarget(null);
      if(gl.getError()!==gl.NO_ERROR)throw Error('Cannot inspect wet film');
      let mass=0,x=0,y=0,cells=0;
      for(let i=0;i<w*h;i++){
        const a=out[i*4+channel];
        mass+=a;x+=a*(i%w+.5-w/2);y+=a*(h/2-Math.floor(i/w)-.5);
        if(a>.01)cells++;
      }
      const div=Math.max(mass,.00001);
      return {mass,x:x/div,y:y/div,cells};
    };
    const field=()=>({
      water:region(p.film[p.front],0,0),slow:region(p.film[p.front],1,3),fast:region(p.film[p.front],2,3),
      fresh:region(p.pores[p.front],0,3),mica:region(p.surface[p.front],1,0),
      bound:region(p.film[p.front],3,3)
    });
    // A tuft with no additional supply can move a parcel, but cannot create it.
    const gold=formula(single('chivor'));
    p.clear();
    p.deposit({ink:gold,marks:[[600,450,43,0,1,1,.79,1,0,0,12,24,.1]]});
    const initial=field();
    const sweep=()=>p.deposit({ink:gold,marks:[[611,455,43,0,0,0,.79,1,0,0,12,24,.1,.84,11,5]]});
    sweep();
    const moved=field();
    p.dry();const before=field().bound;
    sweep();const after=field().bound;
    p.clear();
    const dropper=new Stroke({...setup,tool:'drop',size:62},ink,73,true);
    const drop=new Drop(dropper.move({x:600,y:450,p:.5,t:0})[0],ink,0);
    const impacts=[],overlay=[];
    const landingPixels=()=>{
      const data=new Uint8Array(112*112*4);
      gl.readPixels(544,394,112,112,gl.RGBA,gl.UNSIGNED_BYTE,data);
      return data;
    };
    for(let n=0;n<=17;n++){
      const t=n/HZ;
      if(n)p.step(12/HZ);
      const dose=drop.take(t);
      if(dose.length)p.deposit({marks:dose,ink});
      p.draw([drop],t);
      if(n>=flight*HZ-1&&n<=flight*HZ+2){
        // A flying bead is visible immediately before contact. From the
        // first landed frame, only the wet paper should be in the image.
        const airborne=landingPixels();p.draw();
        overlay.push(landingPixels().reduce((count,v,i)=>count+(airborne[i]!==v?1:0),0));
      }
      if(n===0||n>=flight*HZ-1)impacts.push(region(p.film[p.front],0,0).cells);
    }
    // Measure the shoulder independently of the tinted film in the middle.
    // All drops land at once on an empty sheet, with no saved appearance.
    p.clear();
    const inks=['kon','haha','sunset','yama','chivor'];
    const names=['Kon-peki','Manyo Haha','Apache Sunset','Yama-budo','Emerald of Chivor'];
    const stains=inks.map((id,i)=>{
      const f=formula(single(id)),x=237+201*i;
      const s=new Stroke({...setup,tool:'drop',size:72,flow:98,dilute:3},f,73+i,true);
      const d=new Drop(s.move({x,y:450,p:.5,t:0})[0],f,-flight);
      return {x,d,f};
    });
    const frame=document.createElement('canvas');frame.width=1200;frame.height=900;
    const g=frame.getContext('2d',{alpha:false});p.draw();g.drawImage(el,0,0);
    const readBand=x=>{
      // Follow the continuous boundary of the landed stain
      // along each ray, skipping isolated mica glints and detached flecks.
      const buf=new Uint8Array(192*192*4);
      gl.readPixels(x-96,450-96,192,192,gl.RGBA,gl.UNSIGNED_BYTE,buf);
      const centre=[0,0,0],edge=[0,0,0];
      let ns=0,ne=0,rad=0;
      for(let a=0;a<128;a++){
        const angle=a*Math.PI/64,c=Math.cos(angle),s=Math.sin(angle);
        const pixel=r=>(Math.round(95.5+c*r)+192*Math.round(95.5+s*r))*4;
        const bare=r=>{const k=pixel(r);return Math.min(buf[k],buf[k+1],buf[k+2])>222};
        let rim=39;
        while(rim<92&&!(bare(rim)&&bare(rim+1)&&bare(rim+2)))rim++;
        rad+=rim/128;
        for(let r=8;r<31;r++){
          const k=pixel(r);for(let i=0;i<3;i++)centre[i]+=buf[k+i];ns++;
        }
        for(let r=rim-6;r<=rim-2;r++){
          const k=pixel(r);for(let i=0;i<3;i++)edge[i]+=buf[k+i];ne++;
        }
      }
      return [centre.map(v=>Math.round(v/ns)),edge.map(v=>Math.round(v/ne)),+rad.toFixed(1)];
    };
    const profiles=[];
    const ticks=[5,HZ*2,HZ*10];
    for(let n=0;n<=ticks[2];n++){
      if(n)p.step(5/HZ);
      if(n<6)for(const {f,d} of stains)p.deposit({ink:f,marks:d.take(n/HZ)});
      const row=ticks.indexOf(n);
      if(row<0)continue;
      p.draw();profiles.push(stains.map(({x})=>readBand(x)));
      g.drawImage(el,0,346,1200,208,0,119+row*220,1200,208);
    }
    const sans='"Avenir Next","Helvetica Neue",sans-serif';
    const text=(s,x,y,font,c='#172f37',align='left')=>{
      g.font=font;g.textAlign=align;g.fillStyle=c;g.fillText(s,x,y);
    };
    text('Colour as the drops dry',58,57,'650 34px '+sans);
    text('Tomoe River 52 g/m²',60,94,'italic 23px Baskerville,serif','#536960');
    text('After impact    ·    Fast dry',1140,57,'600 24px '+sans,'#194f80','right');
    text('144 px dropper     ·     98% ink     ·     3% water',1140,93,'500 19px '+sans,'#536960','right');
    for(const [i,label] of ['0.16 s','2 s','10 s'].entries())text(label,107,232+i*220,'600 23px '+sans,'#194f80','right');
    for(const [i,{x}] of stains.entries())text(names[i],x,802,'italic 23px Baskerville,serif','#172f37','center');
    g.fillStyle='#bac4be';for(const y of [113,832])g.fillRect(60,y,1080,1);
    text('Chromatography',59,877,'italic 31px Baskerville,serif');
    text('Five inks dropped at the same time',1140,874,'500 19px '+sans,'#536960','right');
    const plate=capture?frame.toDataURL('image/png').split(',')[1]:null;
    await p.finish();p.dispose();
    return {clocks,switched,initial,moved,before,after,impacts,profiles,plate,overlay};
  },!!process.env.INK_SHOTS);
  const [contact,middle,late]=result.profiles;
  console.log('Drop profiles · first contact and ten seconds',JSON.stringify([contact,late]));
  if(result.plate)await writeFile(join(process.env.INK_SHOTS,'Ink-drops.png'),Buffer.from(result.plate,'base64'));
  for(const [centre,rim] of contact)assert.ok(rim[1]>=centre[1]-9,'no dark ring deposited at contact');
  assert.ok(late.every(([, ,r],i)=>Math.abs(r-contact[i][2])<1.8&&Math.abs(r-middle[i][2])<1),
    'the margin develops in place after the impact finishes');
  assert.ok(contact[1][1][2]>contact[1][1][1]&&late[1][1][1]>late[1][1][2]+5,'blue to green');
  assert.ok(late[2][1][1]+20<late[2][0][1],'red-orange margin develops');
  const {clocks,switched,initial,moved,before,after,impacts}=result;
  const [slow,mid,fast]=clocks;
  assert.equal(slow[0],fast[0]);assert.equal(mid[0],slow[0]);
  assert.ok(fast[0]>fast[1]+40,'the wet colour develops by the fourth tick on Instant dry');
  assert.ok(fast.slice(1).every(v=>v===fast[1]),'no further change to a dry edge');
  assert.ok(slow[3]>mid[3]+26&&mid[3]>fast[3]+26,'different colours at 1 s');
  assert.ok(slow[0]-slow[3]<9&&slow[3]>slow[5]+11&&slow[5]>slow[7]+22,'1× continues to change for 12 s');
  assert.ok(switched[0]===slow[3]&&switched[0]>switched[1]+40&&switched[1]===switched[2]);
  for(const k of ['water','slow','fast','fresh','mica']){
    const a=initial[k],b=moved[k];
    assert.ok(a.mass>0&&Math.abs(a.mass-b.mass)/a.mass<.001,k+' is conserved across a sweep');
    assert.ok(b.x>a.x+.65&&b.y>a.y+.25,k+' moves with the tuft');
  }
  assert.ok(moved.mica.x-initial.mica.x<moved.slow.x-initial.slow.x,'mica trails the free dye');
  assert.ok(before.mass>0);assert.deepEqual(after,before,'bound ink is untouched');
  assert.ok(result.overlay[0]>100,'bead above the paper');
  assert.deepEqual(result.overlay.slice(1),[0,0,0],'no sphere or shadow survives landing');
  assert.deepEqual(impacts.slice(0,2),[0,0]);
  assert.ok(impacts[2]>0&&impacts[3]>impacts[2]*1.5&&impacts[6]>impacts[3]*1.5);
  console.log('OK · Normal, Fast dry, Instant dry',clocks,'switch',switched);
  console.log('OK · wet displacement',moved.slow.x-initial.slow.x,moved.slow.y-initial.slow.y,'landing',impacts);
});
