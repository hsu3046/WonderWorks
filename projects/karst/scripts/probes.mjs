// SPDX-License-Identifier: GPL-3.0-only
// Sample positions in (east, downstream, elevation) metres directly from the
// same code that drives the WebGL view. Last column identifies the traveller.
import {inflateSync} from 'node:zlib';
import {readFileSync} from 'node:fs';
import {Explorer, Passage, bank, bend, returnOffset, last, observations, random} from '../src/route.ts';
import {fauna, along, flight, roosts} from '../src/schools.ts';

const read=name=>readFileSync(new URL('../public/karst/'+name,import.meta.url));
const p=new Passage(JSON.parse(read('cave.json')),new Int16Array(inflateSync(read('clearance.bin')).buffer));
const samples=[], rng=random(9835);
for(let i=0;i<=last*40;i++){
  const s=i/40, x=p.axis(s), y=p.height(s);
  samples.push(x,s,y,1, x+bank(s)+returnOffset(s),s,y,6);
}
for(const end of [0,last])for(let j=0;j<=240;j++){
  const {dx,s}=bend(end,j*Math.PI/240);
  samples.push(p.axis(end)+dx,s,p.height(s),6);
}
const view=new Explorer(p);
for(const note of observations){
  view.observe(note);
  samples.push(view.x,view.s,view.y,2);
}
for(const group of fauna(p)) for(const track of group.tracks) for(let j=0;j<172;j++){
  const q=along(p,track,2*Math.PI*j/172);
  samples.push(q.x,q.s,q.y,track.bat?3:4);
}
for(const roost of roosts) for(const sign of [-1,1]){
  for(let i=0;i<6;i++) for(let j=0;j<=400;j++){
    const q=flight(p,roost,i,j/400,sign);
    samples.push(q.x,q.s,q.y,7);
  }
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
