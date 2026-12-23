// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Small orthographic software renderer for the offline contact sheet.
// Works in a build shell without a browser, a WebGL context or a display.
import {execFileSync} from 'node:child_process';
import {Vector3} from 'three';

export function thumbnail(geometry, {alpha=false, raw=false, pitch=.47, frameIndices=false}={}) {
  const size = 1024, pixels = size*size;
  const depth = new Float32Array(pixels).fill(-Infinity);
  const rgb = Buffer.alloc(pixels*3).fill(Buffer.from([237,237,228]));
  const g = geometry.clone().rotateY(-.53).rotateX(pitch);
  g.computeBoundingBox();
  if(frameIndices){
    const box=g.boundingBox.makeEmpty(),point=new Vector3();
    for(const i of g.index.array)box.expandByPoint(point.fromBufferAttribute(g.attributes.position,i));
  }
  const dims = g.boundingBox.getSize(new Vector3());
  const s = .88*size/Math.max(dims.x,dims.y);
  const centre=g.boundingBox.getCenter(new Vector3());
  g.translate(-centre.x,-centre.y,-centre.z).scale(s,s,s).translate(size/2,size/2,0);
  const {position,normal,color} = g.attributes;
  const p = position.array, colors = Float32Array.from(color.array, x=>color.normalized?x/255:x), indices = g.index.array;
  const light = new Vector3(-.48,.71,.52).normalize();
  const n = new Vector3();
  for(let j=0; j<position.count; j++) {
    n.fromBufferAttribute(normal,j);
    const lum = .56+.66*Math.max(0,n.dot(light)*Math.sign(n.z))+.19*Math.abs(n.y);
    for(let k=j*3; k<j*3+3; k++) colors[k] = 255*Math.min(1,(colors[k]*lum)**(1/2.2));
  }
  for(let t=0; t<indices.length; t+=3) {
    const a=3*indices[t], b=3*indices[t+1], c=3*indices[t+2];
    const x0=p[a], x1=p[b], x2=p[c], y0=p[a+1], y1=p[b+1], y2=p[c+1];
    const det=(y1-y2)*(x0-x2)+(x2-x1)*(y0-y2);
    if (Math.abs(det)<1e-6) continue;
    const left=Math.ceil(Math.min(x0,x1,x2)), right=Math.max(x0,x1,x2);
    const low=Math.ceil(Math.min(y0,y1,y2)), high=Math.max(y0,y1,y2);
    for(let y=low; y<=high; y++) for(let x=left; x<=right; x++) {
      const u=((y1-y2)*(x-x2)+(x2-x1)*(y-y2))/det;
      const v=((y2-y0)*(x-x2)+(x0-x2)*(y-y2))/det;
      const w=1-u-v;
      if(u<0 || v<0 || w<0) continue;
      const z=u*p[a+2]+v*p[b+2]+w*p[c+2], offset=(size-1-y)*size+x;
      if(z<=depth[offset]) continue;
      depth[offset]=z;
      for(let k=0; k<3; k++) rgb[3*offset+k]=u*colors[a+k]+v*colors[b+k]+w*colors[c+k];
    }
  }
  g.dispose();
  if (raw) return rgb;
  if (alpha) {
    const rgba = Buffer.alloc(pixels*4);
    for(let i=0; i<pixels; i++) if(Number.isFinite(depth[i])) {
      rgba[i*4]=rgb[i*3]; rgba[i*4+1]=rgb[i*3+1]; rgba[i*4+2]=rgb[i*3+2]; rgba[i*4+3]=255;
    }
    return rgba;
  }
  const input = Buffer.concat([Buffer.from('P6\n'+size+' '+size+'\n255\n'),rgb]);
  return execFileSync('cwebp',['-quiet','-q','88','-resize','448','448','-o','-','--','-'],{input,timeout:10000});
}
