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
    const [T,{plantForest},{valley},{glade},{guardians},{loadWildlife},{ground,trailX,TOP},{entry,foot,eyeHeight}]=
      await Promise.all(['/node_modules/three/build/three.module.js','/src/forest.ts','/src/valley.ts',
        '/src/glade.ts','/src/hart.ts','/src/wildlife.ts','/src/land.ts','/src/trail.ts'].map(path=>import(path)));
    const scene=new T.Scene(),u={};
    plantForest(scene,u);
    valley(scene,u,glade(scene,u));
    const deer=guardians(scene,u,(await loadWildlife())[4],Array.from({length:8},()=>new T.Vector4()));
    deer(0);scene.updateMatrixWorld();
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
    // Capture the deformed vertices from the same shader that draws the deer.
    // The source mesh is signed and normalised for storage, not a world-space pose.
    const gl=document.createElement('canvas').getContext('webgl2');
    function checkDeer(mesh){
      const vs=`#version 300 es
        precision highp float;
        #define attribute in
        #define varying out
        #define texture2D texture
        in vec3 position,normal;
        in vec2 uv;
        uniform vec3 cameraPosition;
        uniform mat4 modelMatrix,projectionMatrix,viewMatrix;
        `+mesh.material.vertexShader;
      const program=gl.createProgram();
      const add=(type,source)=>{
        const shader=gl.createShader(type);
        gl.shaderSource(shader,source);gl.compileShader(shader);
        if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
        gl.attachShader(program,shader);gl.deleteShader(shader);
      };
      add(gl.VERTEX_SHADER,vs);
      add(gl.FRAGMENT_SHADER,'#version 300 es\nprecision highp float;out vec4 colour;void main(){colour=vec4(1.);}');
      gl.transformFeedbackVaryings(program,['vP'],gl.INTERLEAVED_ATTRIBS);
      gl.linkProgram(program);
      if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
      gl.useProgram(program);
      const m=mesh.material.uniforms;
      const g=mesh.geometry,xyz=g.attributes.position,indices=g.index.array;
      const input=gl.createBuffer(),output=gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER,input);gl.bufferData(gl.ARRAY_BUFFER,xyz.array,gl.STATIC_DRAW);
      const id=gl.getAttribLocation(program,'position');
      gl.enableVertexAttribArray(id);gl.vertexAttribPointer(id,3,gl.SHORT,true,0,0);
      const world=new Float32Array(xyz.count*3);
      gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER,output);
      gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER,world.byteLength,gl.STREAM_READ);
      gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,output);
      const loc=name=>gl.getUniformLocation(program,name);
      gl.uniformMatrix4fv(loc('modelMatrix'),false,mesh.matrixWorld.elements);
      gl.uniform1f(loc('uWhite'),m.uWhite.value);gl.uniform4f(loc('uEcho'),0,0,0,-100);
      gl.enable(gl.RASTERIZER_DISCARD);
      for(let n=0;n<80;n++){
        const t=n*.25;
        deer(t);gl.uniform1f(loc('uTime'),t);gl.uniform1f(loc('uWeight'),m.uWeight.value);
        gl.uniform4fv(loc('uLeg[0]'),m.uLeg.value.flatMap(x=>x.toArray()));
        gl.beginTransformFeedback(gl.POINTS);
        gl.drawArrays(gl.POINTS,0,xyz.count);
        gl.endTransformFeedback();
        gl.getBufferSubData(gl.TRANSFORM_FEEDBACK_BUFFER,0,world);
        if(gl.getError()||!world.every(Number.isFinite)||world[2]<20)throw Error('Failed to capture the hart');
        for(let i=0;i<indices.length;i+=3){
          p.fromArray(world,3*indices[i]);q.fromArray(world,3*indices[i+1]);r.fromArray(world,3*indices[i+2]);
          check(mesh.name+(m.uWhite.value?' · white':' · red'),p,q,r);
        }
      }
      gl.disable(gl.RASTERIZER_DISCARD);gl.disableVertexAttribArray(id);
      gl.deleteBuffer(output);gl.deleteBuffer(input);gl.deleteProgram(program);
    }
    const rays=[...walk[0],walk[8][2],walk[64][2]].map(eye=>
      new T.Raycaster(eye,new T.Vector3(0,TOP,0).sub(eye).normalize()));
    let openShaft=TOP;
    for(const m of scene.children){
      if(!m.isMesh)continue;
      const g=m.geometry,attr=g.attributes;
      if(!g.isInstancedBufferGeometry){
        if(!g.index||m.name.includes('snowdrifts'))continue;
        if(m.name==='Winter hart'){checkDeer(m);continue}
        const index=g.index.array,end=g.groups[0]?.count??index.length;
        for(let i=0;i<end;i+=3){
          p.fromBufferAttribute(attr.position,index[i]).applyMatrix4(m.matrixWorld);
          q.fromBufferAttribute(attr.position,index[i+1]).applyMatrix4(m.matrixWorld);
          r.fromBufferAttribute(attr.position,index[i+2]).applyMatrix4(m.matrixWorld);
          check(m.name,p,q,r);
        }
      }else if(attr.origin){
        // Include the arch, droop and all fine triangles, conservatively
        // treating the transparent space between needles as solid.
        const {origin,span,axis,colour,uv}=attr;
        const vertices=Array.from({length:uv.count},()=>new T.Vector3());
        const hero=m.name.includes('World tree');
        for(let i=0;i<g.instanceCount;i++){
          if(origin.getZ(i)<-22||Math.abs(origin.getX(i))>65)continue;
          const bend=colour.getW(i)<2;
          const near=origin.getY(i)<28;
          const shaft=hero&&Math.abs(origin.getX(i))<22&&origin.getZ(i)<46;
          if(!near&&!shaft)continue;
          for(const [k,v] of vertices.entries()){
            const s=uv.getX(k),t=uv.getY(k)-.5,a=bend?s:t,b=bend?t:s;
            v.set(origin.getX(i)+axis.getX(i)*a+span.getX(i)*b,
              origin.getY(i)+axis.getY(i)*a+span.getY(i)*b+(bend?4*axis.getW(i)*s*(1-s)-t*t*span.getW(i):0),
              origin.getZ(i)+axis.getZ(i)*a+span.getZ(i)*b);
          }
          const idx=g.index.array;
          for(let j=0;j<g.drawRange.count;j+=3){
            const a=vertices[idx[j]],b=vertices[idx[j+1]],c=vertices[idx[j+2]];
            if(near)check(m.name.split(' #')[0],a,b,c);
            if(shaft)for(const {ray} of rays){
              if(ray.intersectTriangle(a,b,c,false,projected))openShaft=Math.min(openShaft,projected.y);
            }
          }
        }
      }
    }
    const wood=scene.children.filter(m=>m.name.includes('heartwood'));
    for(const ray of rays){
      const first=ray.intersectObjects(wood)[0];
      if(first)openShaft=Math.min(openShaft,first.point.y);
    }
    return {faces,positions:walk.length*5,centre,side,nearest,starRays:rays.length,openShaft};
  });
  console.log(JSON.stringify(values,null,2));
  assert.deepEqual(errors,[]);
  assert.ok(values.centre>.38&&values.side>.25,'Route collides with the forest');
  assert.ok(values.openShaft>147,'The interior passage to the crown is blocked');
}finally{await b.close()}
