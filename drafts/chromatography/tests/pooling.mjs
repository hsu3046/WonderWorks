// SPDX-License-Identifier: GPL-3.0-only · © 2026 AIB Inc.
// Parallel contacts with independent clocks. The illustration is drawn by
// the live solver. Canvas 2D adds only captions, rules and a tip indicator.
import {record} from './record.mjs';
await record('Ink-pooling',async()=>{
  const {Press,HZ}=await import('/src/engine.ts');
  const {Stroke}=await import('/src/brush.ts');
  const {formula,single}=await import('/src/mix.ts');
  const source=document.querySelector('#target'),p=new Press(source);
  p.resize(1800,1350);await p.prepare();
  const frame=document.createElement('canvas');frame.width=1200;frame.height=900;
  const g=frame.getContext('2d',{alpha:false});g.imageSmoothingQuality='high';
  const setup={size:43,dilute:21,flow:61,nib:2,tool:'brush'};
  const make=(id='kon')=>{
    const ink=formula(single(id));
    return {ink,s:new Stroke(setup,ink,73,true)};
  };
  const plain=make(),loaded=make();
  const presses=[0,.25,.5,1,2,4].map((t,i)=>({...make(),max:t*HZ,x:134+i*186}));
  const inks=['haha','sunset','yama'].map((id,i)=>({
    ...make(id),x:233+i*367,label:['Manyo Haha','Apache Sunset','Yama-budo'][i]
  }));
  const put=(tip,x,y,n,moving=true)=>{
    const marks=moving?tip.s.move({x,y,p:.5,t:n*1000/HZ}):[];
    if(n>0)marks.push(...tip.s.hold(1/HZ));
    if(marks.length)p.deposit({ink:tip.ink,marks});
  };
  const sans='"Avenir Next","Helvetica Neue",sans-serif';
  const dark='#172c36',blue='#214b83',muted='#556763';
  const write=(s,x,y,font,color=dark,align='left')=>{
    g.font=font;g.textAlign=align;g.fillStyle=color;g.fillText(s,x,y);
  };
  const line=y=>{g.fillStyle='#bdc5bd';g.fillRect(60,y,1080,1)};
  const indicator=(x,y)=>{
    g.beginPath();g.arc(x,y,7,0,Math.PI*2);g.strokeStyle='rgba(255,255,255,.94)';
    g.lineWidth=2;g.stroke();
  };
  window.paint=n=>{
    if(n>0)p.step(5/HZ);
    const a=Math.min(24,n),b=n<=12?n:n<=76?12:Math.min(n-64,24);
    const x=q=>283+q*34;
    if(n<=24)put(plain,x(a),211,n);
    if(n<=88)put(loaded,x(b),351,n,n<=12||n>76);
    for(const d of presses)if(n<=d.max)put(d,d.x,516,n,n===0);
    if(n<=12)for(const d of inks)put(d,d.x-128+n*256/12,721,n);
    p.draw();g.drawImage(source,0,0,1200,900);
    line(122);line(440);line(638);line(826);
    write('Ink at a standstill',59,62,'650 35px '+sans);
    write('Pilot Iroshizuku Kon-peki    /    Tomoe River 52 g/m²',61,98,'italic 23px Baskerville,serif',muted);
    write('86 px brush     ·     61% ink     ·     21% water',1140,59,'600 23px '+sans,blue,'right');
    write('Fast dry',1140,96,'500 19px '+sans,muted,'right');
    write('One stroke',60,218,'650 24px '+sans,blue);
    write('2 s hold',60,345,'650 24px '+sans,blue);
    write('at the centre',60,377,'500 19px '+sans,muted);
    if(n<24)indicator(x(a),211);
    if(n<88)indicator(x(b),351);
    for(const d of presses){
      const active=n<d.max;
      const label=d.max===0?'Tap':d.max/HZ+' s';
      write(label,d.x,610,'600 21px '+sans,active?blue:muted,'center');
      if(active)indicator(d.x,516);
    }
    for(const d of inks)write(d.label,d.x,798,'italic 26px Baskerville,serif',dark,'center');
    write('Chromatography',60,873,'italic 32px Baskerville,serif');
    const elapsed=n/HZ;
    const note=n<128?'Holding for '+elapsed.toFixed(1)+' s':'Time since release  '+(elapsed-4).toFixed(1)+' s';
    write(note,1140,872,'500 20px '+sans,muted,'right');
    return frame.toDataURL('image/png').split(',')[1];
  };
  window.stopPress=async()=>{await p.finish();p.dispose()};
  return HZ;
},hz=>hz*8);
