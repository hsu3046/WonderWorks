// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three'
import {coat,draw,ink,pi,type Paint,type Sculpt} from './sculpt'
import {casework,clamp,mixSeed} from './layout'
import {chars,logo,printed,round} from './graphics'
import {fastener,lacquer,waves} from './finishes'

export type Street={bakery:HTMLImageElement,neighbors:HTMLImageElement,reflection:HTMLImageElement}
// Both straight-on plates are 1983 × 793. The bakery door is 410 pixels tall.
// Only the pavement below the easel's feet runs horizontally.
const width=1983,height=793,foot=720,ppm=205,span=width/ppm
const wallZ=8.08,sill=4.073,ground=.005
const navy='#183344',bright='#fffdf7'

function photo(image:HTMLImageElement){
  const map=new T.Texture(image)
  map.colorSpace=T.SRGBColorSpace
  map.wrapS=T.MirroredRepeatWrapping
  map.anisotropy=8;map.needsUpdate=true
  return map
}

function frontage(s:Sculpt,map:T.Texture,x:number,main=false){
  // Preserve the photograph's window jambs. Fold only the projecting awning
  // and fascia, with narrow returns at both ends of the striped canvas.
  const xs=main?[0,406,415,425,1562,1574,1584,width]:[0,width]
  const profile=main?[[0,0],[51,0],[55,.054],[183,.054],[192,.065],
    [226,.392],[235,.398],[266,.398],[276,.398],[276,0],[291,0],[foot,0]]:[[0,0],[foot,0]]
  const geo=new T.PlaneGeometry(1,1,xs.length-1,profile.length-1)
  const p=geo.getAttribute('position'),uv=geo.getAttribute('uv')
  const colors=new T.BufferAttribute(new Float32Array(p.count*3),3)
  for(const [i,[v,depth]] of profile.entries()){
    for(const [j,u] of xs.entries()){
      const k=i*xs.length+j
      // Across the arcades, +X is to the left when seen from the shop.
      const ramp=clamp(Math.min(u-406,1584-u)/19,0,1)
      const lift=ramp*depth
      p.setXYZ(k,(u-width/2)/ppm,(foot-v)/ppm,lift)
      uv.setXY(k,u/width,1-v/height)
      const occlusion=1-ramp*(v===276&&!depth?.67:0)
      colors.setXYZ(k,occlusion,occlusion,occlusion)
    }
  }
  geo.setAttribute('color',colors)
  const print=new T.MeshBasicMaterial({map,toneMapped:false,vertexColors:true})
  s.add(geo,print,[x,ground,wallZ],[0,pi,0])
  if(main){
    // The part of the cloth turned under the valance is in deep shade.
    // Give it its own surface instead of stretching the bakery window over it.
    s.block('#533a2a',[.006,ground+(foot-276)/ppm-.002,wallZ-.198],[5.562,.007,.397],0)
    s.block('#846555',[.006,ground+(foot-276)/ppm-.011,wallZ-.37],[5.582,.015,.014],.002)
  }
}

function paving(s:Sculpt,map:T.Texture){
  // Undo the perspective already present in the stone joints. The same
  // pavers continue on the ground from the distant wall up to the door.
  const nx=80,nz=48,length=wallZ-sill
  const geo=new T.PlaneGeometry(1,1,nx,nz)
  const pos=geo.getAttribute('position'),uv=geo.getAttribute('uv')
  const colors=new T.BufferAttribute(new Float32Array(pos.count*3),3)
  for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
    const k=j*(nx+1)+i,x=3*span*(i/nx-.5),t=1-j/nz
    const z=wallZ-length*t,band=1-Math.abs(1-(4*t)%2)
    const v=foot+band*(height-2-foot)
    // The observed vanishing point of the photographed joints is off-centre.
    const factor=(v-376)/(foot-376)
    pos.setXYZ(k,x,-z,ground)
    uv.setXY(k,(929+(width/2-929-x*ppm)*factor)/width,1-v/height)
    const glow=.82+.28*Math.sin(pi*t)-.17*Math.exp(-t*34)-.38*Math.exp((t-1)*16)
    const light=glow*(1+.034*Math.sin(4*x+.24)*Math.sin(z*6)+.04*mixSeed(k+814))
    colors.setXYZ(k,light*.992,light,light*1.013)
  }
  geo.setAttribute('color',colors)
  s.add(geo,new T.MeshBasicMaterial({map,vertexColors:true,toneMapped:false}),[0,0,0],[-pi/2,0,0])
}

