// SPDX-License-Identifier: GPL-3.0-only · © 2026 AIB Inc.
// Each strip is the same deposit at the same paper coordinates. The three
// clocks advance independently. Crop after the simulation, never retime it.
import {record} from './record.mjs';
await record('Ink-motion',async()=>{
  const {Press,HZ}=await import('/src/engine.ts');
  const {drying}=await import('/src/drying.ts');
  const {Pad,opening}=await import('/src/pad.ts');
  const {Stroke}=await import('/src/brush.ts');
  const {formula,single,tint}=await import('/src/mix.ts');
  const {Drop,fallHeight}=await import('/src/drop.ts');
  const {pipette}=await import('/src/icons.ts');
  const frame=document.createElement('canvas');frame.width=1200;frame.height=900;
  const g=frame.getContext('2d',{alpha:false});g.imageSmoothingQuality='high';
  const setup={tool:'brush',nib:2,size:43,flow:61,dilute:21};
  const ink=formula(single('kon')),brush=new Stroke(setup,ink,73,true);
  const marks=[];
  for(let i=0;i<=24;i++)marks.push(...brush.move({x:241+815*i/24,y:183,p:.5,t:i*1000/HZ}));
  const rows=[];
  for(const {rate:speed,name} of drying){
    const el=document.createElement('canvas'),p=new Press(el);
    p.resize(1200,900);await p.prepare();p.deposit({ink,marks});
    const pad=new Pad(p,opening());pad.wet=true;
    rows.push({p,pad,el,speed,name});
  }
  const events=[];
  const y=714;
  const samples=[['chivor','Emerald of Chivor'],['haha','Manyo Haha'],['kon','Kon-peki'],
    ['yama','Yama-budo'],['sunset','Apache Sunset']];
  for(const [i,[id,name]] of samples.entries()){
    const ink=formula(single(id));
    const x=301+190*i,start=18+i*49;
    const dropper=new Stroke({...setup,tool:'drop',size:61,flow:89,dilute:8},ink,73+i,true);
    const [mark]=dropper.move({x,y,p:.5,t:start*1000/HZ});
    const drop=new Drop(mark,ink,start/HZ);
    const image=new Image();
    const svg=pipette.replace('var(--ink)',()=>tint(ink.od)).replace('<svg ','<svg width="60" height="252" ');
    image.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);await image.decode();
    events.push({image,name,start,x,drop,ink});
  }
  const sans='"Avenir Next","Helvetica Neue",sans-serif';
  const dark='#182f38',blue='#194f80',soft='#536960';
  const text=(s,x,y,font,color=dark,align='left')=>{
    g.font=font;g.textAlign=align;g.fillStyle=color;g.fillText(s,x,y);
  };
  const rule=y=>{g.fillStyle='#bcc5be';g.fillRect(60,y,1080,1)};
  const ease=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
  window.paint=n=>{
    if(n>0)for(const {pad,speed} of rows)pad.move(speed,0,0);
    const drops=[];
    for(const {start,drop,ink} of events)if(n>=start&&!drop.complete){
      const dose=drop.take(n/HZ);
      if(dose.length)rows[1].p.deposit({ink,marks:dose});
      drops.push(drop);
    }
    for(const {p,speed} of rows)p.draw(speed===5?drops:undefined,n/HZ);
    g.drawImage(rows[1].el,0,0);
    for(const [i,{el,name}] of rows.entries()){
      const cy=183+i*121;
      g.drawImage(el,0,123,1200,120,0,cy-60,1200,120);
      text(name,174,cy+5,'620 25px '+sans,blue,'right');
    }
    rule(116);rule(493);rule(834);
    text('How an edge develops',59,57,'650 34px '+sans);
    text('Pilot Iroshizuku Kon-peki    /    Tomoe River 52 g/m²',61,94,'italic 23px Baskerville,serif',soft);
    text('Time elapsed  '+(n/HZ).toFixed(1)+' s',1140,57,'600 26px '+sans,blue,'right');
    text('86 px brush     ·     61% ink     ·     21% water',1140,93,'500 19px '+sans,soft,'right');
    text('Dropper',60,575,'650 27px '+sans,blue);
    text('Fast dry',61,609,'500 19px '+sans,soft);
    for(const {image,name,start,x,drop} of events){
      const age=n-start;
      if(age>=-16&&age<=24){
        g.save();
        g.globalAlpha=ease((age+16)/9)*ease((24-age)/12);
        const offset=7*(1-ease((age+16)/10))+12*ease((age-10)/12);
        g.translate(x,y-fallHeight-1.14*(4+.239*drop.mark[2])-offset);
        g.rotate(Math.PI*24/180);
        g.shadowColor='rgba(19,38,37,.2)';g.shadowBlur=4;g.shadowOffsetY=3;g.shadowOffsetX=1;
        g.drawImage(image,-10,-84,20,84);g.restore();
      }
      text(name,x,811,'italic 22px Baskerville,serif',n<start?soft:dark,'center');
    }
    text('Chromatography',59,878,'italic 31px Baskerville,serif');
    text('122 px dropper     ·     89% ink     ·     8% water',1140,875,'500 19px '+sans,soft,'right');
    return frame.toDataURL('image/png').split(',')[1];
  };
  window.stopPress=async()=>{for(const {p} of rows){await p.finish();p.dispose()}};
  return HZ;
},hz=>Math.round(hz*2.3));
