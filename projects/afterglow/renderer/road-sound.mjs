// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Feed stereo 44.1 kHz f32le from gecop's CC0 Highway drive interior
// https://freesound.org/people/gecop/sounds/521766/ (see README).
import {readFileSync} from 'node:fs';
import {duration} from '../src/time.ts';
import {joints, speed, wheelbase} from '../src/live/route.ts';

const raw=readFileSync(0);
const input=new Float32Array(raw.buffer,raw.byteOffset,raw.byteLength/4);
const hz=44100,length=hz*duration,overlap=hz*8;
if(input.length<2*(hz+length+overlap))throw Error('Expected at least 49 s of stereo cabin audio');
const pcm=new Float32Array(length*2);

// Overlap the take at a different point than the music loop. Filtering before
// the splice keeps the microphone's room tone intact across the boundary.
for(let side=0;side<2;side++){
  let rumble=0,low=0,body=0,air=0;
  for(let i=0;i<length+overlap;i++){
    const u=input[2*(i+hz)+side];
    rumble+=.003*(u-rumble);
    low+=.022*(u-rumble-low);
    body+=.028*(low-body);
    air+=.27*(u-rumble-air);
    const j=i%length;
    const t=((j+length-hz*13)%length)/hz;
    // Modulate the real cabin resonances. Broad, overlapping pressure changes
    // at the two axles replace the isolated synthetic knocks.
    let load=0;
    for(const [position,strength,which] of joints){
      const dt=t-position/speed;
      if(dt<-.45||dt>.8)continue;
      const spread=.087+.048*(1-strength);
      const front=Math.exp(-(((dt-.031)/spread)**2));
      const rear=Math.exp(-(((dt-wheelbase/speed-.046)/(spread*1.43))**2));
      load+=strength*(front+.49*rear)*(1+(side===0?-1:1)*which*.12);
    }
    const sample=.32*(u-rumble)+.68*air+(.09+.71*load)*(body-.28*low);
    const theta=Math.min(1,j/overlap)*Math.PI/2;
    const gain=i<length?Math.sin(theta):Math.cos(theta);
    pcm[2*((j+length-13*hz)%length)+side]+=.55*sample*gain;
  }
}
process.stdout.write(Buffer.from(pcm.buffer));
