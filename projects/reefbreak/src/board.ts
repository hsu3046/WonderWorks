// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three'
import { canvasMap, dice, geometryOf } from './detail.ts'
import { smooth, tau } from './swell.ts'
import type { Ride } from './ride.ts'
import type { athlete } from './athlete.ts'

import {nose,tail,railWidth,rocker,widthAt,thickness} from './hull.ts'

function decal() {
  const map=canvasMap(512,2048,c=>{
    const rng=dice(27)
    c.fillStyle='#f9f4de';c.fillRect(0,0,512,2048)
    c.fillStyle='#ae8766';c.fillRect(254,0,4,2048)
    c.fillStyle='#ff5414';c.beginPath();c.moveTo(0,0);c.lineTo(512,0);c.lineTo(512,384);c.lineTo(0,189);c.fill()
    for (const [j,hue] of ['#ef3b1f','#ffb91a','#0c2635'].entries()) {
      c.fillStyle=hue
      c.beginPath()
      c.moveTo(0,1200+83*j);c.lineTo(512,1573+83*j);c.lineTo(512,1650+83*j);c.lineTo(0,1277+83*j);c.fill()
      c.beginPath()
      c.moveTo(0,228+29*j);c.lineTo(512,422+29*j);c.lineTo(512,443+29*j);c.lineTo(0,249+29*j);c.fill()
    }
    c.fillStyle='#102630'; c.beginPath();c.arc(256,492,53,0,tau);c.fill()
    c.fillStyle='#f8fbf0'
    c.beginPath();c.moveTo(221,509);c.quadraticCurveTo(250,447,289,483);c.quadraticCurveTo(232,473,284,509);c.fill()
    c.fillStyle='#193747';c.textAlign='center';c.font='900 23px Helvetica Neue,sans-serif';c.fillText('REEFBREAK',256,596)
    for(let i=0;i<35000;i++){
      c.fillStyle=rng()<.55?'#8262341a':'#ffffff63'; c.fillRect(rng()*512,rng()*2048,2,2)
    }
    c.save()
    c.beginPath();c.roundRect(75,1420,361,503,38);c.clip()
    c.fillStyle='#0d1820';c.fillRect(0,1400,512,600)
    c.fillStyle='#304048'
    for(let i=3;i<26;i++)for(let j=0;j<29;j++){
      const x=i*18+(j%2)*9,y=1420+j*18
      if(Math.abs(x-256)<9||Math.abs(x-256)>158)continue
      c.beginPath();c.moveTo(x-8,y);c.lineTo(x,y-7);c.lineTo(x+8,y);c.lineTo(x,y+7);c.fill()
    }
    c.fillStyle='#ffad1f';c.fillRect(86,1830,342,12)
    c.restore()
    c.fillStyle='#1e2429';c.fillRect(0,1984,512,92)
  })
  map.colorSpace=T.SRGBColorSpace
  return map
}

