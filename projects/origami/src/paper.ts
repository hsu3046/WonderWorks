// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as THREE from 'three';
import type { Pattern } from './models.ts';
import type {PressMark} from './crane/creases.ts';

export function paperTexture(color:string,pattern:Pattern){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=1024;
 const c=canvas.getContext('2d');if(!c)throw Error('Unable to create the paper texture.');
 c.fillStyle=color;c.fillRect(0,0,1024,1024);
 let seed=1492;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 // Deterministic fibres: material changes do not reshuffle the paper grain.
 for(let i=0;i<36000;i++){const x=rand()*1024,y=rand()*1024;c.strokeStyle=rand()>.5?'rgba(255,246,219,.06)':'rgba(26,25,14,.04)';c.lineWidth=.4+rand()*.6;c.beginPath();c.moveTo(x,y);c.lineTo(x+rand()*2,y+rand()*5);c.stroke();}
 {c.lineWidth=.75;c.strokeStyle='rgba(250,232,188,.29)';
  if(pattern==='asanoha'){
   const size=60,h=size*Math.sqrt(3)/2;
   for(let row=-1;row<22;row++)for(let col=-1;col<20;col++){
    const x=col*size+(row%2)*size/2,y=row*h;
    for(let k=0;k<6;k++){const a=k*Math.PI/3,b=a+Math.PI/3;
     const px=x+Math.cos(a)*size/Math.sqrt(3),py=y+Math.sin(a)*size/Math.sqrt(3);
     const qx=x+Math.cos(b)*size/Math.sqrt(3),qy=y+Math.sin(b)*size/Math.sqrt(3);
     c.beginPath();c.moveTo(x,y);c.lineTo(px,py);c.lineTo((px+qx)/2,(py+qy)/2);c.closePath();c.stroke();}
   }
  }else if(pattern==='seigaiha'){
   for(let row=0;row<28;row++)for(let col=-1;col<18;col++)for(let r=1;r<=4;r++){
    c.beginPath();c.arc(col*72+(row%2)*36,row*36,r*9,Math.PI,Math.PI*2);c.stroke();
   }
  }
 }
 // Keep the fibres and pattern intact when scrubbing back before a fold.
 const surface=document.createElement('canvas');surface.width=surface.height=canvas.width;
 const paint=surface.getContext('2d');
 if(!paint)throw Error('Unable to draw the paper creases.');
 const texture=new THREE.CanvasTexture(surface);
 texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;
 let previous:readonly PressMark[]|undefined;
 const setMarks=(marks:readonly PressMark[])=>{
  if(previous===marks)return;
  paint.drawImage(canvas,0,0);
  const scale=surface.width/150;
  // A narrow shadow beside a soft highlight reads as a pressed groove,
  // distinct from the dashed guide and the ink outline. Canvas Y is down.
  for(const [[u,v],[x,y]] of marks){
   const dx=x-u,dy=v-y;
   // Keep the shadow on the same side across subdivided hinges.
   const length=Math.hypot(dx,dy);
   const half=scale*.95;
   const direction=dx<0||(dx===0&&dy<0)?-1:1;
   const a=(u+75)*scale,b=(75-v)*scale;
   const nx=-dy/length*half*direction,ny=dx/length*half*direction;
   const shade=paint.createLinearGradient(a-nx,b-ny,a+nx,b+ny);
   shade.addColorStop(0,'rgba(40,22,12,0)');
   shade.addColorStop(.44,'rgba(40,22,12,.36)');
   shade.addColorStop(.54,'rgba(255,247,217,.28)');
   shade.addColorStop(1,'rgba(255,247,217,0)');
   paint.strokeStyle=shade;paint.lineWidth=half*2;
   paint.beginPath();paint.moveTo(a,b);paint.lineTo(a+dx*scale,b+dy*scale);paint.stroke();
  }
  previous=marks;
  texture.needsUpdate=true;
 };
 return {texture,setMarks};
}
