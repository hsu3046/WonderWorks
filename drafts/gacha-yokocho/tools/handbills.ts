// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Offline print work. Keep the actual Japanese type, items and prices under
// program control. Only the photographic settings and soda hero are paintings.
import {catalog,offset} from '../src/catalog'
import {draw} from '../src/sculpt'
import {logo,round} from '../src/graphics'
import {mixSeed} from '../src/layout'

type Format='ticket'|'pets'|'electric'|'film'|'aqua'|'pantry'|'neon'|'buttons'|'strings'
type Layout=[Format,number,number,string,string,string,string]
const plates:Layout[]=[
 ['ticket',1,0,'#143955','#d64042','SODA FLOAT','みどり|青空|夕暮れ|茜空|夜空|ひみつ'],
 ['pets',2,4,'#642a19','#bc4423','WAITING CATS','サバトラ|シャム|茶トラ|白ねこ|ラグドール'],
 ['electric',1,0,'#092557','#db1849','CAPSULE STATION','ホワイト|ピンク|ブルー|ミント|パープル'],
 ['ticket',3,4,'#8c1c18','#cc2423','SUSHI CLUB','大とろ|まぐろ|たまご|甘えび|かっぱ巻'],
 ['film',4,0,'#15191e','#bc2721','CLASSIC & DIGITAL','IV Sb|7S|F-1|5D Mark II|R1'],
 ['pets',1,2,'#1b5145','#c67212','LITTLE ROYALS','カラス|シマエナガ|セキセイ・緑|セキセイ・青'],
 ['aqua',0,1,'#061736','#1584ab','DEEP BLUE','メンダコ|クラゲ|グソクムシ|シーラカンス|アンコウ'],
 ['pantry',1,2,'#602418','#bd381e','BAKERY LIGHT','食パン|トースト|メロンパン|チョココロネ|クリームパン'],
 ['neon',0,3,'#471728','#e8467d','KISSATEN','メロン|ハワイ|いちご|プリン|看板|チェリー'],
 ['pantry',0,1,'#472518','#118278','GOOD OLD DAYS','テレビ|炊飯器|電話|トースター|ラジカセ'],
 ['ticket',0,3,'#124360','#b62c21','WATER LILY','更紗琉金|朱金|出目金|キャリコ|コメット|金魚鉢'],
 ['buttons',0,4,'#03326e','#dc1625','VENDING MACHINE','冷・150円|冷・売切|温・120円|温・売切|販売中'],
 ['electric',0,1,'#5a141b','#2153a8','QUICK BUZZER','レッド|ブルー|グリーン|イエロー|判定機'],
 ['strings',1,2,'#211b32','#9c3245','THE STAGE','Black|Sunburst|Butter Scotch|White|Jazz Bass'],
 ['ticket',0,1,'#223d22','#9f2830','MATCHA','パフェ|ロール|あんみつ|黒ごま|生チョコ'],
 ['neon',1,0,'#451b11','#ce383d','SUGAR CONE','バニラ|いちご|チョコ|キャラメル'],
 ['pantry',0,1,'#7f0f27','#188349','FRESH FRUIT','いちご|さくらんぼ|バナナ|りんご|パイン'],
 ['aqua',2,3,'#102b24','#95456e','FOREST GEMS','ブルー|レッド|ピンク|イエロー|グリーン|パープル'],
 ['pets',1,2,'#52331b','#33806b','GOOD DOGS','ゴールデン|黒柴|赤柴|プードル|ポメラニアン'],
 ['electric',4,0,'#132768','#d42525','MINI CAPSULE','ホワイト A|ホワイト B|ホワイト C|レトロ|イエロー'],
 ['aqua',2,3,'#0c2440','#296286','TINY ISOPODS','ブラック|ホワイト|ブルー|ピンク|パープル']
]
const W=560,H=660,body=562
const mincho='"Hiragino Mincho ProN","Yu Mincho",serif'
const gothic='"Hiragino Kaku Gothic ProN","Hiragino Sans","Yu Gothic",sans-serif'
const latin='Georgia,serif',heavy='"Arial Black","Helvetica Neue",sans-serif'
const cream='#fff9e9',navy='#15192b',white='#ffffff',gold='#ffe4a1'
type Artwork={photos:HTMLImageElement,soda:HTMLImageElement,settings:HTMLImageElement[]}
type Canvas=CanvasRenderingContext2D
function poster(c:Canvas,index:number,art:Artwork){
  const product=catalog[index]
  const [style,first,second,ink,accent,english,names]=plates[index]
  const flavours=names.split('|'),count=product.items.length
  if(flavours.length!==count||!flavours[first]||!flavours[second])throw Error('Check artwork and variants for '+product.id)
  const title=product.headline,sub=product.caption
  const box=(x:number,y:number,w:number,h:number,color:string,r=0)=>round(c,x,y,w,h,r,color)
  function border(x:number,y:number,w:number,h:number,color:string,width=2,r=0){
    c.beginPath();c.roundRect(x,y,w,h,r);c.lineWidth=width;c.strokeStyle=color;c.stroke()
  }
  function oval(x:number,y:number,rx:number,ry:number,color:string){
    c.fillStyle=color;c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fill()
  }
  function label(txt:string,x:number,y:number,px:number,max:number,fill:string,font=gothic,weight=800,stroke='',edge=8){
    c.textAlign='center';c.textBaseline='middle';c.font=weight+' '+px+'px '+font;c.fillStyle=fill
    if(stroke){c.strokeStyle=stroke;c.lineWidth=edge;c.lineJoin='round';c.strokeText(txt,x,y,max)}
    c.fillText(txt,x,y,max)
  }
  function tilt(x:number,y:number,rot:number,paint:()=>void){
    c.save();c.translate(x,y);c.rotate(rot);paint();c.restore()
  }
  function ribbon(t:string,x:number,y:number,w:number,color:string,fg=white){
    box(x-w/2,y-15,w,31,color,3);label(t,x,y+1,19,w-21,fg)
  }
  function shadow(size:number){
    c.shadowColor='#150615a3';c.shadowBlur=size;c.shadowOffsetY=size*.55;c.shadowOffsetX=size*.28
  }
  function item(v:number,x:number,y:number,d:number,angle=0,hero=false){
    const n=offset(index)+v
    tilt(x,y,angle,()=>{
      if(product.id==='soda'&&v===5){oval(0,0,d*.366,d*.366,ink);label('?',0,0,d*.56,d*.75,white,latin);return}
      if(hero&&style!=='aqua'){
        c.save();c.filter='blur(4px)'
        oval(0,d*.426,d*(product.id==='soda'?.15:.306),d*.028,'#20081882')
        c.restore()
      }
      c.save()
      if(hero&&(style==='aqua'||product.light)){
        c.shadowColor=index===6?'#5ae5ff':index===17?'#dbffb0':'#ffe496'
        c.shadowBlur=d*.099
      }else shadow(d*.044)
      if(hero&&product.id==='soda'&&v===1)c.drawImage(art.soda,-d/2,-d/2,d,d)
      else c.drawImage(art.photos,n%12*288,Math.floor(n/12)*288,288,288,-d/2,-d/2,d,d)
      c.restore()
    })
  }
  function seal(x:number,y:number,r:number,spikes=false){
    tilt(x,y,-.116,()=>{
      shadow(5)
      if(spikes){
        c.beginPath()
        for(let i=0;i<40;i++){
          const a=i*Math.PI/20,k=r*(i%2?.89:1.094)
          c.lineTo(k*Math.cos(a),k*Math.sin(a))
        }
        c.closePath();c.fillStyle='#ffce2e';c.fill()
      }else oval(0,0,r,r,cream)
      c.shadowColor='transparent'
      oval(0,0,r*.894,r*.894,accent)
      c.beginPath();c.arc(0,0,r*.79,0,2*Math.PI);c.setLineDash([2,3]);c.lineWidth=1.5;c.strokeStyle='#ffffffb3';c.stroke()
      label('全',-r*.454,2,.39*r,r*.38,white)
      label(String(count),0,-1,.79*r,r*.64,white,heavy,900)
      label('種',r*.466,2,.39*r,r*.38,white)
    })
  }
  function spark(x:number,y:number,r:number,color:string){
    c.save();c.translate(x,y)
    c.fillStyle=color;c.beginPath();c.moveTo(0,-r)
    for(let i=0;i<4;i++){c.quadraticCurveTo(.11*r,-.12*r,r,0);c.rotate(Math.PI/2)}
    c.fill();c.restore()
  }
  function lineup(type:'paper'|'circle'|'ticket'|'film'|'neon'){
    const step=536/count,h=103
    if(type==='paper'){
      box(10,452,540,h,cream+'f2',7)
      border(15,457,530,h-10,accent+'94',1,4)
    }
    if(type==='film'){
      box(0,438,W,125,'#100f10')
      for(let x=3;x<W;x+=19)for(const y of [441,549])box(x,y,10,7,'#e6d5bc',1.3)
    }
    if(type==='neon')box(0,444,W,120,ink+'b3')
    for(let i=0;i<count;i++){
      const x=12+step*(i+.5)
      const paper=type==='paper'
      if(type==='circle'||type==='ticket'){
        oval(x,493,39,39,cream+'e0')
        oval(x,493,35,35,product.colors[1]+'a8')
      }
      if(type==='film')border(x-step*.48,452,step*.96,92,'#b9915d',1)
      if(paper&&i>0)box(x-step/2,466,1.2,73,ink+'59')
      item(i,x,paper?496:490,Math.min(step*.884,paper?73:81),0)
      label(flavours[i],x,540,14,step*.91,paper?ink:cream,gothic,800,paper?'':ink,3)
    }
  }
  // Bleed past each cut line so neither an adjacent tile nor its mip levels
  // can introduce a coloured seam at grazing angles.
  const base=index<9?0:1,im=art.settings[base],cols=3+base,id=index-base*9
  const sw=im.width/cols,sh=im.height/3
  c.drawImage(im,sw*(id%cols)+4,sh*Math.floor(id/cols)+4,sw-8,sh-8,0,0,W,body)
  const grad=c.createLinearGradient(0,0,0,body)
  grad.addColorStop(0,ink+(style==='ticket'?'24':'ac'))
  grad.addColorStop(.33,ink+'14');grad.addColorStop(.64,'#20121100')
  grad.addColorStop(1,ink+'99')
  c.fillStyle=grad;c.fillRect(0,0,W,body)
  const edition=String(index+1).padStart(2,'0')
  if(style==='ticket'){
    const dark=index===3||index===14,right=index!==14
    const x=right?467:93,center=right?201:357,w=105
    const bg=dark?ink:cream,fg=dark?cream:ink
    c.save();shadow(14);box(x-w/2,0,w,421,bg,2);c.restore()
    border(x-w/2+7,-36,w-14,449,fg,1.7)
    const line=Array.from(title),step=Math.min(86,351/line.length)
    line.forEach((t,k)=>label(t,x,34+step*(k+.5),step*.93,77,fg,mincho,900))
    box(x-36,376,72,25,accent,1)
    label('横 丁',x,389,16,64,cream,mincho)
    label(english.split('').join(' '),center,31,18,326,cream,latin,700,ink,4)
    if(index===0){item(first,204,246,386,-.014,true)}
    else if(index===10){
      item(second,282,169,224,.22,true);item(first,152,292,277,-.23,true)
    }else{
      item(second,right?271:456,198,207,.15,true)
      item(first,right?151:292,289,275,-.064,true)
    }
    seal(right?68:492,102,47)
    ribbon(sub,center,429,311,ink)
    lineup('ticket')
  }else if(style==='pets'){
    const birds=index===5
    const paw=(x:number,y:number,spin:number)=>tilt(x,y,spin,()=>{
      oval(0,4,13,10,cream)
      for(const a of [-1,1]){oval(a*14,-6,4.6,6,cream);oval(a*5,-14,4.4,6,cream)}
    })
    tilt(280,82,-.036,()=>{
      c.save();shadow(6)
      label(title,0,-5,88,458,ink,birds?mincho:gothic,900,cream,14)
      c.restore()
      ribbon(sub,0,58,328,accent)
    })
    if(birds){spark(40,53,21,cream);spark(518,108,19,cream)}
    else{paw(34,122,-.47);paw(512,37,.63)}
    item(second,395,299,241,.042,true)
    item(first,177,302,310,-.041,true)
    seal(490,202,48)
    lineup('paper')
  }else if(style==='electric'||style==='buttons'){
    const action=style==='buttons'
    if(!action)tilt(279,304,0,()=>{
      for(let i=0;i<25;i++){
        c.rotate(Math.PI*2/25)
        c.beginPath();c.moveTo(0,0);c.lineTo(0,-468);c.lineTo(59,-468)
        c.fillStyle='#fff49229';c.fill()
      }
    })
    tilt(275,84,action?0:-.061,()=>{
      if(action)box(-280,-85,570,170,ink+'89')
      c.save();shadow(6)
      label(title,0,-3,89,505,'#ffe35f',gothic,900,white,18)
      c.restore()
      label(title,0,-3,89,505,'#ffe35f',gothic,900,ink,11)
      ribbon(sub,0,58,322,accent)
    })
    if(action){
      for(let i=0;i<5;i++){
        const top=i<2,x=top?159+i*225:103+(i-2)*177,y=top?257:427
        item(i,x,y,top?222:183,i%2?.08:-.08)
        ribbon(flavours[i],x,y+77,144,[0,1].includes(i)?'#055aaf':i<4?accent:'#146e39')
      }
      seal(504,191,47,true)
      label(english.split('').join(' '),280,543,14,463,white,heavy,800,ink,4)
    }else{
      item(second,387,302,248,.148,true);item(first,165,305,295,-.123,true)
      seal(487,188,50,true)
      spark(39,176,24,gold);spark(500,363,21,cream)
      lineup('paper')
    }
  }else if(style==='film'){
    border(12,12,536,416,gold+'a6',1)
    box(37,27,9,20,accent)
    label('CAMERA   /   COLLECTION     —     '+edition,229,38,16,351,cream,heavy,600)
    label('VOL. 05',491,38,17,84,gold,latin)
    label(title,278,110,88,468,cream,mincho,800,ink,2)
    label(english.split('').join(' '),280,173,19,411,gold,latin)
    item(second,397,306,243,.046,true)
    item(first,167,294,323,-.116,true)
    seal(490,223,44)
    lineup('film')
  }else if(style==='strings'){
    tilt(262,89,-.113,()=>{
      c.transform(1,0,-.157,1,0,0)
      c.save();shadow(6);label(title,0,-5,108,443,gold,latin,900,'#321729',10);c.restore()
      label('E L E C T R I C     •     B A S S',0,69,19,420,white,heavy,800,ink,4)
    })
    seal(490,143,46)
    for(let i=0;i<count;i++){
      const x=72+i*104
      item(i,x+7,331+(i%2)*21,330-i%2*23,-.257,true)
      label(flavours[i],x-3,518+(i%2)*17,15,101,cream,latin,800,ink,3)
    }
  }else if(style==='pantry'){
    const roundTitle=index!==9
    c.save();shadow(4)
    if(roundTitle){
      oval(278,71,245,90,cream);oval(278,71,236,83,accent);oval(278,71,233,80,cream)
    }else{
      box(35,0,486,157,'#fff2c2',22)
      border(46,-20,464,167,ink,3,18)
    }
    c.restore()
    label(english.split('').join('  '),280,29,15,381,accent,heavy)
    label(title,280,82,76,411,ink,roundTitle?mincho:gothic)
    ribbon(sub,280,148,302,accent)
    item(second,411,337,222,.11,true)
    item(first,170,301,303,-.115,true)
    seal(499,202,46)
    lineup('circle')
  }else{
    const neon=style==='neon',aqua=index===6
    const glow=aqua?'#5ae8ff':index===8?'#ff8fb4':index===17?'#bcfbd1':'#ffd87f'
    if(neon){
      border(14,14,532,531,glow,2,24)
      border(19,19,522,521,glow+'a7',1,22)
    }
    c.save()
    c.shadowColor=glow;c.shadowBlur=14
    label(title,280,88,81,479,white,neon?gothic:mincho,900,ink,8)
    label(title,280,88,81,479,cream,neon?gothic:mincho,900,glow,2)
    c.restore()
    label(english.split('').join(' '),280,33,16,388,glow,latin,900,ink,3)
    label(sub,280,151,22,344,cream,mincho,800,ink,3)
    if(index===8){
      item(1,284,291,213,.081,true);item(3,400,356,213,-.024,true)
      item(0,145,314,302,-.104,true)
    }else{
      item(second,391,304,231,.127,true)
      item(first,178,302,292,-.105,true)
    }
    for(let i=0;i<8;i++){
      const x=35+mixSeed(i*7+index)*488,y=179+mixSeed(i+index*6)*261
      if(x<87||x>449||y>411)spark(x,y,10+mixSeed(i+24)*12,cream)
    }
    seal(481,212,45)
    lineup('neon')
  }
  // Printed specification strip. Keep the price, number of types and
  // manufacturing notes intact even at the outer edge of the roll.
  box(0,body,W,H-body,'#fffdfa')
  box(0,body,W,5,accent)
  const reverse=['aqua','film','buttons','pantry'].includes(style)
  const fx=reverse?397:10,tx=reverse?10:174
  box(fx,574,153,77,ink,5)
  box(fx+3,577,147,50,'#fffdf4',3)
  label('各',fx+18,603,20,22,ink)
  label(String(product.price),fx+77,604,45,93,ink,heavy,900)
  label('円',fx+135,604,21,22,ink)
  label('100円硬貨専用',fx+76,639,14,123,white)
  box(tx,574,375,22,ink)
  label('カプセル横丁   /   '+english+'   •   全'+count+'種',tx+187,586,14,353,white,gothic,800)
  label('この中のいずれかひとつが入っています。',tx+188,607,14,360,accent,gothic,900)
  label('小さな部品があります。口の中には絶対に入れないでください。',tx+188,622,11.8,356,navy,gothic,600)
  logo(c,tx+12,641,9,ink)
  label('イメージ画像   ｜   © 2026 AIB Inc.      NO. '+edition,tx+160,642,12,259,navy,gothic,600)
  for(let i=0;i<42;i+=2)box(tx+294+i*1.83,635,1+mixSeed(index*512+i)*1.93,15,navy)
  // A slight roll at the edges and an offset print texture, baked once.
  const fold=c.createLinearGradient(0,0,W,0)
  for(const [x,y] of [[0,.22],[.008,.04],[.056,0],[.941,0],[.993,.035],[1,.22]]){
    fold.addColorStop(x,'rgba(34,20,12,'+y+')')
  }
  c.fillStyle=fold;c.fillRect(0,0,W,H)
  c.globalAlpha=.048
  c.fillStyle=c.createPattern(grain,'repeat')!;c.fillRect(0,0,W,H)
}
const grain=draw(252,254,(c,w,h)=>{
  const d=c.createImageData(w,h)
  for(let i=0;i<d.data.length;i+=4){
    d.data[i]=d.data[i+1]=d.data[i+2]=mixSeed(i/4)*255;d.data[i+3]=255
  }
  c.putImageData(d,0,0)
})
async function image(url:string){
  const img=new Image();img.src=url
  await img.decode()
  return img
}
export async function posters(){
  const [photos,soda,...settings]=await Promise.all(['/photos.webp','/tools/art/soda.webp','/tools/art/settings-a.webp','/tools/art/settings-b.webp'].map(image))
  const atlas=draw(W*7,H*3,c=>{
    c.imageSmoothingQuality='high'
    catalog.forEach((_,i)=>{
      const card=draw(W*2,H*2,ctx=>{
        ctx.scale(2,2);poster(ctx,i,{photos,soda,settings})
      })
      c.drawImage(card,W*(i%7),H*Math.floor(i/7),W,H)
    })
  })
  return atlas.toDataURL('image/webp',.961)
}
