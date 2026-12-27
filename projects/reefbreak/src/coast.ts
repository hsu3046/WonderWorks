// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three'
import { canvasMap, dice, geometryOf } from './detail.ts'
import { mix, smooth, tau } from './swell.ts'
import type { Ride } from './ride.ts'
import type { Shared } from './ocean.ts'
import { beachAt, setback } from './shore.ts'

function feather() {
  const rng=dice(192)
  return canvasMap(256,768,c=>{
    c.translate(128,768)
    for(const side of [-1,1])for(let i=0;i<48;i++){
      const u=(i+.23*rng())/48
      const start=-u*705, end=start-120*(.68+.42*rng())*(1-.44*u)
      const w=side*(53+67*rng())*Math.sin((.055+.94*u)*Math.PI)**.57
      const color=c.createLinearGradient(0,start,w,end)
      color.addColorStop(0,'#627a28')
      color.addColorStop(.45,rng()<.72?'#d1d659':'#9aaf36')
      color.addColorStop(1,'#808f22')
      c.fillStyle=color
      c.beginPath();c.moveTo(0,start+15)
      c.quadraticCurveTo(w*.63,start-22,w,end)
      c.quadraticCurveTo(w*.58,start-44,0,start-4);c.fill()
    }
    c.fillStyle='#94823d';c.beginPath();c.moveTo(-9,0);c.lineTo(9,0);c.lineTo(0,-766);c.fill()
  })
}

function shrubMap() {
  const rng=dice(873)
  return canvasMap(512,384,c=>{
    for(let layer=0;layer<58;layer++){
      const x=44+rng()*424,y=90+1.36*Math.abs(256-x)*.44+rng()*184
      const h=layer%3
      c.fillStyle='#182f1b'
      c.beginPath();c.arc(x,y,38+rng()*38,0,tau);c.fill()
      for(let leaf=0;leaf<360;leaf++){
        const angle=rng()*tau, k=Math.sqrt(rng())
        const dx=56*k*Math.cos(angle),dy=k*41*Math.sin(angle)
        const b=(.26-.46*dy/41)+(1-k)*.29+.34*rng()
        c.fillStyle='hsl('+(76+h*8+9*rng())+' 52% '+(10+36*b)+'%)'
        c.beginPath();c.ellipse(x+dx,y+dy,2+rng()*7,1+rng()*3,angle+.42,0,tau);c.fill()
      }
    }
  })
}

class Batch {
  xyz:number[]=[]; colors:number[]=[]; uv:number[]=[]; indices:number[]=[]
  add(x:number,y:number,z:number,color:T.Color,u=0,v=0) {
    const i=this.xyz.length/3
    this.xyz.push(x,y,z)
    this.colors.push(color.r,color.g,color.b)
    this.uv.push(u,v)
    return i
  }
  quad(a:number,b:number,c:number,d:number){this.indices.push(a,b,c,c,d,a)}
  mesh(parent:T.Group,map:T.Texture|null=null) {
    const material=new T.MeshBasicMaterial({map,side:T.DoubleSide,vertexColors:true,alphaTest:map?.36:0,alphaToCoverage:!!map})
    if(map){map.colorSpace=T.SRGBColorSpace;map.anisotropy=2}
    const body = new T.Mesh(geometryOf(this.xyz,this.indices,this.colors,this.uv),material)
    parent.add(body)
    return material
  }
}

