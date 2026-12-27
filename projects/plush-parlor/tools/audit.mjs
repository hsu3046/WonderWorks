// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Refill and play a sequence of games without GPU or wall clock.
import { Machine, field, angle } from '../src/machine.ts';
import { prizes } from '../src/prizes.ts';
import { dice } from '../src/loop.ts';
import { play } from './trial.mjs';
const seeds=Number(process.argv[2]||12),rounds=Number(process.argv[3]||4);
for(const edition of process.argv.slice(4).length?process.argv.slice(4):['mix','mini','big']) {
  const data={edition,seeds,rounds,valid:0,attempts:0,wins:0,peaks:0,overshoot:0,launch:0,mass:[1000,0],cm:[100,0],stuck:0,invalid:0};
  const rng=dice(587);
  for(let seed=27;seed<27+seeds;seed++){
    const g=new Machine(edition,seed);
    g.grip=[1,.6,1.4,1][(seed-27)%4];
    function probe(id){
      for(const [i,d] of g.dolls.entries()){
        if(!d.active)continue;
        const p=d.body.translation();
        if(!Number.isFinite(p.y)||p.y<-.035||p.y>.52||Math.abs(p.x)>field.side||p.z>field.front||p.z<field.back){
          console.log('invalid',edition,seed,id,i,d.kind,p);data.invalid++;
        }
        const height=d.body.collider(0).translation().y;
        if(!Number.isFinite(height))throw Error('invalid centre');
      }
    }
    for(const d of g.dolls){
      const mass=Math.round(d.mass*1000),cm=Math.round(prizes[d.kind].length*d.scale/10);
      data.mass=[Math.min(data.mass[0],mass),Math.max(data.mass[1],mass)];
      data.cm=[Math.min(data.cm[0],cm),Math.max(data.cm[1],cm)];
    }
    probe('refill');
    for(let j=0;j<rounds&&g.remaining;j++){
      const possible=g.dolls.filter(d=>d.active);
      const p=(j===0?possible[0]:rng.pick(possible)).body.collider(0).translation();
      const dx=j?rng.between(-.024,.024):0,dz=j?rng.between(-.013,.013):0;
      const [win,,,bottom,peak,speed,rise]=play(g,p.x+dx,p.z+dz);
      data.attempts++;
      if(win!=='-')data.wins++;
      if(rise>.25)data.peaks++;
      if(speed>1.5){data.launch++;console.log('fast',edition,seed,j,win,bottom,peak,speed);}
      if(g.fingers.some(f=>Math.abs(angle(f)-.115)>.06)){
        data.overshoot++;console.log('angle',edition,seed,j,g.fingers.map(angle));
      }
      if(g.phase!=='right'&&g.phase!=='empty')data.stuck++;
      probe(j);
    }
    data.valid+=g.wins.length;
    g.dispose();
  }
  console.log(data);
  if(data.invalid||data.launch||data.stuck)process.exitCode=1;
}
