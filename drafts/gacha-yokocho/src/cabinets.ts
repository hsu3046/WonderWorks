// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { catalog } from './catalog'
import { machines, mixSeed, type Machine } from './layout'
import { artwork, chars, faceSheet, filePath, shellColors } from './graphics'
import { coat, draw, ink, pi, tau } from './sculpt'
import type { Shop } from './shop'
import {settle,radius} from './stock'
// Local face anchors, in metres. Use the depth of the rim that the guide follows.
export const handle=[-.005,.195,.0012] as const
export const slot=[.084,.273,.0096] as const
export const plunger=[.082,.222,.0135] as const
export const outlet=[-.067,.075,-.0025] as const

class Batch {
  mesh:T.InstancedMesh
  n=0
  constructor(scene:T.Scene,geo:T.BufferGeometry,mat:T.Material,max=machines.length){
    const mesh=this.mesh=new T.InstancedMesh(geo,mat,max)
    mesh.frustumCulled=false
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.count=0;scene.add(mesh)
  }
  add(matrix:T.Matrix4){this.mesh.setMatrixAt(this.n++,matrix)}
  commit(){
    this.mesh.visible=this.n>0;this.mesh.count=this.n
    if(this.n){
      this.mesh.instanceMatrix.clearUpdateRanges()
      this.mesh.instanceMatrix.addUpdateRange(0,16*this.n)
      this.mesh.instanceMatrix.needsUpdate=true
    }
    this.n=0
  }
}
function cylinderPrint(){
  const g=new T.PlaneGeometry(.206,.241,20,1)
  const p=g.getAttribute('position')
  for(let i=0;i<p.count;i++)p.setZ(i,.029-p.getX(i)**2*1.58)
  g.computeVertexNormals();return g.translate(0,.454,0)
}
function cover(){
  // Curved polycarbonate, rolling over into a pair of deep side windows.
  const profile:[number,number][]=[[-.139,-.155],[-.139,-.035],[-.136,-.014],[-.131,-.005],[-.126,.002]]
  for(let i=-12;i<=12;i++)profile.push([i*.01,.033-(i*.01)**2*1.58])
  profile.push([.126,.002],[.131,-.005],[.136,-.014],[.139,-.035],[.139,-.155])
  const g=new T.BufferGeometry(),p:number[]=[],uv:number[]=[],ix:number[]=[]
  profile.forEach(([x,z],i)=>{
    const n=i*2
    p.push(x,.327,z,x,.582,z)
    uv.push(i/(profile.length-1),0,i/(profile.length-1),1)
    if(i>0)ix.push(n-2,n,n-1,n,n+1,n-1)
  })
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals()
  // Reflect the shop light strips without a second scene capture for every pane.
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`
      varying vec3 n,dir;
      varying vec2 v;
      void main(){
        vec4 world = modelMatrix * instanceMatrix * vec4(position,1.);
        dir=world.xyz-cameraPosition;
        n=mat3(modelMatrix)*mat3(instanceMatrix)*normal;
        v=uv;
        gl_Position=projectionMatrix*viewMatrix*world;
      }`,
    fragmentShader:`
      varying vec3 n,dir;
      varying vec2 v;
      void main(){
        vec3 V=normalize(dir), N=normalize(n), R=reflect(V,N);
        float fres=pow(1.-abs(dot(N,V)),3.);
        vec2 hit=(cameraPosition+dir).xz+R.xz*(2.66-cameraPosition.y-dir.y)/max(.08,R.y);
        vec2 f=abs(fract(hit/2.24+.5)-.5);
        vec2 w=fwidth(hit/2.24);
        vec2 light=1.-smoothstep(vec2(0.),vec2(.026)+min(w,vec2(.17)),f);
        float lamps=light.y*smoothstep(.10,.4,R.y)*.76;
        float edge=min(v.y,1.-v.y);
        float soft=pow(max(.0,1.-abs(v.x-.136+.051*v.y)*26.),3.)*.29;
        vec3 col=mix(vec3(.46,.58,.66),vec3(.98,1.,1.),clamp(lamps*2.+.46+soft,0.,1.));
        float a=.025+.18*fres+lamps+soft+.35*(1.-smoothstep(0.,.018,edge));
        gl_FragColor=vec4(col,clamp(a,.02,.77));
        #include <colorspace_fragment>
      }`
  })
  return {g,mat}
}
export function capsule(radius=.033,high=true){
  const halves=new T.Group()
  const upper=new T.Group(),lower=new T.Group()
  const paint=coat(shellColors[0],.203,.08)
  const shell=coat('#d9efff',.108,.18,.368)
  shell.side=T.DoubleSide
  const edge=coat('#e1e6ef',.2,.28,.67)
  const n=high?48:16
  for(const [i,group] of [upper,lower].entries()){
    const cap=new T.Mesh(new T.SphereGeometry(radius,n,n/2,0,tau,i*pi/2,pi/2),i?paint:shell)
    cap.material.side=T.DoubleSide;group.add(cap)
    const ring=new T.Mesh(new T.TorusGeometry(radius*.997,radius*.038,6,n),i?paint:edge)
    ring.rotation.x=pi/2;ring.position.y=radius*(i?-.028:.023)
    group.add(ring)
    if(high)for(let j=0;j<4;j++){
      const a=j*pi*.5+.73
      const dot=new T.Mesh(new T.CircleGeometry(.031*radius,12),coat(i?'#403b4b':'#7e8787',.6,0,.76))
      dot.position.set(Math.sin(a)*.377,(i?-1:1)*.927,Math.cos(a)*.377).multiplyScalar(radius*1.002)
      dot.lookAt(dot.position.clone().multiplyScalar(2));group.add(dot)
    }
    halves.add(group)
  }
  return {halves,upper,lower,paint}
}
const axisZ=new T.Vector3(0,0,1)
const orient=(m:Machine)=>new T.Matrix4().makeRotationY(m.yaw).setPosition(m.x,m.y,m.z)
const centers=machines.map(m=>new T.Sphere(new T.Vector3(0,.304,-.177).applyMatrix4(orient(m)),.411))
const fronts=machines.map(m=>new T.Vector3(0,.3,0).applyMatrix4(orient(m)))
const world=machines.map(orient)
const plane=(w:number,h:number,y:number,z:number,x=0)=>new T.PlaneGeometry(w,h).translate(x,y,z)

