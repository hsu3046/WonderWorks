import test from 'node:test';
import assert from 'node:assert/strict';
import {makeSite,pondCameraPaths} from '../src/world/pond.js';
import {buildShore} from '../src/world/pond-shore.js';
import {buildStone} from '../src/world/pond-stone.js';
import * as geom from '../src/core/geom.js';
import {rng} from '../src/core/rng.js';
import {L} from '../src/layout.js';
import * as mat from '../src/core/materials.js';

test('four TreeGen species root on land outside the pond camera paths',async()=>{
  const ctx={L,rng,mat,geom}, site=await makeSite(ctx);
  site.camPaths=pondCameraPaths(site);
  buildStone(ctx,site,{});
  const shore=buildShore(ctx,site,{},null).object;
  for(const name of ['Blood Iris','Japanese Primrose','Japanese Gentian','Japanese Anemone']){
    const mesh=shore.getObjectByName(name);
    assert.ok(mesh.count>0);
    for(let i=0;i<mesh.count;i++){
      const [x,y,z]=mesh.instanceMatrix.array.slice(i*16+12,i*16+15);
      assert.ok(!site.wallZone(x,z));
      assert.ok(site.sd(x,z)<0 && y>site.waterY);
      assert.ok(Math.abs(site.floorY(x,z)-y-.025)<.001);
      for(const path of site.camPaths)for(const {pos} of path.pts)
        assert.ok(Math.hypot(pos[0]-x,pos[2]-z)>1.79);
    }
  }
});
