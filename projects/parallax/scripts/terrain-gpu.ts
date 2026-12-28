// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Run at /scripts/terrain-gpu.html on the Vite server. No debug hooks or
// extra readbacks in the explorer itself.
import * as T from 'three';
import {Terrain} from '../src/terrain.ts';
import {bodies} from '../src/solar.ts';
import {groundVertex} from '../src/ground-shaders.ts';
import {heightTexture} from '../src/ground-view.ts';
import {sites} from '../src/sites.ts';
import {cells,gridOrigins,pitch} from '../src/terrain-grid.ts';

const output=document.getElementById('test')!;
async function check(){
  const response=await fetch('/terrain.bin');
  if(!response.ok)throw Error('terrain.bin '+response.status);
  const terrain=await Terrain.decode(await response.arrayBuffer());
  const renderer=new T.WebGLRenderer(),target=new T.WebGLRenderTarget(1,1,{depthBuffer:false});
  const scene=new T.Scene(),camera=new T.OrthographicCamera(),pixel=new Uint8Array(4);
  const u={
    chart:{value:heightTexture()},inset:{value:heightTexture()},kind:{value:0},
    home:{value:new T.Vector2()},localBounds:{value:new T.Vector4()}
  };
  const probe=new T.ShaderMaterial({
    uniforms:u,
    vertexShader:groundVertex.slice(0,groundVertex.indexOf('void main()'))+`
    varying float code;
    void main(){
      code=floor(20000.5+1000.*heightAt(vec2(0.)));
      gl_Position=vec4(position.xy,0.,1.);
    }`,
    fragmentShader:`varying float code;
    void main(){gl_FragColor=vec4(mod(code,256.),floor(code/256.),0.,255.)/255.;}`
  });
  const square=new T.Mesh(new T.PlaneGeometry(2,2),probe);square.frustumCulled=false;scene.add(square);
  const points=[
    [399,38,127],[399,37,-112],[399,-22,-68],[399,34.5,119],[399,-10,-158],
    [301,15,54],[4,-37,72],[1,21,-11],[2,25,-14],[399,0,180],[399,0,-180],
    ...sites.map(s=>[s.body,s.lat,s.lon])
  ];
  let largest=0;
  const rows=['ID   Lat   Lon   CPU (m)   GPU (m)'];
  renderer.setRenderTarget(target);
  for(const [id,lat,lon] of points){
    const body=bodies.find(b=>b.id===id)!;
    if(u.kind.value!==id){
      u.chart.value.dispose();
      u.chart.value=heightTexture(terrain.grids.get(body.key));
    }
    u.kind.value=id;u.home.value.set(lon,lat);
    const patch=terrain.detail(body,lon,lat);
    u.inset.value.dispose();u.inset.value=heightTexture(patch);
    u.localBounds.value.set(0,0,0,0);
    if(patch){
      const [x,y,w,h]=patch.bounds;
      u.localBounds.value.set(x-lon,y-lat,1/w,1/h);
    }
    renderer.render(scene,camera);
    renderer.readRenderTargetPixels(target,0,0,1,1,pixel);
    const cpu=1000*terrain.elevation(body,lon,lat),gpu=pixel[0]+256*pixel[1]-20000;
    largest=Math.max(largest,Math.abs(cpu-gpu));
    rows.push([id,lat,lon,cpu.toFixed(2),gpu].join('   '));
  }
  // Isolate horizontal motion in the actual terrain vertex path. A smooth
  // 20 mm slide must not quantize to whole metres on the west / south side.
  scene.remove(square);
  const shifts=gridOrigins(),step=pitch(false),radius=3396;
  const motion=new T.ShaderMaterial({
    uniforms:{
      ...u,kind:{value:5},axes:{value:new T.Vector2(radius,0)},shifts:{value:shifts},
      up:{value:new T.Vector3(1,0,0)},east:{value:new T.Vector3(0,0,-1)},
      north:{value:new T.Vector3(0,1,0)},gridSize:{value:new T.Vector2(step,cells(false))}
    },
    vertexShader:'varying float code;\n'+groundVertex.slice(0,groundVertex.indexOf('  vec4 clip='))+`
      float offset=position.x<0.?dot(relative,east):dot(relative,north);
      code=floor((offset+.28)*1e6+.5);
      gl_Position=vec4(0.,0.,0.,1.);
      gl_PointSize=1.;
    }`,
    fragmentShader:probe.fragmentShader
  });
  const direction=new T.BufferGeometry();
  const positions=new T.Float32BufferAttribute([-52,9,0,9,-52,0],3);
  direction.setAttribute('position',positions);
  const sample=new T.Points(direction,motion);
  sample.frustumCulled=false;scene.add(sample);
  let maxDrift=0;
  for(let axis=0;axis<2;axis++){
    direction.setDrawRange(axis,1);
    let last=0;
    for(let i=0;i<16;i++){
      const shift=shifts[0].set(-.087,-.087,0,0).setComponent(axis,-.951+i*.004);
      renderer.render(scene,camera);
      renderer.readRenderTargetPixels(target,0,0,1,1,pixel);
      const rad=step*Math.PI/180;
      const scale=axis?1:Math.cos((9+shift.y)*rad);
      const expected=radius*scale*Math.sin((-52+shift.getComponent(axis))*rad)*1e6;
      const mm=pixel[0]+256*pixel[1]-280000;
      if(i&&(mm-last<19||mm-last>22))throw Error('격자 이동 불연속 '+(mm-last)+' mm');
      last=mm;maxDrift=Math.max(maxDrift,Math.abs(mm-expected));
    }
  }
  direction.dispose();motion.dispose();
  renderer.setRenderTarget(null);
  target.dispose();u.chart.value.dispose();u.inset.value.dispose();
  square.geometry.dispose();probe.dispose();renderer.dispose();
  if(!(largest<1.1))throw Error(rows.join('\n')+'\n고도 불일치 '+largest+' m');
  if(!(maxDrift<1.1))throw Error('격자 좌표 오차 '+maxDrift+' mm');
  output.textContent=rows.join('\n')+'\nPASS '+points.length+' locations · maximum error '+largest.toFixed(3)
    +' m · 32 vertex samples · maximum drift '+maxDrift.toFixed(3)+' mm';
}
check().catch(error=>{output.textContent='FAIL '+error;console.error(error)});
