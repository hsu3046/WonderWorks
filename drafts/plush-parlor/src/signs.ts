// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { texture,print } from './parts.ts';
import { dice } from './loop.ts';
import { extension } from './bay.ts';

type Pen=CanvasRenderingContext2D;
const pink='#f34078',coral='#ff6182',dark='#842a64',paper='#fffbef',blue='#19acc1';
function oval(c:Pen,x:number,y:number,a:number,b:number,color:string,tilt=0){
  c.beginPath();c.ellipse(x,y,a,b,tilt,0,Math.PI*2);c.fillStyle=color;c.fill();
}
function star(c:Pen,x:number,y:number,r:number,color:string,angle=0,sides=5){
  c.save();c.translate(x,y);c.rotate(angle);c.beginPath();
  for(let i=0;i<2*sides;i++){
    const a=Math.PI*i/sides,d=i%2?r*(sides===4?.32:.55):r;
    c.lineTo(Math.sin(a)*d,-Math.cos(a)*d);
  }
  c.closePath();c.lineJoin='round';c.fillStyle=c.strokeStyle=color;c.lineWidth=r*.135;c.stroke();c.fill();c.restore();
}
function title(c:Pen,word:string,x:number,y:number,size:number,fill:string,outline=0,color=paper,weight=900){
  c.save();c.textAlign='center';c.textBaseline='middle';c.lineJoin='round';
  c.font=weight+' '+size+'px "Arial Rounded MT Bold","Hiragino Maru Gothic ProN","Arial Black","Hiragino Kaku Gothic ProN",sans-serif';
  c.fillStyle=fill;
  if(outline){c.strokeStyle=color;c.lineWidth=outline;c.strokeText(word,x,y);}
  c.fillText(word,x,y);c.restore();
}
function bunny(c:Pen,x:number,y:number,s:number){
  c.save();c.translate(x,y);c.scale(s,s);
  for(const d of [-1,1]){
    oval(c,d*21,-38,14,31,paper,d*.25);
    oval(c,d*22,-42,6.3,19,'#ffabc3',d*.25);
  }
  oval(c,0,3,53,39,paper);
  for(const d of [-1,1]){oval(c,17*d,2,4,5,'#602d52');oval(c,31*d,10,8,4,'#ff91a5');}
  oval(c,0,6,4,2.8,pink);
  c.beginPath();c.moveTo(-8,12);c.quadraticCurveTo(-5,17,0,11);c.quadraticCurveTo(5,17,8,12);
  c.strokeStyle='#602d52';c.lineWidth=2.7;c.lineCap='round';c.stroke();
  star(c,34,-26,12,'#ffbd32',.2);
  c.restore();
}

