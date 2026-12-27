// SPDX-License-Identifier: GPL-3.0-only · © 2026 AIB Inc.
import {record} from './record.mjs';
await record('Water-ratios',async()=>{
  const {Press,HZ}=await import('/src/engine.ts');
  const {Stroke}=await import('/src/brush.ts');
  const {Drop,flight}=await import('/src/drop.ts');
  const drops=[];
  const {single,formula}=await import('/src/mix.ts');
  const el=document.querySelector('#target'),p=new Press(el);
  p.resize(1800,1350);await p.prepare();
  const frame=document.createElement('canvas');frame.width=1200;frame.height=900;
  const g=frame.getContext('2d',{alpha:false});
  g.imageSmoothingQuality='high';
  const ink=formula(single('kon'));
  const rows=[0,35,70,90].map((dilute,i)=>{
    const data={flow:100,nib:2,dilute};
    return {y:217+168*i,dilute,brush:new Stroke({...data,tool:'brush',size:42},ink,73),
      drop:new Stroke({...data,tool:'drop',size:40},ink,21)};
  });
  const sans='"Avenir Next","Helvetica Neue",sans-serif';
  const dark='#182e3d',blue='#195b91',faint='#566764';
  const text=(s,x,y,font,c=dark,align='left')=>{
    g.fillStyle=c;g.font=font;g.textAlign=align;g.fillText(s,x,y);
  };
  window.paint=n=>{
    if(n>0)p.step(5/HZ);
    if(n<=24){
      const marks=[];
      for(const row of rows){
        const t=n/24;
        marks.push(...row.brush.move({x:259+540*t,y:row.y+18-36*Math.sin(Math.PI*t),t:n*1000/HZ,p:.5}));
        if(n===24-Math.round(flight*HZ)){
          const [d]=row.drop.move({x:1012,y:row.y,t:n*1000/HZ,p:.5});
          drops.push(new Drop(d,ink,n/HZ));
        }
      }
      p.deposit({ink,marks});
    }
    for(const drop of drops){
      const marks=drop.take(n/HZ);
      if(marks.length)p.deposit({marks,ink});
    }
    p.draw(drops,n/HZ);g.drawImage(el,0,0,1200,900);
    g.fillStyle='#bec4bf';
    for(const y of [127,810])g.fillRect(61,y,1078,1);
    text('How water changes a stroke',60,67,'650 35px '+sans);
    text('Pilot Iroshizuku Kon-peki    /    Tomoe River 52 g/m²',62,103,'italic 23px Baskerville,serif',faint);
    text(n<24?'Painting':'Time since release  '+((n-24)/HZ).toFixed(1)+' s',1139,67,'600 26px '+sans,blue,'right');
    text('Fast dry',1139,103,'500 19px '+sans,faint,'right');
    for(const row of rows)text(row.dilute+'%',151,row.y+12,'italic 42px Baskerville,serif',blue,'right');
    text('Chromatography',60,863,'italic 31px Baskerville,serif');
    text('84 px brush      ·      80 px dropper      ·      100% ink',1139,862,'500 19px '+sans,faint,'right');
    return frame.toDataURL('image/png').split(',')[1];
  };
  window.stopPress=async()=>{await p.finish();p.dispose()};
  return HZ;
},hz=>24+hz*2);
