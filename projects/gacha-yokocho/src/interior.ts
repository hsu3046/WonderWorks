// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three'
import {coat,draw,pi,type Sculpt} from './sculpt'
import {catalog} from './catalog'
import {mixSeed} from './layout'
import {chars,logo,printed,round} from './graphics'
import {fastener,lacquer,rim,waves} from './finishes'

// Materials are shared across the shop, with grain laid out in metres instead
// of stretching a single board to fit each differently sized piece of joinery.
export function joinery(veneer:HTMLImageElement){
  const grain=new T.Texture(veneer)
  grain.colorSpace=T.SRGBColorSpace;grain.anisotropy=8;grain.needsUpdate=true
  grain.wrapS=grain.wrapT=T.MirroredRepeatWrapping
  const oak=new T.MeshStandardMaterial({map:grain,roughness:.54,bumpMap:grain,bumpScale:.028})
  // Millwork gets a continuous cut in world space. Use the same horizontal
  // projection around corners for colour and the pores in the varnish.
  oak.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 plank;\n'+shader.vertexShader.replace('#include <uv_vertex>',()=>`#include <uv_vertex>
      plank=position;
      vMapUv=vec2(dot(position.xz,vec2(.765,.782))+.24,position.y*.51+position.z*.014);
      vBumpMapUv=vMapUv;`)
    // Every plank has already been batched in shop coordinates. Attenuate
    // the bounce light on the inside of reveals, and behind the equipment.
    shader.fragmentShader='varying vec3 plank;\n'+shader.fragmentShader.replace('#include <map_fragment>',()=>`#include <map_fragment>
      vec3 p=plank;
      float x=abs(p.x),z=abs(p.z);
      float ao=1.-.4*exp(-max(.0,p.y-.075)*13.);
      if(p.z>3.85&&x<3.196){
        float groove=abs(mod(x-.757+.0575,.115)-.0575);
        float offsetFromSlat=max(.0,groove-.016);
        ao*=1.-.44*exp(-offsetFromSlat*82.)*smoothstep(3.87,3.921,p.z);
        float unit=p.x>0.?max(x-2.738,2.392-x):max(x-2.971,2.159-x);
        float h=p.x>0.?1.37:1.70;
        float service=length(max(vec2(0.),vec2(unit,p.y-h)));
        float caseDist=length(max(vec2(0.),vec2(abs(x-1.431)-.51,p.y-1.73)));
        ao*=1.-.46*exp(-min(service,caseDist)*11.);
        ao*=1.-.23*exp(-max(.0,x-.674)*24.);
        ao*=1.-.18*exp(-max(.0,2.29-p.y)*10.);
      }else if(p.z< -4.03){
        float dist=max(abs(x-2.565)-.172,p.y-1.37);
        ao*=1.-.62*exp(-max(.0,dist)*12.);
        ao*=1.-.45*exp(-max(.0,.427-abs(x-2.565))*15.);
      }else if(x>3.105){
        float d=min(abs(x-3.607),abs(z-3.843));
        ao*=1.-.34*exp(-d*12.);
        ao*=.94+.074*cos((x+z)*9.);
      }else if(z>3.55){
        ao*=1.-.22*exp(-max(.0,.911-p.y)*22.);
        ao*=1.-.23*exp(-abs(x-1.431)*110.);
      }else if(x>.87&&x<1.86&&z<2.0){
        float side=abs(x-1.36);
        float d=max(side-.355,abs(p.y-1.09)-.512);
        ao*=1.-.48*exp(-max(.0,d)*48.);
        ao*=1.-.24*exp(-max(.0,1.835-p.y)*26.);
      }
      diffuseColor.rgb*=vec3(1.,.97,.942)*ao;
    `)
  }
  const ceiling=printed(draw(512,512,(c,w,h)=>{
    c.fillStyle='#fcfcfa';c.fillRect(0,0,w,h)
    for(let i=0;i<21920;i++){
      c.fillStyle=i%4?'#443c3324':'#766a5144'
      c.fillRect(mixSeed(i+1851)*w,mixSeed(i+61347)*h,1+mixSeed(i+23)*2,1)
    }
    for(let y=4;y<h;y+=16)for(let x=4;x<w;x+=16){
      c.fillStyle='#fdfdf7';c.fillRect(x,y+1.6,2.2,2.2)
      c.fillStyle='#665d5369';c.fillRect(x,y,2.2,2.2)
    }
    const edge=c.createLinearGradient(0,0,w,0)
    for(const [p,a] of [[0,.14],[.022,.017],[.45,0],[.96,0],[1,.14]])edge.addColorStop(p,'rgba(40,34,29,'+a+')')
    c.fillStyle=edge;c.fillRect(0,0,w,h)
  }),.88)
  return {oak,ceiling}
}

function enamel(){
  return printed(draw(1800,418,(c,w,h)=>{
    const brass='#af7d46',blue='#11384a'
    const porcelain=c.createLinearGradient(0,0,0,h)
    porcelain.addColorStop(0,'#f8e8c7');porcelain.addColorStop(.21,'#fffdf5')
    porcelain.addColorStop(.89,'#fff6df');porcelain.addColorStop(1,'#e6cba1')
    c.fillStyle=porcelain;c.fillRect(0,0,w,h)
    for(const x of [23,w-356])waves(c,x,24,333,h-48,45,'#92683916')
    for(const [i,t] of [[11,6],[23,2]]){
      c.lineWidth=t;c.strokeStyle=brass;c.beginPath();c.roundRect(i,i,w-2*i,h-2*i,18);c.stroke()
    }
    c.shadowColor='#5726086b';c.shadowBlur=6;c.shadowOffsetY=7
    logo(c,212,207,124,blue)
    chars(c,'カプセル横丁',1045,163,205,1240,blue,900)
    c.shadowColor='transparent'
    chars(c,'C A P S U L E     Y O K O C H O',1045,318,49,752,blue)
    for(const side of [-1,1]){
      const x=1045+side*540
      round(c,x-72,316,144,4,1,brass)
      c.save();c.translate(x-side*98,318);c.rotate(pi/4)
      round(c,-9,-9,18,18,1,brass);c.restore()
    }
    lacquer(c,w,h,21)
  }),.31)
}

// Split each original panorama at its printed boundaries, with a small UV
// gutter. A soft cove wash, shelf occlusion and sign shadows stay fixed to it.
function landscape(image:HTMLImageElement){
  const map=new T.Texture(image)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;map.needsUpdate=true
  return new T.MeshStandardMaterial({map,roughness:.82,vertexColors:true})
}
function strip(width:number,height:number,row:number,offset:number,centre:boolean,u0=0,u1=1){
  const g=new T.PlaneGeometry(width,height,Math.round(width*22),26)
  const uv=g.getAttribute('uv'),pt=g.getAttribute('position')
  const colours=new T.BufferAttribute(new Float32Array(3*uv.count),3)
  for(let j=0;j<uv.count;j++){
    const x=pt.getX(j)+offset,y=uv.getY(j),u=uv.getX(j)
    uv.setXY(j,u0+(u1-u0)*(.002+.996*u),.5*(1-row)+.006+.488*y)
    const pools=.5+.5*Math.cos(2*pi*(x+.21)/1.83)
    const lip=.26*Math.exp(-y*10)+.22*Math.exp(-(1-y)*28)
    const glow=(.25+.43*pools)*Math.exp(-(((.893-y)*3.1)**2))
    const edge=centre?Math.max(Math.abs(x)-1.222,Math.abs(y-.397)-.31):10
    const exposure=(.904+glow-lip)*(1-.47*Math.exp(-Math.max(0,edge)*14))
    colours.setXYZ(j,exposure*(1+.117*glow),exposure,exposure*(.991-.15*glow))
  }
  return g.setAttribute('color',colours)
}

export function frieze(s:Sculpt,oak:T.Material,forest:HTMLImageElement,seasons:HTMLImageElement){
  const valley=landscape(forest),scenes=landscape(seasons)
  const frame=coat('#8d562c',.48),brass=coat('#d4ac6f',.32,.51)
  const line=new T.MeshBasicMaterial({color:'#fff2c6'})
  const shell=coat('#fff2d8',.33)
  function rail(width:number){
    for(const y of [1.868,2.747]){
      s.block(frame,[0,y,.032],[width,.052,.064],.005)
      s.block(brass,[0,y+.009,.065],[width,.006,.007],0)
    }
    s.block(line,[0,2.717,.054],[width,.014,.012],0)
  }
  s.group([0,0,-4.246],[0,0,0],1,()=>{
    for(const side of [-1,1]){
      const x=side*2.02
      s.add(strip(4.04,.875,side<0?0:1,x,true),valley,[x,2.307,.002])
      s.block(brass,[x,2.308,.007],[.008,.852,.009],0)
      for(const y of [2.116,2.523])fastener(s,side*1.147,y,.14,.012)
    }
    rail(8.08)
    s.block(frame,[0,2.314,.047],[2.468,.622,.083],.026)
    s.block(brass,[0,2.316,.088],[2.421,.593,.041],.021)
    s.block(shell,[0,2.316,.115],[2.39,.561,.039],.015)
    s.add(new T.PlaneGeometry(2.372,.551),enamel(),[0,2.316,.136])
  })
  for(const side of [-1,1]){
    s.group([side*4.036,0,-.145],[0,-side*pi/2,0],1,()=>{
      // Alternate panoramic seasons across the two long walls, joined by
      // natural oak pilasters at the lamp tracks instead of repeated signage.
      for(const k of [-1,1]){
        const x=k*2.044
        const row=(side*k>0)?0:1
        s.add(strip(4.087,.875,row,x,false),scenes,[x,2.307,.002])
        s.block(brass,[x,2.309,.009],[.008,.853,.012],0)
      }
      for(const x of [-3.93,0,3.93]){
        s.block(frame,[x,2.302,.024],[.127,.895,.046],.004)
        for(let n=-1;n<=1;n++)s.block(oak,[x+n*.041,2.309,.058],[.035,.87,.043],.003)
      }
      rail(8.17)
    })
  }
}

// A powder-coated double-sided sign. Keep the artwork upright on each face
// and let both ends share the same texture and brass trim.
function direction(exchange:boolean){
  return printed(draw(1620,424,(c,w,h)=>{
    const cream='#fff8e6',gold='#f5d48a'
    const tone=c.createLinearGradient(0,0,0,h)
    tone.addColorStop(0,exchange?'#285c75':'#227365')
    tone.addColorStop(.42,exchange?'#12405c':'#116052')
    tone.addColorStop(1,exchange?'#0b304c':'#0a473d')
    c.fillStyle=tone;c.fillRect(0,0,w,h)
    waves(c,0,0,w,h,76,'#fffbda14')
    rim(c,w,h,'#ffdf97be',17)
    c.save();c.shadowColor='#052735c9';c.shadowBlur=8;c.shadowOffsetY=6
    chars(c,exchange?'両 替 機':'カプセル回収',800,157,exchange?168:139,904,cream,900)
    c.restore()
    chars(c,exchange?'MONEY CHANGER':'CAPSULE RETURN',800,315,67,857,gold)
    for(const x of [338,1268])round(c,x,75,2.8,274,1,'#dfc799bc')
    const x=182
    if(exchange){
      round(c,x-107,105,214,214,107,gold)
      round(c,x-100,112,200,200,100,'#24475b')
      round(c,x-91,121,182,182,91,gold)
      chars(c,'¥',x,218,138,158,'#173e52',900)
    }else logo(c,x,211,104,'#fff0c4')
    // A geometric arrow has the same stroke width with and without CJK fonts.
    c.save();c.translate(1436,210);c.lineCap='round';c.lineJoin='round'
    c.beginPath();c.moveTo(0,-94);c.lineTo(0,87)
    c.moveTo(-80,17);c.lineTo(0,99);c.lineTo(80,17)
    c.strokeStyle=cream;c.lineWidth=34;c.stroke();c.restore()
    lacquer(c,w,h)
  }),.376)
}

export function wayfinding(s:Sculpt,places:{kind:string,x:number,z:number}[]){
  const pay=direction(true),returns=direction(false)
  const bronze=coat('#ceac76',.365,.64)
  for(const f of places){
    const exchange=f.kind==='exchange',z=f.z*.778
    const dark=exchange?'#142f43':'#19473f'
    s.group([f.x,2.218,z],[0,0,0],1,()=>{
      s.block(dark,[0,0,0],[1.124,.319,.084],.009)
      for(const a of [-1,1]){
        s.block(bronze,[0,0,a*.042],[1.103,.304,.009],.003)
        s.add(new T.PlaneGeometry(1.087,.285),exchange?pay:returns,[0,0,.047*a],[0,a>0?0:pi,0])
        s.block(bronze,[a*.561,0,0],[.005,.309,.008],.002)
        s.block(bronze,[0,a*.159,0],[1.103,.004,.008],.001)
        const x=a*.437
        s.cyl(s.silver,[x,.373,0],.0053,.425,.0053,undefined,10)
        s.cyl(dark,[x,.566,0],.03,.021,.033,undefined,16)
        s.cyl(bronze,[x,.552,0],.017,.018,.021,undefined,12)
        s.block(dark,[x,.164,0],[.092,.014,.067],.005)
        s.cyl(bronze,[x,.18,0],.011,.026,.01,undefined,10)
        s.cyl(s.silver,[x,.201,0],.008,.018,.008,undefined,6)
      }
      for(const side of [-1,1])s.group([0,0,0],[0,side>0?0:pi,0],1,()=>{
        for(const end of [-1,1])for(const y of [-.112,.112])
          fastener(s,end*.512,y,.0475,.005)
      })
    })
  }
}

export function aislePlaques(){
  return ['ミニチュア','おもちゃ'].map((title,i)=>printed(draw(1296,264,(c,w,h)=>{
    const cream='#fff3d8'
    c.fillStyle=i?'#86342a':'#163e57';c.fillRect(0,0,w,h)
    waves(c,0,0,w,h,54,'#fff6c613');rim(c,w,h,'#f4d38c')
    round(c,66,39,184,184,92,cream)
    chars(c,i?'B':'A',158,137,138,160,i?'#963d29':'#164567')
    chars(c,title,742,102,114,834,cream)
    chars(c,i?'T O Y S':'M I N I A T U R E S',742,202,44,751,'#fed496')
    for(const side of [-1,1])round(c,742+side*396-65,202,130,3,1,'#dfab6d')
    lacquer(c,w,h)
  }),.37))
}

// Reuse the actual machine print atlas under a sheet of satin laminate.
// No duplicate images, no extra per-frame canvas or network requests.
export function wallPrints(s:Sculpt,art:T.Texture){
  const paper=new T.MeshStandardMaterial({map:art,roughness:.47})
  const trim=coat('#b18d56',.33,.53)
  function print(id:string,x:number,y:number,z:number,w:number){
    const tile=catalog.findIndex(line=>line.id===id),h=w*1.176
    const g=new T.PlaneGeometry(w,h),uv=g.getAttribute('uv')
    for(let i=0;i<uv.count;i++)uv.setXY(i,(tile%7+.008+.984*uv.getX(i))/7,(2-Math.floor(tile/7)+.008+.984*uv.getY(i))/3)
    s.block('#614326',[x,y-.006,z-.009],[w+.036,h+.036,.014],.003)
    s.block(trim,[x,y,z-.004],[w+.032,h+.032,.008],.002)
    s.block('#fff7e0',[x,y,z],[w+.023,h+.024,.002],0)
    s.add(g,paper,[x,y,z+.0012])
  }
  for(const front of [false,true]){
    const y=front?1.722:1.627,z=front?3.85:-4.055
    s.group([front?2.565:-2.565,y,z],[0,front?pi:0,0],1,()=>{
      for(const dir of [-1,1]){
        print(front?dir<0?'soda':'cafe':dir<0?'cat':'bird',dir*.149,0,0,.252)
      }
    })
    for(const dir of [-1,1]){
      // The long face along Z is flush with the last machine. Hang the
      // prints on the return face looking across each transverse aisle.
      s.group([dir*3.599,1.294,(front?1:-1)*3.65],[0,-dir*pi/2,0],1,()=>{
        print(front?dir<0?'fruit':'sushi':dir<0?'retro':'camera',0,0,0,.284)
        s.block('#674633',[0,-1.251,.005],[.421,.086,.039],.002)
        s.block(trim,[0,-1.207,.024],[.422,.006,.004],.001)
      })
    }
  }
}
