// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three'
import {miniature,pose} from '../src/miniatures'
import {catalog,total} from '../src/catalog'
import {draw,studio,dispose} from '../src/sculpt'
const size=288,ncol=12
async function photos(){
  const renderer=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true})
  renderer.setSize(size,size)
  const scene=new T.Scene(),env=studio(renderer)
  scene.environment=env.texture;scene.environmentIntensity=.72
  const lamp=new T.DirectionalLight('#fff1e6',1.81)
  lamp.position.set(-3,5,4);scene.add(lamp)
  const fill=new T.DirectionalLight('#e8f0ff',1.09)
  fill.position.set(1,1,-1);scene.add(fill)
  renderer.toneMapping=T.NeutralToneMapping
  renderer.toneMappingExposure=1.05
  const camera=new T.OrthographicCamera(-1,1,1,-1,.01,25)
  camera.position.set(0,0,6)
  const sheet=draw(size*ncol,size*Math.ceil(total/ncol),()=>{})
  const c=sheet.getContext('2d')!
  let i=0
  for(const [line,product] of catalog.entries())for(let v=0;v<product.items.length;v++){
    const m=miniature(line,v),[x,y]=pose(product.id,v)
    m.rotation.set(x,y,product.id==='guitar'?-.39:0)
    m.updateMatrixWorld(true)
    const box=new T.Box3().setFromObject(m,true),b=box.getSize(new T.Vector3())
    if(!Number.isFinite(b.x+b.y+b.z)||Math.min(b.x,b.y,b.z)<.03)throw Error('Invalid toy '+product.id+' '+v)
    m.position.sub(box.getCenter(new T.Vector3()))
    camera.zoom=1.83/Math.max(b.x,b.y)
    camera.updateProjectionMatrix()
    scene.add(m);renderer.render(scene,camera)
    c.drawImage(renderer.domElement,i%ncol*size,Math.floor(i/ncol)*size)
    scene.remove(m);dispose(m);i++
    if(i%8===0)await new Promise(r=>requestAnimationFrame(r))
  }
  env.dispose();renderer.dispose()
  return sheet.toDataURL('image/webp',.96)
}
Object.assign(window,{photos})
import {offset} from '../src/catalog'
import {mixSeed} from '../src/layout'
const W=560,H=660
function poster(c:CanvasRenderingContext2D,index:number,art:HTMLImageElement){
  const product=catalog[index], [a,b,main,accent]=product.colors, count=product.items.length
  const color=new T.Color(a)
  const dark=color.r*.25+color.g*.67+color.b*.08<.27
  const w='#fffefa',navy='#191b30'
  const pale=dark?'#ffffff':'#fffdeb',bold=dark?main:a
  const fontSerif='"Hiragino Mincho ProN","Yu Mincho",serif'
  const fontSans='"Hiragino Kaku Gothic ProN","Hiragino Sans","Yu Gothic",sans-serif'
  function box(x:number,y:number,width:number,height:number,fill:string,r=0){
    c.fillStyle=fill;c.beginPath();c.roundRect(x,y,width,height,r);c.fill()
  }
  function label(str:string,x:number,y:number,size:number,max:number,fill:string,font=fontSans,weight=800,stroke='',edge=8){
    c.fillStyle=fill;c.textAlign='center';c.textBaseline='middle'
    c.font=weight+' '+size+'px '+font
    if(stroke){c.strokeStyle=stroke;c.lineWidth=edge;c.lineJoin='round';c.strokeText(str,x,y,max)}
    c.fillText(str,x,y,max)
  }
  function circle(x:number,y:number,r:number,fill:string){
    c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=fill;c.fill()
  }
  function item(v:number,x:number,y:number,d:number,angle=0){
    if(product.id==='soda'&&v===5){circle(x,y,d*.396,navy);label('?',x,y,d*.56,d*.78,w);return}
    const n=offset(index)+v
    c.save();c.translate(x,y);c.rotate(angle)
    c.shadowColor='#29192374';c.shadowOffsetX=3;c.shadowOffsetY=8;c.shadowBlur=d*.05
    c.drawImage(art,n%ncol*size,Math.floor(n/ncol)*size,size,size,-d/2,-d/2,d,d)
    c.restore()
  }
  c.save();c.beginPath();c.rect(0,0,W,H);c.clip()
  const grad=c.createLinearGradient(0,0,(index%3)*210,H*.78)
  grad.addColorStop(0,a);grad.addColorStop(1,b);c.fillStyle=grad;c.fillRect(0,0,W,H)
  const style=[1,0,2,2,3,0,4,1,2,3,1,3,2,3,4,1,0,4,0,2,4][index]
  c.save()
  if(style===2){
    c.translate(270,302);c.globalAlpha=.14
    for(let i=0;i<27;i++){
      c.rotate(Math.PI*2/27);c.fillStyle=w;c.beginPath();c.moveTo(0,0);c.lineTo(-32,500);c.lineTo(32,500);c.fill()
    }
  }else if(style===0||style===3){
    c.globalAlpha=.15
    const r=style===0?4:1
    for(let y=0;y<580;y+=r*5)for(let x=0;x<W;x+=r*5)circle(x+(y%(r*10)?r*2.5:0),y,r,main)
    c.translate(0,254);c.rotate(-.088)
    box(-50,72,748,180,a)
  }else{
    for(let i=0;i<80;i++){
      const x=W*mixSeed(index*100+i*3),y=H*mixSeed(index+i*10),r=3+mixSeed(index*12+i*7)*32
      c.globalAlpha=.18+.34*mixSeed(i)
      if(i%4===0){
        box(x-2,y-r*.4,4,r*.8,w,2);box(x-r*.4,y-2,r*.8,4,w,2)
      }else circle(x,y,r,w+'56')
    }
  }
  c.restore()
  const serif=style===1||style===4
  if(serif){
    c.strokeStyle=main+'aa';c.lineWidth=2;c.strokeRect(12,11,536,526)
    c.strokeRect(17,16,526,516)
  }
  c.save();c.translate(280,91)
  if(style===2)c.rotate(-.06)
  if(style===3)c.rotate(-.036)
  if(!serif){
    box(-263,-81,526,29,style===2?navy:accent)
    label('C A P S U L E   T O Y     /     M I N I A T U R E    S E R I E S     •     '+String(index+1).padStart(2,'0'),0,-66,14,486,w)
  }else label('◆   C A P S U L E    C O L L E C T I O N     ◆',0,-52,14,454,main)
  const title=product.headline
  c.shadowColor=dark?'#070b25b5':'#7d402349';c.shadowOffsetY=4;c.shadowBlur=4
  label(title,0,0,style===3?86:79,493,main,serif?fontSerif:fontSans,900,serif?'':dark?navy:pale,13)
  c.shadowColor='transparent'
  if(style===0||style===2){box(-191,46,382,32,accent,17);label(product.caption,0,63,21,356,w)}
  else label('─  '+product.caption+'  ─',0,60,21,479,main,serif?fontSerif:fontSans)
  c.restore()
  const chosen=[1,2,1,3,4,1,0,1,3,0,0,0,0,2,0,1,0,2,1,4,2][index]
  if(index%3===0||style===4){
    const second=(chosen+1)%count
    item(second,405,287,206,.117);item(chosen,210,297,276,-.095)
    const slot=503/count
    for(let i=0;i<count;i++){
      const x=29+slot*(i+.5)
      circle(x,476,slot*.465,'#ffffffb5')
      item(i,x,475,slot*.854)
    }
  }else if(index%3===1){
    item(chosen,174,329,332,-.13)
    const others=product.items.map((_,i)=>i).filter(i=>i!==chosen)
    others.forEach((v,j)=>{
      const x=344+(j%2)*129,y=237+Math.floor(j/2)*136
      circle(x,y,68,'#ffffff94');item(v,x,y,136,j%2?.096:-.043)
    })
    box(260,464,270,47,accent,24);label(product.light?'スイッチで光る！':'全'+count+'種類を集めよう',395,488,23,237,w)
  }else{
    for(let j=0;j<count;j++){
      const top=j<2,row=top?2:count-2
      const d=top?215:Math.min(166,518/row)
      const x=20+520*((top?j:j-2)+.5)/row
      item(j,x,top?273:451,d,j%2?.102:-.084)
    }
  }
  const x=index%3===1?72:493,y=index%3===1?456:199
  circle(x,y,49,w);circle(x,y,44,accent)
  label('全'+count+'種',x,y+1,25,77,w)
  box(0,539,W,121,w);box(0,539,W,6,accent)
  box(10,551,143,65,navy,6);box(14,555,135,57,w,4)
  label('各'+product.price+'円',81,585,34,127,navy)
  box(10,621,143,29,accent);label('100円硬貨専用',82,635,14,135,w)
  box(161,552,387,25,navy)
  label('●  カプセル横丁    ｜    SMALL THINGS, BIG JOY',354,565,15,372,w)
  const note=['この中のいずれかひとつが入っています。','小さな部品があります。口の中には絶対に入れないでください。','イラストはイメージです。実際の商品とは異なります。','© 2026 AIB Inc.    SAMPLE    •    NO. '+String(index+1).padStart(3,'0')]
  note.forEach((t,k)=>label(t,353,588+k*17,13,374,k===0?accent:navy,fontSans,k===0?900:500))
  c.restore()
}
async function posters(){
  const img=new Image();img.src='/photos.webp';await img.decode()
  const atlas=draw(W*7,H*3,c=>{
    catalog.forEach((_,i)=>{
      c.save();c.translate(W*(i%7),H*Math.floor(i/7));poster(c,i,img);c.restore()
    })
  })
  return atlas.toDataURL('image/webp',.965)
}
Object.assign(window,{posters})
