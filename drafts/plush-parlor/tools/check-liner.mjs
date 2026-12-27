// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Follow the same points on the inside of the prize well on two 36-pose walks.
// This catches a backing plate accidentally sharing the depth of the pink enamel.
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { writeFileSync } from 'node:fs';
import { openPage } from './browser.mjs';
import { extension,field } from '../src/bay.ts';

const url=pathToFileURL(resolve(process.argv[2]??'dist/Plush-Parlor.html'));
url.search='?manual&preview';
const page=await openPage(url.href,{width:1536,height:940,limit:100});
try{
  await page.waitFor('!!window.game?.loop');
  const {proof,...stats}=await page.evaluate(({side,lipZ,lipX,wing})=>{
    const v=game.view,c=v.camera,source=v.renderer.domElement;
    const canvas=document.createElement('canvas');
    canvas.width=source.width;canvas.height=source.height;
    const ctx=canvas.getContext('2d',{willReadFrequently:true});
    const crop=document.createElement('canvas');
    crop.width=720;crop.height=288;
    const grid=crop.getContext('2d');
    const project=(x,y)=>{
      const p=c.position.clone().set(x,y,lipZ).project(c);
      return [Math.floor((1+p.x)*.5*source.width),Math.floor((1-p.y)*.5*source.height)];
    };
    let old=[],jumps=0,spatial=0,pink=0,samples=0;
    for(const centre of [0,-wing])for(let i=0;i<36;i++){
      Object.assign(v.aim,{walk:centre+1.61*Math.tan((i-18)*.0029),elevation:.273+i*.00088,zoom:1.05});
      v.draw(0,true);ctx.drawImage(source,0,0);
      const [x,y]=project((lipX-side)/2,-.042);
      if(i%18===1)grid.drawImage(source,x-180,y-72,360,144,360*Math.floor(i/18),centre===0?0:144,360,144);
      const pixels=ctx.getImageData(x-156,y-14,312,28).data;
      const tones=[];
      for(let row=0;row<10;row++)for(let col=0;col<175;col++){
        // At the centre of the wider game the near chrome post hides the
        // right edge. Move the strip left by 20 mm for that oblique view.
        const [tx,ty]=project(-side+(centre===0?.032:.052)+col*.001,-.033-row*.002);
        const sx=tx-x+156,sy=ty-y+14;
        if(sx<0||sx>=312||sy<0||sy>=28)throw Error('Sample outside the measured strip');
        const offset=4*(sy*312+sx),tone=pixels[offset]-pixels[offset+1];
        if(col>0&&Math.abs(tone-tones.at(-1))>32)spatial++;
        if(i>0&&Math.abs(tone-old[tones.length])>32)jumps++;
        if(tone>42)pink++;
        samples++;tones.push(tone);
      }
      old=tones;
    }
    return {samples,pink,jumps,spatial,proof:crop.toDataURL().split(',')[1]};
  },{...field,wing:extension.width/2});
  if(process.argv[3])writeFileSync(process.argv[3],Buffer.from(proof,'base64'));
  console.log(stats);
  assert.equal(stats.samples,126000);
  assert.ok(stats.pink>=stats.samples*.995,'the enamel should still be visible');
  assert.ok(stats.jumps<stats.samples*.001&&stats.spatial<stats.samples*.001,'flicker on the back of the chute');
  assert.deepEqual(page.problems,[]);
}finally{page.close();}
