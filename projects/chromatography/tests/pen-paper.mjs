// SPDX-License-Identifier: GPL-3.0-only · © 2026 AIB Inc.
// Four inks appear in the same writing comparison on all three papers.
// See docs/INK.md for the samples and sampling procedure. No network access.
import {test,base} from './browser.mjs';
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {join} from 'node:path';

// Paper-relative dark writing samples and coloured reverse area / front area.
// These rounded photographic cues are regression targets, not colour standards.
const references=[
  [['2d575c',8.8],['933936',0],['cb6457',0],['d2a64b',0]],
  [['386164',.1],['8c3d3b',0],['d67464',0],['e2bb52',0]],
  [['1a6f7b',64.8],['903c39',4.4],['da7568',1.4],['dfba5e',4.6]],
];

await test(async page=>{
  await page.goto(base+'tests/bench.html');
  for(const width of [1200,390]){
    await page.setViewport({width,height:900});
    const {plate,rows}=await page.evaluate(async makePlate=>{
      const {Press,HZ}=await import('/src/engine.ts');
      const {formula,single}=await import('/src/mix.ts');
      const {papers,bottles}=await import('/src/catalog.ts');
      const {hand}=await import('/src/studies.ts');
      const surface=document.querySelector('#target'),p=new Press(surface);
      p.resize(2400,1800);await p.prepare();
      const nibs=['EF','F','M','B','Flex'];
      const samples=[['chivor',4],['copper',1],['lustre',2],['sands',2],
        ['fire',1],['nitrogen',0],['autumn',1],['caffe',2]];
      const marks=samples.map(([id,grade],i)=>{
        const ink=formula(single(id));
        return {ink,marks:hand(ink,grade,98+78*i,417,325,7)};
      });
      const crop=document.createElement('canvas');
      crop.width=368;crop.height=78;
      const read=crop.getContext('2d',{willReadFrequently:true});
      const percentile=(a,u)=>a.sort((x,y)=>x-y)[Math.floor((a.length-1)*u)];
      // Light paper, grey shadows and dots should not count as coloured ink.
      function sample(id){
        const data=read.getImageData(0,0,368,78).data;
        const white=[0,1,2].map(k=>{
          const channel=[];
          for(let i=k;i<data.length;i+=4)channel.push(data[i]);
          return percentile(channel,.82);
        });
        const hits=[];
        for(let i=0;i<data.length;i+=4){
          const r=Math.min(1,data[i]/white[0]),g=Math.min(1,data[i+1]/white[1]),b=Math.min(1,data[i+2]/white[2]);
          const chroma=id==='chivor'?.6*g+.4*b-r:id==='sands'?r-b:
            id==='nitrogen'||id==='fire'?b-r:r-g;
          if(chroma>.12)hits.push([r,g,b,r+g+b]);
        }
        hits.sort((a,b)=>a[3]-b[3]);
        const band=hits.slice(Math.floor(.09*hits.length),1+Math.floor(.27*hits.length));
        const rgb=band.length?[0,1,2].map(k=>Math.round(255*percentile(band.map(row=>row[k]),.5))):null;
        return {count:hits.length,rgb};
      }
      const stocks=[papers[3],papers[4],papers[5]];
      const board=document.createElement('canvas');
      board.width=2048;board.height=1536;
      const g=board.getContext('2d');
      const pine='#0b5a56',ink='#172e2c',muted='#566762',sans='"Avenir Next",sans-serif',serif='Baskerville,serif';
      const label=(s,x,y,font,colour=ink,align='left')=>{
        g.font=font;g.fillStyle=colour;g.textAlign=align;g.fillText(s,x,y);
      };
      const rule=y=>{g.fillStyle='#c9cec3';g.fillRect(60,y,1928,1.5)};
      const top=i=>250+145*i;
      if(makePlate){
        g.fillStyle='#f8f7f1';g.fillRect(0,0,2048,1536);
        label('Writing on three papers',60,91,'bold 62px '+serif);
        label('Chromatography',1988,88,'italic 45px '+serif,pine,'right');
        rule(124);
        label('Ink and nib',60,180,'600 32px '+sans,pine);
        label('Shimmer as bottled',60,219,'500 23px '+sans,muted);
        samples.forEach(([id,grade],i)=>{
          const info=bottles.get(id);
          label(info.name,60,top(i)+57,'600 29px '+sans);
          label(info.maker+'  /  '+nibs[grade],60,top(i)+94,'500 23px '+sans,muted);
        });
      }
      const rows=[];
      for(const [j,stock] of stocks.entries()){
        p.stock(stock);p.clear();
        const x=370+548*j;
        // Capture the unmarked margins at the exact position and scale of
        // each line. The neighbouring writing lives outside the cropped strip.
        if(makePlate)for(const back of [false,true]){
          p.back=back;p.draw();
          for(let i=0;i<samples.length;i++){
            const y=top(i);
            g.drawImage(surface,back?872:792,118+156*i-97,736,350,x+(back?263:0),y,257,122);
          }
        }
        for(const layer of marks)p.deposit(layer);
        for(let i=0;i<128;i++)p.step(5/HZ);
        p.dry();
        if(makePlate){
          label(stock.name,x,180,'600 32px '+sans,pine);
          label(stock.label,x+520,180,'500 24px '+sans,muted,'right');
          label('Front',x,219,'500 23px '+sans,muted);
          label('Reverse',x+263,219,'500 23px '+sans,muted);
        }
        const sides=[];
        for(const reverse of [false,true]){
          p.back=reverse;p.draw();
          sides.push(samples.map(([id],i)=>{
            const sx=reverse?872:792,sy=118+156*i;
            read.drawImage(surface,sx,sy,736,156,0,0,368,78);
            if(makePlate){
              const left=x+(reverse?263:0),y=top(i);
              g.drawImage(surface,sx,sy,736,156,left,y+34,257,54);
            }
            return sample(id);
          }));
        }
        rows.push(samples.map(([id],i)=>({
          id,rgb:sides[0][i].rgb,back:100*sides[1][i].count/Math.max(1,sides[0][i].count),
        })));
      }
      if(makePlate){
        rule(1428);
        label('The same stroke and light on every sheet. Each right-hand sample shows the other side of the paper.',60,1491,'500 26px '+sans,muted);
        label('Eight writing inks',1988,1491,'italic 31px '+serif,pine,'right');
      }
      await p.finish();p.dispose();
      return {rows,plate:makePlate?board.toDataURL().split(',')[1]:null};
    },width===1200&&!!process.env.INK_SHOTS);
    if(plate)await writeFile(join(process.env.INK_SHOTS,'Writing-on-paper.png'),Buffer.from(plate,'base64'));
    let colour=0,transfer=0;
    for(const [j,row] of rows.entries()){
      for(const sample of row)assert.ok(sample.rgb?.length===3,'a readable front on every stock');
      for(const [i,[hex,ratio]] of references[j].entries()){
        const {rgb,back}=row[i];
        for(let k=0;k<3;k++)colour+=Math.abs(rgb[k]-parseInt(hex.slice(k*2,k*2+2),16));
        transfer+=Math.abs(back-ratio);
      }
    }
    const summary={rgbError:colour/36,areaError:transfer/12,
      backs:rows.map(row=>row.map(s=>s.back)),front:rows.map(row=>row.map(s=>s.rgb))};
    console.log('Writing samples',width,JSON.stringify(summary,(_,n)=>typeof n==='number'?+n.toFixed(2):n));
    assert.ok(summary.rgbError<14,'paper-relative tones stay close to the four paired writing samples');
    assert.ok(summary.areaError<5,'strong bleed is localised to the loaded flex stroke');
    const [rhodia,step,office]=rows;
    assert.ok(office[0].back>35&&rhodia[0].back>step[0].back,'Chivor retains coloured flecks on Rhodia');
    for(let i=1;i<=3;i++)assert.ok(office[i].back>.08&&office[i].back<15&&step[i].back<1,'isolated marks under ordinary nibs');
    assert.ok(office[4].back>office[5].back,'Fire & Ice reaches more of the reverse than the fine Nitrogen sample');
  }
});
