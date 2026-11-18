// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as THREE from 'three';
import type { Pattern } from './models.ts';
export function paperTexture(color:string,pattern:Pattern):THREE.CanvasTexture{
 const canvas=document.createElement('canvas');canvas.width=canvas.height=1024;
 const c=canvas.getContext('2d');if(!c)throw Error('종이 질감을 만들 수 없습니다.');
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
 const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;return texture;
}
