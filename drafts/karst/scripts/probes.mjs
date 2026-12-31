// SPDX-License-Identifier: GPL-3.0-only
// Sample positions in (east, downstream, elevation) metres directly from the
// same code that drives the WebGL view. Last column identifies the traveller.
import {inflateSync} from 'node:zlib';
import {readFileSync} from 'node:fs';
import {Explorer, Passage, last, observations, random} from '../src/route.ts';
import {fauna, along} from '../src/schools.ts';

const read=name=>readFileSync(new URL('../public/karst/'+name,import.meta.url));
const p=new Passage(JSON.parse(read('cave.json')),new Int16Array(inflateSync(read('clearance.bin')).buffer));
const samples=[], rng=random(9835);
for(let s=0;s<=last;s+=.025) samples.push(p.axis(s),s,p.height(s),1);
const view=new Explorer(p);
for(const note of observations){
  view.observe(note);
  samples.push(view.x,view.s,view.y,2);
}
for(const group of fauna(p)) for(const track of group.tracks) for(let j=0;j<172;j++){
  const q=along(p,track,2*Math.PI*j/172);
  samples.push(q.x,q.s,q.y,track.bat?3:4);
}
for(let s=0;s<=last;s++) for(let k=0;k<6;k++){
  view.visit(s);
  view.yaw=rng()*6.283;
  const input={side:0,ahead:1,fast:true,rise:rng()<.33?-1:rng()<.5?1:0};
  for(let i=0;i<48;i++){
    view.update(.074,input);
    samples.push(view.x,view.s,view.y,5);
  }
}
process.stdout.write(Buffer.from(new Float32Array(samples).buffer));
