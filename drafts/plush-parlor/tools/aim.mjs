// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {Machine} from '../src/machine.ts';
import {play} from './trial.mjs';
const [edition='mix',id='0',scale='1',steps='3',seed='27']=process.argv.slice(2);
const grid=+steps;
const m=new Machine(edition,+seed);
const p=m.dolls[+id].body.collider(0).translation();
console.log('head',edition,id,+seed,p);m.dispose();
let count=0,hits=0,airborne=0;
console.log('X(mm) ',Array.from({length:grid*2+1},(_,i)=>String((i-grid)*12).padStart(3)).join(' '));
for(let dz=-grid;dz<=grid;dz++){
  const row=[];
  for(let dx=-grid;dx<=grid;dx++){
    const g=new Machine(edition,+seed);g.grip=+scale;
    const [win,,,,,,rise]=play(g,p.x+.012*dx,p.z+.012*dz);
    row.push(win!=='-'?'GET':rise>.25?'up!':rise>.18?' + ':' . ');
    count++;
    if(win!=='-')hits++;
    if(rise>.25)airborne++;
    g.dispose();
  }
  console.log('Z',String(dz*12).padStart(3),' ',row.join(' '));
}
console.log({hits,count,airborne});
