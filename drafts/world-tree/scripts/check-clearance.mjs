// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Geometry audit on an isolated, local Vite development origin. No scene hooks in the release.
import {browser,monitor} from './camera.mjs';
import assert from 'node:assert/strict';
const url=new URL(process.argv[2]||'http://127.0.0.1:4209/');
assert.ok(['localhost','127.0.0.1'].includes(url.hostname));
const b=await browser();
try{
  const page=await b.newPage(),errors=monitor(page);
  await page.setRequestInterception(true);
  page.on('request',r=>r.isNavigationRequest()?r.respond({status:200,contentType:'text/html',
    body:'<link rel="icon" href="data:,">'}):r.continue());
  await page.goto(url.href);
  const values=await page.evaluate(async()=>{
    const [T,{plantForest},{valley},{glade},{guardians},{ground,trailX,TOP},{entry,foot,eyeHeight}]=
      await Promise.all(['/node_modules/three/build/three.module.js','/src/forest.ts','/src/valley.ts',
        '/src/glade.ts','/src/hart.ts','/src/land.ts','/src/trail.ts'].map(path=>import(path)));
    const scene=new T.Scene(),u={};
    plantForest(scene,u);
    valley(scene,u,glade(scene,u));guardians(scene,u);scene.updateMatrixWorld();
    const steps=8;
    const walk=Array.from({length:1+steps*(entry-foot)},(_,i)=>{
      const z=foot+i/steps;
      return [-.87,-.44,0,.44,.87].map(dx=>{
        const x=trailX(z)+dx;return new T.Vector3(x,ground(x,z)+eyeHeight,z);
      });
    });
    const nearest={},triangle=new T.Triangle(),projected=new T.Vector3();
    let faces=0;
    let centre=Infinity,side=Infinity;
    const check=(name,a,b,c)=>{
      const z0=Math.min(a.z,b.z,c.z),z1=Math.max(a.z,b.z,c.z);
      if(z0>entry+2||z1<foot-2||Math.min(a.y,b.y,c.y)>9.5||Math.max(a.y,b.y,c.y)<.4)return;
      const x0=Math.min(a.x,b.x,c.x),x1=Math.max(a.x,b.x,c.x);
      if(x0>31||x1< -2)return;
      const mid=trailX((z1+z0)/2),range=3.8+(z1-z0)*.68;
      if(x0>mid+range||x1<mid-range)return;
      const start=Math.max(0,Math.floor((z0-foot-1.45)*steps)),end=Math.min(walk.length-1,Math.ceil((z1-foot+1.45)*steps));
      const index=nearest[name]??={gap:1.45};
      triangle.set(a,b,c);faces++;
      for(let i=start;i<=end;i++){
        const line=walk[i];
        if(x0>line[4].x+1.45||x1<line[0].x-1.45)continue;
        for(let j=0;j<5;j++){
          const eye=line[j];
          let d=triangle.closestPointToPoint(eye,projected).distanceTo(eye);
          // A duplicated ellipsoid pole has zero area, hence no barycentric coordinates.
          // Its three edges still have a well-defined distance from the walking corridor.
          if(!Number.isFinite(d)){
            d=Math.min(...[new T.Line3(a,b),new T.Line3(b,c),new T.Line3(c,a)].map(line=>
              !line.distanceSq()?line.start.distanceTo(eye):line.closestPointToPoint(eye,true,new T.Vector3()).distanceTo(eye)));
            if(!Number.isFinite(d))throw Error('Invalid coordinates in '+name);
          }
          if(j===2)centre=Math.min(centre,d);
          side=Math.min(side,d);
          if(d<index.gap)Object.assign(index,{gap:d,z:eye.z,lane:j-2,near:projected.toArray()});
        }
      }
    };
    const p=new T.Vector3(),q=new T.Vector3(),r=new T.Vector3();
    for(const m of scene.children){
      if(!m.isMesh)continue;
      const g=m.geometry,attr=g.attributes;
      if(!g.isInstancedBufferGeometry){
        if(!g.index||m.name.includes('snowdrifts'))continue;
        const index=g.index.array;
        for(let i=0;i<index.length;i+=3){
          p.fromBufferAttribute(attr.position,index[i]).applyMatrix4(m.matrixWorld);
          q.fromBufferAttribute(attr.position,index[i+1]).applyMatrix4(m.matrixWorld);
          r.fromBufferAttribute(attr.position,index[i+2]).applyMatrix4(m.matrixWorld);
          check(m.name,p,q,r);
        }
      }else if(attr.origin){
        // Conservative whole cards, including the transparent space between needles.
        const corners=[p,q,r,new T.Vector3()];
        for(let i=0;i<g.instanceCount;i++){
          const {origin,span,axis,colour}=attr;
          if(origin.getY(i)>28||origin.getZ(i)<-20||Math.abs(origin.getX(i))>65)continue;
          const bend=colour.getW(i)<2;
          for(const [k,v] of corners.entries()){
            const s=k%2,t=(k>>1)-.5,a=bend?s:t,b=bend?t:s;
            v.set(origin.getX(i)+axis.getX(i)*a+span.getX(i)*b,
              origin.getY(i)+axis.getY(i)*a+span.getY(i)*b-(bend?t*t*span.getW(i):0),
              origin.getZ(i)+axis.getZ(i)*a+span.getZ(i)*b);
          }
          check(m.name,p,q,r);check(m.name,q,corners[3],r);
        }
      }
    }
    const wood=scene.children.find(m=>m.name.includes('heartwood'));
    const eye=walk[0][2],toStar=new T.Vector3(0,TOP,0).sub(eye).normalize();
    const first=new T.Raycaster(eye,toStar).intersectObject(wood)[0];
    return {faces,positions:walk.length*5,centre,side,nearest,
      openShaft:first?.point.y??TOP};
  });
  console.log(JSON.stringify(values,null,2));
  assert.deepEqual(errors,[]);
  assert.ok(values.centre>.38&&values.side>.25,'Route collides with the forest');
  assert.ok(values.openShaft>147,'The interior passage to the crown is blocked');
}finally{await b.close()}
