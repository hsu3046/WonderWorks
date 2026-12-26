// SPDX-License-Identifier: GPL-3.0-only · © 2026 AIB Inc.
// Repeat the same loaded marks with the same lamp. Check absorbed dye and
// the actual front and back images separately, including the small grid.
import {test,base} from './browser.mjs';
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {join} from 'node:path';
await test(async page=>{
  await page.goto(base+'tests/bench.html');
  for(const width of [1200,390]){
    await page.setViewport({width,height:900});
    const {rows,checks,plate}=await page.evaluate(async show=>{
      const {Press,HZ}=await import('/src/engine.ts');
      const {formula,single}=await import('/src/mix.ts');
      const {hand,swatch}=await import('/src/studies.ts');
      const {papers}=await import('/src/catalog.ts');
      const canvas=document.querySelector('#target'),p=new Press(canvas);
      const res=show?2:1;
      p.resize(1200*res,900*res);await p.prepare();
      const gl=canvas.getContext('webgl2'),scale=p.width/1200;
      const board=document.createElement('canvas');
      board.width=2048;board.height=1536;
      const g=board.getContext('2d'),colour='#172e2c',pine='#0b5a56',muted='#556660';
      const label=(value,x,y,font,fill=colour,align='left')=>{
        g.fillStyle=fill;g.font=font;g.textAlign=align;g.fillText(value,x,y);
      };
      const rule=y=>{g.fillStyle='#cbcfc5';g.fillRect(60,y,1928,1.5)};
      const sans='"Avenir Next",sans-serif',serif='Baskerville,serif';
      if(show){
        g.fillStyle='#f8f7f1';g.fillRect(0,0,2048,1536);
        label('Ink on six papers',60,90,'bold 63px '+serif);
        label('Chromatography',1988,86,'italic 45px '+serif,pine,'right');
        rule(125);
        for(const [x,title,note] of [[60,'Paper','Stock and finish'],[360,'Emerald of Chivor','Brush  /  red sheen and gold shimmer'],
          [810,'Manyo Haha','Drop  /  separated dyes'],[1116,'Kon-peki','M nib  /  front'],[1560,'Kon-peki','M nib  /  reverse']]){
          label(title,x,174,'600 31px '+sans,pine);
          label(note,x,208,'500 23px '+sans,muted);
        }
      }
      const ink=id=>formula(single(id));
      const teal=ink('chivor'),blue=ink('kon');
      const spot=(x,y,n=1,d=1,r=24)=>[x,y,r,0,d,n,1,2,0,0,12,16];
      const marks=[
        {ink:teal,marks:swatch(145,420,206,59,teal,25,9)},
        {ink:ink('haha'),marks:[spot(464,450,1.15,1.04,40)]},
        {ink:blue,marks:hand(blue,2,450,571,321,7)}
      ];
      const inks=['kon','salix','kiwa'];
      for(const [i,id] of inks.entries()){
        const x=944+i*88;
        marks.push({ink:ink(id),marks:[spot(x,450),spot(x,363,1.9,1.9)]});
      }
      function sample(target,k,x,y,w=64,h=w,float=true){
        const f=target?scale:res;
        const [a,b,c,d]=[x-w*.5,900-y-h*.5,w,h].map(j=>Math.round(j*f));
        const data=float?new Float32Array(c*d*4):new Uint8Array(c*d*4);
        if(target){p.renderer.setRenderTarget(target);gl.readBuffer(gl.COLOR_ATTACHMENT0+k)}
        gl.readPixels(a,b,c,d,gl.RGBA,float?gl.FLOAT:gl.UNSIGNED_BYTE,data);
        if(target){gl.readBuffer(gl.COLOR_ATTACHMENT0);p.renderer.setRenderTarget(null)}
        if(gl.getError()!==gl.NO_ERROR)throw Error('Cannot read the paper');
        return data;
      }
      const pixel=(x,y,w,h=w)=>sample(null,0,x,y,w,h,false);
      const sum=(v,j=3)=>{let t=0;for(let n=j;n<v.length;n+=4)t+=v[n];return t};
      const film=(k,x,y)=>sample(p.film[p.front],k,x,y);
      const inner=(x,y)=>sample(p.pores[p.front],2,x,y);
      const total=(x,y)=>sum(film(1,x,y))+sum(film(2,x,y))+sum(film(3,x,y));
      const readSpot=(x,y)=>sum(inner(x,y))/Math.max(1,total(x,y));
      const tick=n=>{for(let i=0;i<n;i++)p.step(5/HZ)};
      const difference=(a,b)=>a.reduce((s,n,i)=>s+Math.abs(n-b[i]),0)/a.length;
      const rows=[],fibres=[];
      let first;
      for(const [i,paper] of papers.entries()){
        p.stock(paper);p.clear();p.back=false;p.draw();
        const blank=pixel(944,450,50);
        // Remove each sheet's mean before comparing fine structure.
        const tone=sum(blank,1)*4/blank.length;
        fibres.push(blank.filter((_,k)=>k%4===1).map(v=>Math.round(v-tone+128)));
        p.back=true;p.draw();
        const reverse=pixel(256,450,50);
        p.back=false;
        for(const load of marks)p.deposit(load);
        const initial=total(944,450),contact=readSpot(944,450);
        // At contact the stain is still on the face. Measure the diffuse
        // ghost in isolation, before localised bleed starts contributing.
        p.back=true;p.draw();
        const ghost=difference(reverse,pixel(256,450,50));
        p.back=false;
        tick(5);const early=readSpot(944,450);
        tick(19);const settled=readSpot(944,450);
        tick(104);p.dry();p.draw();
        const dry=inks.map((_,j)=>readSpot(944+j*88,450));
        const layer=inner(944,450),bound=film(3,944,450);
        const bounded=layer.every((v,k)=>v>=0&&v<=bound[k]+.0001);
        const mass=sum(bound)/initial;
        if(i===0)first=pixel(464,450,130);
        const y=237+196*i;
        const crop=(x,w,src,span)=>{
          const h=180*span/w;
          g.drawImage(canvas,src*res,(450-h*.5)*res,span*res,h*res,x,y,w,180);
        };
        if(show){
          label(paper.name,60,y+79,'600 29px '+sans);
          label(paper.label,60,y+119,'500 25px '+sans,muted);
          crop(360,432,116,264);crop(810,288,376,176);crop(1116,426,552,357);
        }
        p.back=true;p.draw();
        const darkness=difference(reverse,pixel(256,450,50));
        if(show)crop(1560,426,291,357);
        const side=pixel(256,450,64);
        p.dry();p.draw();
        const stable=difference(side,pixel(256,450,64));
        const heavy=readSpot(944,363);
        rows.push({name:paper.name,contact,early,settled,dry,heavy,mass,bounded,ghost,darkness,stable});
      }
      const buried=inner(944,450);
      p.deposit({ink:blue,marks:[[945,450,34,0,0,1.3,1,3,.36,0,48,2]]});
      tick(16);
      p.deposit({ink:blue,marks:[[959,450,34,0,0,.6,1,1,0,0,12,24,.1,.88,15,0]]});
      tick(16);
      const rewet=inner(944,450);
      const kept=buried.every((v,j)=>rewet[j]+.0001>=v);
      // Isolate formulation from position, volume and nib shape. Redraw an
      // identical drop over the very same fibres, including a premixed ink.
      const control={};
      for(const id of ['kelp','black','kon','blood','kiwa','salix','chivor','copper','sands','lustre','blend']){
        const ink=id==='blend'?formula([...single('blood'),...single('kiwa')]):formula(single(id));
        p.clear();
        p.deposit({ink,marks:[spot(944,450)]});
        tick(64);p.dry();
        const amount=total(944,450);
        const origin=sample(p.pores[p.front],1,944,450);
        control[id]={depth:readSpot(944,450),copy:sum(origin,2)/amount,expected:ink.paper[2]};
      }
      p.stock(papers[0]);p.clear();p.back=false;
      const cleared=sum(inner(944,450));
      for(const load of marks)p.deposit(load);
      tick(128);p.dry();p.draw();
      const replay=difference(first,pixel(464,450,130));
      let uniqueness=Infinity;
      for(const [k,a] of fibres.entries())for(const b of fibres.slice(k+1)){
        const mean=v=>v.reduce((s,n)=>s+n,0)/v.length;
        const ma=mean(a),mb=mean(b);
        let xy=0,xx=0,yy=0;
        for(let j=0;j<a.length;j++){
          const x=a[j]-ma,y=b[j]-mb;xy+=x*y;xx+=x*x;yy+=y*y;
        }
        uniqueness=Math.min(uniqueness,1-Math.abs(xy/Math.sqrt(xx*yy)));
      }
      if(show){
        rule(1429);
        label('The same marks under the same light. The last column shows the writing from the other side of the sheet.',60,1489,'500 26px '+sans,muted);
        label('Six paper studies',1988,1489,'italic 31px '+serif,pine,'right');
      }
      await p.finish();p.dispose();
      return {rows,checks:{kept,cleared,replay,uniqueness,control},plate:show?board.toDataURL().split(',')[1]:null};
    },width===1200&&!!process.env.INK_SHOTS);
    if(plate)await writeFile(join(process.env.INK_SHOTS,'Paper-and-ink.png'),Buffer.from(plate,'base64'));
    console.log('Paper profiles',width,JSON.stringify({rows,checks},(_,v)=>typeof v==='number'?+v.toFixed(5):v));
    for(const row of rows){
      assert.equal(row.contact,0,'fresh marks start at the surface');
      assert.ok(row.early<row.settled&&row.settled<row.dry[0],'the interior stain builds over time');
      assert.ok(row.bounded&&Math.abs(row.mass-1)<.01,'the interior is a subset of the conserved stain');
      assert.equal(row.stable,0,'finishing a dry page has no effect');
    }
    const [tomoe,md,leuchtturm,rhodia,step,office]=rows;
    assert.ok(tomoe.ghost>leuchtturm.ghost&&leuchtturm.ghost>rhodia.ghost,'ghosting follows opacity');
    assert.ok(tomoe.dry[0]<md.dry[0]&&md.dry[0]<leuchtturm.dry[0],'thin paper can retain dye on its face');
    assert.ok(office.darkness>tomoe.darkness&&office.dry[0]>step.dry[0]*2,'papers of similar weight differ');
    assert.ok(office.dry[0]>office.dry[1]&&office.dry[1]>office.dry[2],'copy paper retains the pigment near its face');
    const {blood,black,kon,kiwa,kelp,blend,salix}=checks.control;
    for(const m of Object.values(checks.control))assert.ok(Math.abs(m.expected-m.copy)<.006,'the ink response travels with the dye');
    assert.ok(black.depth>kelp.depth&&blood.depth>kon.depth,'dyes differ at a fixed water dose');
    assert.ok(kiwa.depth<salix.depth&&salix.depth<kon.depth,'filtration is distinct from flow');
    assert.ok(blood.depth>blend.depth&&blend.depth>kiwa.depth,'a mixture has a local response');
    assert.ok(office.heavy>office.dry[0]&&office.darkness>office.ghost*2,'additional ink reaches the back');
    assert.ok(checks.kept&&checks.cleared===0,'interior colour stays with the sheet');
    assert.ok(checks.uniqueness>.7&&checks.replay===0,'individual fibres survive a round trip');
  }
});
