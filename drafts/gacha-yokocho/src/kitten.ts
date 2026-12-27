// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// One Studio sculpture, two meshes and one shared 2K colour map for all five coats.
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {filePath,chars,round} from './graphics'
import {Sculpt,coat,draw,ink,pi} from './sculpt'

type Mould={detail:T.BufferGeometry,shelf:T.BufferGeometry,map:T.Texture}
let master:Mould|undefined

export async function loadKitten(url=filePath('tabby.glb')){
  if(master)return
  const data=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url)
  const get=(index:number,name:string)=>{
    const o=data.scenes[index]?.getObjectByName(name)
    if(!(o instanceof T.Mesh&&o.material instanceof T.MeshStandardMaterial&&o.material.map&&o.geometry.index))
      throw Error('Invalid miniature '+name)
    o.updateWorldMatrix(true,false)
    // Expand the normalized attributes once, before applying the glTF node transform.
    const src:T.BufferGeometry=o.geometry,geo=new T.BufferGeometry()
    for(const [key,dim] of [['position',3],['normal',3],['uv',2]] as const){
      const a=src.getAttribute(key),dst=new T.BufferAttribute(new Float32Array(dim*a.count),dim)
      for(let j=0;j<a.count;j++){
        if(dim===3)dst.setXYZ(j,a.getX(j),a.getY(j),a.getZ(j))
        else dst.setXY(j,a.getX(j),a.getY(j))
      }
      geo.setAttribute(key,dst)
    }
    geo.setIndex(src.getIndex()!.clone())
    geo.applyMatrix4(o.matrixWorld)
    geo.setAttribute('coatPosition',geo.getAttribute('position').clone())
    return {geo,map:o.material.map}
  }
  const {geo:detail,map}=get(0,'Tabby'),{geo:shelf}=get(1,'Shelf')
  map.anisotropy=4
  map.userData.shared=true
  master={detail,shelf,map}
}

// Markings live in the unposed sculpt's coordinates, so a stripe stays put
// through a head tilt, an album rotation, a box resize or a change of mesh.
const pattern=`
  vec3 p=vCoat;
  vec3 pigment=diffuseColor.rgb;
  vec3 paint=sqrt(max(pigment,vec3(0.)));
  vec2 q=mat2(.988,.154,-.154,.988)*(p.xy-vec2(-.034,.608));
  float pupil=length(vec2(abs(q.x)-.109,q.y-.013));
  float eyeRegion=(1.-smoothstep(.043,.05,pupil))*smoothstep(.19,.232,p.z);
  float eyes=eyeRegion*(1.-smoothstep(.2,.47,paint.r));
  float gleam=eyeRegion*smoothstep(.35,.72,paint.b);
  float rose=smoothstep(.135,.264,paint.b)*smoothstep(.244,.404,paint.r-paint.g);
  float pink=rose*smoothstep(.093,.146,q.y)*smoothstep(.01,.074,p.z);
  float mouth=(1.-smoothstep(.059,.093,length(q+vec2(0.,.068))))*smoothstep(.3,.328,p.z);
  float nose=rose*(1.-smoothstep(.026,.039,length(q+vec2(0.,.026))))*smoothstep(.29,.327,p.z);
  float freckles=mouth*(1.-smoothstep(.55,.74,paint.g))*(1.-smoothstep(-.042,-.027,q.y));
  float bib=smoothstep(.35,.66,paint.b)*smoothstep(.36,.72,paint.g);
  float stripe=(1.-smoothstep(.293,.49,paint.g))*smoothstep(.28,.65,paint.r);
  float tone=clamp((paint.r+.32*stripe)*.93,.46,1.12);
  float ear=smoothstep(.741,.881,q.y+.608)*smoothstep(.097,.184,abs(q.x));
  float tail=smoothstep(.169,.24,p.x)*(1.-smoothstep(.322,.385,p.y));
  float sock=1.-smoothstep(.027,.115,p.y);
  vec3 ivory=vec3(.993,.947,.889);
  vec3 hair=paint;
  if(coatId==0){
    float back=smoothstep(.09,.183,-p.z);
    float lines=cos((p.x+.049)*76.+3.4*p.y+1.25*sin(9.*p.y));
    float rings=smoothstep(.72,.966,lines)*back*(1.-smoothstep(.21,.31,abs(p.x+.04)));
    float blaze=(1.-smoothstep(.076,.124,abs(q.x)+.51*q.y))*smoothstep(.17,.26,p.z);
    hair=mix(vec3(.548,.521,.513),vec3(.238,.214,.211),max(stripe,rings*.77));
    hair=mix(hair,ivory,max(max(blaze,bib),sock));
  }else if(coatId==1 || coatId==4){
    float mask=1.-smoothstep(.122,.25,length(q*vec2(.85,1.17)));
    mask*=smoothstep(.045,.205,p.z);
    float saddle=smoothstep(.04,.244,-p.z)*(1.-smoothstep(.348,.449,p.y));
    vec3 tips=vec3(.354,.242,.187);
    float edge=max(max(tail,ear),max(mask,.44*saddle));
    vec3 base=vec3(.97,.849,.688);
    if(coatId==4){
      // A broad inverted V and pale socks distinguish the bicolour ragdoll.
      float blaze=1.-smoothstep(.05,.088,abs(q.x)+.624*q.y);
      edge=max(ear,max(tail,max(.61*saddle,(1.-blaze)*smoothstep(.378,.514,p.y)*smoothstep(.047,.146,p.z))));
      tips=vec3(.484,.397,.368);
      base=ivory;
    }else edge=max(edge,.85*sock);
    hair=mix(base,tips,edge);
    hair=mix(hair,ivory,bib*(coatId==1?.57:1.));
  }else if(coatId==3){
    hair=mix(vec3(.972,.949,.92),vec3(.987,.978,.96),bib);
  }
  if(coatId!=2){
    hair*=.67+.34*tone;
    // Keep the ears, printed freckles, nose and mouth out of the fur dye.
    float keep=max(max(pink,nose),max(freckles,max(eyes,gleam)));
    hair=mix(hair,paint,keep);
    hair=mix(hair,vec3(.962,.554,.504),.45*pink);
    diffuseColor.rgb=hair*hair;
  }
  if(coatId==1 || coatId==4){
    float iris=smoothstep(.021,.031,pupil)*(1.-smoothstep(.033,.041,pupil));
    vec3 glass=mix(vec3(.013,.121,.198),vec3(.008,.039,.087),smoothstep(-.016,.04,q.y));
    diffuseColor.rgb=mix(diffuseColor.rgb,glass,iris*eyes);
  }
  diffuseColor.rgb=mix(diffuseColor.rgb,pigment,gleam);
  diffuseColor.rgb*=mix(.64,1.,smoothstep(.025,.173,p.y));
`

