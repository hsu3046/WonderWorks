// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three'
import {draw,ink} from './sculpt'

export const sans='"Hiragino Kaku Gothic ProN","Hiragino Sans","Yu Gothic","Apple SD Gothic Neo",sans-serif'
export function chars(c:CanvasRenderingContext2D,txt:string,x:number,y:number,px:number,width:number,tint:string,weight=800){
  c.font=weight+' '+px+'px '+sans;c.textAlign='center';c.textBaseline='middle'
  c.fillStyle=tint;c.fillText(txt,x,y,width)
}
export function round(c:CanvasRenderingContext2D,x:number,y:number,w:number,h:number,r:number,col:string){
  c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=col;c.fill()
}
export function logo(c:CanvasRenderingContext2D,x:number,y:number,r:number,ink='#123e57'){
  c.save();c.translate(x,y);c.rotate(-.48)
  c.lineWidth=.117*r;c.strokeStyle=ink
  c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.fillStyle='#ffffff';c.fill();c.stroke()
  c.beginPath();c.arc(0,0,r,0,Math.PI);c.fillStyle='#f24b39';c.fill();c.closePath();c.stroke()
  c.beginPath();c.arc(0,0,r*.302,0,Math.PI*2);c.fillStyle='#ffc536';c.fill();c.stroke()
  c.restore()
}
export function faceSheet(coins:number){
  return ink(draw(1096,1208,c=>{
    // One logical unit equals 1 mm on the face. Shadows under the bezel and
    // the lip are painted in cabinet space, so they hold at every distance.
    c.scale(4,4)
    const navy='#182b88',white='#ffffff',yellow='#ffdd35',dark='#24253c'
    const x=(n:number)=>137+n, y=(n:number)=>314-n
    const rect=(a:number,b:number,w:number,h:number,r:number,t:string)=>round(c,x(a)-w/2,y(b)-h/2,w,h,r,t)
    const text=(s:string,u:number,v:number,p:number,w:number,t:string,weight=800)=>chars(c,s,x(u),y(v),p,w,t,weight)
    const bg=c.createLinearGradient(0,0,0,302)
    bg.addColorStop(0,'#e2e2df');bg.addColorStop(.107,'#fffefe');bg.addColorStop(.78,'#f9f9f8');bg.addColorStop(1,'#eeeeec')
    c.fillStyle=bg;c.fillRect(0,0,274,302)
    function shadow(a:number,b:number,r:number){
      const g=c.createRadialGradient(x(a),y(b),r*.52,x(a),y(b),r)
      g.addColorStop(0,'#31201c88');g.addColorStop(.54,'#3223364a');g.addColorStop(1,'#221b2400')
      c.fillStyle=g;c.fillRect(x(a)-r,y(b)-r,2*r,2*r)
    }
    shadow(-5,192,73);shadow(84,271,26);shadow(82,221,12);shadow(86,177,12)
    c.beginPath();c.arc(x(-5),y(195),66,0,Math.PI*2);c.fillStyle=navy;c.fill()
    c.strokeStyle=yellow;c.lineWidth=4.8
    c.beginPath();c.arc(x(-5),y(195),60.6,-2.42,2.63);c.stroke()
    for(let i=0;i<3;i++)rect(-64-i,217-i*6,3.5,3.5,1.75,yellow)
    text('▶',-65,191,10,12,'#ff4c40')
    text('▼',-55,163,10,14,yellow)
    rect(-95,288,52,18,3,navy)
    text('100円硬貨専用',-95,288,7,48,white)
    rect(-95,261,66,22,2,'#262434')
    rect(-95,261,62,18,1,'#104b69')
    text(String(coins*100),-104,261,16,35,white)
    text('円',-84,259,8,8,white)
    rect(-73,261,16,17,1,navy)
    text(coins+'枚',-73,261,8,15,yellow)
    rect(12,278,77,21,10,navy)
    for(const dx of [-18,-13,-8]){
      rect(dx,278,19,19,9.5,white);rect(dx,278,17,17,8.5,navy)
    }
    text('コイン',-8,280,4.2,14,white)
    text('COIN',-8,274,4.5,13,white)
    text('投入 ▶',23,278,10,38,yellow)
    rect(111,223,33,16,3,navy)
    text('返却',111,223,8.3,26,white)
    text('↶',99,210,10,10,navy)
    rect(-103,210,47,36,3,'#626b88');rect(-103,210,45.4,34.4,2,white)
    text('⚠ 注意',-103,220,6,41,'#b81e1b')
    text('ゆっくり右へ',-103,211,5.9,41,dark);text('1回まわしてね',-103,203,5.3,41,dark)
    rect(96,123,57,57,2,'#62646c');rect(96,123,56,56,1,white);rect(96,146,55,10,1,yellow)
    text('▲ ご注意',96,146,7,51,dark)
    ;['コインを入れてから','ハンドルを右に1回転','させてください。','カプセルが出ない時は','係員にお知らせください。'].forEach((line,i)=>text(line,96,136-i*7.8,4.2,51,dark,600))
    text('カプセル取出口',-67,139,6.2,74,navy)
    text('もどり口',82,20,6,35,navy)
    logo(c,x(2),y(60),15,navy)
    text('YOKOCHO',2,36,6.6,48,navy)
    // Shifted a fraction inside the two boolean cuts to leave the rounded lips.
    c.globalCompositeOperation='destination-out'
    rect(-67,75,102.7,108.7,13,white);rect(82,58,50.7,62.7,7.4,white)
    rect(86,179,23.2,23.2,11.6,white)
    for(const a of [-126,126])for(const b of [32,302])rect(a,b,9,9,4.5,white)
  }))
}
export const shellColors=['#f75263','#2c8aee','#50bd87','#ffbb29','#9c62d7','#fa7438']
export function printed(canvas:HTMLCanvasElement,shine=.54){
  return new T.MeshStandardMaterial({map:ink(canvas),roughness:shine})
}
export function filePath(name:string) {
  const embedded=document.getElementById('ww-'+name)?.textContent
  return embedded || './'+name
}
export async function artwork(name:string){
  const img=new Image();img.src=filePath(name)
  await img.decode()
  return img
}
export function controlSign(){
  return draw(600,872,c=>{
    const navy='#174366',red='#e54832'
    c.fillStyle='#fffcf5';c.fillRect(0,0,600,872)
    round(c,0,0,600,161,0,navy);chars(c,'あそびかた',300,63,70,484,'white');chars(c,'HOW TO PLAY',300,126,26,420,'#a7e4fc')
    ;['お金を入れる','右に1回まわす','カプセルを取る'].forEach((t,i)=>{
      const y=285+i*211
      round(c,44,y-65,126,126,63,i===1?red:navy)
      chars(c,String(i+1),108,y,77,88,'white')
      chars(c,t,380,y-16,42,349,navy)
      chars(c,['INSERT COINS','TURN CLOCKWISE','PICK UP'][i],380,y+44,26,340,red)
      round(c,48,y+103,504,3,1,'#a7bfca')
    })
    chars(c,'100円硬貨専用     •     100 YEN COINS ONLY',300,844,18,520,navy)
  })
}