function canopy(s:Sculpt){
  const eave=foot/ppm,depth=wallZ-3.9
  const skylight=ink(draw(640,768,(c,w,h)=>{
    const band=c.createLinearGradient(0,0,0,h)
    for(const [p,v] of [[0,'#464744'],[.058,'#a6aaab'],[.105,'#e6e6df'],[.3,'#f6fbff'],[.55,'#fbfcf7'],[.89,'#dee9ed'],[1,'#aaa89c']] as const)band.addColorStop(p,v)
    c.fillStyle=band;c.fillRect(0,0,w,h)
    for(let i=0;i<1800;i++){
      c.fillStyle='rgba(90,86,70,'+mixSeed(i+4)*.083+')'
      c.fillRect(w*mixSeed(i+401),h*mixSeed(i+831),.7,8+mixSeed(i+617)*156)
    }
    for(let i=0;i<=8;i++){
      c.fillStyle='#43515925';c.fillRect(w*i/8-2,0,4,h)
      c.fillStyle='#ffffffbb';c.fillRect(w*i/8+1,0,2,h)
    }
    for(let i=0;i<7;i++){
      const y=i*h/6;c.fillStyle='#36474f45';c.fillRect(0,y-6,w,12)
      c.fillStyle='#899497';c.fillRect(0,y-3,w,5)
      c.fillStyle='#f3f2e9';c.fillRect(0,y+2,w,2)
    }
    const shadow=c.createLinearGradient(0,0,w,0)
    for(const [p,v] of [[0,.74],[.045,.18],[.17,0],[.84,0],[.954,.12],[1,.74]])shadow.addColorStop(p,'rgba(48,55,60,'+v+')')
    c.fillStyle=shadow;c.fillRect(0,0,w,h)
  }))
  skylight.wrapS=T.RepeatWrapping;skylight.repeat.x=18
  const shell=new T.PlaneGeometry(3*span,depth,1,24),p=shell.getAttribute('position')
  const rise=(t:number)=>eave+.81*Math.sin(t*pi)
  for(let j=0;j<p.count;j++)p.setZ(j,-rise((p.getY(j)+depth/2)/depth))
  s.add(shell,new T.MeshBasicMaterial({map:skylight}),[0,0,wallZ-depth/2],[pi/2,0,0])
  const metal=coat('#767978',.49,.29)
  for(let i=-8;i<=8;i++){
    const x=i*span/6
    s.line(metal,Array.from({length:11},(_,n)=>[x,rise(n/10)-.066,3.9+depth*n/10]),.038,20)
    s.block(metal,[x,eave-.08,wallZ-.09],[.092,.182,.126],.004)
  }
  s.block(metal,[0,eave-.04,wallZ-.041],[3*span,.089,.12],.005)
  for(const side of [-1,1]){
    const x=side*span/2
    s.block(metal,[x,1.76,wallZ-.025],[.114,3.52,.087],.003)
    s.cyl('#9a968e',[x,1.72,wallZ-.099],.043,3.44,.043,undefined,16)
    for(const y of [.13,.94,2.46,3.17])s.cyl(metal,[x,y,wallZ-.099],.048,.042,.048,undefined,16)
    s.block(metal,[side*(1.5*span-.02),2.28,6.021],[.06,4.56,4.26],0)
  }
}

