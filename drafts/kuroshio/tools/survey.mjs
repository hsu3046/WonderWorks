// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { writeFile } from 'node:fs/promises';
import { launch, base, out } from './look.mjs';

export async function still(page,seconds,eye,quality=.97) {
  const jpeg=await page.evaluate(({seconds,eye,quality})=>{
    window.dispatchEvent(new CustomEvent('kuroshio:frame',{detail:{seconds,eye}}));
    return document.querySelector('canvas').toDataURL('image/jpeg',quality).split(',')[1];
  },{seconds,eye,quality});
  return Buffer.from(jpeg,'base64');
}
export async function load(page,width,height){
  await page.setViewport({width,height,deviceScaleFactor:1});
  await page.goto(base+'?film',{waitUntil:'load'});
  await page.waitForSelector('#scene canvas',{timeout:30000});
  await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
}
if (process.argv[1]===import.meta.filename) {
  const {browser,page,errors}=await launch();
  try {
    const [width,height,...frames]=process.argv.slice(2);
    await load(page,+width,+height);
    for (const cmd of frames) {
      const [name,time,x='0',y='0',approach='0']=cmd.split(':');
      const jpeg=await still(page,+time,{x:+x,y:+y,approach:+approach});
      await writeFile(out+'/'+name+'.jpg',jpeg);
    }
    console.log('Frames saved',frames.length);
    if(errors.length)throw Error(JSON.stringify(errors));
  } finally {await browser.close()}
}
