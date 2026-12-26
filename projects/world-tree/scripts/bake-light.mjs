// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Photograph the forest in linear light at both mountings. No in-game
// cube camera or external HDRI is needed for the close-up reflections.
import {browser,monitor} from './camera.mjs';
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';

const [base,path]=process.argv.slice(2);
if(!base||!path)throw Error('Usage: node scripts/bake-light.mjs VITE_URL NEW_FILE.webp');
const url=new URL(base);
assert.ok(['localhost','127.0.0.1'].includes(url.hostname));
const b=await browser();
try{
  const page=await b.newPage(),errors=monitor(page);
  await page.setRequestInterception(true);
  page.on('request',r=>r.isNavigationRequest()?r.respond({status:200,contentType:'text/html',
    body:'<link rel="icon" href="data:,">'}):r.continue());
  await page.goto(url.href);
  const image=await page.evaluate(async()=>{
    const [T,{grow},{TOP}]=await Promise.all(['/node_modules/three/build/three.module.js',
      '/src/grove.ts','/src/land.ts'].map(p=>import(p)));
    const renderer=new T.WebGLRenderer({alpha:false,preserveDrawingBuffer:true});
    const world=await grow(renderer,()=>{}),{scene,view}=world,camera=view.camera,N=512;
    world.resize(N,N,1);await world.prepare();
    world.draw(8,0,true);
    scene.traverse(o=>{
      if(/^(The North Star|The rowan reliquary|Snow ·|Drops of light|Veined wings|Keepers of the tree|Luminous pollen)/.test(o.name))o.layers.set(23);
    });
    const cube=new T.WebGLCubeRenderTarget(N,{type:T.HalfFloatType});
    const projection=new T.Scene(),lens=new T.OrthographicCamera(-1,1,1,-1,.1,2);
    lens.position.z=1;
    const plane=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
      uniforms:{surround:{value:cube.texture}},
      vertexShader:'varying vec2 st;void main(){st=uv;gl_Position=vec4(position,1.);}',
      fragmentShader:`uniform samplerCube surround; varying vec2 st;
        void main(){
          vec2 a=(st-.5)*vec2(6.283185307,3.141592654);
          vec3 d=vec3(sin(a.x)*cos(a.y),sin(a.y),-cos(a.x)*cos(a.y));
          vec3 c=textureCube(surround,d).rgb;
          gl_FragColor=vec4(log2(1.+32.*clamp(c,vec3(0.),vec3(7.96875)))/8.,1.);
        }`,
    }));
    projection.add(plane);
    const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
    canvas.width=N*3;canvas.height=N*3;
    renderer.setSize(canvas.width,canvas.height/2,false);
    camera.aspect=1;camera.zoom=1;camera.fov=90;camera.updateProjectionMatrix();
    for(const [j,centre] of [view.feature,new T.Vector3(0,TOP,0)].entries()){
      camera.position.copy(centre);
      const faces=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
      // Use positive FOV and the main eye for the same LOD selection as a
      // visitor. These are the OpenGL cube face axes, before equirectangular unwrapping.
      for(const [i,d] of faces.entries()){
        camera.up.set(0,d[1]?0:-1,d[1]);
        camera.lookAt(centre.clone().add(new T.Vector3(...d)));
        camera.updateMatrixWorld();
        renderer.setRenderTarget(cube,i);renderer.render(scene,camera);
      }
      renderer.setRenderTarget(null);renderer.render(projection,lens);
      ctx.drawImage(renderer.domElement,0,(1-j)*canvas.height/2);
    }
    if(renderer.getContext().getError())throw Error('WebGL error in light probe');
    const encoded=canvas.toDataURL('image/webp',.91);
    cube.dispose();plane.geometry.dispose();plane.material.dispose();world.dispose();
    return encoded;
  });
  assert.deepEqual(errors,[]);
  assert.ok(image.startsWith('data:image/webp;base64,'));
  const bytes=Buffer.from(image.split(',')[1],'base64');
  assert.ok(bytes.length>20000);
  await writeFile(path,bytes,{flag:'wx'});
  console.log('Two 1536 × 768 log-encoded light probes',bytes.length,'bytes');
}finally{await b.close()}
