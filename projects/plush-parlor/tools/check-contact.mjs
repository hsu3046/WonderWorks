// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Replay the front cat and read the actual displaced vertices back from WebGL.
// The depth pass shares sew() with the visible cloth and the fringe.
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {openPage} from './browser.mjs';
import {hold} from './plan.mjs';
import {hinge,links} from '../src/machine.ts';

const url=pathToFileURL(resolve(process.argv[2]??'dist/Plush-Parlor.html'));
url.search='?manual&preview';
const page=await openPage(url.href,{width:1100,height:820,limit:180});
try{
  await page.waitFor('!!window.game?.loop');
  const stats=await page.evaluate(async({hold,hinge,shoe})=>{
    const {machine:m,view,loop}=game;
    const pile=view.scene.children.find(o=>o.isGroup&&o.children.length===m.dolls.length&&o.children[0]?.customDepthMaterial);
    const cat=pile.children[0],fur=cat.children[0];
    if(cat.name!=='cat'||!fur.isLineSegments)throw Error('Expected the front cat and its pile');
    const shader={uniforms:{},vertexShader:'void main(){\n#include <begin_vertex>\n'+
      'world=(modelMatrix*vec4(transformed,1.)).xyz;gl_Position=vec4(world,1.);}'};
    cat.customDepthMaterial.onBeforeCompile(shader);
    const vert='#version 300 es\nprecision highp float;\nin vec3 position,normal;in vec2 uv;'+
      'uniform mat4 modelMatrix;out vec3 world;\n'+shader.vertexShader.replaceAll('attribute ','in ');
    const gl=document.createElement('canvas').getContext('webgl2'),prog=gl.createProgram();
    for(const [type,src] of [[gl.VERTEX_SHADER,vert],[gl.FRAGMENT_SHADER,'#version 300 es\nvoid main(){}']]){
      const s=gl.createShader(type);
      gl.shaderSource(s,src);gl.compileShader(s);
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
      gl.attachShader(prog,s);
    }
    gl.transformFeedbackVaryings(prog,['world'],gl.INTERLEAVED_ATTRIBS);gl.linkProgram(prog);
    if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));
    gl.useProgram(prog);gl.enable(gl.RASTERIZER_DISCARD);
    gl.bindTexture(gl.TEXTURE_3D,gl.createTexture());
    for(const key of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_3D,key,gl.LINEAR);
    for(const key of [gl.TEXTURE_WRAP_R,gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_3D,key,gl.CLAMP_TO_EDGE);
    const layers=[cat,fur].map(({geometry:g})=>{
      const vao=gl.createVertexArray();gl.bindVertexArray(vao);
      for(let i=0;i<gl.getProgramParameter(prog,gl.ACTIVE_ATTRIBUTES);i++){
        const {name}=gl.getActiveAttrib(prog,i),loc=gl.getAttribLocation(prog,name),a=g.getAttribute(name);
        // Fibres have no sewn-on fittings. Use the same deformation with zero trim weight.
        if(!a&&name==='fastener'){gl.vertexAttrib4f(loc,0,0,0,0);continue;}
        if(!a)throw Error('Missing attribute '+name);
        gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,a.array,gl.STATIC_DRAW);
        const type=a.array instanceof Uint16Array?gl.UNSIGNED_SHORT:gl.FLOAT;
        gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,a.itemSize,type,a.normalized,0,0);
      }
      return {vao,count:g.attributes.position.count,index:g.index?.array};
    });
    const out=new Float32Array(3*Math.max(...layers.map(l=>l.count))),buffer=gl.createBuffer();
    gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER,buffer);gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER,out.byteLength,gl.STREAM_READ);
    function sync(){
      cat.updateMatrixWorld(true);
      gl.uniformMatrix4fv(gl.getUniformLocation(prog,'modelMatrix'),false,cat.matrixWorld.elements);
      for(const [name,{value:v}] of Object.entries(shader.uniforms)){
        const loc=gl.getUniformLocation(prog,name);
        if(loc===null)continue;
        if(v.isData3DTexture){
          const {width,height,depth,data}=v.image;
          gl.texImage3D(gl.TEXTURE_3D,0,gl.RGBA8,width,height,depth,0,gl.RGBA,gl.UNSIGNED_BYTE,data);
          gl.uniform1i(loc,0);continue;
        }
        if(typeof v==='number'){gl.uniform1f(loc,v);continue;}
        const values=Array.isArray(v)?v:[v],data=values.flatMap(x=>x.toArray());
        if(values[0].isMatrix4)gl.uniformMatrix4fv(loc,false,data);
        else if(values[0].isVector4)gl.uniform4fv(loc,data);
        else if(values[0].isVector3)gl.uniform3fv(loc,data);
        else throw Error('Unhandled uniform '+name);
      }
    }
    async function read({vao,count}){
      gl.bindVertexArray(vao);gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,buffer);
      gl.beginTransformFeedback(gl.POINTS);gl.drawArrays(gl.POINTS,0,count);gl.endTransformFeedback();
      gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,null);
      gl.bindBuffer(gl.COPY_READ_BUFFER,buffer);
      const fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);gl.flush();
      while(gl.clientWaitSync(fence,0,0)===gl.TIMEOUT_EXPIRED)await new Promise(done=>setTimeout(done,0));
      gl.deleteSync(fence);
      gl.getBufferSubData(gl.COPY_READ_BUFFER,0,out,0,count*3);gl.bindBuffer(gl.COPY_READ_BUFFER,null);
      if(gl.getError()!==gl.NO_ERROR)throw Error('Could not read the cover');
    }

    // Independent dimensions of the rolled tip and the rubber on top of the
    // steel plate, in mm. Also check between vertices on each face and strand.
    const [a,b,c,d,,width]=shoe.map(x=>1000*x),L=Math.hypot(c-a,d-b),tx=(c-a)/L,ty=(d-b)/L;
    function distance({count,index},f){
      const e=view.camera.matrix.clone().compose(view.camera.position.clone().copy(f.body.translation()),
        view.camera.quaternion.clone().copy(f.body.rotation()),view.camera.scale.clone().setScalar(m.scale)).invert().elements;
      let nearest=Infinity;
      const test=(x,y,z)=>{
        const w=1000*Math.abs(x*e[2]+y*e[6]+z*e[10]+e[14]);
        if(w>width*.5+3)return;
        const u=1000*(hinge+f.side*(x*e[0]+y*e[4]+z*e[8]+e[12])),v=1000*(x*e[1]+y*e[5]+z*e[9]+e[13]);
        const along=(u-a)*tx+(v-b)*ty,up=(u-a)*ty-(v-b)*tx;
        if(along< -8||along>L+8||Math.abs(up)>10)return;
        const X=Math.abs(along-L*.5)-L*.5+1,Y=Math.abs(up-.94)-1.94,Z=w-width*.5+2;
        const plate=Math.hypot(Math.max(X,0),Math.max(Y,0),Math.max(Z,0))+Math.min(0,Math.max(X,Y,Z))-2;
        const tip=Math.max(Math.hypot(u-c,v-d)-3.9,w-width*.5+1);
        nearest=Math.min(nearest,plate,tip);
      };
      const edge=(i,j)=>test((out[i]+out[j])/2,(out[i+1]+out[j+1])/2,(out[i+2]+out[j+2])/2);
      for(let i=0;i<count*3;i+=3)test(out[i],out[i+1],out[i+2]);
      if(index)for(let k=0;k<index.length;k+=3){
        const i=3*index[k],j=3*index[k+1],l=3*index[k+2];
        edge(i,j);edge(j,l);edge(l,i);
        test((out[i]+out[j]+out[l])/3,(out[i+1]+out[j+1]+out[l+1])/3,(out[i+2]+out[j+2]+out[l+2])/3);
      }else for(let i=0;i<count*3;i+=6)edge(i,i+3);
      return nearest;
    }
    // Only omit rasterization. All input, physics and cover updates still run.
    view.renderer.render=()=>{};view.room.draw=()=>{};
    const [right,back]=hold,peak=[0,0],touch=[0,0];
    let poses=0;
    for(let n=0;n<900;n++){
      if(!n)m.press('right');
      if(n===right){m.release();m.press('back');}
      if(n===right+back)m.release();
      loop.advance(1/60);
      if(n>right+back&&m.ready)break;
      if(!cat.visible||!['lower','close','lift','return','release'].includes(m.phase))continue;
      if(m.head.translation().y-cat.position.y>.18*cat.scale.x+.20*m.scale)continue;
      sync();poses++;
      for(const [i,layer] of layers.entries()){
        await read(layer);
        for(const [j,f] of m.fingers.entries()){
          const mm=distance(layer,f);
          peak[i]=Math.max(peak[i],-mm);
          if(i===0&&m.phase==='lift'&&mm<2)touch[j]++;
        }
      }
    }
    return {poses,touch,clothMM:peak[0],furMM:peak[1],wins:m.wins.map(w=>w.kind)};
  },{hold,hinge,shoe:links.at(-1)});
  console.log(stats);
  assert.deepEqual(page.problems,[]);
  assert.deepEqual(stats.wins,['cat']);
  assert.ok(stats.poses>300&&stats.touch.every(t=>t>60),'The cloth needs support on both sides');
  assert.ok(Math.max(stats.clothMM,stats.furMM)<.3,'The scoop cuts into the fabric');
}finally{page.close();}