export function mural(){
  // Add paper below the artwork so the title and badge keep their proportions.
  const height=Math.round(1664*(.769+extension.height)/.769);
  return print(texture(3072,height,c=>{
    c.translate(512,0);
    const sky=c.createLinearGradient(0,50,0,1570);
    sky.addColorStop(0,'#57cbeb');sky.addColorStop(.5,'#a4ebf6');sky.addColorStop(.86,'#ffece9');sky.addColorStop(1,'#ec7caf');
    c.fillStyle=sky;c.fillRect(-512,0,3072,height);
    c.fillStyle='#ffffff32';
    for(let j=0;j<42;j++)for(let i=-12;i<60;i++)oval(c,i*44+j%2*22,j*44,4.8,4.8,'#ffffff52');
    // Layered clouds and confetti, printed behind the display rail.
    for(let row=0;row<2;row++){
      const random=dice(428+row);
      for(let i=-4;i<22;i++){
        const x=i*134-50, y=863+row*90+random.between(-44,44)-Math.abs(x-1024)*.16;
        const color=row?'#fff8ef':'#e3faff';
        oval(c,x,y,151,119,color);c.fillStyle=color;c.fillRect(x-110,y,220,630);
      }
    }
    for(const [x,y,s,d] of [[115,414,63,.25],[453,285,33,-.4],[1595,235,55,-.22],[1898,416,42,.17],[600,558,36,-.54],[1474,541,38,.44],[1003,179,31,-.1],[1732,548,27,.3]]){
      star(c,x,y,s+10,'#ffffff',d);star(c,x,y,s,'#ffcc4b',d);
    }
    const rand=dice(190);
    for(let i=0;i<68;i++) {
      const x=rand.between(-480,2503),y=rand.between(30,592);
      if(x<500||x>1540||y<210)star(c,x,y,rand.between(8,20),rand.pick([paper,'#ff96aa','#fffca1']),rand.between(-.35,.35),4);
    }
    bunny(c,-181,489,1.43);
    for(const x of [-384,123,1954,2228,2386])star(c,x,395+51*Math.cos(x),42,'#fff1a2',.15);
    c.save();c.translate(1030,483);c.rotate(-.038);c.scale(1.13,1.13);
    // Back-printed outlines need to meet before the coloured type is laid on top.
    const set=(fill:string,width:number,dy=0)=>{
      [...'ふわふわ'].forEach((s,i)=>{
        c.save();c.translate((i-1.5)*217,dy+(i%2?8:-9));c.rotate(i%2?.105:-.10);
        title(c,s,0,0,235,fill,width,fill);c.restore();
      });
    };
    set('#3ab3d0',68,23);set('#fff8df',64);set('#f33a79',22);
    set('#ff5b87',12,-3);
    c.restore();
    c.save();c.translate(1040,663);c.rotate(-.038);
    c.beginPath();c.roundRect(-308,-46,616,92,50);c.fillStyle=paper;c.fill();
    c.beginPath();c.roundRect(-299,-37,598,74,45);c.fillStyle=blue;c.fill();
    title(c,'P L U S H   P A R L O R',0,2,39,'#fffdf2',1,'#fffdf2');
    star(c,-256,0,15,'#ffdf72');star(c,256,0,15,'#ffdf72');c.restore();
    c.save();c.translate(2118,495);c.rotate(.14);c.scale(1.14,1.14);
    for(let i=0;i<20;i++)oval(c,Math.cos(i*.314)*93,Math.sin(i*.314)*93,33,33,paper);
    oval(c,0,0,114,114,paper);oval(c,0,0,108,108,'#fc9952');
    c.strokeStyle='#fff4bf';c.lineWidth=4;c.setLineDash([8,8]);
    c.beginPath();c.arc(0,0,96,0,Math.PI*2);c.stroke();
    title(c,'全',-55,10,42,paper);title(c,'8',0,3,99,paper,4,paper);title(c,'種',56,10,42,paper);c.restore();
    for(let i=-11;i<52;i++){
      const x=i*50;c.fillStyle=i%2?'#ffbaca':'#fff1ec';c.fillRect(x,1100,50,height-1100);
      oval(c,x+25,1100,25,28,c.fillStyle);
    }
    const shade=c.createLinearGradient(-512,0,2560,0);
    for(const [k,t] of [[0,.32],[.08,.05],[.24,0],[.77,0],[.95,.07],[1,.32]])shade.addColorStop(k,'rgba(76,47,107,'+t+')');
    c.fillStyle=shade;c.fillRect(-512,0,3072,height);
  }));
}

export function badge(){
  return print(texture(512,280,c=>{
    bunny(c,256,167,2.05);
    for(const d of [-1,1]){star(c,256+d*168,119,23,'#ffe16d',d*.2,4);star(c,256+d*138,193,11,paper,d*.1,4);}
  }),true);
}
export function sign(word:string,bg:string,ink:string,scale=1) {
  return print(texture(768,144,c=>{
    c.fillStyle=bg;c.fillRect(0,0,768,144);
    title(c,word,384,78,86*scale,ink,2,ink);
  }));
}
export function lipSign(){
  return print(texture(1024,184,c=>{
    c.fillStyle=coral;c.fillRect(0,0,1024,184);
    c.strokeStyle=paper;c.lineWidth=7;c.setLineDash([17,13]);c.strokeRect(8,10,1008,164);
    c.setLineDash([]);
    for (const x of [130,211,813,894]) {
      c.strokeStyle=paper;c.lineWidth=17;c.lineCap='round';c.lineJoin='round';
      c.beginPath();c.moveTo(x-24,80);c.lineTo(x,105);c.lineTo(x+24,80);c.stroke();
    }
    title(c,'GET!',512,104,136,dark,9,dark);title(c,'GET!',512,96,136,paper,6,paper);
  }));
}