function priceArt(coins:number,occlusion:T.Texture){
  const m=new T.MeshStandardMaterial({map:faceSheet(coins),roughness:.454,alphaTest:.55,aoMap:occlusion,aoMapIntensity:.93})
  return m
}
export async function banks(scene:T.Scene){
  const [asset,img,shadeMap]=await Promise.all([new GLTFLoader().loadAsync(filePath('cabinet.glb')),artwork('posters.webp'),artwork('face-light.png')])
  const occlusion=new T.Texture(shadeMap);occlusion.needsUpdate=true;occlusion.anisotropy=8
  const art=new T.Texture(img);art.colorSpace=T.SRGBColorSpace;art.anisotropy=8;art.needsUpdate=true
  const poster=new T.MeshStandardMaterial({map:art,roughness:.49,emissiveMap:art,emissive:0xffffff,emissiveIntensity:.07})
  const offsets=new T.InstancedBufferAttribute(new Float32Array(machines.length*2),2)
  const paper=cylinderPrint();paper.setAttribute('tile',offsets)
  poster.onBeforeCompile=shader=>{
    shader.vertexShader='attribute vec2 tile;\n'+shader.vertexShader.replace('#include <uv_vertex>',()=>`#include <uv_vertex>
      vMapUv = (tile + vMapUv * .994 + .003) / vec2(7.,3.);
      vEmissiveMapUv=vMapUv;`)
  }
  const batches:Batch[]=[]
  function batch(g:T.BufferGeometry,m:T.Material,n?:number){
    const b=new Batch(scene,g,m,n);batches.push(b);return b
  }
  const posters=batch(paper,poster)
  const shadowDial=batch(new T.PlaneGeometry(.104,.064),new T.MeshBasicMaterial({
    transparent:true,depthWrite:false,map:ink(draw(256,158,(c,w,h)=>{
      c.filter='blur(8px)'
      c.fillStyle='#311d1280';c.beginPath();c.roundRect(18,43,w-36,h-77,33);c.fill()
    }))
  }))
  const cards=[2,3,4,5].map(n=>batch(plane(.274,.302,.163,.00147),priceArt(n,occlusion)))
  const glass=cover(),windows=batch(glass.g,glass.mat)
  const sold=batch(plane(.156,.05,.453,.034),new T.MeshBasicMaterial({map:ink(draw(480,154,c=>{
    c.fillStyle='#da253a';c.fillRect(0,0,480,154)
    chars(c,'売り切れ',240,77,91,432,'white')
  }))}))
  const lidArt=ink(draw(340,360,c=>{
    c.fillStyle='#07172e';c.fillRect(0,0,340,360)
    chars(c,'PUSH',170,175,56,222,'#a9c6dc')
    chars(c,'▲',170,97,34,222,'#a9c6dc')
    const shine=c.createLinearGradient(0,0,0,360)
    shine.addColorStop(0,'#d2edff55');shine.addColorStop(.4,'#f3fdff0a');shine.addColorStop(.8,'#ffffff29');shine.addColorStop(1,'#30384a50')
    c.fillStyle=shine;c.fillRect(0,0,340,360)
  }))
  const hatch=batch(plane(.093,.097,-.0485,0),new T.MeshStandardMaterial({map:lidArt,transparent:true,opacity:.81,roughness:.16,side:T.DoubleSide}))
  const mats:Record<string,T.MeshStandardMaterial>={
    Case:coat('#fffdf8',.31),Base:coat('#9ca3a4',.28,.32),Liner:coat('#252636',.43),
    Pocket:coat('#b5b0a6'),Plunger:coat('#f5eee6'),Rim:coat('#757984',.25,.38),
    Dial:coat('#fffaf0',.273),Ink:coat('#121424'),Nickel:coat('#d7d5d1',.241,.748)
  }
  for(const m of Object.values(mats))m.vertexColors=true
  const pieces:{id:string,b:Batch,near:boolean}[]=[]
  asset.scene.updateMatrixWorld(true)
  asset.scene.traverse(o=>{
    if(!(o instanceof T.Mesh))return
    const near=o.name.startsWith('Near'), id=o.name.replace(/^(Near|Far)/,'')
    const g:T.BufferGeometry=o.geometry.clone().applyMatrix4(o.matrixWorld)
    if(id==='Dial')g.translate(-handle[0],-handle[1],0)
    pieces.push({id,b:batch(g,mats[id]),near})
    o.geometry.dispose();o.material.dispose()
  })
  const ballG=new T.SphereGeometry(radius,12,8),ballM=coat('#ffffff',.221,.067)
  ballM.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 plastic;\n'+shader.vertexShader.replace('#include <begin_vertex>',()=>`#include <begin_vertex>
      plastic = position / ${radius.toFixed(6)};`)
    shader.fragmentShader='varying vec3 plastic;\n'+shader.fragmentShader.replace('#include <color_fragment>',()=>`#include <color_fragment>
      vec3 q=normalize(plastic);
      float label=smoothstep(.02,.12,q.y) * (1.-smoothstep(.64,.693,q.y)) * smoothstep(.3,.45,q.z);
      float band=1.-smoothstep(.028,.078,abs(q.y));
      float ridge=1.-smoothstep(.0,.035,abs(abs(q.y)-.059));
      float ink=step(.29,fract(q.y*9.));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.806,.805,.756),smoothstep(.0,.76,q.y)*.53);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.55,.51,.47)+.16*ink,label*.85);
      diffuseColor.rgb=diffuseColor.rgb*(.69-.38*band)+ridge*.18;`)
  }
  const balls=batch(ballG,ballM,machines.length*29)
  const pigments=shellColors.map(c=>new T.Color(c))
  const packs=Array.from({length:12},(_,n)=>settle(n+18,(n+18)*73+1))
  const stock=machines.map(m=>packs[m.capacity-18].map((p,i)=>{
    const k=m.id*82+i*334
    const mat=new T.Matrix4().makeRotationFromEuler(new T.Euler(mixSeed(k)*3,mixSeed(k+21)*6,mixSeed(k+32)*3))
    mat.setPosition(m.id%2?p.x:-p.x,p.y,p.z)
    return {mat:mat.premultiply(world[m.id]),tint:pigments[Math.floor(mixSeed(k+58)*6)],edge:Math.abs(p.x)>.058&&p.z>-.086}
  }))
  const frustum=new T.Frustum(),vp=new T.Matrix4(),rot=new T.Matrix4(),change=new T.Matrix4()
  const tmp=new T.Vector3(),mx=new T.Matrix4(),shade=new T.Color()
  function update(cam:T.PerspectiveCamera,shop:Shop,door:number,pressed:number){
    cam.updateMatrixWorld()
    frustum.setFromProjectionMatrix(vp.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))
    const pos=cam.position
    for(const m of machines){
      const i=m.id,selected=shop.machine===m
      if(!selected&&!frustum.intersectsSphere(centers[i]))continue
      const dist=tmp.subVectors(pos,fronts[i]).length()
      const facing=tmp.x*Math.sin(m.yaw)+tmp.z*Math.cos(m.yaw)
      // Back-to-back banks share a solid partition and end boards.
      if(!selected&&facing<-.05)continue
      const near=selected||dist<1.22,mat=world[i]
      const v=deckLight(m)
      shade.setRGB(v,v,v*1.013)
      for(const p of pieces){
        if(p.near!==near)continue
        let mm=mat
        if(p.id==='Dial'){
          change.makeRotationAxis(axisZ,selected?-shop.turn*tau:0).setPosition(handle[0],handle[1],0)
          mm=mx.multiplyMatrices(mat,change)
        }else if(p.id==='Plunger'&&selected)mm=mx.multiplyMatrices(mat,change.makeTranslation(0,0,-pressed*.008))
        p.b.mesh.setColorAt(p.b.n,shade);p.b.add(mm)
      }
      if(near){
        change.makeRotationAxis(axisZ,selected?-shop.turn*tau:0)
        change.setPosition(handle[0]+.001,handle[1]-.005,.01875)
        shadowDial.add(mx.multiplyMatrices(mat,change))
      }
      const pd=cards[catalog[m.line].price/100-2]
      pd.mesh.setColorAt(pd.n,shade);pd.add(mat)
      offsets.setXY(posters.n,m.line%7,2-Math.floor(m.line/7));posters.add(mat)
      if(!shop.remaining(m))sold.add(mat)
      if(dist<6.8)windows.add(mat)
      rot.makeRotationX(selected?-door*1.55:0).setPosition(-.067,.123,-.0025)
      hatch.add(mx.multiplyMatrices(mat,rot))
      const count=shop.remaining(m)
      for(let j=0;j<count;j++){
        const {mat:matrix,tint,edge}=stock[i][j]
        if(dist>2.1&&!edge)continue
        balls.mesh.setColorAt(balls.n,tint)
        if(selected&&shop.crank.active&&shop.turn>0){
          const impulse=Math.pow(Math.sin(shop.turn*12*pi),4)
          mx.copy(matrix);mx.elements[13]+=(.001+.0015*mixSeed(i+j))*impulse
          balls.add(mx)
        }else balls.add(matrix)
      }
    }
    offsets.needsUpdate=true
    for(const b of batches){
      if(b.mesh.instanceColor)b.mesh.instanceColor.needsUpdate=true
      b.commit()
    }
  }
  return {update}
}
function deckLight(m:Machine){
  // Floor bounce falls off towards the lower deck. The ceiling tracks are 2.24 m apart.
  return .814+m.row*.07+.05*Math.cos(2.8*m.z)+.036*Math.cos(2.8*m.x)
}
