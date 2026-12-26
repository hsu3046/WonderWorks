// SPDX-License-Identifier: GPL-3.0-only · © 2026 AIB Inc.
// A single thumbnail strip keeps the index from loading every full-sized plate.
import {execFileSync} from 'node:child_process';
import {writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {testSheets} from '../src/testSheets.ts';

const dir=resolve(import.meta.dirname,'../docs/plates');
const run=(args,input)=>execFileSync('ffmpeg',['-nostdin','-loglevel','error',...args,'pipe:1'],{input,maxBuffer:8*1024*1024});
const frames=testSheets.map(({file})=>run(['-i',resolve(dir,file),'-vf',
  'scale=176:132:force_original_aspect_ratio=decrease:flags=lanczos,pad=176:132:(ow-iw)/2:(oh-ih)/2:color=0xF7F6EF',
  '-pix_fmt','rgb24','-frames:v','1','-f','rawvideo']));
const strip=run(['-f','rawvideo','-pix_fmt','rgb24','-s','176x132','-i','pipe:0','-vf',
  'tile=1x'+frames.length,'-frames:v','1','-c:v','mjpeg','-q:v','3','-pix_fmt','yuvj444p','-f','image2pipe'],Buffer.concat(frames));
writeFileSync(resolve(dir,'Test-strip.jpg'),strip);
console.log(frames.length+' thumbnails · '+strip.length+' bytes');