// Bake the projected crowns, trunks and lava rocks along the continuous
// strand. Repeat the first and last shadows across the 768 m wrap.
function beachShade(frond:T.Texture) {
  const texture=canvasMap(512,4096,()=>{})
  const c=(texture.image as HTMLCanvasElement).getContext('2d')!
  c.scale(512/96,4096/768)
  c.lineCap='round'
  texture.wrapT=T.RepeatWrapping
  function tree(x:number,s:number,h:number,dx:number,dz:number) {
    for(const repeat of [0,768]){
      if(repeat&&s>44)continue
      const sx=x+dx-.91*h, sy=s+repeat-dz-1.46*h
      c.globalAlpha=.68
      c.lineWidth=.27
      c.beginPath(); c.moveTo(x,s+repeat);c.quadraticCurveTo((x+sx)*.5+.31*dx,(s+repeat+sy)*.5+.25*dz,sx,sy);c.stroke()
      const w=2.68+h*.102
      for(let i=0;i<16;i++){
        c.save()
        c.translate(sx,sy)
        c.rotate(i*2.4+Math.sin(x))
        const length=w*(.81+.33*Math.sin(s+i*1.37))
        c.drawImage(frond.image as HTMLCanvasElement,-w*.198,-length,w*.396,length)
        c.restore()
      }
    }
  }
  function boulder(x:number,s:number,r:number,scale:number){
    c.globalAlpha=.88
    c.beginPath();c.ellipse(x-.22*r,s-.51*r,r*scale,r*1.38,-.28,0,tau);c.fill()
  }
  return {texture,tree,boulder}
}
function grove(seed:number, base:number, map:T.Texture, thicket:T.Texture, time:{value:number}, shadeMap:ReturnType<typeof beachShade>) {
  const group=new T.Group(), rng=dice(seed)
  const leaves=new Batch(), logs=new Batch(), brush=new Batch(), sand=new Batch(), rocks=new Batch()
  const bark=new T.Color(), tint=new T.Color()
  const angle=rng()*tau
  function palm(s:number,x:number,y:number,height:number){
    const stretch=(rng()-.88)*height*.45, bow=(rng()-.5)*height*.53
    shadeMap.tree(x,s,height,stretch,bow)
    const diameter=.071+.063*height/10
    const segments=14, sides=6
    for(let j=0;j<=segments;j++){
      const u=j/segments
      const radius=diameter*(1.24-.43*u+.31*Math.exp(-24*u))
      for(let i=0;i<sides;i++){
        const a=tau*i/sides
        bark.set(0x917052).multiplyScalar((.3+.6*rng())*(.76+.46*Math.cos(a-.9)))
        const start=logs.add(x+stretch*Math.sin(u*1.57)+radius*Math.cos(a),y+height*u-.13,
          -s+bow*u**1.78+radius*Math.sin(a),bark)
        if(j===segments)continue
        const next=start+(i===sides-1?1-sides:1)
        logs.quad(start,next,next+sides,start+sides)
      }
    }
    const spread=2.68+height*.102
    for(let i=0;i<19;i++){
      const a=angle+i*2.4+.49*rng(), h=i/19
      const length=spread*(.57+.49*rng())*(.57+.39*Math.sin(Math.PI*h))
      const elev=-1.02+2.27*h+rng()*.22, tilt=rng()-.5
      const value=.23+.34*h+.40*rng()
      for(let j=0;j<=6;j++) {
        const u=j/6, d=length*u+.52*u*u
        const w=length*.154
        const z=-s+bow+Math.sin(a)*d
        const k=y+height+u*length*(elev+.585-1.105*u) + u*.15
        const dx=x+stretch+Math.cos(a)*d-u*.45
        tint.set(h<.16?0xad884c:0xe4ffd3).multiplyScalar(value*(.4+.77*u))
        const cur=leaves.add(dx-w*Math.sin(a),k+tilt*w,z+w*Math.cos(a),tint,0,u)
        leaves.add(dx+w*Math.sin(a),k-tilt*w,z-w*Math.cos(a),tint,1,u)
        if(j)leaves.quad(cur-2,cur-1,cur+1,cur)
      }
    }
  }
  for(let i=0;i<38;i++) {
    const s=base+128*rng(), sparse=rng()<.5
    const x=beachAt(s)+(sparse?6.7:12.7)+rng()*10
    palm(s,x,1.34, (sparse?6.7:4.3)+rng()**1.19*8.35)
  }
  for(let i=0;i<75;i++){
    const s=base+128*rng(), u=rng(), x=beachAt(s)+12.1+16*u
    const y=.58, w=2.7+rng()*6.1,h=2.74+5.89*u+rng()*2.56
    const a=rng()*.9+.73
    tint.set(0xf0fcd4).multiplyScalar(.31+rng()*.76)
    const k=brush.add(x-w*Math.cos(a),y,-s-w*Math.sin(a),tint,0,0)
    brush.add(x+w*Math.cos(a),y,-s+w*Math.sin(a),tint,1,0)
    brush.add(x+w*Math.cos(a),y+h,-s+w*Math.sin(a),tint,1,1)
    brush.add(x-w*Math.cos(a),y+h,-s-w*Math.sin(a),tint,0,1)
    brush.quad(k,k+1,k+2,k+3)
  }
  for(let j=0;j<=128;j++){
    const s=base+j,x=beachAt(s)
    const shade=.784+.214*Math.abs(Math.sin(s*.241)+Math.sin(s*.36))*.5
    const tones=[0x5e8d73,0x8fac82,0xc4a67d,0xfadb99,0xffe3a7,0xffe3a6,0xe4c283,0x797335,0x213826]
    const intervals=[-4,-1,0,1.7,4.6,7,11,15,31]
    const levels=[-1.3,-.31,0,.44,1.03,1.48,1.75,2.09,3.1]
    for(let i=0;i<intervals.length;i++){
      const amp=i<4?.016:.062
      const y=levels[i]+amp*Math.sin(s*2.4)
      const c=tint.set(tones[i]).multiplyScalar(i>4?shade:1)
      const k=sand.add(x+intervals[i],y,-s,c)
      if(i&&j)sand.quad(k-10,k-9,k,k-1)
    }
  }
  const rockGeometry=new T.IcosahedronGeometry(1,2)
  const rock=rockGeometry.attributes.position
  for(let i=0;i<64;i++){
    const s=base+24*(i%4)+14+7*(rng()+rng()-1), size=.23+rng()**3*1.64
    const x=beachAt(s)-3+8*rng()
    const y=(x-beachAt(s))*.16
    const scale=.62+.94*rng(), tilt=rng()-.5, hue=rng(), phase=rng()*tau
    shadeMap.boulder(x,s,size,scale)
    // Displace each unique icosphere position consistently on every triangle.
    for(let k=0;k<rock.count;k++){
      const v=rock.getY(k), rx=rock.getX(k), rz=rock.getZ(k)
      const grain=Math.sin(11.1*rx+9.8*rz+phase)*Math.cos(v*6.4+rx*3.1)
      const factor=size*(1+.154*grain+.104*rx*rz)
      const height=Math.min(.76+.17*rx,v)*factor*.73+rz*tilt*.53
      const light=.44+.23*rx+.31*v+grain*.195+hue*.24+.31*smooth(.76,.86,v)
      const color=tint.set(0x64544c).multiplyScalar(light*smooth(-.75,.06,height))
      const cursor=rocks.add(x+factor*rx*scale,y+height,-s+factor*rz,color)
      if(k%3===2) rocks.indices.push(cursor-2,cursor-1,cursor)
    }
  }
  rockGeometry.dispose()
  const fronds=leaves.mesh(group,map)
  fronds.onBeforeCompile=shader=>{
    shader.uniforms.windTime=time
    shader.vertexShader='uniform float windTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float gust=sin(position.z*.21+windTime*2.1)+.5*sin(position.x+windTime*3.);
      transformed.x+=gust*.11*uv.y;
      transformed.y+=gust*.159*uv.y;
    `)
  }
  const materials=[sand.mesh(group),brush.mesh(group,thicket),logs.mesh(group),rocks.mesh(group),fronds]
  for(const mat of materials) {
    const original=mat.onBeforeCompile.bind(mat)
    mat.onBeforeCompile=(shader,renderer)=>{
      original(shader,renderer)
      shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',`
        float range=length((modelMatrix*vec4(transformed,1.)).xz-cameraPosition.xz);
        transformed.y=mix(transformed.y,min(-.92,transformed.y),smoothstep(116.,231.,range));
        #include <project_vertex>
      `)
    }
    mat.customProgramCacheKey=()=>mat===fronds?'leaf':'shore'
  }
  const ground=materials[0]
  const baseCompile=ground.onBeforeCompile.bind(ground)
  ground.customProgramCacheKey=()=>'sand'
  ground.onBeforeCompile=(shader,renderer)=>{
    baseCompile(shader,renderer)
    shader.vertexShader='varying vec3 strand;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nstrand=position;')
    shader.uniforms.shadows={value:shadeMap.texture}
    shader.fragmentShader='uniform sampler2D shadows; varying vec3 strand;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 st=strand.xz;
      float grain=fract(sin(dot(floor(st*13.7),vec2(19.47,32.87)))*710.12);
      float shade=smoothstep(.65,2.,strand.y)*(.59+.28*sin(st.x*2.81-st.y*2.1)+.156*cos(st.y*5.7));
      float shadow=texture2D(shadows,st/vec2(96.,768.)).a;
      diffuseColor.rgb*=.95+.094*grain-.31*shade;
      diffuseColor.rgb*=mix(vec3(1.),vec3(.276,.35,.48),shadow);
      diffuseColor.rgb*=mix(vec3(.67,.62,.52),vec3(1.),smoothstep(.03,.297,strand.y));
    `)
  }
  return {group,materials,base}
}

export function coastline(scene:T.Scene, shared:Shared) {
  const frond=feather(), bush=shrubMap(), shadow=beachShade(frond)
  const groves=Array.from({length:6},(_,i)=>grove(101+i*17,128*i,frond,bush,shared.clock,shadow))
  for(const {group} of groves)scene.add(group)
  const fog=scene.fog=new T.FogExp2(0x8eb9c5,.00268)
  const twilight=new T.Color(0xefa379),day=new T.Color(0x8eb9c5), color=new T.Color()
  return (b:Ride)=>{
    const dusk=b.index===1
    fog.color.copy(dusk?twilight:day)
    for(const g of groves){
      const k=Math.ceil((b.s-g.base-189)/768)
      g.group.position.z=-k*768
      const distance=g.base+768*k-b.s
      g.group.visible=distance<256 && distance>-170
      if (!g.group.visible)continue
      color.set(dusk?0xc18868:0xffffff)
      for(const m of g.materials)m.color.copy(color)
      g.group.position.x=setback[b.index]
      g.materials[0].color.multiplyScalar(mix(.92,1.04,smooth(.0,110,distance)))
    }
  }
}
