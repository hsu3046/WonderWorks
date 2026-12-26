// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. https://www.aib.vote
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {FALL_GRID,FALL_SITES,FALLING,SEA,fallProfile,fallPoint,fallTimes} from '../src/water-layout.ts';
import {STREAMS,STREAM_STONES,inStream,streamCentre,streamHalf,streamLevel} from '../src/streams.ts';
import {secondsToLip,streamPoint} from '../src/water-layout.ts';
import {CLEARINGS,naturalHeight,terrainHeight} from '../src/landscape.ts';
import {meadowCoverage} from '../src/meadows.ts';
import * as T from 'three';
import {createWater} from '../src/water.ts';
import {TERRAIN_GRID,renderedTerrainHeight} from '../src/terrain-surface.ts';

test('all cascades connect a real cliff lip to open water without penetrating the terrain',()=>{
  for(const site of FALL_SITES){
    const profile=fallProfile(site),top=fallPoint(profile,0,.5),bottom=fallPoint(profile,1,.5);
    assert.ok(profile.crestY>35&&profile.impactZ>profile.crestZ);
    assert.ok(top.y-renderedTerrainHeight(top.x,top.z)<1.2,'the stream starts just above the visible plateau');
    assert.ok(terrainHeight(bottom.x,bottom.z)<SEA.level);assert.equal(bottom.y,SEA.level+.10);
    for(let row=0;row<=80;row++)for(let column=0;column<=16;column++){
      const p=fallPoint(profile,row/80,column/16);assert.ok([p.x,p.y,p.z].every(Number.isFinite));assert.ok(p.y>=renderedTerrainHeight(p.x,p.z)+(row<10?.25:1));
    }
    for(let t=0;t<1;t+=.002){const a=fallPoint(profile,t,.5),b=fallPoint(profile,t+.002,.5);assert.ok(Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)<2,'continuous cliff-following stream');}
  }
});

test('every fall is fed by a stream that runs downhill from its spring and meets the sheet without a gap',()=>{
  FALL_SITES.forEach((site,index)=>{
    const stream=STREAMS[index]!,profile=fallProfile(site);assert.equal(stream.crestZ,profile.crestZ);
    for(let up=.5;up<=stream.reach;up+=.5)assert.ok(streamLevel(stream,up)>streamLevel(stream,up-.5),'water never runs uphill');
    assert.ok(streamHalf(stream,stream.reach)<.01&&streamHalf(stream,stream.reach-stream.pool)>stream.narrow,'the spring is a closed round pool');
    for(let u=0;u<=1;u+=.125){
      const lip=fallPoint(profile,0,u),last=streamPoint(index,profile,0,u);assert.ok(Math.hypot(lip.x-last.x,lip.y-last.y,lip.z-last.z)<1e-6);
      let before=last,slope=Number.NaN;for(let up=.1;up<stream.reach-stream.pool;up+=.1){const p=streamPoint(index,profile,up,u);const rise=p.y-before.y;assert.ok(!(Math.abs(rise-slope)>.13),`a fold of ${(rise-slope).toFixed(2)} at ${up.toFixed(1)}`);slope=rise;assert.ok(p.y>renderedTerrainHeight(p.x,p.z)+.1);before=p;}
    }
    for(let up=2;up<stream.reach-1;up++)assert.ok(Math.abs(terrainHeight(streamCentre(stream,up),stream.crestZ-up)-naturalHeight(streamCentre(stream,up),stream.crestZ-up))<3,'only a shallow bed is cut');
    let seconds=0;for(let up=1;up<stream.reach;up++){const now=secondsToLip(up);assert.ok(now>seconds);seconds=now;}
  });
  for(const c of CLEARINGS)assert.ok(!inStream(c.x,c.z,10));
  assert.ok(STREAM_STONES.length>90&&STREAM_STONES.every(stone=>stone.size<2.6));
});