function paintedResin(v:number,map:T.Texture){
  const resin=coat(0xffffff,.423)
  resin.map=map
  resin.onBeforeCompile=program=>{
    program.uniforms.coatId={value:v}
    program.vertexShader='attribute vec3 coatPosition; varying vec3 vCoat;\n'+program.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvCoat=coatPosition;')
    program.fragmentShader='uniform int coatId; varying vec3 vCoat;\n'+program.fragmentShader
      .replace('#include <map_fragment>','#include <map_fragment>\n'+pattern)
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.135,max(eyes,nose*.77));')
  }
  resin.customProgramCacheKey=()=> 'kitten-coat-v1'
  return resin
}

// The box retains physical thickness. Only the stamps and kraft grain are printed.
function carton(s:Sculpt,v:number){
  const colour=['#3c5961','#835949','#994321','#a75064','#414c75'][v]
  const kraft=coat('#cc9b66',.75),edge=coat('#daa66e',.68)
  const band=coat('#ad7544',.49)
  s.block(kraft,[0,-.836,.096],[1.52,.063,1.245],.018)
  for(const side of [-1,1]){
    s.block(kraft,[side*.734,-.618,.106],[.05,.449,1.207],.009)
    s.block(edge,[.831*side,-.435,.106],[.244,.036,1.181],.009,[0,0,-side*.283])
    s.block(band,[.729*side,-.398,.106],[.015,.017,1.179],.005)
    if(!s.small){
      s.block(band,[side*.76,-.81,.083],[.006,.096,.158],.002)
      const shipping=coat(0xffffff,.76)
      shipping.map=ink(draw(895,243,c=>{
        round(c,0,0,895,243,5,'#ce9e68')
        for(let i=0;i<450;i++){
          c.fillStyle=i%2?'#fce7b922':'#3a160f14'
          c.fillRect((i*7.15)%895,(i*177.7)%243,8+i%13,1.4)
        }
        round(c,35,28,282,163,11,'#f5ebd3')
        chars(c,'CA–0'+(v+1),176,78,61,226,colour)
        for(let i=0;i<48;i++)round(c,61+i*4.86,119,i%5===0?4:2,41,0,'#543b2d')
        chars(c,'カプセル横丁',608,96,71,440,'#714124')
        chars(c,'C A P S U L E   Y O K O C H O',608,166,26,438,'#714124')
      }))
      s.add(new T.PlaneGeometry(1.056,.287),shipping,[.76*side,-.589,.106],[0,side*pi/2,0])
    }
  }
  s.block(kraft,[0,-.519,-.502],[1.48,.63,.048],.012)
  s.block(kraft,[0,-.702,.726],[1.486,.26,.049],.008)
  s.block(band,[0,-.523,-.529],[.16,.624,.01],.003)
  s.block(band,[0,-.868,.104],[.16,.011,1.239],.003)
  // The shaded floor is visible between the feet and raised flaps.
  const mat=coat(0xffffff,.82)
  mat.map=ink(draw(256,256,c=>{
    const g=c.createRadialGradient(120,134,54,128,128,172)
    g.addColorStop(0,'#542c1b');g.addColorStop(.46,'#906039');g.addColorStop(.91,'#cc925b')
    c.fillStyle=g;c.fillRect(0,0,256,256)
  }))
  s.add(new T.PlaneGeometry(1.417,1.178),mat,[0,-.802,.11],[-pi/2,0,0])
  const front=coat(0xffffff,.714)
  front.map=ink(draw(1176,202,c=>{
    const cocoa='#714124',cream='#fff0c4'
    round(c,0,0,1176,202,5,'#d3a169')
    for(let i=0;i<1000;i++){
      c.fillStyle=i%2?'#ffedd32b':'#5b341617'
      c.fillRect((i*313.7)%1176,(i*23.9)%201,2+(i*7.3)%17,1.25)
    }
    round(c,526,0,124,202,1,'#ae7948');round(c,530,0,6,202,1,'#e6b37b')
    round(c,37,23,438,152,19,colour)
    round(c,43,29,426,140,15,cream)
    const dot=(x:number,y:number,r:number)=>{
      c.beginPath();c.arc(x,y,r,0,pi*2);c.fillStyle=colour;c.fill()
    }
    dot(119,118,28);dot(105,123,18);dot(134,123,18)
    for(let i=0;i<4;i++)dot(77+i*28,63+(i%3?0:21),12)
    chars(c,'ねこ便',310,104,91,268,colour)
    chars(c,'No. 0'+(v+1),799,64,43,184,cocoa,900)
    for(let k=0;k<47;k++)round(c,711+k*3.65,99,k%4?1.4:3.8,56,0,cocoa)
    round(c,934,23,197,151,7,cocoa);round(c,941,30,183,137,4,'#e5b679')
    for(const x of [995,1071]){
      round(c,x-10,63,20,70,0,cocoa)
      c.beginPath();c.moveTo(x-31,82);c.lineTo(x,43);c.lineTo(x+31,82)
      c.fillStyle=cocoa;c.fill()
    }
    round(c,958,137,150,12,0,cocoa)
  }))
  s.add(new T.PlaneGeometry(1.473,.249),front,[0,-.702,.751])
  if(!s.small){
    const tag=s.label([.383,-.441,-.528],.486,.164,'取扱注意','#fae7ba','#b94229')
    tag.rotation.set(0,pi,.038)
    // Thin folded corrugated edges and the tucked lip at the front seam.
    s.block(edge,[0,-.574,.726],[1.463,.012,.045],.005)
    s.block(band,[0,-.569,.725],[1.46,.009,.019],.003)
    s.block(band,[0,-.202,-.5],[1.433,.009,.022],.003)
  }
}

