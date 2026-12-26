// SPDX-License-Identifier: GPL-3.0-only · © 2026 AIB Inc.
// Optional authoring pass. Open the running draft in the repository's Chrome
// harness, then ask the live solver to print miniature swatches at a fixed light.
import {writeFile} from 'node:fs/promises';
import {base,test} from './browser.mjs';
await test(async page=>{
  await page.goto(base+'tests/bench.html');
  const png=await page.evaluate(async()=>{
    const {Press}=await import('/src/engine.ts');
    const {formula,single}=await import('/src/mix.ts');
    const {swatch}=await import('/src/studies.ts');
    const {inks}=await import('/src/catalog.ts');
    const canvas=document.createElement('canvas'),dst=document.createElement('canvas');
    const press=new Press(canvas);press.resize(1800,1350);await press.prepare();
    dst.width=6*360;dst.height=Math.ceil(inks.length/6)*150;
    const ctx=dst.getContext('2d');
    // Five wells per row, nine rows per sheet, each 240 × 100 paper units.
    press.light(-.14,.16);
    inks.forEach((b,i)=>{
      const x=i%5*240,y=Math.floor(i/5)*100;
      const ink=formula(single(b.id));
      const marks=swatch(x+15,y+20,121,60,ink,i*23+7,7);
      marks.push([x+190,y+50,34,0,.99,.88,1,2,0,0,13.5+i,1]);
      press.deposit({ink,marks});
    });
    for(let i=0;i<32;i++)press.step(.125);
    press.dry();press.draw();await press.finish();
    inks.forEach((b,i)=>ctx.drawImage(canvas,i%5*360,Math.floor(i/5)*150,360,150,
        i%6*360,Math.floor(i/6)*150,360,150));
    press.dispose();
    return dst.toDataURL('image/webp',.94).split(',')[1];
  });
  await writeFile(new URL('../public/inks.webp',import.meta.url),Buffer.from(png,'base64'));
});
