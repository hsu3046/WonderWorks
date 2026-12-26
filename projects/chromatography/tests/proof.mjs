// SPDX-License-Identifier: GPL-3.0-only · © 2026 AIB Inc.
import {base,test} from './browser.mjs';
import {writeFile,mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const dir=await mkdtemp(join(tmpdir(),'chromatography-proof-'));
console.log(dir);
await test(async page=>{
  await page.goto(base+'tests/bench.html');
  await page.evaluate(async()=>{
    const {Press,HZ}=await import('/src/engine.ts');
    const {formula,single}=await import('/src/mix.ts');
    const {Stroke}=await import('/src/brush.ts');
    const {print}=await import('/src/studies.ts');
    const {papers}=await import('/src/catalog.ts');
    const canvas=document.querySelector('#target');
    const press=new Press(canvas);press.resize(1200,900);await press.prepare();
    // Twenty-two stops along one pressure-free mouse gesture. Keep its
    // original path, paper ruling and ink for future visual comparisons.
    window.pauseCurve=async()=>{
      press.clear();press.ruling=2;press.stock(papers[0]);press.light(-.34,.36);
      const ink=formula(single('kiwa'));
      const brush=new Stroke({size:56,tool:'brush',flow:74,dilute:10,nib:2},ink,82,true);
      let n=0;
      const put=(x,y,move)=>{
        if(n)press.step(5/HZ);
        const marks=move?brush.move({x,y,p:.5,t:n*1000/HZ}):[];
        if(n++)marks.push(...brush.hold(1/HZ));
        if(marks.length)press.deposit({ink,marks});
      };
      const points=[[865,332],[791,371],[717,417],[636,401],[566,326],[503,244],[411,220],
        [323,235],[231,283],[169,358],[146,445],[181,533],[239,610],[320,655],[411,671],
        [488,685],[561,720],[648,734],[756,702],[866,679],[941,649],[1021,623]];
      for(const [i,[x,y]] of points.entries()){
        const [a,b]=points[i-1]??points[i];
        for(let j=1;j<=6;j++){
          const t=1-(1-j/6)**1.7;
          put(a+(x-a)*t,b+(y-b)*t,true);
        }
        for(let j=0;j<11;j++)put(x,y,false);
      }
      for(let k=0;k<64;k++)press.step(5/HZ);
      press.dry();press.draw();await press.finish();
      const image=canvas.toDataURL('image/png').split(',')[1];
      press.ruling=0;
      return image;
    };
    window.capture=async (plate,id,stock,n,full,flip,blot,angle)=>{
      press.stock(papers[stock]);press.back=flip;
      print(press,{plate,ink:formula(single(id)),second:formula(single('yama'))});
      for(let i=0;i<n;i++)press.step(5/HZ);
      if(blot)press.dry();
      press.light(...angle);press.draw();
      await press.finish();
      if(!full)return canvas.toDataURL('image/png').split(',')[1];
      const blob=await press.png();
      const url=await new Promise((resolve,reject)=>{
        const reader=new FileReader();
        reader.onerror=()=>reject(reader.error);
        reader.onload=()=>resolve(reader.result);reader.readAsDataURL(blob);
      });
      return url.split(',')[1];
    };
  });
  async function plate(name,plate='swab',ink='chivor',stock=0,ticks=121,full=false,flip=false,blot=true,angle=[-.34,.36]){
    const data=await page.evaluate((...args)=>window.capture(...args),plate,ink,stock,ticks,full,flip,blot,angle);
    await writeFile(join(dir,name+'.png'),Buffer.from(data,'base64'));
  }
  const curve=await page.evaluate(()=>window.pauseCurve());
  await writeFile(join(dir,'Kiwa-guro.png'),Buffer.from(curve,'base64'));
  await plate('Tomoe');await plate('Office','swab','chivor',5);
  await plate('Midori','swab','chivor',1);
  await plate('Leuchtturm','swab','chivor',2);await plate('Step','swab','chivor',4);
  await plate('Rhodia','swab','chivor',3);await plate('Sailor','swab','haha');
  await plate('TomoeBack','swab','chivor',0,121,false,true);
  await plate('OfficeBack','swab','chivor',5,121,false,true);
  await plate('Dyes','meeting','chivor',0,108,false,false,false);
  await plate('Lilacs','lilacs');
  await plate('Tide','tide','chivor',0,110,true,false,false,[-.21,.34]);
  await plate('Separation','swab','haha',0,126,true);
  await plate('Ink-chart','archive','chivor',0,128,true);
});
