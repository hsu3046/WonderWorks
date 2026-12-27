// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { Sculpt, coat, draw, pi, tau, type Paint } from './sculpt'
import { fixtures, islandX, islandZ, mixSeed, racks, type Station } from './layout'
import {exhibits} from './samples'
import { chars, controlSign, logo, printed, shellColors } from './graphics'

const ivory='#fffdf7',blue='#165270',dark='#183344',grey='#91969c',verm='#e14435',wood='#c69462'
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
function mural(){
  return draw(3780,468,(c,w,h)=>{
    c.fillStyle='#f2f7fa';c.fillRect(0,0,w,h)
    const colors=['#86b4bd','#38627c','#a4cbca','#23455c','#afbfc3','#7094a7']
    for(let i=0;i<37;i++){
      const x=32+i*104,y=361+mixSeed(i+24)*55,k=88+mixSeed(i+41)*202
      if(Math.abs(x-w/2)<674)continue
      const color=colors[i%colors.length]
      c.save();c.translate(x,y);c.fillStyle=color;c.strokeStyle=color;c.lineWidth=6;c.lineCap='round'
      c.beginPath();c.moveTo(0,0);c.lineTo(0,-k*.8);c.stroke()
      if(i%3===0){
        for(let q=0;q<3;q++){
          c.beginPath();c.moveTo(0,-k+q*k*.22);c.lineTo(-.25*k+.6,-k*.55+q*k*.22);c.lineTo(k*.225,-k*.57+q*k*.22);c.fill()
        }
      }else if(i%3===1){
        for(let j=0;j<9;j++){
          c.beginPath();c.arc(Math.sin(j*2.4)*k*.158,-k*.639+k*.194*Math.cos(j*2.4),k*.122,0,tau);c.fill()
        }
        c.beginPath();c.ellipse(0,-k*.64,k*.201,k*.23,0,0,tau);c.fill()
        c.strokeStyle='#f2f7fa';c.lineWidth=4;c.beginPath();c.moveTo(0,-k*.41);c.lineTo(-2,-k*.721);c.stroke()
      }else for(let j=1;j<=7;j++)for(const sign of [-1,1]){
        const y0=-k*j*.11,ext=k*(.25-j*.02)*sign
        c.beginPath();c.moveTo(0,y0);c.quadraticCurveTo(ext,y0,ext,y0-.116*k);c.stroke()
        c.beginPath();c.ellipse(ext,y0-.12*k,k*.043,k*.07,sign*.4,0,tau);c.fill()
      }
      c.restore()
    }
    logo(c,1380,236,100)
    chars(c,'カプセル横丁',2033,205,154,1000,dark,900)
    chars(c,'C A P S U L E     Y O K O C H O',2026,339,38,909,blue)
  })
}
function fitting(s:Sculpt,st:Station){
  const exchange=st.kind==='exchange',key=exchange?blue:'#318477'
  s.group([st.x,0,st.z],[0,st.yaw,0],1,()=>{
    s.block(dark,[0,.08,-.252],[.784,.153,.476],.016)
    s.block(ivory,[0,.884,-.289],[.812,1.641,.557],.021)
    s.block(key,[0,.886,-.011],[.709,1.448,.03],.018)
    s.block('#f0eee8',[0,1.006,.014],[.57,.681,.033],.011)
    const title=exchange?'両替機':'カプセル回収'
    s.add(new T.PlaneGeometry(.693,.213),printed(draw(1024,320,c=>{
      c.fillStyle=key;c.fillRect(0,0,1024,320)
      chars(c,title,512,117,141,904,ivory)
      chars(c,exchange?'MONEY CHANGER':'CAPSULE RETURN',512,247,49,823,'#bbeded')
    })),[0,1.493,.005])
    if(exchange){
      s.block('#2e3039',[0,1.109,.061],[.432,.138,.083],.012)
      s.block('#02131e',[0,1.112,.109],[.337,.056,.037],.007)
      s.block(lit('#6dffc5'),[0,1.146,.125],[.289,.009,.01],.003)
      s.block('#282834',[0,.812,.056],[.431,.184,.057],.016)
      s.block('#697280',[0,.74,.114],[.432,.045,.146],.012)
      s.label([0,1.263,.032],.492,.092,'千円札   ▼   ¥1,000','#f0eee8',dark)
      s.label([0,.97,.032],.442,.07,'100円 × 10枚','#f0eee8',verm)
      s.label([0,.473,.006],.553,.209,'1,000 → 100 × 10',key,ivory)
    }else{
      s.disk('#91a7ac',[0,1.115,.033],.177,.035)
      s.disk('#112c38',[0,1.115,.052],.15,.018)
      s.label([0,.812,.035],.495,.099,'空カプセル専用','#f0eee8',key)
      s.block(dark,[0,.464,.01],[.524,.316,.035])
      for(let i=0;i<27;i++){
        const j=i%9
        s.ball(shellColors[Math.floor(mixSeed(i+827)*6)],[(j-4)*.053,.342+Math.floor(i/9)*.069+mixSeed(i+624)*.045,.052],.036,10)
      }
      s.block(s.glass,[0,.465,.064],[.501,.316,.076],.014)
    }
    s.disk(s.silver,[.372,.89,-.004],.018,.023)
  })
}
export function room(scene:T.Scene,renderer:T.WebGLRenderer,ground:HTMLImageElement){
  const floor=terrazzo(scene,renderer,ground)
  const s=new Sculpt()
  const daylight=lit('#ffffff'),rail=coat('#e3e2dc',.296,.33)
  const wallTone=coat('#eef2f2',.772),rear=printed(mural())
  s.block(wallTone,[0,1.445,-4.34],[8.44,2.9,.18],0)
  s.add(new T.PlaneGeometry(8.22,1.018),rear,[0,2.229,-4.247])
  for(const sign of [-1,1]){
    s.block(wallTone,[sign*4.119,1.442,0],[.158,2.883,8.52],0)
    s.add(new T.PlaneGeometry(8.22,1.018),rear,[sign*4.037,2.222,0],[0,-sign*pi/2,0])
    for(const j of [-1,1])s.block('#f2efe7',[3.83*sign,1.01,3.65*j],[.426,2.017,.438],.008)
  }
  for(const r of racks){
    s.group([r.x,0,r.z],[0,r.yaw,0],1,()=>{
      s.block('#4c5052',[0,.055,-.216],[.284,.068,.377],0)
      s.block('#b3b0aa',[0,.041,-.136],[.236,.077,.35],.003)
      s.block('#d8d6cf',[0,.036,.018],[.148,.057,.153],.004,[-.199,0,0])
      s.block('#bdbdbc',[0,.971,-.408],[.284,1.789,.063],0)
    })
  }
  const poster=printed(controlSign())
  for(const sign of [-1,1]){
    for(const side of [-1,1]){
      s.group([sign*islandX,0,side*(islandZ+.018)],[0,side>0?0:pi,0],1,()=>{
        s.block('#eae7de',[0,.962,0],[.921,1.834,.042],.012)
        s.block(wood,[0,1.857,.011],[.931,.038,.083],.008)
        s.add(new T.PlaneGeometry(.678,.986),poster,[0,1.103,.022])
        s.label([0,.408,.022],.67,.122,sign*side>0?'B    |    おもちゃ':'A    |    ミニチュア','#eae7de',blue)
      })
    }
    s.block('#c5c7c5',[sign*islandX,.955,0],[.12,1.862,islandZ*2],.014)
    s.block(ivory,[sign*islandX,1.873,0],[.94,.022,islandZ*2],.007)
  }
  for(const f of fixtures)fitting(s,f)
  // Acoustic panels, slots between the panels, paired spots and suspended signs.
  s.block('#8e9498',[0,2.857,0],[8.45,.081,9.18],0)
  for(let i=-4;i<=4;i++)for(let j=-4;j<=4;j++)s.block((i+j)%3?'#fcfdff':'#f8fafa',[i*.98,2.803,j*.984],[.977,.031,.98],.0012)
  for(let j=-2;j<3;j++){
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
  for(const f of fixtures){
    const exchange=f.kind==='exchange'
    const z=f.z*.778
    s.block(exchange?blue:'#27796e',[f.x,2.218,z],[1.12,.316,.077],.011)
    const sign=printed(draw(1024,282,c=>{
      c.fillStyle=exchange?blue:'#27796e';c.fillRect(0,0,1024,282)
      chars(c,'↓',122,144,169,179,ivory)
      chars(c,exchange?'両 替 機':'カプセル回収',593,102,121,721,ivory)
      chars(c,exchange?'MONEY CHANGER':'CAPSULE RETURN',593,216,46,681,'#ccf1f5')
    }))
    for(const a of [-1,1]){
      s.cyl(s.silver,[f.x+a*.443,2.586,z],.005,.432,.005,undefined,8)
      s.add(new T.PlaneGeometry(1.099,.302),sign,[f.x,2.218,z+.039*a],[0,a>0?0:pi,0])
    }
  }
  shopfront(s,daylight)
  exhibits(s,scene)
  const walls=s.finish(false)
  scene.add(walls)
  return floor
}

function shopfront(s:Sculpt,daylight:Paint){
  // The mall beyond the glass has a second plane of lights and shop windows.
  for(const side of [-1,1]){
    s.block(wood,[side*3.598,1.4,4.02],[.96,2.8,.483],.014)
    s.block('#d1b493',[side*2.107,1.163,4.039],[2.94,2.34,.215],.016)
    for(let j=0;j<15;j++)s.block('#d2ac84',[side*(1.141+j*.14),1.31,3.896],[.041,2.64,.101],.005)
    s.block('#172f43',[side*.735,1.293,4.07],[.072,2.59,.146],.003)
    s.block(s.glass,[side*.367,1.157,4.06],[.712,2.29,.017],0)
    s.block(s.silver,[side*.115,1.055,4.006],[.028,.591,.056],.006)
    s.block(wood,[side*1.431,.461,3.944],[1.154,.92,.521],.016)
    s.block('#fffbf2',[side*1.431,.931,3.944],[1.222,.034,.567],.009)
  }
  s.block(dark,[0,2.522,4.021],[7.54,.472,.524],.012)
  s.label([0,2.508,3.756],3.61,.377,'またのお越しをお待ちしています',dark,ivory).rotation.y=pi
  s.block('#948f86',[0,.009,3.674],[1.83,.018,.771],.005)
  s.block('#d9d7d0',[0,-.06,6.55],[11,.107,5.2],0)
  for(let i=-4;i<=4;i++){
    s.block('#b2b3a4',[i,.001,6],[.007,.002,4.18],0)
    if(i>0)s.block('#b2b3a4',[0,.001,3.883+i],[10,.002,.007],0)
  }
  // An opposite storefront provides a second depth plane through the doors.
  s.block('#d8d6c8',[0,2.84,6.571],[12,.147,6.22],0)
  s.block('#504135',[0,1.463,8.06],[12,3,.183],0)
  s.block('#584136',[0,2.41,7.463],[10,.659,.831],.017)
  s.label([0,2.441,7.045],3.11,.377,'こむぎ堂   |   BAKERY','#584136','#fff2dc').rotation.y=pi
  s.block(daylight,[0,2.08,7.18],[9,.024,.037],0)
  const stripes=coat('#bd6941',.73)
  for(let j=-22;j<=22;j++){
    const paint=j%2?stripes:'#f3ddbc'
    s.block(paint,[j*.183,2.053,6.927],[.185,.045,.414],.007,[-.32,0,0])
    s.block(paint,[j*.183,1.938,6.708],[.184,.111,.033],.012)
  }
  const amber=lit('#fff2c3')
  for(const x of [-1.7,-.713,.713,1.7]){
    s.cyl(dark,[x,2.165,6.284],.008,1.42,.008,undefined,10)
    s.cyl('#8a6448',[x,1.77,6.284],.152,.167,.055,undefined,20)
    s.ball(amber,[x,1.683,6.284],.079,12)
  }
  s.block('#c48c5b',[0,.463,6.94],[8.85,.914,.829],.007)
  s.block('#674530',[0,.083,6.94],[8.86,.097,.845],.006)
  s.block('#f7dfb9',[0,.938,6.94],[8.949,.067,.862],.011)
  for(let j=-7;j<=7;j++){
    s.block('#b77645',[j*.511,.997,6.852],[.498,.046,.441],.007)
    for(let k=0;k<6;k++){
      s.egg(['#dd9047','#ae5d2f','#f6c178','#d99443'][Math.abs(j)%4],[(k%3-1)*.154+j*.511,1.058,6.765+(k%2)*.171],[.076,.061,.101],[0,.118,0],10)
    }
    s.block('#faf0d3',[j*.511,1.016,6.601],[.128,.071,.018],.001,[-.194,0,0])
  }
  s.block(s.glass,[0,1.194,6.546],[8.93,.461,.014],0)
  s.block(s.silver,[0,1.428,6.546],[8.94,.014,.024],0)
  for(const sign of [-1,1]){
    s.block(wood,[sign*.51,1.654,4.063],[.226,.002,.04])
    s.label([sign*.375,1.566,4.032],.324,.105,'カプセル横丁',ivory,blue).rotation.y=pi
    for(const y of [1.467,1.661])s.block('#f6f3e8',[sign*.375,y,4.033],[.692,.01,.004],0)
    s.cyl(ivory,[sign*.94,.211,5.249],.181,.444,.242)
    s.cyl('#4f3527',[sign*.94,.425,5.249],.228,.039)
    for(let j=0;j<22;j++){
      const a=2.4*j,h=.397+mixSeed(j+23)*.487,r=.138+mixSeed(j+51)*.187
      s.egg(['#5d8839','#7d9d45','#345837'][j%3],[sign*.94+r*Math.cos(a)*.6,.397+h*.45,5.249+r*Math.sin(a)*.6],[.069,h*.58,.034],[.494*Math.sin(a),0,-.516*Math.cos(a)],10)
    }
  }
  for(let i=-4;i<=4;i++){
    s.block(wood,[i,1.22,7.852],[.056,2.48,.171],.006)
    for(let k=0;k<4;k++){
      s.block('#526c72',[i+.5,.452+k*.478,7.682],[.975,.045,.48],0)
      for(let j=0;j<6;j++)s.block(['#ce9162','#e6e0d5','#97b4b4','#cec1b3'][(j+k)%4],[i+.105+j*.154,.625+k*.478,7.74],[.138,.299,.166],0)
    }
  }
}