export function edgePrint(){
  return print(texture(2870,80,c=>{
    c.fillStyle='#fff7ea';c.fillRect(0,0,2870,80);
    for(let i=0;i<7;i++) {
      const x=205+i*410;
      title(c,'ぬいぐるみ',x,44,43,pink,1,pink);
      for(const s of [-1,1])star(c,x+s*151,40,18,'#ffbc1b',.12*s);
      oval(c,x+205,40,6,6,'#ff8a9f');
    }
  }));
}

export function gradMap(){
  return texture(128,128,c=>{
    const g=c.createRadialGradient(64,64,1,64,64,64);
    for(const [s,a] of [[0,1],[.18,.82],[.5,.29],[.75,.08],[1,0]])g.addColorStop(s,'rgba(255,255,255,'+a+')');
    c.fillStyle=g;c.fillRect(0,0,128,128);
  });
}
export function glow(map:T.Texture,color:number,opacity:number){
  return new T.MeshBasicMaterial({map,color,transparent:true,opacity,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide});
}

// The illuminated top valance is mostly above the sight line, except when stepping back.
export function canopy(){
  return print(texture(3072,256,c=>{
    c.translate(512,0);
    const silk=c.createLinearGradient(0,0,0,256);
    silk.addColorStop(0,'#fff2df');silk.addColorStop(.24,'#ffe6dc');silk.addColorStop(1,'#ffb7c9');
    c.fillStyle=silk;c.fillRect(-512,0,3072,256);
    for(let i=-7;i<33;i++){
      const x=i*80;
      c.fillStyle=i%2?'#fd4777':'#ff7998';c.fillRect(x,0,80,44);
      oval(c,x+40,44,40,30,c.fillStyle);
      oval(c,x+40,211,7,7,'#fffed6');
    }
    for(const d of [-1,1]){
      for(let i=0;i<9;i++){
        const x=1024+(292+i*144)*d,y=137+Math.sin(i*2)*14;
        star(c,x,y,i%2?22:40,paper,d*.22);
        star(c,x,y,i%2?15:34,i%2?blue:'#fda129',d*.22);
        star(c,x-d*62,y-23,13,paper,.12,4);
      }
    }
    oval(c,1024,126,200,125,paper);oval(c,1024,126,191,116,'#ff3c75');
    bunny(c,1024,154,1.85);star(c,886,111,22,'#ffdd4b',-.12,4);star(c,1162,111,22,'#ffdd4b',.12,4);
  }));
}
export function panel(){
  return print(texture(1152,640,c=>{
    const ink=c.createLinearGradient(0,0,0,640);
    ink.addColorStop(0,'#f4e5e4');ink.addColorStop(.55,'#fbf1ea');ink.addColorStop(1,'#ffe3dc');
    c.fillStyle=ink;c.fillRect(0,0,1152,640);
    for(let j=0;j<16;j++)for(let i=0;i<32;i++)oval(c,18+i*36+(j%2)*18,18+j*36,3,3,'#e9c4c455');
    for(let n=0;n<3;n++) {
      c.beginPath();c.moveTo(0,420+28*n);c.bezierCurveTo(510,110+28*n,688,658+28*n,1152,367+28*n);
      c.strokeStyle=['#fb6291',paper,'#ec3b6c'][n];c.lineWidth=n===2?28:13;c.stroke();
    }
    c.translate(575,244);c.scale(.86,1);c.translate(-575,-244);
    oval(c,575,244,221,155,paper);oval(c,575,244,212,146,pink);
    bunny(c,575,272,2.42);
    for(const d of [-1,1]){
      star(c,575+d*286,200,54,paper,d*.15);
      star(c,575+d*286,200,46,'#ffb445',d*.15);
      star(c,575+d*380,240,25,blue,d*.12,4);
    }
  }));
}
