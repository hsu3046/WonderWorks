// SPDX-License-Identifier: GPL-3.0-only · © 2026 AIB Inc.
// Compare a pressure trace and a mouse route through the actual five nibs.
// The three washes are successive passes over the same footprint.
import {record} from './record.mjs';
await record('Ink-expression',async()=>{
  const {Press,HZ}=await import('/src/engine.ts');
  const {Stroke,nibs,nibStop,penAt}=await import('/src/brush.ts');
  const {formula,single}=await import('/src/mix.ts');
  const {hand}=await import('/src/studies.ts');
  const canvas=document.querySelector('#target'),press=new Press(canvas);
  press.resize(1200,900);await press.prepare();
  const frame=document.createElement('canvas');frame.width=1200;frame.height=900;
  const g=frame.getContext('2d',{alpha:false});
  const ink=formula(single('kon')),spark=formula(single('kon'),'silver',1.28);
  const tracks=[];
  for(let i=0;i<5;i++){
    const top=195+79*i;
    const path=hand(ink,i,top,157,475,i*3);
    tracks.push({marks:path,start:5+7*i,duration:56});
    const pen=new Stroke({tool:'nib',...penAt(nibStop(i)),flow:95,dilute:6},ink,230+23*i,true);
    const marks=[];
    let t=0;
    for(let j=0;j<=360;j++){
      const u=j/360,a=u*Math.PI*6;
      const x=722+386*u+43*Math.sin(a),y=top-2+29*Math.cos(a);
      const v=.66+.34*Math.cos(a);
      t+=Math.hypot(386+43*Math.cos(a)*6*Math.PI,29*Math.sin(a)*6*Math.PI)/(v*360);
      marks.push(...pen.move({x,y,t,p:.5}));
    }
    tracks.push({marks,start:49+6*i,duration:46});
  }
  const passes=[1,2,4],washes=[];
  for(const [i,count] of passes.entries()){
    for(let k=0;k<count;k++){
      const brush=new Stroke({tool:'brush',size:54,nib:2,flow:95,dilute:64},spark,65+k,true);
      washes.push({brush,x:130+371*i,start:80+k*21,reverse:k%2});
    }
  }
  const sans='"Avenir Next",sans-serif',blue='#1b5382',muted='#52665e';
  const text=(s,x,y,font,colour=muted,align='left')=>{
    g.fillStyle=colour;g.font=font;g.textAlign=align;g.fillText(s,x,y);
  };
  const rule=y=>{g.fillStyle='#bcc5be';g.fillRect(60,y,1080,1)};
  const ease=x=>x<0?0:x>1?1:x*x*(3-2*x);
  window.paint=n=>{
    if(n)press.step(5/HZ);
    const strokes=[],wash=[];
    for(const {marks,start,duration} of tracks){
      const f=(n-start)/duration;
      if(f>=0&&f<1)strokes.push(...marks.slice(Math.floor(marks.length*f),Math.floor(marks.length*(n-start+1)/duration)));
    }
    for(const {brush,x,start,reverse} of washes){
      const t=(n-start)/18;
      if(t<0||t>1)continue;
      const u=reverse?1-t:t;
      wash.push(...brush.move({x:x+198*u,y:707-8*Math.sin(Math.PI*u),p:.5,t:1000*(n-start)/HZ}));
    }
    if(strokes.length)press.deposit({ink,marks:strokes});
    if(wash.length)press.deposit({ink:spark,marks:wash});
    const light=ease((n-180)/59)-ease((n-253)/58);
    press.light(-.34+.81*light,.36-.73*light);press.draw();
    g.drawImage(canvas,0,0);
    text('Five nib widths',60,65,'650 34px '+sans,'#1e332e');
    text('Pilot Iroshizuku Kon-peki    /    Tomoe River 52 g/m²',1140,62,'italic 24px Baskerville,serif',muted,'right');
    rule(92);
    text('Stylus pressure',155,132,'600 21px '+sans);
    text('Mouse speed and direction',722,132,'600 21px '+sans);
    for(const [i,label] of nibs.entries())text(label,60,201+79*i,'italic 28px Baskerville,serif',blue);
    rule(566);
    text('Layering wet ink',60,611,'650 25px '+sans,blue);
    text('Silver shimmer   ·   95% ink   ·   64% water',1140,609,'500 19px '+sans,muted,'right');
    for(const [i,name] of ['One pass','Two passes','Four passes'].entries()){
      text(name,229+371*i,808,'550 20px '+sans,muted,'center');
    }
    rule(833);
    text('Chromatography',60,878,'italic 31px Baskerville,serif','#1e332e');
    text('Fast dry',1140,874,'500 19px '+sans,muted,'right');
    return frame.toDataURL('image/png').split(',')[1];
  };
  window.stopPress=async()=>{await press.finish();press.dispose()};
  return HZ;
},hz=>Math.round(hz*5.5));
