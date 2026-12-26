// SPDX-License-Identifier: GPL-3.0-only · © 2026 AIB Inc.
// Each study draws one frame per simulation step in the same browser harness.
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {mkdtemp,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {test,base} from './browser.mjs';
export async function record(name,init,still){
  const dir=await mkdtemp(join(tmpdir(),'chromatography-study-'));
  console.log(dir);
  await test(async page=>{
    await page.goto(base+'tests/bench.html');
    const hz=await page.evaluate(init);
    const shot=still(hz);
    const video=spawn('ffmpeg',['-hide_banner','-loglevel','error','-nostdin','-f','image2pipe','-framerate',String(hz),
      '-vcodec','png','-i','pipe:0','-an','-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p',
      '-c:v','libx264','-crf','16','-threads','3','-preset','medium','-colorspace','bt709','-color_primaries','bt709',
      '-color_trc','bt709','-movflags','+faststart',join(dir,name+'.mp4')],{stdio:['pipe','ignore','inherit']});
    const closed=once(video,'close');
    try{
      for(let i=0;i<hz*10;i++){
        const px=Buffer.from(await page.evaluate(n=>window.paint(n),i),'base64');
        if(i===shot)await writeFile(join(dir,name+'.png'),px);
        if(!video.stdin.write(px))await once(video.stdin,'drain');
      }
      await page.evaluate(()=>window.stopPress());
    }finally{video.stdin.end()}
    assert.equal((await closed)[0],0);
  });
}