// The visitors reuse the shortboard's geometry, but own both faces and
// the rails. Their contact shadows stay put while the player is airborne.
export function visitorBoard(board:T.Mesh,bib:21|36){
  const deck=board.clone()
  const yellow=bib===21
  const map=canvasMap(256,1024,c=>{
    c.fillStyle=yellow?'#ffe115':'#b80888'
    c.fillRect(0,0,256,1024)
    if(yellow){
      // Black and lemon checker bands at the nose and tail.
      c.fillStyle='#101623'
      for(const row of [3,4,5,12,13]){
        for(let j=row%2;j<6;j+=2)c.fillRect(j*48-16,row*48,48,48)
      }
      c.fillRect(115,0,10,1024)
      c.fillRect(130,0,4,1024)
    }else{
      // Two sweeping diagonal ribbons on the orchid board.
      for(const y of [235,590]){
        for(const [offset,color] of [[0,'#26105f'],[58,'#79fff0'],[80,'#14dcc3']] as const){
          c.fillStyle=color
          c.beginPath()
          c.moveTo(0,y+offset)
          c.lineTo(256,y-203+offset)
          c.lineTo(256,y-71+offset)
          c.lineTo(0,y+132+offset)
          c.fill()
        }
      }
    }
    c.fillStyle=yellow?'#121928':'#33094c'
    c.beginPath()
    c.roundRect(32,691,192,284,34)
    c.fill()
    c.fillStyle=yellow?'#e9ff72':'#6affda'
    for(let i=0;i<8;i++)c.fillRect(46,708+30*i,164,3)
  })
  map.colorSpace=T.SRGBColorSpace
  const mat=new T.MeshStandardMaterial({map,roughness:.32})
  mat.onBeforeCompile=shader=>{
    shader.vertexShader='attribute float deckSide; varying float sideHeight;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\nsideHeight=deckSide;')
    shader.fragmentShader='varying float sideHeight;\n'+shader.fragmentShader
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        vec2 front=(vMapUv-vec2(.53,.603))*vec2(3.7,28.);
        vec2 back=(vMapUv-vec2(.51,.323))*vec2(3.7,28.);
        float contact=exp(-dot(front,front))+exp(-dot(back,back));
        diffuseColor.rgb*=1.-.75*contact*smoothstep(.2,.8,sideHeight);
        if(abs(sideHeight)<.2) diffuseColor.rgb*=.55;
      `)
  }
  deck.material=mat
  deck.name='board-'+bib
  return deck
}

function shortboard(shadow:{value:number}){
  const vertex:number[]=[],tri:number[]=[],uv:number[]=[],colors:number[]=[],sides:number[]=[]
  const length=92, slice=40
  const color = new T.Color()
  for(let j=0;j<=length;j++){
    const u=j/length, z=(nose+tail)*u-nose
    const w=widthAt(z)
    for(let i=0;i<slice;i++){
      const a=i/slice*tau, x=w*Math.sin(a)
      const height=Math.cos(a)
      const y=rocker(z)+Math.sign(height)*Math.abs(height)**.58*thickness(z)
      vertex.push(x,y,z)
      sides.push(height)
      uv.push(.5+x/(2*railWidth),1-u)
      color.set(height<.04?0xff581a:height<.22?0xffc128:0xffffff)
      colors.push(color.r,color.g,color.b)
      if(j===length)continue
      const m=j*slice+i,n=j*slice+(i+1)%slice
      tri.push(m,m+slice,n,n,m+slice,n+slice)
    }
  }
  const material=new T.MeshStandardMaterial({map:decal(),vertexColors:true,roughness:.311,side:T.DoubleSide})
  const hull=geometryOf(vertex,tri,colors,uv)
  hull.setAttribute('deckSide',new T.Float32BufferAttribute(sides,1))
  // The underside has its own graphic. Foot shadows belong on the deck
  // and dissolve if the athlete separates from it in a wipeout.
  material.onBeforeCompile=shader=>{
    shader.uniforms.footContact=shadow
    shader.vertexShader='attribute float deckSide; varying vec3 deckPoint;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\n deckPoint=vec3(position.xz,deckSide);')
    shader.fragmentShader='uniform float footContact; varying vec3 deckPoint;\n'+shader.fragmentShader
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        vec2 pt=deckPoint.xy;
        if(deckPoint.z<0.){
          float band=pt.y+.47*pt.x;
          diffuseColor.rgb=vec3(1.,.142,.007);
          if(abs(band-.17)<.138)diffuseColor.rgb=vec3(.015,.027,.033);
          if(abs(band-.17)<.031||abs(band+.042)<.032)diffuseColor.rgb=vec3(1.,.849,.579);
          if(abs(band+.113)<.024)diffuseColor.rgb=vec3(1.,.51,.022);
        }else{
          vec2 aft=(pt-vec2(.005,.445))/vec2(.151,.067);
          vec2 bow=mat2(.74,-.673,.673,.74)*(pt+vec2(.013,.359))/vec2(.154,.074);
          float shade=exp(-dot(aft,aft))+exp(-dot(bow,bow));
          diffuseColor.rgb*=1.-.868*footContact*shade;
        }`)
  }
  const surface=new T.Mesh(hull,material)
  const plug=new T.Mesh(new T.CylinderGeometry(.025,.026,.014,18),new T.MeshStandardMaterial({color:0x142835}))
  plug.position.set(0,.069,.85)
  surface.add(plug)
  const shape=new T.Shape()
  shape.moveTo(-.079,0);shape.lineTo(.068,0);shape.bezierCurveTo(.08,-.06,.093,-.101,.109,-.14)
  shape.bezierCurveTo(.018,-.145,-.023,-.105,-.079,0)
  const finGeo=new T.ExtrudeGeometry(shape,{depth:.006,bevelSize:.003,bevelThickness:.001,bevelSegments:2})
  const finMat=new T.MeshStandardMaterial({color:0x172632})
  for(const i of [-1,0,1]){
    const fin=new T.Mesh(finGeo,finMat)
    fin.position.set(i*.143,0,i?.594:.73)
    fin.rotation.set(-.132,-1.57,i*.05)
    surface.add(fin)
  }
  return surface
}