// Project the interior photograph from the reflected eye towards the ends
// of the islands. This gives both panes parallax without another scene pass.
export function shopGlass(image:HTMLImageElement){
  const mat=new T.MeshBasicMaterial({map:photo(image),transparent:true,depthWrite:false,toneMapped:false})
  mat.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 pane;\n'+shader.vertexShader.replace('#include <begin_vertex>',()=>`
      #include <begin_vertex>
      pane=(modelMatrix*vec4(position,1.)).xyz;`)
    shader.fragmentShader='varying vec3 pane;\n'+shader.fragmentShader.replace('#include <map_fragment>',()=>`
      vec3 d=normalize(pane-cameraPosition);
      vec2 xy=pane.xy+d.xy*(pane.z-1.87)/max(d.z,.07);
      vec2 uv=.5+(xy-vec2(0.,1.34))/(2.*(3.94-1.87)*1.234897*vec2(1.6,1.));
      vec2 edge=abs(uv-.5);
      float fade=smoothstep(.39,.505,max(edge.x,edge.y));
      vec3 room=texture2D(map,clamp(uv,.001,.999),.72).rgb;
      diffuseColor.rgb=mix(room*vec3(.93,.975,1.),vec3(.45,.55,.61),fade);
      float sheen=pow(1.-clamp(d.z,0.,1.),3.);
      diffuseColor.a=(.067+.42*sheen)*mix(.36,1.,step(3.9,pane.z));`)
  }
  return mat
}

// Single clear panes avoid the double haze of a solid glass box.
function doors(s:Sculpt,clear:Paint){
  const seal='#2a3136',aluminium=coat('#c7cbce',.265,.72)
  const decal=ink(draw(512,100,(c,w,h)=>{
    logo(c,48,50,41)
    chars(c,'カプセル横丁',296,h/2+3,65,w-110,'#fffefa')
  }))
  const silk=new T.MeshBasicMaterial({map:decal,transparent:true,opacity:.84,depthWrite:false})
  for(const sign of [-1,1]){
    s.block(navy,[sign*.641,1.155,4.032],[.066,2.31,.145],.004)
    s.block(aluminium,[sign*.603,1.145,4.014],[.009,2.284,.049],.002)
    s.add(new T.PlaneGeometry(.593,2.217),clear,[sign*.302,1.157,4.046],[0,pi,0])
    s.block('#889a99',[sign*.006,1.14,4.044],[.003,2.255,.011],0)
    s.block(aluminium,[sign*.304,.045,4.045],[.598,.06,.025],.002)
    s.block(seal,[sign*.304,.079,4.045],[.598,.005,.013],0)
    s.block(aluminium,[sign*.304,2.26,4.045],[.598,.05,.025],.002)
    for(const y of [.153,2.153]){
      s.block(aluminium,[sign*.588,y,4.021],[.06,.151,.032],.003)
      s.cyl(aluminium,[sign*.603,y,3.997],.011,.163)
    }
    const x=sign*.089
    for(const z of [3.977,4.117]){
      s.cyl(aluminium,[x,1.039,z],.014,.552,.014,undefined,24)
      for(const y of [.763,1.315])s.ball(aluminium,[x,y,z],.014,12)
    }
    for(const y of [.804,1.274]){
      s.disk(seal,[x,y,4.046],.023,.016)
      s.disk(aluminium,[x,y,4.046],.021,.025)
      s.disk(aluminium,[x,y,4.046],.009,.139)
    }
    s.add(new T.PlaneGeometry(.228,.0445),silk,[sign*.342,1.462,4.044],[0,pi,0])
    for(const y of [1.41,1.518])s.block('#f6f4e8',[sign*.303,y,4.044],[.586,.004,.001],0)
  }
  const mat=ink(draw(1024,384,(c,w,h)=>{
    c.fillStyle='#575655';c.fillRect(0,0,w,h)
    for(let x=12;x<w-10;x+=5){
      c.fillStyle='#363233';c.fillRect(x,12,2,h-24)
      c.fillStyle='#76716b';c.fillRect(x+2,12,1,h-24)
    }
    for(let i=1;i<=54;i++){
      c.fillStyle=i%6?'#10111240':'#1610137a';c.fillRect(11,11+i*6.58,w-22,1)
    }
  }))
  s.block(seal,[0,.005,3.715],[1.298,.013,.585],.005)
  s.add(new T.PlaneGeometry(1.283,.567),new T.MeshStandardMaterial({map:mat,roughness:.89}),[0,.0118,3.715],[-pi/2,0,0])
  s.block(aluminium,[0,.006,4.042],[1.316,.013,.079],.002)
  for(let i=0;i<4;i++)s.block(seal,[0,.0127,4.016+i*.015],[1.251,.0006,.002],0)
}

function lintel(s:Sculpt){
  const sign=printed(draw(3072,324,(c,w,h)=>{
    const face=c.createLinearGradient(0,0,0,h)
    face.addColorStop(0,'#0e2231');face.addColorStop(.27,'#1c3a4c');face.addColorStop(1,'#132d40')
    c.fillStyle=face;c.fillRect(0,0,w,h)
    const gold='#dac295'
    waves(c,0,0,w,h,66,'#fff1c411')
    for(const y of [18,h-21])round(c,0,y,w,3,0,gold)
    c.shadowOffsetY=4;c.shadowBlur=4;c.shadowColor='#000819a9'
    chars(c,'またのお越しをお待ちしています',w/2,162,136,2180,bright,700)
    c.shadowColor='transparent'
    for(const side of [-1,1]){
      const mid=w/2+side*1307
      logo(c,mid,162,64)
      for(const step of [-1,1])round(c,mid+step*151-52,161,104,3,1,gold)
    }
    lacquer(c,w,h,29)
  }),.425)
  const edge=coat('#ad8558',.365,.681)
  s.block(navy,[0,2.522,4.021],[7.54,.472,.524],.012)
  s.block(edge,[0,2.525,3.75],[3.773,.414,.024],.009)
  s.add(new T.PlaneGeometry(3.73,.394),sign,[0,2.525,3.737],[0,pi,0])
  s.group([0,2.525,3.735],[0,pi,0],1,()=>{
    for(const side of [-1,1]){
      for(const y of [-.141,.141])fastener(s,side*1.816,y,.001,.009)
      for(const i of [0,1]){
        const x=side*(2.37+i*.92)
        s.block('#0e2633',[x,0,-.02],[.914,.413,.024],.003)
        for(let j=-5;j<=5;j++)s.block('#1c3e50',[x+j*.078,0,-.006],[.06,.408,.012],.002)
      }
      s.block(edge,[0,side*.217,-.03],[7.539,.009,.041],.002)
    }
  })
  s.block(edge,[0,2.292,3.775],[7.54,.012,.045],.002)
}

function counters(s:Sculpt,wood:Paint){
  const reveal='#6c4b32',metal=coat('#c7c2b8',.31,.58)
  const shade=new T.MeshBasicMaterial({transparent:true,depthWrite:false,map:ink(draw(192,256,(c,w,h)=>{
    const ramp=c.createLinearGradient(0,0,0,h)
    ramp.addColorStop(0,'#33180896');ramp.addColorStop(.26,'#41230f48');ramp.addColorStop(1,'#5b351100')
    c.fillStyle=ramp;c.fillRect(0,0,w,h)
  }))})
  for(const side of [-1,1]){
    const x=side*casework.center
    s.block(wood,[side*3.598,1.4,4.02],[.96,2.8,.483],.014)
    s.block(wood,[side*2.107,1.163,4.039],[2.94,2.34,.215],.016)
    s.block(reveal,[side*2.105,.042,3.9],[2.921,.084,.111],.004)
    s.block(metal,[side*2.105,.084,3.849],[2.921,.006,.019],.002)
    s.block(reveal,[side*3.598,.042,3.77],[.951,.084,.03],.003)
    s.block(metal,[side*3.598,.084,3.759],[.951,.005,.014],.002)
    for(const d of [-1,1])s.block(reveal,[side*3.39+d*.16,1.186,3.778],[.003,2.205,.005],0)
    for(let j=0;j<23;j++){
      const u=side*(.737+j*.115)
      s.block(reveal,[u,1.133,3.925],[.012,2.29,.019],.002)
      s.block(wood,[u+side*.02,1.133,3.902],[.032,2.29,.064],.004)
    }
    s.block('#553e2e',[x,.058,3.805],[1.084,.113,.344],.003)
    s.block(wood,[x,.505,3.794],[1.137,.815,.37],.005)
    s.block(reveal,[x,.505,3.603],[.018,.8,.01],0)
    for(const d of [-1,1]){
      const u=x+d*.285
      s.block(wood,[u,.504,3.787],[.566,.802,.39],.004)
      s.add(new T.PlaneGeometry(.566,.093),shade,[u,.858,3.591],[0,pi,0])
      s.block('#4d392a',[x+d*.072,.842,3.589],[.095,.018,.012],.006)
      s.block(metal,[x+d*.072,.85,3.58],[.1,.007,.027],.002)
    }
    s.disk(metal,[x+.04,.767,3.59],.012,.009)
    s.block('#3b312f',[x+.04,.767,3.585],[.002,.012,.002],0)
    s.block(bright,[x,.931,3.77],[1.179,.034,.423],.007)
    s.block(metal,[x,.951,3.716],[1.023,.006,.236],.002)
    s.add(new T.PlaneGeometry(2.478,.18),shade,[side*1.88,2.195,3.867],[0,pi,0])
  }
}

export function entrance(s:Sculpt,wood:Paint,street:Street,glass:Paint){
  counters(s,wood)
  lintel(s)
  doors(s,glass)
  const bakery=photo(street.bakery),neighbors=photo(street.neighbors)
  frontage(s,bakery,0,true)
  for(const side of [-1,1])frontage(s,neighbors,span*side)
  paving(s,bakery)
  canopy(s)
}
