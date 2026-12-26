// SPDX-License-Identifier: GPL-3.0-only · © 2026 AIB Inc.
// Dye mass measures the painted outline independently of wet paper, sheen
// and the threshold at which an individual mica platelet catches the light.
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {writeFile} from 'node:fs/promises';
import {base,test} from './browser.mjs';

await test(async page=>{
  await page.goto(base+'tests/bench.html');
  for(const viewport of [1200,390]){
    await page.setViewport({width:viewport,height:900});
    const {result,plate}=await page.evaluate(async capture=>{
      const {Press,HZ}=await import('/src/engine.ts');
      const {formula,single}=await import('/src/mix.ts');
      const {Stroke}=await import('/src/brush.ts');
      const canvas=document.querySelector('#target'),p=new Press(canvas);
      p.resize(1200,900);await p.prepare();
      const gl=canvas.getContext('webgl2'),ink=formula(single('kon'),'auto');
      const scale=p.width/1200,w=Math.round(336*scale),h=p.height;
      const rows=[[89,0,1],[241,21,1],[393,65,1],[545,90,1],[697,64,4]];
      function line(y,dilute,k,nib=false){
        const s=new Stroke({tool:nib?'nib':'brush',size:42,nib:2,flow:95,dilute},ink,73+k,true);
        const marks=[];
        for(let j=0;j<=36;j++){
          const u=j/36;
          marks.push(...s.move({x:200+800*(k%2?1-u:u),y:y+(nib?(u-.5)*108:0),p:.5,t:1000*u}));
        }
        p.deposit({ink,marks});
      }
      const buffer=new Float32Array(w*h*4);
      const profile=()=>{
        p.renderer.setRenderTarget(p.film[p.front]);
        const mass=new Float32Array(w*h);
        for(const k of [1,2,3]){
          gl.readBuffer(gl.COLOR_ATTACHMENT0+k);
          gl.readPixels(Math.round(432*scale),0,w,h,gl.RGBA,gl.FLOAT,buffer);
          for(let i=0;i<w*h;i++)mass[i]+=buffer[4*i+3];
        }
        gl.readBuffer(gl.COLOR_ATTACHMENT0);p.renderer.setRenderTarget(null);
        if(gl.getError()!==gl.NO_ERROR)throw Error('Unable to sample the painted outline');
        const width=(y,dilute,radius)=>{
          let count=0;
          const a=Math.round((y-radius)*scale),b=Math.round((y+radius)*scale);
          for(let j=a;j<b;j++)for(let i=0;i<w;i++)
            count+=mass[(h-1-j)*w+i]>.045*(1-dilute/100);
          return +(count/(w*scale)).toFixed(2);
        };
        const brush=rows.map(([y,d])=>width(y,d,74));
        const pair=width(832,90,50);
        let bridged=0;
        for(let i=0;i<w;i++){
          const y=Math.floor(832.5*scale+(i-w/2)*108/800);
          bridged+=mass[(h-1-y)*w+i]>.0045;
        }
        return {brush,pair,bridged:bridged/w};
      };
      const trials=[],detail=document.createElement('canvas');
      const g=capture?detail.getContext('2d',{alpha:false}):null;
      const sans='"Avenir Next","Helvetica Neue",sans-serif',pine='#145955',inkText='#1b322f',muted='#58675f';
      const text=(title,x,y,font,colour=inkText,align='left')=>{
        g.font=font;g.textAlign=align;g.fillStyle=colour;g.fillText(title,x,y);
      };
      const rule=y=>{g.fillStyle='#c7cac0';g.fillRect(52,y,1096,1)};
      const columns=[.25,1,2,8];
      const {drying}=await import('/src/drying.ts');
      const {Pad,opening}=await import('/src/pad.ts');
      if(g){
        detail.width=1800;detail.height=1350;g.scale(1.5,1.5);
        g.fillStyle='#f6f4ec';g.fillRect(0,0,1200,900);
        text('How the edge moves',52,65,'650 36px '+sans);
        text('Four wet passes     ·     84 px brush     ·     95% ink load     ·     64% water',54,104,'500 19px '+sans,muted);
        text('Pilot Iroshizuku Kon-peki',1148,62,'italic 28px Baskerville,serif',inkText,'right');
        text('Tomoe River    /    52 g/m²',1148,101,'500 18px '+sans,muted,'right');
        rule(133);
        for(const [i,t] of columns.entries())text(t+' s',311+i*236,181,'600 24px '+sans,muted,'center');
        text('Time',54,181,'600 19px '+sans,muted);
        // Keep the camera on the original lower edge. Each crop captures
        // the same fibres directly from the renderer at sixfold scale.
        p.view(.5,740/900,6);
      }
      for(const {rate:speed,name} of drying){
        p.clear();
        for(const [y,dilute,count] of rows)for(let k=0;k<count;k++)line(y,dilute,k);
        // Two nearby pen lines leave a small dry gap across the sampled area.
        line(826,90,0,true);line(839,90,0,true);
        const start=profile(),pad=new Pad(p,opening());
        pad.wet=true;
        // Follow onset, the rising meniscus and the final outline, with
        // identical real frame times for all three drying speeds.
        const times=[.125,.25,.5,1,2,3,4,5,8];
        let tick=0;
        const frames=times.map(t=>{
          while(tick<t*HZ){pad.move(speed,0,0);tick++}
          const values=profile();
          if(g&&columns.includes(t)){
            const x=200+columns.indexOf(t)*236,y=207+trials.length*188;
            if(t===columns[0])text(name,54,y+64,'650 22px '+sans,pine);
            p.draw();
            g.drawImage(canvas,432,360,336,180,x,y,224,120);
            text(values.brush[4].toFixed(2)+' px',x+112,y+150,'600 20px '+sans,inkText,'center');
          }
          if(speed===12&&pad.wet)throw Error('Instant dry left the sheet wet');
          return values;
        });
        const growth=frames.map(frame=>+(frame.brush[4]-start.brush[4]).toFixed(2));
        trials.push({speed,start,growth,set:frames[7],late:frames[8]});
      }
      if(g){
        rule(773);
        text('Each view follows the same fibres at the bottom of the stroke.',54,818,'550 20px '+sans,inkText);
        text('Numbers show the full mean width across the central 336 px. Starting width '+trials[0].start.brush[4].toFixed(2)+' px.',54,854,'500 18px '+sans,muted);
        text('Chromatography',1148,851,'italic 30px Baskerville,serif',pine,'right');
      }
      await p.finish();p.dispose();
      return {result:trials,plate:g?detail.toDataURL('image/png').split(',')[1]:null};
    },!!process.env.INK_SHOTS&&viewport===1200);
    if(plate)await writeFile(join(process.env.INK_SHOTS,'Ink-timing.png'),Buffer.from(plate,'base64'));
    const [normal,fast,instant]=result.map(t=>t.growth);
    for(const {speed,start,growth,set,late} of result){
      console.log('Outline widths',viewport,speed,JSON.stringify({start,growth,set,late}));
      for(const [i,width] of late.brush.entries()){
        const change=width-start.brush[i];
        assert.ok(change>-.4&&change<(i<2?1.65:7.25),'colour remains close to the painted area');
        assert.ok(Math.abs(width-set.brush[i])<.6,'no continuing lateral expansion');
      }
      if(speed!==12)assert.ok(late.brush[3]>start.brush[3]+.65,'a dilute edge still wicks');
      assert.ok(late.pair-start.pair<3.3&&late.bridged<.02,'nearby nib strokes retain the paper between them');
    }
    assert.ok(normal[3]<.7&&normal[4]>normal[3]+.5&&normal[5]>normal[4]+.6,
      'Normal keeps advancing gently from the first through the third second');
    assert.ok(fast[2]>normal[2]+1&&fast[3]>fast[2]+.85,'Fast dry rises over the first second');
    assert.ok(instant[0]<1&&instant.every(n=>n===instant[0]),'Instant dry fixes a wet overlap within four ticks');
    assert.ok(Math.abs(fast[3]-fast[8])<.5,'Fast dry pins early');
    assert.ok(Math.abs(normal.at(-1)-fast.at(-1))<1.5,'the two gradual settings keep similar outlines');
  }
});
