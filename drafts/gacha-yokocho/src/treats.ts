// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { Color, Float32BufferAttribute } from 'three'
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
  const colors=['#14a35a','#0c9bda','#ed8461','#ca295e','#39339b','#e4b42a','#e42941']
  const tint=['#96ed57','#76eeff','#ffc846','#fe8759','#c26adb','#ffe482','#ff887c']
  if(wide){
    s.cyl('#ad2d40',[0,-.703,0],.513,.042)
    s.ring(cream,[0,-.679,0],.481,.009)
    s.egg(s.silver,[-.211,.292,-.1],[.071,.125,.022],[0,.6,.384])
    s.line(s.silver,[[-.219,.339,-.1],[-.301,.502,-.094],[-.485,.839,-.093]],.017)
  }
  s.group([0,0,0],[0,0,0],wide?[1,.78,1]:1,()=>{
    s.lathe(s.glass,[[.001,-.87],[.3,-.87],[.33,-.85],[.31,-.82],[.09,-.8],[.075,-.75],[.075,-.57],[.13,-.51],[.27,-.46],[.33,-.25],[.374,.58],[.359,.59],[.344,.56],[.29,-.26],[.001,-.44]])
    const crystal=coat('#bce9ee',.093,.273,.63)
    s.lathe(crystal,[[.055,-.84],[.064,-.793],[.061,-.559],[.113,-.513],[.214,-.482]])
    s.cyl(coat('#cbf8fa',.12,.308,.51),[0,-.851,0],.317,.038,.29)
    s.ring('#c5e6eb',[0,-.85,0],.313,.012)
    s.ring('#c4edee',[0,.571,0],.36,.014)
    const syrup=coat('#ffffff',.17,.02)
    syrup.vertexColors=true
    const m=s.lathe(syrup,[[0,-.46],[.16,-.45],[.264,-.37],[.306,-.16],[.328,.2],[.338,.49],[0,.49]])
    const attr=m.geometry.getAttribute('position'),paint=[]
    for(let i=0;i<attr.count;i++){
      const c=new Color(colors[v]).lerp(new Color(tint[v]),(attr.getY(i)+.45)**2)
      paint.push(c.r,c.g,c.b)
    }
    m.geometry.setAttribute('color',new Float32BufferAttribute(paint,3))
    const fizz=coat('#fdffe8',.09,0,.6)
    for(let i=0;i<33;i++){
      const y=-.27+((i*13)%33)*.023,r=.305+y*.09
      s.ball(fizz,[r*Math.cos(i*5),y,r*Math.sin(i*5)],.008+(i%6)*.0026,9)
    }
    const ice=coat('#e6fafa',.18,0,.47)
    for(let i=0;i<6;i++)s.block(ice,[.209*Math.cos(i*1.04),.495,.21*Math.sin(i*1.04)],[.166,.125,.17],.022,[i,i*.6,i*.2])
    s.line(red,[[.12,.46,-.18],[.3,1.02,-.19],[.49,1.1,-.19]],.023)
    s.ball(cream,[-.065,.65,.005],.252)
    for(let i=0;i<13;i++)s.ball(cream,[-.065+.205*Math.sin(i*.483),.583,.205*Math.cos(i*.483)],.058,13)
    cherry(s,.12,.855,.112,.11)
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