test('waterfall triangle interiors stay in front of the actual rendered cliff, including grid seams',()=>{
  const grid=TERRAIN_GRID,terrain=new T.PlaneGeometry(grid.width,grid.depth,grid.columns,grid.rows);terrain.rotateX(-Math.PI/2);terrain.translate(0,0,grid.centerZ);
  const tp=terrain.getAttribute('position');for(let i=0;i<tp.count;i++)tp.setY(i,terrainHeight(tp.getX(i),tp.getZ(i)));
  // An independent triangle plane comes directly from the rendered terrain's vertex/index buffers.
  const heightAt=(x:number,z:number):number=>{
    const ix=Math.min(grid.columns-1,Math.max(0,Math.floor((x+grid.width/2)/grid.width*grid.columns)));
    const iz=Math.min(grid.rows-1,Math.max(0,Math.floor((z-grid.centerZ+grid.depth/2)/grid.depth*grid.rows)));
    const a=iz*(grid.columns+1)+ix,u=(x-tp.getX(a))/(tp.getX(a+1)-tp.getX(a)),v=(z-tp.getZ(a))/(tp.getZ(a+grid.columns+1)-tp.getZ(a));
    const face=(iz*grid.columns+ix)*6+(u+v<=1?0:3),ids=[0,1,2].map(k=>terrain.index!.getX(face+k));
    const vertices=ids.map(i=>new T.Vector3(tp.getX(i),tp.getY(i),tp.getZ(i))),plane=new T.Plane().setFromCoplanarPoints(vertices[0]!,vertices[1]!,vertices[2]!);
    const y=-(plane.normal.x*x+plane.normal.z*z+plane.constant)/plane.normal.y;
    assert.ok(Math.abs(y-renderedTerrainHeight(x,z))<.0001,'the contact sampler must match the visible mesh');return y;
  };
  const scene=new T.Scene(),water=createWater(scene,{},{value:0});
  for(const mesh of scene.children){
    if(!(mesh instanceof T.Mesh)||!mesh.name.startsWith('Terrain-fitted cascade'))continue;
    const p=mesh.geometry.getAttribute('position'),fall=mesh.geometry.getAttribute('fall'),index=mesh.geometry.index!;
    for(let i=0;i<index.count;i+=3){
      const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2);
      for(let v=0;v<=8;v++)for(let u=0;u<=8-v;u++){
        const bu=u/8,bv=v/8,ba=1-bu-bv;
        const x=p.getX(a)*ba+p.getX(b)*bu+p.getX(c)*bv,y=p.getY(a)*ba+p.getY(b)*bu+p.getY(c)*bv,z=p.getZ(a)*ba+p.getZ(b)*bu+p.getZ(c)*bv;
        const share=Math.max(fall.getZ(a),fall.getZ(b),fall.getZ(c));
        assert.ok(y-heightAt(x,z)>(share<=0?0:share<.2?.06:.30),`${mesh.name} must not expose rock through its stream`);
      }
    }
  }
  terrain.dispose();water.dispose();
});

test('water, impact foam and spray share the scene clock and the sea has a curved boundary',()=>{
  const scene=new T.Scene(),clock={value:0},water=createWater(scene,{},clock),layers:T.ShaderMaterial[]=[];
  scene.traverse(o=>{if((o instanceof T.Mesh||o instanceof T.Points)&&o.material instanceof T.ShaderMaterial)layers.push(o.material);});
  assert.equal(layers.length,FALL_SITES.length*2+1);
  for(const material of layers)assert.equal(material.uniforms.uTime,clock,'a cloned scalar clock would freeze a layer');
  clock.value=3.25;for(const material of layers)assert.equal(material.uniforms.uTime!.value,3.25);
  const sea=scene.getObjectByName('Painted sea fading into the horizon') as T.Mesh;assert.ok(sea.geometry instanceof T.CircleGeometry);
  assert.equal(sea.geometry.parameters.radius,SEA.radius);assert.ok(SEA.fadeStart<SEA.radius);water.dispose();
});

test('falling water gathers speed all the way down and every part of the pattern rides on that time',()=>{
  for(const site of FALL_SITES){
    const profile=fallProfile(site),times=fallTimes(profile);assert.equal(times.length,FALL_GRID.rows+1);assert.equal(times[0],0);
    let slowest=Infinity,fastest=0;
    for(let row=1;row<=FALL_GRID.rows;row++){
      const a=fallPoint(profile,(row-1)/FALL_GRID.rows,.5),b=fallPoint(profile,row/FALL_GRID.rows,.5),took=times[row]!-times[row-1]!;assert.ok(took>0);
      const speed=Math.hypot(b.y-a.y,b.z-a.z)/took;assert.ok(speed>=fastest-1e-6,'water never slows down on its way');fastest=speed;slowest=Math.min(slowest,speed);
    }
    assert.ok(slowest>=FALLING.start&&fastest>slowest*3&&fastest<45);assert.ok(times.at(-1)!>2&&times.at(-1)!<9);
  }
  const scene=new T.Scene(),water=createWater(scene,{},{value:0}),sheet=scene.getObjectByName('Terrain-fitted cascade 1') as T.Mesh,fall=sheet.geometry.getAttribute('fall'),last=fallTimes(fallProfile(FALL_SITES[0]!)).at(-1)!;
  assert.ok(Math.abs(fall.getY(0)+secondsToLip(STREAMS[0]!.reach))<1e-4,'the stream already carries the pattern that goes over the lip');
  for(let i=FALL_GRID.columns+1;i<fall.count;i++)assert.ok(fall.getY(i)>fall.getY(i-FALL_GRID.columns-1));
  assert.ok(Math.abs(fall.getY(fall.count-1)-last)<1e-4);
  // The banks, strands and clumps all read the travelling coordinate; none is held still in the sheet.
  const source=(sheet.material as T.ShaderMaterial).fragmentShader;assert.ok(source.includes('vFall.y-uTime'));assert.ok(!source.includes('sampler2D uVeil'));water.dispose();
});

test('meadow coverage preserves landing clearings and fades out before the open sea',()=>{
  for(const c of CLEARINGS)for(let i=0;i<16;i++){
    const angle=i/16*Math.PI*2;assert.equal(meadowCoverage(c.x+Math.cos(angle)*4,c.z+Math.sin(angle)*4),0);
  }
  for(const p of [[0,-600],[-380,0],[380,180],[0,200]])assert.equal(meadowCoverage(p[0]!,p[1]!),0);
  for(let x=-180;x<180;x+=11)for(let z=-430;z<120;z+=13){const value=meadowCoverage(x,z);assert.ok(Number.isFinite(value)&&value>=0&&value<=1);}
});
