// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three'
import {cash,paperPose} from './change'
import {chars} from './graphics'
import {draw,ink,pi,tau} from './sculpt'
import {mixSeed} from './layout'

// One physical slip, two different engravings. Duplicate the vertices at the
// edges so the front can never show mirrored type from the other half.
export function banknote(image:HTMLImageElement){
  const map=new T.Texture(image)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;map.needsUpdate=true
  const geometry=new T.BufferGeometry()
  const n=44,count=2*(n+1)
  const points=new T.BufferAttribute(new Float32Array(count*2*3),3).setUsage(T.DynamicDrawUsage)
  const uv=new T.BufferAttribute(new Float32Array(count*2*2),2)
  const index:number[]=[]
  for(const back of [0,1]){
    const base=back*count
    for(let i=0;i<n;i++){
      const a=base+2*i,b=a+1,c=a+2,d=a+3
      if(back)index.push(a,b,c,c,b,d)
      else index.push(a,c,b,c,d,b)
    }
  }
  geometry.setAttribute('position',points).setAttribute('uv',uv).setIndex(index)
  const mesh=new T.Mesh(geometry,new T.MeshStandardMaterial({map,roughness:.89}))
  mesh.frustumCulled=false
  let last:number|undefined,flipped=false
  function bend(time:number,reverse:boolean){
    if(last===time&&flipped===reverse)return
    const pose=paperPose(time)
    for(let i=0;i<=n;i++){
      const u=i/n
      for(const v of [0,1])for(const back of [0,1]){
        const k=back*count+2*i+v
        const {x,y,z}=pose(u,v,back?-1:1)
        points.setXYZ(k,x,y,z)
        if(last===undefined||flipped!==reverse){
          const bottom=!!back!==reverse
          uv.setXY(k,back?1-u:u,(bottom?0:.5)+.003+v*.494)
        }
      }
    }
    if(last===undefined||flipped!==reverse)uv.needsUpdate=true
    points.needsUpdate=true;geometry.computeVertexNormals()
    flipped=reverse;last=time
  }
  return {mesh,bend}
}

function coinFace(reverse:boolean){
  const relief=draw(384,384,(c,w,h)=>{
    c.fillStyle='#282828';c.fillRect(0,0,w,h)
    c.beginPath();c.arc(192,192,183,0,tau);c.lineWidth=13;c.strokeStyle='#ededed';c.stroke()
    if(!reverse){
      chars(c,'100',192,176,174,332,'#ebebeb',700)
      chars(c,'令 和 八 年',192,280,33,205,'#cbcbcb',700)
      return
    }
    chars(c,'カプセル横丁',192,84,34,232,'#d4d4d4')
    chars(c,'見 本',192,311,34,160,'#d4d4d4')
    c.translate(192,197)
    for(let i=0;i<5;i++){
      c.rotate(tau/5)
      c.beginPath();c.moveTo(0,-5)
      c.bezierCurveTo(-42,-45,-40,-111,-12,-82)
      c.lineTo(0,-74);c.bezierCurveTo(48,-121,50,-55,0,-5)
      c.fillStyle='#ababab';c.fill()
      c.beginPath();c.moveTo(0,-9);c.lineTo(-6,-58);c.lineWidth=3;c.stroke()
    }
    c.beginPath();c.arc(0,0,24,0,tau);c.fillStyle='#fafafa';c.fill()
  })
  const map=ink(draw(384,384,(c,w,h)=>{
    const g=c.createLinearGradient(0,0,w*.91,h)
    g.addColorStop(0,'#88898b');g.addColorStop(.41,'#e2e1dc');g.addColorStop(1,'#979594')
    c.fillStyle=g;c.fillRect(0,0,w,h)
    c.globalCompositeOperation='multiply';c.drawImage(relief,0,3)
    c.globalCompositeOperation='screen';c.drawImage(relief,0,-2)
    c.globalCompositeOperation='source-over'
    for(let i=0;i<3600;i++){
      c.fillStyle=i%2?'#fffef235':'#2e313a43'
      c.fillRect(mixSeed(i+20)*w,mixSeed(i+10234)*h,2,.85)
    }
  }))
  const bumpMap=new T.CanvasTexture(relief)
  return new T.MeshStandardMaterial({map,bumpMap,bumpScale:.19,roughness:.375,metalness:.58})
}
export function yen(){
  const edge=ink(draw(512,8,(c,w,h)=>{
    c.fillStyle='#b6b5af';c.fillRect(0,0,w,h)
    for(let i=0;i<w;i+=4){
      c.fillStyle='#4f5154';c.fillRect(i,1,1,h-2)
      c.fillStyle='#ffffff';c.fillRect(i+1,1,1,h-2)
    }
  }))
  const metal=new T.MeshStandardMaterial({map:edge,roughness:.39,metalness:.65})
  const shape=new T.CylinderGeometry(cash.radius,cash.radius,cash.metal,48)
  // Make the date readable just before the coin turns edge-on to the slot.
  shape.rotateY(pi)
  return new T.Mesh(shape,[metal,coinFace(false),coinFace(true)])
}
