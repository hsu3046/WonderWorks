// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {sweep} from './cockpit.ts';

// Two enamel dial faces, one strip of numerals and the radio faceplate.
// The lens pass moves the needles and composes the readouts inside the glass.
export function dialSheet(){
  const sheet=document.createElement('canvas');
  sheet.width=1024;sheet.height=896;
  const ctx=sheet.getContext('2d')!;
  ctx.textBaseline='middle';
  ctx.textAlign='center';
  ctx.fillStyle='#080a0f';
  ctx.fillRect(0,0,sheet.width,sheet.height);
  for(let i=0;i<2;i++){
    ctx.save();
    ctx.translate(256+512*i,256);
    const dial=ctx.createRadialGradient(0,28,10,0,0,248);
    for(const [at,colour] of [[0,'#1a2026'],[.8,'#11151c'],[.91,'#06080c'],[.93,'#414349'],[.951,'#131821'],[.967,'#b9a48b'],[1,'#15171c']] as const){
      dial.addColorStop(at,colour);
    }
    ctx.fillStyle=dial;
    ctx.beginPath();ctx.arc(0,0,248,0,Math.PI*2);ctx.fill();
    const divisions=i?50:40;
    for(let k=0;k<=divisions;k++){
      const major=k%5===0,angle=sweep*(2*k/divisions-1);
      const x=Math.sin(angle),y=-Math.cos(angle);
      const colour=!i&&k>=32?'#ff5536':major?'#ffdea8':'#c89565';
      ctx.strokeStyle=colour;ctx.lineWidth=major?7:3.5;
      ctx.beginPath();ctx.moveTo(x*213,y*213);ctx.lineTo(x*(major?182:197),y*(major?182:197));ctx.stroke();
      if(major){
        ctx.font=i&&k===50?'600 29px Arial,sans-serif':'600 33px Arial,sans-serif';
        ctx.fillStyle=colour;
        ctx.fillText(String(i?k*2:k/5),151*x,151*y);
      }
    }
    ctx.fillStyle='#090b0d';
    ctx.beginPath();const w=i?77:109;
    ctx.roundRect(-w,44,w*2,90,13);ctx.fill();
    ctx.strokeStyle='#544332';ctx.lineWidth=3;ctx.stroke();
    ctx.fillStyle='#ffc787';ctx.font='600 35px Arial,sans-serif';
    ctx.fillText(i?'km/h':'RPM',0,165);
    ctx.restore();
  }
  ctx.fillStyle='#ffdea6';
  ctx.font='600 102px Arial,sans-serif';
  for(let n=0;n<10;n++)ctx.fillText(String(n),n*96+48,580);
  ctx.translate(0,640);
  stereo(ctx);
  return sheet;
}

// Printed scales and buttons share the instrument mip chain, keeping the
// fine engravings steady as the cabin moves on the suspension.
function stereo(ctx:CanvasRenderingContext2D){
  const gradient=(top:number,bottom:number,...colours:string[])=>{
    const g=ctx.createLinearGradient(0,top,0,bottom);
    colours.forEach((colour,i)=>g.addColorStop(i/(colours.length-1),colour));
    return g;
  };
  function rect(x:number,y:number,w:number,h:number,r:number,fill:string|CanvasGradient){
    ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fillStyle=fill;ctx.fill();
  }
  rect(12,12,1000,232,21,gradient(12,244,'#67605a','#242527','#0b0c12','#4e4b49'));
  rect(17,18,990,220,17,gradient(18,238,'#282a30','#14171d','#1c1e23'));
  rect(216,36,592,112,10,'#424044');
  rect(214,32,596,112,10,'#090b0e');
  rect(228,45,568,87,5,gradient(45,132,'#17110c','#30231a','#170f0d'));
  ctx.fillStyle='#ffad57';
  ctx.shadowColor='#f07819';ctx.shadowBlur=8;
  ctx.font='bold 25px Arial';
  ctx.fillText('FM',277,83);
  ctx.font='bold 56px monospace';
  ctx.fillText('89.5',398,88);
  for(let i=0;i<=40;i++){
    const h=i%5===0?27:13;
    ctx.fillRect(510+i*6.4,99-h,3,h);
  }
  ctx.fillStyle='#ff6426';ctx.fillRect(608,57,7,60);
  ctx.shadowBlur=0;
  for(let i=0;i<6;i++){
    const x=216+i*100;
    rect(x,159,92,63,6,'#06080a');
    rect(x+4,161,84,52,5,gradient(161,213,'#525156','#24262b','#16191e'));
    ctx.fillStyle='#d4b995';ctx.font='bold 23px Arial';
    ctx.fillText(String(i+1),x+46,187);
  }
  for(const x of [116,908]){
    ctx.save();ctx.translate(x,124);
    for(let i=0;i<=24;i++){
      const angle=(i-12)*.18;
      ctx.fillStyle=i%4?'#726863':'#ddb681';
      ctx.fillRect(81*Math.sin(angle)-2,-81*Math.cos(angle)-3,4,7);
    }
    rect(-71,-65,142,142,71,'#06080b');
    rect(-66,-66,132,132,66,gradient(-66,66,'#cac0ac','#494b50','#15171b','#696767'));
    rect(-55,-56,110,110,55,gradient(-56,54,'#454347','#272930','#17181a'));
    ctx.rotate(x===116?-.86:.76);
    rect(-4,-53,8,26,3,'#ffc387');
    ctx.restore();
  }
}