export function board(scene:T.Scene, rider:ReturnType<typeof athlete>){
  const contact={value:1}
  const player=new T.Group(), deck=shortboard(contact)
  const strap=new T.Mesh(new T.TubeGeometry(new T.LineCurve3(new T.Vector3(),new T.Vector3(0,1,0)),30,.005,6),
    new T.MeshStandardMaterial({color:0x13191c,roughness:.33}))
  strap.frustumCulled=false
  const rest = new T.Vector3(), delta = new T.Vector3()
  const line=new T.CatmullRomCurve3(Array.from({length:5},()=>new T.Vector3()))
  player.add(deck,strap,rider.mesh)
  scene.add(player)
  function update(b:Ride,pov:boolean) {
    rider.mesh.visible=strap.visible=!pov
    const tumble=b.wipe?1.64-b.wipe:0
    const bail=smooth(.03,.53,tumble)*smooth(1.59,1.2,tumble)
    contact.value=pov?0:1-bail
    player.position.set(b.x,b.y,-b.s)
    player.rotation.set(b.pitch,-b.yaw+b.spin,b.roll,'YXZ')
    const {flip,stretch}=b.move
    if(flip&&!pov){
      // Rotate around the tucked surfer, so the deck travels up over
      // the shoulders. The centre continues along the ballistic path.
      player.position.add(delta.set(0,.51,0).applyQuaternion(player.quaternion))
      player.rotateX(flip)
      player.position.sub(delta.set(0,.51,0).applyQuaternion(player.quaternion))
    }
    // The nose breaks the surface before the loaded tail. A released
    // board yaws out on the leash and bobs with the same incoming water.
    deck.rotation.set(bail*(.102+.158*Math.cos(8.4*tumble)),bail*.56,bail*.28*Math.sin(7*tumble))
    deck.position.set(-.19*bail,.019*bail,.38*bail)
    rider.pose(b)
    const {calf_l:calf,foot_l:foot}=rider.bones
    rest.copy(foot.position).lerp(calf.position,.119)
    rider.mesh.updateMatrix()
    rest.applyMatrix4(rider.mesh.matrix)
    const points=line.points
    points[0].copy(rest).add(new T.Vector3(.033,0,.009))
    points[1].set(.21,.143,.71).lerp(rest,bail*.39)
    points[2].set(.18+.064*Math.cos(b.time*6),.013+.047*Math.sin(4.03*b.time)-.124*b.hop,.985)
    points[3].set(.036,.047+.023*Math.sin(b.time*6),1.13)
    if(stretch){
      points[1].lerp(delta.set(-.19,.37,1.53),stretch)
      points[2].lerp(delta.set(-.11,.17,1.67),stretch)
      points[3].lerp(delta.set(.036,.093,1.41),stretch)
    }
    deck.updateMatrix()
    points[4].set(0,.07,.852).applyMatrix4(deck.matrix)
    const position=strap.geometry.attributes.position
    for(let i=0;i<=30;i++){
      line.getPoint(i/30,delta)
      const a=line.getTangent(i/30)
      const r=new T.Vector3(0,1,0).cross(a).normalize()
      const n=a.cross(r)
      for(let j=0;j<=6;j++){
        const s=.005*Math.sin(tau*j/6), c=.005*Math.cos(tau*j/6)
        position.setXYZ(i*7+j,delta.x+r.x*s+n.x*c,delta.y+r.y*s+n.y*c,delta.z+r.z*s+n.z*c)
      }
    }
    position.needsUpdate=true
    strap.geometry.computeVertexNormals()
  }
  return {player,deck,update}
}
