// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import R from '@dimforge/rapier3d-compat';
import {Machine,angle,field,home} from '../src/machine.ts';
import {bayHeight} from '../src/bay.ts';
await R.init();
const upright={x:0,y:0,z:0,w:1};
for(const e of process.argv.slice(3).length?process.argv.slice(3):['mix','mini','big']){
  let failures=0,dolls=0,clearance=Infinity;
  for(let seed=27;seed<27+Number(process.argv[2]||40);seed++){
    const m=new Machine(e,seed);
    for(const f of m.fingers)if(Math.abs(angle(f)-.115)>.005)throw Error('misaligned finger '+angle(f));
    // Check the entire volume swept by the retracted arms, including the
    // tallest ear on a tilted toy. A fixed centre-height cutoff misses this.
    const bottom=home.y-.185*m.scale;
    const span=new R.Cuboid(field.side,(bayHeight-bottom)/2,(field.front-field.back)/2);
    const centre={x:0,y:(bayHeight+bottom)/2,z:(field.back+field.front)/2};
    for(const [id,d] of m.dolls.entries()){
      const p=d.body.translation();
      let gap=bottom;
      for(let i=0;i<d.body.numColliders();i++){
        const hit=d.body.collider(i).contactShape(span,centre,upright,bottom);
        if(hit)gap=Math.min(gap,hit.distance);
      }
      clearance=Math.min(clearance,gap);
      if(!(p.y>.011&&p.y<bottom&&gap>0&&p.x>=-field.side&&p.x<=field.side&&p.z>field.back&&p.z<field.front)||m.inside(p)){
        console.log(e,seed,id,d.kind,JSON.stringify(p),gap);failures++;
      }
      dolls++;
    }
    m.dispose();
  }
  console.log({e,dolls,failures,clearanceMm:Math.round(clearance*1000)});
  if(failures)process.exitCode=1;
}
