// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {Color} from 'three';
import {execFileSync} from 'node:child_process';
import {cutFlower} from './src/florist.ts';
import {templates, bouquetColours} from './src/state.ts';
import {thumbnail} from '../pond/flower-kit/thumbnail.mjs';

for(const [i,t] of templates.entries()){
 const icons=[...new Set(t.heads)].map((head,j)=>{
  const g=cutFlower(head),{color,petal,position}=g.attributes;
  const dye=new Color(bouquetColours(i,0)[(j+1)%3]);
  for(let k=0;k<color.count;k++)if(petal.getX(k)){
   const shade=Math.max(color.getX(k),color.getY(k),color.getZ(k));
   color.setXYZ(k,shade*dye.r,shade*dye.g,shade*dye.b);
  }
  // Crop below the flower head for the selector, keeping TreeGen's stamens.
  const triangles=[];
  for(let k=0;k<g.index.count;k+=3){
   const face=[g.index.getX(k),g.index.getX(k+1),g.index.getX(k+2)];
   if(face.every(v=>position.getY(v)>-(head===2?.14:.087)))triangles.push(...face);
  }
  g.setIndex(triangles);
  const pixels=thumbnail(g,{pitch:1.23,raw:true,frameIndices:true});
  g.dispose();return pixels;
 });
 const size=icons.length>1?180:320;
 execFileSync('ffmpeg',['-loglevel','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s','1024x1024','-i','pipe:0',
  '-vf',`scale=${size}:${size},tile=${icons.length}x1`,'-frames:v','1','-pix_fmt','yuvj444p','-q:v','2',
  new URL('./public/flowers/'+t.id+'.jpg',import.meta.url).pathname],{input:Buffer.concat(icons)});
}
