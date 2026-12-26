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
    const [T,{plantForest},{valley},{glade},{guardians},{loadWildlife,wildlife},{bound},{ground,trailX,TOP},{entry,foot,eyeHeight}]=
      await Promise.all(['/node_modules/three/build/three.module.js','/src/forest.ts','/src/valley.ts',
        '/src/glade.ts','/src/hart.ts','/src/wildlife.ts','/src/instinct.ts','/src/land.ts','/src/trail.ts'].map(path=>import(path)));
    const {checkFaces}=await import('/scripts/check-faces.mjs');
    const scene=new T.Scene(),u={};
    const habitat=glade(scene,u);
    valley(scene,u,habitat);
    plantForest(scene,u,habitat.plants.bed);
    const models=await loadWildlife();
    const deer=guardians(scene,u,models[4],Array.from({length:8},()=>new T.Vector4()));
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
    // Read actual positions from the same vertex shaders that draw the animals.
    // The source mesh is signed and normalised for storage, not a world-space pose.
    const gl=document.createElement('canvas').getContext('webgl2');
    function capture(mesh){
      const vs=`#version 300 es
        precision highp float;
        ${mesh.material.defines?.KIND!==undefined?'#define KIND '+mesh.material.defines.KIND:''}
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
      const {position,pad,bindPose}=mesh.geometry.attributes;
      const inputs=[];
      const bind=(name,attribute,type)=>{
        const id=gl.getAttribLocation(program,name),input=gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER,input);gl.bufferData(gl.ARRAY_BUFFER,attribute.array,gl.STATIC_DRAW);
        gl.enableVertexAttribArray(id);gl.vertexAttribPointer(id,attribute.itemSize,type,true,0,0);
        inputs.push({id,input});
      };
      bind('position',position,gl.SHORT);
      if(pad)bind('pad',pad,gl.UNSIGNED_BYTE);
      if(bindPose)bind('bindPose',bindPose,gl.UNSIGNED_BYTE);
      const world=new Float32Array(position.count*3),output=gl.createBuffer();
      gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER,output);
      gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER,world.byteLength,gl.STREAM_READ);
      gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,output);
      const loc=name=>gl.getUniformLocation(program,name);
      gl.enable(gl.RASTERIZER_DISCARD);
      function draw(actor){
        gl.uniformMatrix4fv(loc('modelMatrix'),false,actor.matrixWorld.elements);
        gl.beginTransformFeedback(gl.POINTS);
        gl.drawArrays(gl.POINTS,0,position.count);
        gl.endTransformFeedback();
        gl.getBufferSubData(gl.TRANSFORM_FEEDBACK_BUFFER,0,world);
        if(gl.getError()||!world.every(Number.isFinite)||world[2]<20)throw Error('Failed to capture '+actor.name);
        return world;
      }
      function release(){
        gl.disable(gl.RASTERIZER_DISCARD);
        for(const {id,input} of inputs){gl.disableVertexAttribArray(id);gl.deleteBuffer(input)}
        gl.deleteBuffer(output);gl.deleteProgram(program);
      }
      return {draw,loc,release};
    }
    function checkDeer(mesh){
      const {draw,loc,release}=capture(mesh),m=mesh.material.uniforms;
      const indices=mesh.geometry.index.array;
      gl.uniform1f(loc('uWhite'),m.uWhite.value);gl.uniform4f(loc('uEcho'),0,0,0,-100);
      for(let n=0;n<80;n++){
        const t=n*.25;
        deer(t);gl.uniform1f(loc('uTime'),t);gl.uniform1f(loc('uWeight'),m.uWeight.value);
        gl.uniform4fv(loc('uLeg[0]'),m.uLeg.value.flatMap(x=>x.toArray()));
        const world=draw(mesh);
        for(let i=0;i<indices.length;i+=3){
          p.fromArray(world,3*indices[i]);q.fromArray(world,3*indices[i+1]);r.fromArray(world,3*indices[i+2]);
          check(mesh.name+(m.uWhite.value?' · white':' · red'),p,q,r);
        }
      }
      release();
    }
    // Interpolate the two triangles of each cell exactly as drawn in a close-up.
    const floor=scene.children.find(m=>m.name.includes('snowdrifts')).geometry.attributes.position;
    let cols=1;
    while(floor.getZ(cols)===floor.getZ(0))cols++;
    const rows=floor.count/cols;
    function surface(x,z){
      let ix=0,iz=0;
      while(ix+1<cols-1&&floor.getX(ix+1)<x)ix++;
      while(iz+1<rows-1&&floor.getZ((iz+1)*cols)<z)iz++;
      const k=ix+iz*cols;
      const a=(x-floor.getX(k))/(floor.getX(k+1)-floor.getX(k));
      const b=(z-floor.getZ(k))/(floor.getZ(k+cols)-floor.getZ(k));
      return (1-Math.max(a,b))*floor.getY(k)+Math.abs(a-b)*floor.getY(k+(a>b?1:cols))+Math.min(a,b)*floor.getY(k+cols+1);
    }
    // Inspect the actual packed GPU blade descriptions. Each stalk begins
    // below the snow triangle under that stalk, including along the steep bank.
    function checkUnderstory(){
      const batch=scene.children.find(m=>m.geometry?.hasAttribute('shoot'));
      const table=batch.material.uniforms.uBlades.value.image.data;
      const elements=batch.geometry.attributes.shoot.count;
      let rooted=0,min=Infinity,max=-Infinity;
      for(let i=0;i<elements;i++){
        const k=i*12,kind=table[k+10];
        if(kind>2)continue;
        const x=table[k],y=table[k+1],z=table[k+2],width=table[k+3];
        const depth=1000*(surface(x,z)-y);
        min=Math.min(min,depth);max=Math.max(max,depth);
        rooted++;
        if(Math.abs(x-trailX(z))>3.4)continue;
        // Bound the arch of each blade, including motion, against the
        // whole walk. Treat the swept rectangle as solid at every level.
        const r=.019+1.5*width,dx=table[k+4],dz=table[k+6];
        const high=y+Math.max(0,table[k+5])+Math.max(0,table[k+8])+r;
        p.set(Math.min(x,x+dx)-r,high,Math.min(z,z+dz)-r);
        q.set(Math.max(x,x+dx)+r,high,p.z);
        r0.set(p.x,high,Math.max(z,z+dz)+r);
        check(batch.name,p,q,r0);
        p.set(q.x,high,r0.z);
        check(batch.name,p,q,r0);
      }
      return {elements,rooted,min,max};
    }
    const r0=new T.Vector3();
    // Compare actual deformed feet against the terrain, in millimetres.
    // Find the four successive bounds independently of each animal's clock.
    function checkWildlife(){
      const meadow=new T.Scene(),camera=new T.PerspectiveCamera(48,1.6,.1,1200);
      const echo=new T.Vector4(0,0,0,-100);
      const actors=wildlife(meadow,u,models,Array.from({length:5},()=>new T.Vector4()));
      const hares=meadow.children.filter(m=>m.name==='Winter coat · hare');
      const {draw,loc,release}=capture(hares[0]);
      const {position,pad}=hares[0].geometry.attributes;
      // Forefeet are in front of the sternum. Use the baked hind paw binding
      // to exclude the overlapping belly and test each leg independently.
      const paws=[[],[],[],[]];
      for(let j=0;j<position.count;j++){
        if(position.getY(j)*.5>-.37)continue;
        const side=Number(position.getX(j)>0);
        if(pad.getX(j)>.5)paws[2+side].push(3*j);
        else if(position.getZ(j)*.5>.142)paws[side].push(3*j);
      }
      if(paws.some(ids=>!ids.length))throw Error('Missing hare paw');
      const jumps=hares.flatMap((hare,i)=>{
        function heights(t){
          actors.update(t,camera,echo,900);
          hare.updateMatrixWorld();
          for(const key of ['uGlance','uHabit','uSpring','uStride']){
            gl.uniform4fv(loc(key),hare.material.uniforms[key].value.toArray());
          }
          const world=draw(hare);
          return paws.map(ids=>{
            let height=Infinity;
            for(const j of ids)height=Math.min(height,world[j+1]-surface(world[j],world[j+2]));
            return Math.round(height*1000);
          });
        }
        const runs=[];
        let ready=false;
        for(let n=0;n<1200&&runs.length<4;n++){
          const t=n/120,{rise,phase,p}=bound(i,t);
          if(rise===0){ready=true;continue}
          if(!ready||phase<.5)continue;
          ready=false;
          const duration=Math.sqrt(rise/(4.905*phase*(1-phase)));
          const start=t-phase*duration,end=start+duration;
          camera.position.copy(p).add(new T.Vector3(0,1.5,2.2));
          runs.push({hare:i,launch:heights(start),apex:heights(start+.5*duration),
            contact:heights(end+.08),settled:heights(end+.205)});
        }
        return runs;
      });
      release();
      const expressions=checkFaces(T,meadow,actors,capture,gl);
      actors.dispose();
      return {jumps,expressions};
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
    const understory=checkUnderstory();
    return {faces,positions:walk.length*5,centre,side,nearest,understory,starRays:rays.length,openShaft,...checkWildlife()};
  });
  console.log(JSON.stringify(values,null,2));
  assert.deepEqual(errors,[]);
  assert.ok(values.centre>.38&&values.side>.25,'Route collides with the forest');
  assert.ok(values.openShaft>147,'The interior passage to the crown is blocked');
  assert.ok(values.understory.rooted>10000&&values.understory.min>21.5&&values.understory.max<22.5,
    'Every grass blade and shrub stem should be rooted on its own triangle');
  assert.equal(values.jumps.length,20,'Four bounds from each of the five hares');
  const {hares,squirrels}=values.expressions;
  assert.equal(hares.poses,820);
  assert.ok(hares.landmarks===6&&hares.links===15&&hares.maxErrorMM<.1,'Hare muzzle warped during a turn or jump');
  assert.equal(squirrels.poses,828);
  assert.equal(squirrels.intersections,0,'A cone scale crossed the animated jaw');
  assert.ok(squirrels.contacts>250&&squirrels.bites>30&&squirrels.minGapMM>.1&&squirrels.maxGapMM<1,
    'The cone should meet the lip when the forepaws lift it');
  assert.ok(squirrels.restMM>12&&squirrels.restMM<60,'The squirrel should lower the cone between bites');
  const planted=mm=>mm>=-28&&mm<=1;
  for(const {hare,launch,apex,contact,settled} of values.jumps){
    assert.ok(launch.slice(0,2).every(mm=>mm>30)&&launch.slice(2).every(planted),'Hind push '+hare);
    assert.ok(apex.every(mm=>mm>85),'Both hind paws must leave the snow '+hare);
    assert.ok(contact.slice(0,2).every(planted)&&contact.slice(2).every(mm=>mm>2),'Forefeet land first '+hare);
    assert.ok(settled.every(planted),'Unsupported paw on the snow mesh '+hare);
  }
}finally{await b.close()}
