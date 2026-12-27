// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { Sculpt, coat, pi } from './sculpt'
import { fixtures, islandX, islandZ, racks } from './layout'
import {entrance,shopGlass,type Street} from './entrance'
import {returnUnits} from './returns'
import {exchangeUnits} from './exchange'
import {exhibits} from './samples'
import {joinery,frieze,wayfinding,aislePlaques,wallPrints} from './interior'
import { controlSign, printed } from './graphics'

const ivory='#fffdf7',grey='#91969c'
const lit=(color:string)=>new T.MeshBasicMaterial({color})
function terrazzo(scene:T.Scene,renderer:T.WebGLRenderer,ground:HTMLImageElement){
  const floor=new Reflector(new T.PlaneGeometry(8.6,10.2),{
    textureWidth:832,textureHeight:512,multisample:0,clipBias:.002,
    shader:{
      name:'Polished porcelain',
      uniforms:{color:{value:null},textureMatrix:{value:null},tDiffuse:{value:null},baked:{value:null}},
      vertexShader:`
      uniform mat4 textureMatrix;
      varying vec4 ref;
      varying vec3 w;
      void main(){
        ref=textureMatrix*vec4(position,1.);
        w=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
      }`,
      fragmentShader:`
      uniform sampler2D tDiffuse,baked;
      varying vec4 ref;
      varying vec3 w;
      float hash(vec2 p) {
        vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      float noise(vec2 p) {
        vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      float rect(vec2 p,vec2 b){
        vec2 d=abs(p)-b;
        return length(max(d,0.))+min(max(d.x,d.y),0.);
      }
      void main(){
        vec2 p=w.xz, tile=p/.57+.5;
        float variation=hash(floor(tile))-.5;
        vec2 d=abs(fract(tile)-.5),wd=max(fwidth(tile),.0001);
        vec2 seam=1.-smoothstep(vec2(.001),.002+wd,(.5-d));
        float joint=max(seam.x*min(.9,.005/wd.x),seam.y*min(.9,.005/wd.y));
        vec2 xy=mat2(.71,.71,-.71,.71)*p;
        float grain=noise(78.*xy)+noise(25.*xy)+.7*noise(123.*p)-1.35;
        float veins=smoothstep(.56,.86,noise(xy*vec2(6.,28.)+noise(p*9.)*1.5));
        float island=rect(vec2(abs(p.x)-1.36,p.y),vec2(.452,1.92));
        float wall=min(3.68-abs(p.x),min(3.82+p.y,3.85-p.y));
        float dist=max(.0,min(island,wall));
        float vis=texture2D(baked,vec2(.5)+vec2(p.x,-p.y)/8.6).r;
        float ao=(.25+.87*vis)*(1.-.16*exp(-dist*29.));
        vec3 tileColor=vec3(.849,.808,.754)*(.997+.058*variation+.047*grain-.028*veins+.028*cos(2.8*p.y));
        vec2 uv=ref.xy/ref.w+.00038*vec2(grain,veins);
        vec3 refl=texture2D(tDiffuse,uv).rgb*2.;
        for(int i=0;i<8;i++){
          float a=6.283185*float(i)*.125;
          refl+=texture2D(tDiffuse,uv+vec2(cos(a)*.0011,sin(a)*.0023)).rgb;
        }
        refl*=.1;
        float grazing=1.-normalize(cameraPosition-w).y;
        float strength=.114+.266*grazing*grazing;
        vec3 rgb=mix(tileColor,refl,strength)*ao*(1.-.64*joint);
        gl_FragColor=vec4(rgb,1.);
        #include <colorspace_fragment>
      }`
    }
  })
  if(!renderer.extensions.has('EXT_color_buffer_float'))floor.getRenderTarget().texture.type=T.UnsignedByteType
  const visibility=new T.Texture(ground)
  visibility.needsUpdate=true
  ;(floor.material as T.ShaderMaterial).uniforms.baked.value=visibility
  floor.rotation.x=-pi*.5
  scene.add(floor)
  return floor
}
export function room(scene:T.Scene,renderer:T.WebGLRenderer,ground:HTMLImageElement,forest:HTMLImageElement,seasons:HTMLImageElement,veneer:HTMLImageElement,prints:T.Texture,street:Street){
  const floor=terrazzo(scene,renderer,ground)
  // The bevels on racks, trim and tiles are only a few millimetres wide.
  const s=new Sculpt(false,1)
  const daylight=lit('#ffffff'),rail=coat('#e3e2dc',.296,.33)
  const wallTone=coat('#e8e4d7',.772)
  const {oak:wood,ceiling}=joinery(veneer)
  frieze(s,wood,forest,seasons)
  s.block(wallTone,[0,1.445,-4.34],[8.44,2.9,.18],0)
  for(const sign of [-1,1]){
    s.block(wallTone,[sign*4.119,1.442,0],[.158,2.883,8.52],0)
    for(const j of [-1,1])s.block(wood,[3.83*sign,.944,3.65*j],[.426,1.888,.438],.008)
  }
  for(const r of racks){
    s.group([r.x,0,r.z],[0,r.yaw,0],1,()=>{
      s.block('#4c5052',[0,.055,-.216],[.284,.068,.377],0)
      s.block('#b3b0aa',[0,.041,-.136],[.236,.077,.35],.003)
      s.block('#d8d6cf',[0,.036,.018],[.148,.057,.153],.004,[-.199,0,0])
      s.block('#bdbdbc',[0,.971,-.408],[.284,1.789,.063],0)
    })
  }
  const poster=printed(controlSign()),plaques=aislePlaques()
  for(const sign of [-1,1]){
    for(const side of [-1,1]){
      s.group([sign*islandX,0,side*(islandZ+.018)],[0,side>0?0:pi,0],1,()=>{
        s.block(wood,[0,.962,0],[.921,1.834,.042],.012)
        s.block('#46322b',[0,.091,.01],[.919,.093,.025],.003)
        s.block('#6c4a2e',[0,1.087,.022],[.721,1.044,.013],.011)
        s.block(rail,[0,1.103,.032],[.708,1.018,.021],.007)
        for(const edge of [-1,1]){
          s.block('#a57c57',[edge*.436,.967,.031],[.021,1.746,.017],.003)
          for(const high of [-1,1])s.disk(s.silver,[edge*.318,1.103+high*.471,.045],.009,.009,.009,12)
        }
        s.block(wood,[0,1.857,.011],[.931,.038,.083],.008)
        s.add(new T.PlaneGeometry(.678,.986),poster,[0,1.103,.043])
        s.block('#80582b',[0,.40,.029],[.701,.156,.027],.007)
        s.add(new T.PlaneGeometry(.684,.139),plaques[sign*side>0?1:0],[0,.403,.044])
      })
    }
    s.block('#c5c7c5',[sign*islandX,.955,0],[.12,1.862,islandZ*2],.014)
    s.block(ivory,[sign*islandX,1.873,0],[.94,.022,islandZ*2],.007)
  }
  exchangeUnits(s,fixtures,wood)
  returnUnits(s,fixtures)
  wallPrints(s,prints)
  // Acoustic panels, slots between the panels, paired spots and suspended signs.
  s.block('#8e9498',[0,2.857,0],[8.45,.081,9.18],0)
  for(let i=-4;i<=4;i++)for(let j=-4;j<=4;j++)s.block(ceiling,[i*.98,2.803,j*.984],[.977,.031,.98],.0012)
  for(let j=-1;j<=1;j++){
    const z=j*2.24
    s.block(rail,[0,2.748,z],[8.2,.078,.144],.005)
    s.block(daylight,[0,2.704,z],[8.16,.02,.116],.008)
    s.block(grey,[0,2.778,z+.225],[8.2,.026,.043],.004)
    for(const x of [-3.02,-2.42,-.469,.469,2.42,3.02]){
      s.cyl(rail,[x,2.715,z+.224],.025,.123,.026,undefined,12)
      s.group([x,2.621,z+.224],[.163,0,Math.sign(x)*.324],1,()=>{
        s.cyl(rail,[0,0,0],.062,.142,.063,undefined,16)
        s.cyl('#5f6771',[0,-.069,0],.058,.019,.058,undefined,16)
        s.cyl(daylight,[0,-.08,0],.048,.014,.048,undefined,16)
      })
    }
  }
  for(let i=-1;i<2;i++){
    s.block('#979993',[i*2.58,2.776,-1.441],[.67,.037,.64],.006)
    for(let k=-5;k<=5;k++)s.block('#e6e6e3',[i*2.58,2.744,-1.441+k*.053],[.641,.035,.044],.003)
  }
  wayfinding(s,fixtures)
  const glass=shopGlass(street.reflection)
  entrance(s,wood,street,glass)
  const specimens=exhibits(s,scene,glass)
  const walls=s.finish(false,true)
  scene.add(walls)
  return {floor,specimens}
}