export function kitten(s:Sculpt,v:number){
  if(!master)return false
  const g=(s.small?master.shelf:master.detail).clone()
  const a=g.getAttribute('position'),normal=g.getAttribute('normal')
  const angle=[.279,.108,0,.206,-.052][v]
  const baby=v<2
  const n=new T.Vector3(),axis=new T.Vector3(0,0,1)
  // A small rotation about the neck keeps the paws grounded. All variants can
  // still use the same UVs, and their coat masks remain in the original pose.
  for(let i=0;i<a.count;i++){
    const x=a.getX(i)+.039,y=a.getY(i),z=a.getZ(i)
    const head=T.MathUtils.smoothstep(y,.382,.538)
    const t=angle*head,c=Math.cos(t),sn=Math.sin(t)
    const k=baby?1+head*.115:1
    const u=c*x-sn*(y-.542),w=sn*x+c*(y-.542)
    a.setXYZ(i,k*u-.039,k*w+.542-(baby?.036*head:0),z*k)
    n.fromBufferAttribute(normal,i).applyAxisAngle(axis,t)
    normal.setXYZ(i,n.x,n.y,n.z)
  }
  const figure=s.independent(g,paintedResin(v,master.map),[.025,-.805,.1])
  figure.scale.setScalar([1.505,1.465,1.678,1.635,1.699][v])
  carton(s,v)
  return true
}
