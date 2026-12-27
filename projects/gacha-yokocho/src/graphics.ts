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
// A multi-megabyte data URL exceeds the CSS custom-property limit in Chromium.
// Give the WebGL poster and its album card the same short, document-local URL.
const sheets=new Map<string,string>()
export function filePath(name:string){
  const cached=sheets.get(name)
  if(cached)return cached
  const embedded=document.getElementById('ww-'+name)?.textContent
  if(!embedded)return './'+name
  if(name!=='posters.webp'&&name!=='photos.webp')return embedded
  const raw=atob(embedded.slice(embedded.indexOf(',')+1))
  const data=new Uint8Array(raw.length)
  for(let i=0;i<data.length;i++)data[i]=raw.charCodeAt(i)
  const url=URL.createObjectURL(new Blob([data],{type:'image/webp'}))
  sheets.set(name,url)
  return url
}
export function releaseSheets(){
  sheets.forEach(url=>URL.revokeObjectURL(url))
  sheets.clear()
}
export async function artwork(name:string){
  const img=new Image();img.src=filePath(name)
  await img.decode()
  return img
}
// An enamel sign bolted to the end panel. Its diagrams are part of the room.
export function controlSign(){
  return draw(1200,1744,c=>{
    c.scale(2,2)
    const navy='#143648',red='#c33427',aqua='#196e70',milk='#fff8e3',gold='#efb93d'
    const rule=(x:number,y:number,w:number,h:number,ink:string)=>round(c,x,y,w,h,0,ink)
    const circle=(x:number,y:number,r:number,ink:string)=>round(c,x-r,y-r,r*2,r*2,r,ink)
    rule(0,0,600,872,milk)
    const stripe=c.createLinearGradient(0,0,600,0)
    stripe.addColorStop(0,'#87451625');stripe.addColorStop(.28,'#fffaf000');stripe.addColorStop(.928,'#fffaf006');stripe.addColorStop(1,'#87451619')
    c.fillStyle=stripe;c.fillRect(0,0,600,872)
    rule(0,0,600,163,navy)
    c.strokeStyle='#d5a259';c.lineWidth=2;c.strokeRect(12,12,576,848);c.strokeRect(17,17,566,838)
    chars(c,'カプセル横丁',300,42,20,227,'#fee6b1')
    chars(c,'あそびかた',300,92,62,430,milk)
    chars(c,'H O W   T O   P L A Y',300,140,17,264,'#a6dfe5')
    for(const x of [137,463])rule(x-54,39,108,2,'#d5a259')
    function diagram(i:number){
      circle(0,0,76,'#e3d6b5');circle(0,-3,76,'#fffcf2')
      c.save();c.rotate(-.19)
      if(i===0){
        circle(19,-10,49,navy);circle(19,-10,44,'#8d989e');circle(19,-10,38,'#c8d0cf')
        round(c,14,-42,10,64,5,navy)
        for(let j=0;j<2;j++){
          const x=-(14+j*19),y=11+j*9
          circle(x,y,32,'#55422d');circle(x,y-2,31,'#d2cec4');circle(x,y-2,27,'#7f898d');circle(x,y-2,25,'#fffefa')
          chars(c,'100',x,y-1,21,43,navy)
        }
      }else if(i===1){
        circle(0,0,60,navy);circle(0,0,54,gold);circle(0,0,48,navy);circle(0,0,44,milk)
        c.rotate(.78)
        round(c,-40,-10,80,26,13,navy);round(c,-38,-9,76,22,11,'#cec1aa')
        round(c,-37,-11,74,15,8,whiteInk)
        for(const sign of [-1,1])rule(sign*28-4,-7,8,3,'#eee5cf')
      }else{
        round(c,-58,-53,116,93,12,navy)
        round(c,-53,-48,106,32,7,'#507189')
        chars(c,'PUSH',0,-33,19,83,milk)
        circle(0,24,44,navy);circle(0,24,41,'#f5fcfd')
        c.beginPath();c.arc(0,24,40,0,Math.PI);c.fillStyle=red;c.fill()
        rule(-41,22,82,5,navy);circle(18,9,8,whiteInk)
        c.save();c.globalAlpha=.6;circle(-16,42,8,'#ff9785');c.restore()
      }
      c.restore()
    }
    const whiteInk='#ffffff'
    ;['お金を入れる','右に1回まわす','カプセルを取る'].forEach((t,i)=>{
      const y=268+i*209,tint=[aqua,red,navy][i]
      c.save();c.translate(131,y);diagram(i);c.restore()
      circle(63,y-54,26,milk);circle(63,y-54,23,tint)
      chars(c,String(i+1),63,y-54,32,34,whiteInk)
      chars(c,t,390,y-31,38,305,navy)
      chars(c,['INSERT COINS','TURN CLOCKWISE','PICK UP'][i],390,y+13,21,311,tint)
      chars(c,['100円玉を1枚ずつ','ハンドルはゆっくりと','ふたを押して取り出す'][i],390,y+52,18,307,'#5c5146',600)
      c.save();c.setLineDash([5,5]);c.strokeStyle='#a79978';c.lineWidth=1.4
      c.beginPath();c.moveTo(44,y+100);c.lineTo(556,y+100);c.stroke();c.restore()
    })
    chars(c,'100円硬貨専用    •    100 YEN COINS ONLY',300,822,18,508,navy)
  })
}
