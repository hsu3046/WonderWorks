// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {clamp,mixSeed} from './layout'
import { Color, Float32BufferAttribute, MeshPhysicalMaterial, DoubleSide, CircleGeometry } from 'three'
import { Sculpt, white, gold, brown, red, coat, tau, type XYZ, type Paint } from './sculpt'

const matcha='#749333',cream='#fff3cd'
function cherry(s:Sculpt,x:number,y:number,z:number,r=.13){
  s.egg(coat('#db1426',.16),[x,y,z],[r,r*.94,r])
  s.line('#532921',[[x,y+r*.7,z],[x+r*.24,y+r*1.9,z],[x+r,y+r*3.3,z-r*.2]],r*.087)
}
function plate(s:Sculpt,c:Paint){
  s.lathe(c,[[0,-.13],[.45,-.13],[.46,-.1],[.92,-.03],[1,.07],[.98,.09],[.86,.046],[.55,0],[0,0]])
  s.ring('#efc565',[0,.078,0],.953,.015)
  s.ring('#efc565',[0,.011,0],.657,.012)
}
function drink(s:Sculpt,v:number,wide=false){
  const colors=['#007c38','#003cef','#ed8461','#ca295e','#39339b','#e4b42a','#e42941']
  const tint=['#94fc4d','#4cedff','#ffc846','#fe8759','#c26adb','#ffe482','#ff887c']
  if(wide){
    s.cyl('#ad2d40',[0,-.703,0],.513,.042)
    s.ring(cream,[0,-.679,0],.481,.009)
    s.egg(s.silver,[-.211,.292,-.1],[.071,.125,.022],[0,.6,.384])
    s.line(s.silver,[[-.219,.339,-.1],[-.301,.502,-.094],[-.485,.839,-.093]],.017)
  }
  s.group([0,0,0],[0,0,0],wide?[1,.78,1]:1,()=>{
    const glass=new MeshPhysicalMaterial({
      color:'#ddf3ff',roughness:.042,clearcoat:1,clearcoatRoughness:.074,
      metalness:.13,envMapIntensity:1.8,transparent:true,opacity:.206,side:DoubleSide,depthWrite:false
    })
    const crystal=glass.clone()
    crystal.opacity=.517;crystal.metalness=.53;crystal.roughness=.082
    const edge=glass.clone()
    edge.opacity=.825;edge.metalness=.39
    s.lathe(glass,[[0,-.879],[.25,-.879],[.316,-.873],[.327,-.864],[.328,-.848],[.317,-.834],[.253,-.827],
      [.123,-.815],[.089,-.796],[.071,-.764],[.071,-.572],[.087,-.539],[.139,-.51],[.237,-.477],
      [.277,-.437],[.301,-.38],[.333,-.228],[.374,.57],[.366,.582],[.353,.569],[.303,-.231],[.27,-.376],[.226,-.429],[0,-.457]],undefined,88)
    s.lathe(crystal,[[0,-.872],[.307,-.853],[.28,-.837],[.13,-.808],[.073,-.793],[.058,-.758],[.064,-.553],[.163,-.488],[.243,-.45],[.24,-.443],[.148,-.463],[0,-.467]])
    s.ring(edge,[0,-.858,0],.322,.008)
    s.ring(crystal,[0,-.84,0],.303,.009)
    s.ring(edge,[0,.572,0],.362,.012)
    s.ring(crystal,[0,-.445,0],.262,.009)
    const syrup=new MeshPhysicalMaterial({color:'#ffffff',roughness:.115,metalness:.052,
      clearcoat:.78,clearcoatRoughness:.079,vertexColors:true})
    const profile=[[0,-.453],[.166,-.45],[.222,-.425],[.253,-.389],[.276,-.328],[.2935,-.26]]
    for(let i=0;i<=20;i++)profile.push([.299+.0021*i,-.214+.0352*i])
    profile.push([.34,.5],[.323,.488],[.229,.494],[0,.493])
    const m=s.lathe(syrup,profile,undefined,96)
    const attr=m.geometry.getAttribute('position'),paint=[]
    const base=new Color(colors[v]),top=new Color(tint[v])
    for(let i=0;i<attr.count;i++){
      const h=attr.getY(i),x=attr.getX(i),z=attr.getZ(i),az=Math.atan2(x,z)
      const level=clamp((h+.45)/.93,0,1)
      // Small colour variations within the cast resin follow the liquid surface.
      const lens=(.5+.5*Math.sin(az*14+h*7+Math.cos(az*22+h*9)))**6
      const caustic=lens*(.16+Math.abs(.5-level)**2*2.9)
      const col=base.clone().lerp(top,Math.min(1,level**1.19+caustic*.22))
      col.multiplyScalar(.74+level*.71+.15*Math.cos(az*4)*Math.cos(az*4)+caustic)
      paint.push(col.r,col.g,col.b)
    }
    m.geometry.setAttribute('color',new Float32BufferAttribute(paint,3))
    if(!s.small){
      // Each little trapped air bubble has its own reflective meniscus.
      const fizz=coat('#a0d3db',.037,.84)
      fizz.envMapIntensity=1.74
      const pearl=coat('#fffef8',.054,.06)
      for(let i=0;i<179;i++){
        const y=-.27+mixSeed(93+i)*.715,a=mixSeed(i+15)*tau
        const r=.3116+y*.0595
        const size=.0026+.0115*mixSeed(406+i)**2.4
        const x=r*Math.cos(a),z=r*Math.sin(a)
        s.egg(fizz,[x,y,z],[size,size*1.075,size],undefined,8)
        if(size>.007)s.ball(pearl,[x+Math.cos(a)*size*.82,y+.36*size,z+Math.sin(a)*size*.82],size*.261,7)
      }
    }
    const ice=crystal.clone()
    ice.opacity=.7;ice.envMapIntensity=1.69
    // Keep a dark refraction line next to each reflected studio strip.
    // This local finish is only needed on the large, rotating collection model.
    if(!s.small){
      for(const part of [glass,crystal,edge,ice]){
        part.onBeforeCompile=shader=>{
          shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',()=>`
            vec3 eye=normalize(vViewPosition);
            vec3 bounce=reflect(-eye,normal);
            float angle=abs(dot(eye,normal));
            float edge=pow(1.-clamp(angle,0.,1.),2.16);
            float spec=abs(bounce.x+.784)+.075*abs(bounce.y-.1);
            float light=1.-smoothstep(.018,.096,spec);
            light+=.79*(1.-smoothstep(.027,.178,abs(bounce.x-.848)+.079*abs(bounce.y+.06)));
            light*=.42+.58*smoothstep(-.57,.07,bounce.z);
            float offset=abs(bounce.x+.636);
            float dark=1.-smoothstep(.006,.107,offset);
            outgoingLight=mix(outgoingLight,vec3(.017,.097,.14),.69*dark+.21*edge);
            outgoingLight+=vec3(1.95,2.08,2.19)*light+vec3(.32,.51,.57)*edge;
            diffuseColor.a=min(1.,diffuseColor.a*(.46+.58*edge)+.45*light+.21*dark+.22*edge);
            #include <opaque_fragment>`)
        }
      }
    }
    for(let i=0;i<8;i++){
      const a=i*.785+.31
      s.block(ice,[.23*Math.cos(a),.47+mixSeed(314+i)*.034,.23*Math.sin(a)],[.15,.16,.149],.016,[i,i*.6,i*.2])
    }
    s.ring(ice,[0,.491,0],.338,.009)
    const straw=coat('#da092a',.134,.023)
    s.line(straw,[[.13,.412,-.18],[.275,.94,-.19],[.343,1.047,-.19],[.494,1.098,-.19]],.0255)
    s.ring('#ff4a55',[.493,1.098,-.19],.022,.0034,false,[0,Math.PI/2,.319])
    s.add(new CircleGeometry(.021,28),'#810f23',[.4938,1.098,-.19],[0,Math.PI/2,.319])
    const vanilla=coat('#ffebbf',.426)
    const scoop=s.ball(vanilla,[-.073,.663,.005],.251,88)
    // A spoon scrapes shallow parallel arcs into the mould for the scoop.
    const surface=scoop.geometry.getAttribute('position')
    for(let i=0;i<surface.count;i++){
      const x=surface.getX(i),y=surface.getY(i),z=surface.getZ(i)
      const arc=y-.43*x+.16*x*x
      const marks=.49*Math.sin(arc*38+2*z)+.28*Math.sin(arc*112+.4*Math.sin(x*21))+.18*Math.sin(arc*179-z*4)
      const fine=Math.sin(x*114+y*23)*Math.cos(y*157+z*39)*Math.sin(z*81+x*39)
      const k=1+marks*.019+fine*.009+.009*Math.sin(x*7+z*4)
      surface.setXYZ(i,x*k,y*k,z*k)
    }
    scoop.geometry.computeVertexNormals()
    for(let i=0;i<22;i++){
      const a=i*tau/22,r=.226+mixSeed(96+i)*.013
      s.egg(vanilla,[-.073+r*Math.sin(a),.587+mixSeed(i+200)*.021,.005+r*Math.cos(a)],[.047,.014+.019*mixSeed(30+i),.02],[.33,a,.27],11)
    }
    cherry(s,.118,.862,.112,.106)
  })
}
function soft(s:Sculpt,v:number){
  const custard=[cream,'#ff919e','#73382a','#d78a43'][v]
  s.cyl('#be7336',[0,-.36,0],.055,1.12,.406)
  // Intersecting mould lines follow the taper of the wafer.
  for(let i=0;i<12;i++)for(const dir of [-1,1]){
    const points:XYZ[]=[]
    for(let j=0;j<=16;j++){
      const a=i*tau/12+dir*1.61*j/16,r=.055+.351*j/16
      points.push([r*Math.cos(a),-.92+j*.07,r*Math.sin(a)])
    }
    s.line('#eaa250',points,.012)
  }
  s.ring('#f3b663',[0,.148,0],.39,.03)
  s.ring('#542b21',[0,.212,0],.397,.045)
  s.part('cream',[0,.207,0],()=>{
  s.cyl(custard,[0,.405,0],.4,.41,.24)
  for(let i=0;i<34;i++){
    const a=i*.54,t=i/34
    s.ball(custard,[(.321-t*.293)*Math.sin(a),.26+t*.56,(.321-t*.293)*Math.cos(a)],.141-t**5*.102,18)
  }
  })
  for(let i=0;i<12;i++){
    const a=i*tau/12
    s.egg(i%3?brown:'#c57633',[.39*Math.sin(a),.26,.39*Math.cos(a)],[.067,.047,.049],[0,a,.1],12)
  }
}
function fruit(s:Sculpt,v:number){
  const leaf='#4e862b'
  if(v===0){
    s.lathe('#f33a47',[[0,-.74],[.14,-.67],[.38,-.4],[.55,0],[.57,.29],[.47,.48],[.23,.56],[0,.54]])
    for(let i=0;i<7;i++)s.egg(leaf,[.21*Math.sin(i*.9),.525,.21*Math.cos(i*.9)],[.116,.045,.272],[.33,i*.9,0])
    for(let j=0;j<6;j++)for(let i=0;i<10;i++){
      const a=(i+j*.5)*.628,r=[.255,.392,.47,.552,.563,.536][j]
      s.egg('#ffcd79',[r*Math.sin(a),-.52+j*.18,r*Math.cos(a)],[.022,.049,.023],[0,a,.12],10)
    }
  }else if(v===1){
    for(const side of [-1,1]){
      const x=side*.345
      s.egg(red,[x,-.27,0],[.37,.368,.377])
      s.line('#735b27',[[x,-.017,0],[x*.65,.42,0],[0,.75,0]],.023)
    }
    s.egg(leaf,[.21,.7,0],[.31,.096,.064],[0,.1,-.21])
  }else if(v===2){
    for(let j=0;j<3;j++){
      s.group([0,j*.085,(j-1)*.224],[.3,0,.23-j*.12],1,()=>{
        s.line('#ffcb21',[[-.58,.32,0],[-.38,.033,0],[.032,-.14,0],[.5,-.103,0],[.79,.14,0]],.142)
        s.egg('#fcce35',[-.594,.376,0],[.112,.19,.117],[0,0,.39])
        s.egg('#8b5a23',[.802,.166,0],[.077,.12,.071],[0,0,-.48])
        s.egg('#ac9326',[-.668,.536,0],[.063,.129,.051],[0,0,.33])
      })
    }
  }else if(v===3){
    for(const side of [-1,1])s.egg('#c71622',[side*.167,0,0],[.47,.595,.569],[0,0,-side*.2])
    s.line('#5d3828',[[0,.4,0],[0,.62,0],[.089,.822,0]],.037)
    s.egg(leaf,[-.185,.702,0],[.266,.093,.17],[0,-.3,-.31])
  }else{
    s.egg(gold,[0,-.12,0],[.47,.66,.47])
    for(let j=0;j<6;j++)for(let i=0;i<9;i++){
      const a=(i+j/2)*tau/9,r=[.306,.409,.433,.438,.42,.337][j]
      s.egg(i%2?gold:'#f3b33d',[r*Math.sin(a),-.56+j*.17,r*Math.cos(a)],[.145,.146,.08],[0,a,.8],10)
    }
    for(let i=0;i<11;i++){
      const a=i*2.57
      s.egg(i%2?leaf:'#81aa38',[.16*Math.sin(a),.603,.16*Math.cos(a)],[.11,.423,.072],[.22+(i%3)*.33,a,0])
    }
  }
}
function sushi(s:Sculpt,v:number){
  plate(s,['#091d37','#b82729','#1e5372','#1f2143','#14634b'][v])
  if(v===4){
    for(let k=0;k<3;k++)s.group([k===2?0:(k-.5)*.66,.28,k===2?-.38:.177],[0,k*.6,0],1,()=>{
      s.cyl('#172829',[0,0,0],.32,.52)
      s.cyl(white,[0,.26,0],.302,.032)
      s.block('#589835',[0,.282,0],[.235,.019,.235],.005)
      s.block('#b1db65',[-.026,.292,.027],[.155,.012,.112],.003)
    })
    return
  }
  s.group([0,.2,0],[0,-.25,0],1,()=>{
    s.block(white,[0,0,0],[1.05,.366,.554],.168)
    for(let j=0;j<3;j++)for(let i=0;i<11;i++)for(const d of [-1,1])
      s.egg((i+j)%3?white:'#f8e4c6',[(i-5)*.085,.105*(j-1),d*(.257-Math.abs(i-5)**4*.000087-j%2*-.02)],[.066,.044,.037],[0,0,Math.sin(i*13+j)*.8],10)
    const c=['#ff9487','#c92b3a','#ffbb29','#ff9272'][v]
    s.block(c,[0,.217,0],[1.316,v===2?.267:.197,.649],.09)
    if(v===2)s.block('#182729',[0,.089,0],[.227,.575,.676],.053)
    else {
      for(let k=0;k<6;k++){
        const x=-.52+k*.183
        s.line(v===1?'#eb5055':'#fff1d7',[[x,.22,-.317],[x,.316,-.231],[x+.132,.317,.026],[x+.09,.316,.232],[x+.05,.221,.317]],v===3?.031:.014)
      }
      if(v===3)for(const a of [-1,1])s.egg('#f24b2f',[.703,.252,a*.12],[.214,.047,.11],[0,a*-.5,0])
    }
  })
}
function bread(s:Sculpt,v:number){
  if(v<2){
    const outline:[number,number][]=[[-.49,-.53],[.49,-.53],[.49,.19],[.568,.38],[.513,.52],[.31,.603],[0,.639],[-.31,.603],[-.513,.52],[-.568,.38],[-.49,.19]]
    s.flat('#bd651f',[0,0,0],outline,.256,.08)
    for(const d of [-1,1]){
      s.flat(v? '#eda744':cream,[0,0,d*.185],outline,.013,.029)
      if(v)s.block('#ffe964',[.053,.086,d*.245],[.31,.27,.072],.035,[0,0,.31])
    }
  }else if(v===2){
    s.egg('#d9933f',[0,0,0],[.747,.511,.748])
    for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
      const d=Math.hypot(i,j)
      if(d<2.5)s.egg('#ffd774',[i*.272,.502-.046*d*d,j*.272],[.186,.097,.186],[j*.255,.15,-i*.255],15)
    }
  }else if(v===3){
    s.group([0,0,0],[.07,.95,0],1,()=>{
      for(let i=0;i<5;i++)s.ring(i%2?'#db852f':'#efa649',[0,0,.491-i*.286],.346-i*.061,.168,true)
      s.egg('#5b2b1d',[0,0,.46],[.236,.23,.17])
    })
  }else{
    for(let i=-2;i<=2;i++)s.egg(i%2?'#eb8c32':'#f3a144',[i*.274,0,0],[.307,.37-i*i*.025,.564],[0,-i*.144,-i*.09])
    s.egg('#ffdc82',[0,-.163,.1],[.75,.142,.493])
  }
}
export function treat(s:Sculpt,id:string,v:number){
  switch(id){
    case 'soda':return drink(s,v)
    case 'cone':return soft(s,v)
    case 'fruit':return fruit(s,v)
    case 'bread':return bread(s,v)
    case 'sushi':return sushi(s,v)
    case 'cafe':
      if(v<3)return drink(s,[0,1,6][v],true)
      if(v===5)return fruit(s,1)
      if(v===4){
        s.block('#e02447',[0,0,0],[1.13,1.28,.4],.09)
        s.block(cream,[0,0,.051],[1.04,1.16,.38],.06)
        s.label([0,.055,.244],.957,.4,'純喫茶',cream,'#bc2a40')
        s.label([0,-.25,.244],.769,.17,'COFFEE',cream,'#bc2a40')
        for(const i of [-1,1])s.block('#3e3142',[i*.37,-.774,0],[.08,.47,.39])
        return
      }
      s.block('#fffbef',[.235,-.153,.079],[1.608,.028,1.422],.012,[0,.388,0])
      s.block('#e5d9d3',[.241,-.17,.087],[1.612,.015,1.422],.005,[0,.399,0])
      plate(s,s.silver)
      s.cyl('#ffbd3e',[0,.324,0],.617,.626,.49)
      s.cyl('#863015',[0,.626,0],.51,.087,.5)
      for(let i=0;i<12;i++)s.ball(cream,[.14*Math.sin(i*.79),.71+i*.016,.14*Math.cos(i*.79)],.13)
      cherry(s,.097,1,.106,.183)
      return
    case 'matcha':
      if(v===0){
        s.lathe(s.glass,[[0,-.95],[.316,-.95],[.327,-.914],[.064,-.864],[.066,-.657],[.317,-.564],[.426,.468],[.41,.486]])
        for(let i=0;i<4;i++)s.cyl([matcha,white,'#a46431',matcha][i],[0,-.414+i*.25,0],.293+i*.029,.25,.322+i*.029)
        for(let i=0;i<6;i++)s.ball(i%2?white:'#8ea437',[Math.sin(i*1.047)*.268,.541,Math.cos(i*1.047)*.268],.147)
        s.ball(matcha,[0,.726,0],.275)
        return
      }
      if(v===1){
        plate(s,white)
        s.disk(matcha,[0,.478,0],.485,.72)
        for(const d of [-1,1]){
          const swirl:XYZ[]=[]
          for(let i=0;i<=49;i++)swirl.push([i*.007*Math.sin(i*.24),.476+i*.007*Math.cos(i*.24),d*.362])
          s.line(cream,swirl,.062,52)
        }
        return
      }
      s.lathe('#3f4c45',[[0,-.45],[.405,-.45],[.429,-.36],[.612,-.265],[.698,.231],[.66,.264],[.61,.121],[0,.121]])
      s.ring(s.brass,[0,.256,0],.664,.013)
      s.cyl(matcha,[0,.152,0],.628,.101)
      if(v===4){
        for(const i of [-1,1])s.block('#ce925b',[.94,.05,i*.195],[.353,.31,.316])
      }else{
        s.ball(v===2?matcha:'#464548',[-.166,.365,-.135],.321)
        for(let i=0;i<9;i++)s.ball(i<3?cream:i<5?'#6c3239':i<7?gold:white,[.46*Math.sin(i*.692),.319,.46*Math.cos(i*.692)],.141)
      }
      return
  }
}
