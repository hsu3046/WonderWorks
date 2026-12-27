// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Moonlit River's photographed branch atlas, regrouped as umbrella pines,
// clipped hedges and spindles. All boughs stay anchored in three dimensions.
import {BufferGeometry,DoubleSide,Float32BufferAttribute,Mesh,ShaderMaterial,Vector3 as V} from 'three'
import type {Lighting} from '../light.ts'
import {Structure,build,random,tau} from './kit.ts'

export function trees(lights:Lighting){
  const rand=random(1360),s=new Structure(),pos:number[]=[],uv:number[]=[],light:number[]=[],ix:number[]=[]
  const sun=lights.fields.sun.value,early=new V(.903,.316,.517).normalize()
  const corrections:number[]=[]
  function branch(p:V,w:number,h:number,dir:number,bend:number,tile:number,lit:number,pine:boolean){
    const dx=Math.sin(dir),dz=Math.cos(dir),a=new V(dx*w,0,dz*w),b=new V(-dz*Math.sin(bend)*h,Math.cos(bend)*h,dx*Math.sin(bend)*h)
    const corner=(x:number,y:number)=>{
      const v=p.clone().addScaledVector(a,x-.5).addScaledVector(b,y-.5)
      pos.push(v.x,v.y,v.z)
      uv.push((tile+.01+.98*x)*.25,.5+(.01+.98*y)*.25)
      const l=lit*(.74+.22*y+rand()*.13)
      if(pine)light.push(l*.781,l*.899,l*.913)
      else light.push(l,l*.989,l*.841)
    }
    const i=pos.length/3
    corner(0,0);corner(1,0);corner(1,1);corner(0,1)
    ix.push(i,i+1,i+2,i+2,i+3,i)
  }
  function tree(x:number,z:number,h:number,style:'pine'|'cypress'|'oak'|'shrub',far=false){
    const cypress=style==='cypress',pine=style==='pine',shrub=style==='shrub'
    const r=h*(cypress?.094:pine?.384:shrub?.38:.33)
    const bark=h*(cypress?.18:pine?.65:shrub?.08:.39)
    const foot=new V(x,-.071,z)
    const top=new V(x+(rand()-.5)*r*.47,bark,z+(rand()-.5)*r*.37)
    if(!shrub)s.beam('bark',foot,top,h*.026,7,h*.015)
    if(!far&&!shrub&&!cypress){
      for(let i=0;i<9;i++){
        const t=i*tau/9
        const mid=top.clone().add(new V(Math.sin(t)*r*.37,r*.073,Math.cos(t)*r*.37))
        s.beam('bark',foot.clone().lerp(top,.637+rand()*.352),mid,h*.013,6,h*.006)
        s.beam('bark',mid,mid.clone().add(new V(Math.sin(t)*r*.34,r*.31,Math.cos(t)*r*.34)),h*.0064,6,.023)
      }
    }
    if(cypress)s.beam('bark',top,new V(top.x,h*.93,top.z),h*.019,6,.018)
    const count=far?22:shrub?18:cypress?132:185
    const color=.924+rand()*.256
    for(let i=0;i<count;i++){
      const angle=rand()*tau,t=(i+rand())/count
      const spread=cypress?Math.pow(Math.sin(Math.PI*t),.47)*(.94-.43*t):Math.sqrt(Math.max(0,1-(t*2-1)**2))
      const scale=(far?1.24:.667)*(.79+rand()*.41)
      const dist=r*spread*Math.sqrt(rand())
      const pt=top.clone().add(new V(Math.sin(angle)*dist, (h-bark)*t,Math.cos(angle)*dist))
      const normal=new V(Math.sin(angle)*spread,t*2-1,Math.cos(angle)*spread)
      const level=(.58+.59*Math.max(0,normal.dot(sun))+.192*t)*color
      const tile=rand()<.66?2:3
      const morning=(.44+.574*Math.max(0,normal.dot(early))+.163*t)*color/level
      corrections.push(morning,morning,morning,morning)
      branch(pt,r*scale,r*scale*(cypress?2.3:1),rand()*tau,(rand()-.5)*(cypress?1.31:3.012),tile,level*(cypress?.78:1),pine||cypress)
    }
  }
  for(const [x,z,h] of [[14,27,12],[23,22.4,11],[-22,38,14],[-34,39,11],[-126,38,14],[-194,25,14],
    [-201,26,17],[-217,-90,16],[-213,-103,19],[-12,-48,10],[33,-42,16],[41,22.5,11],[-194,-124,17],[-126,-144,14]]){
    tree(x,z,h,'pine')
  }
  for(const [x,z,h] of [[-8,38,9],[-14,40,8],[32,21,9],[41,-41,10],[-17,-70,14],[-89,70,16],[-100,68,14],[-209,1,11],[-210,11,16]]){
    tree(x,z,h,'oak')
  }
  for(let i=0;i<11;i++)tree(12.1+rand()*1.25,-15.8-i*3.051,10+rand()*4.4,'cypress')
  for(let i=0;i<9;i++)tree(-41-i*3.343,39.87,7.899+rand()*3.6,'cypress')
  for(let i=0;i<14;i++)tree(-15.189,-48-i*3.247,8+rand()*6.13,'cypress')
  for(let i=0;i<14;i++)tree(-184.03-i*2.45,-98,9+rand()*5.26,'cypress')
  for(let i=0;i<34;i++)tree(10.437,-13.9-i,1.542+rand()*.4,'shrub')
  for(let i=0;i<29;i++)tree(21.219+i*.865,18.512,1.799+rand()*.34,'shrub')
  for(let i=0;i<45;i++){
    tree(13+rand()*23,-65-rand()*81,8+rand()*8,i%3?'pine':'oak',true)
    tree(-238-rand()*10,-135+rand()*158,11+rand()*11,'pine',true)
  }
  for(let i=0;i<1800;i++){
    const x=rand()*1026-528,z=rand()*848-416
    if(x>-230&&x<72&&z<65&&z>-152)continue
    if(z>65&&z<214&&Math.abs(x-10)<25)continue
    if(Math.abs(z-Math.round(z/24)*24)<7.1)continue
    tree(x,z,10.37+rand()*12.67,rand()>.75?'pine':'oak',true)
  }
  const g=new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(pos,3))
  g.setAttribute('uv',new Float32BufferAttribute(uv,2))
  g.setAttribute('tone',new Float32BufferAttribute(light,3))
  g.setAttribute('early',new Float32BufferAttribute(corrections,1))
  g.setIndex(ix)
  const leaves=new Mesh(g,new ShaderMaterial({
    uniforms:lights.fields,side:DoubleSide,alphaToCoverage:true,
    vertexShader:`attribute vec3 tone;attribute float early;uniform float amber; varying vec2 vUV;varying vec3 tint;
      varying float haze;
      void main(){
        vUV=uv;tint=tone*mix(vec3(1.),vec3(1.19,.934,.772)*early,amber);
        float d=distance(cameraPosition,position);
        haze=1.-exp(-max(0.,d-48.)*.00093-max(0.,d-135.)*.00052-max(0.,d-315.)*.00085);
        gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`uniform sampler2D leaves;uniform vec3 horizon;
      varying vec3 tint; varying vec2 vUV; varying float haze;
      void main(){
        vec4 leaf=texture2D(leaves,vUV);
        float a=smoothstep(.17,.51,leaf.a);
        if(a<.08) discard;
        vec3 rgb=tint*mix(leaf.rgb,vec3(.223,.318,.119),.42);
        gl_FragColor=vec4(mix(rgb,mix(horizon,vec3(.752,.791,.812),smoothstep(.24,1.,haze)),haze),a);
      }`
  }))
  // The shadow pass also samples the real leaf cutout.
  leaves.material.allowOverride=false
  return {leaves,wood:new Mesh(build(s),lights.surface)}
}
