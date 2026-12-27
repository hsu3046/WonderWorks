// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Original animal studies in glossy and frosted resin.
import { Sculpt, coat, white, black, red, pi, tau, type XYZ } from './sculpt'
import {kitten} from './kitten'
const rose='#ee9191'
function eye(s:Sculpt,x:number,y:number,z:number,r=.062){
  s.ball('#151426',[x,y,z],r)
  s.ball('#fffefa',[x-r*.258,y+r*.387,z+r*.819],r*.174,10)
}
function pet(s:Sculpt,v:number,dog:boolean){
  if(!dog&&kitten(s,v))return
  const m=dog?['#d89c57','#302b2c','#ca692c','#8a4728','#f8d6ae']:['#726055','#e2cfb7','#ed9a47','#f8f2e9','#eddec3']
  const fur=coat(m[v],.55),bib=coat(dog&&v===3?'#b46f3e':white,.52)
  const stripe=dog?(v===1?'#d57d3b':'#9a501e'):['#392d2c','#604337','#a8421c','#efbfb7','#82605c'][v]
  const puppy=dog&&(v===0||v===3),baby=!dog&&v<2
  const k=baby?.82:1
  s.group([0,0,0],[0,0,0],[k,k,k],()=>{
    s.egg(fur,[0,-.285,0],[.433,.527,.351])
    s.egg(bib,[0,-.285,.156],[.332,.439,.254])
    for(const a of [-1,1]){
      s.egg(fur,[a*.323,-.553,.094],[.201,.214,.246])
      s.egg(bib,[a*.313,-.673,.294],[.166,.119,.215])
      s.egg(fur,[a*.164,-.397,.321],[.139,.32,.124],[.13,0,a*.09])
      s.egg(bib,[a*.151,-.685,.362],[.146,.104,.154])
      for(let j=-1;j<=1;j++)s.egg(bib,[a*.15+j*.064,-.69,.463],[.052,.066,.059])
    }
    const path:XYZ[]=dog?[[.313,-.537,-.119],[.579,-.444,-.246],[.657,-.105,-.295],[.543,-.111,-.305],[.45,-.219,-.281]]:
      [[.213,-.592,-.154],[.536,-.687,-.084],[.682,-.651,.226],[.592,-.676,.543],[.358,-.686,.629]]
    s.line(fur,path,.095)
    s.ball(bib,path.at(-1)!, .099)
  })
  if(dog){
    s.group([-.459,-.772,.56],[0,.12,0],1,()=>{
      const bowl=coat(['#c53f40','#95cdc6','#287eb0','#f4b52f','#d77276'][v])
      s.lathe(bowl,[[0,0],[.246,0],[.234,.08],[.218,.122],[.194,.123],[.174,.054],[0,.029]])
      s.ring(white,[0,.121,0],.209,.017)
      for(let j=0;j<18;j++){
        const r=Math.sqrt(j/18)*.157,a=j*2.4
        s.egg(j%3?'#713d26':'#9b572c',[r*Math.sin(a),.136-r*.29,r*Math.cos(a)],[.045,.037,.04],[j,a,j*.23],9)
      }
    })
  }else{
    s.group([0,-.834*k,0],[0,0,0],k,()=>{
      const cardboard=coat('#cb9b63',.74)
      s.block(cardboard,[0,0,.096],[1.534,.065,1.254],.017)
      for(const side of [-1,1]){
        s.block(cardboard,[.739*side,.214,.107],[.054,.445,1.213],.006)
        s.block('#deb475',[.825*side,.405,.107],[.23,.039,1.187],.007,[0,0,-side*.28])
      }
      s.block(cardboard,[0,.314,-.497],[1.5,.633,.051],.009)
      s.block(cardboard,[0,.13,.727],[1.498,.284,.055],.006)
      s.label([.495,.143,.758],.334,.141,'↑  ↑ ︎','#b78553','#443125')
      s.label([-.405,.143,.758],.499,.155,'ね こ 便','#e4c18c','#7b402c')
      s.block('#a57e53',[0,.133,.755],[.15,.268,.008],.002)
    })
  }
  s.group([0,.292-(1-k)*.166,0],[.022,.1,[-.098,.146,.022,-.134,.072][v]],1,()=>{
    s.egg(fur,[0,.023,0],[.573,.483,.476],undefined,36)
    if(!dog&&(v===1||v===4))s.egg(stripe,[0,.006,.318],[.413,.293,.158])
    if(!dog&&v===0)s.egg(bib,[0,-.057,.392],[.172,.341,.096])
    for(const a of [-1,1]){
      if(puppy){
        s.egg(fur,[a*.521,.019,.03],[.182,.377,.276],[.228,0,a*.201])
        if(v===3)for(let i=0;i<8;i++)s.ball(fur,[a*(.506+.081*Math.sin(i*4)),.235-i*.07,.186],.146)
      }else{
        const e=!dog&&(v===1||v===4)?stripe:fur
        s.group([a*.359,.352,.002],[0,-a*.17,-a*.322],1,()=>{
          s.flat(e,[0,0,-.021],[[-.189,-.108],[.19,-.108],[.05,.291],[0,.33],[-.047,.286]],.116,.065)
          s.flat(dog?stripe:rose,[0,.041,.103],[[-.129,-.06],[.127,-.06],[0,.19]],.012,.012)
        })
      }
      if(dog&&v===1)s.egg(stripe,[a*.225,.178,.404],[.098,.046,.048],[0,a*.37,a*.1])
      if(!dog&&(v===0||v===2)){
        for(let i=0;i<2;i++)s.egg(stripe,[a*.477,-.083+i*.096,.244],[.126,.028,.045],[0,a*.73,-a*.076])
      }
      if(!dog&&v===4)s.egg('#83b5bf',[a*.211,.039,.423],[.092,.096,.056])
      eye(s,a*.21,.039,.434,dog?.066:.073)
      s.egg(bib,[a*.106,-.119,.404],[dog?.181:.138,.125,dog?.154:.084],[0,a*.15,0])
      if(!dog)for(let j=-1;j<=1;j++)s.line('#5e4a48',[[a*.18,-.118+j*.033,.475],[a*.362,-.116+j*.062,.496],[a*.484,-.132+j*.085,.522]],.005,6)
    }
    if(!dog&&(v===0||v===2))for(let j=-1;j<=1;j++)s.egg(stripe,[j*.109,.363,.278],[.039,.159,.038],[-.829,0,0])
    if(dog&&v===3)for(let i=0;i<18;i++)s.ball(fur,[.419*Math.sin(i*1.87),.38+.052*Math.sin(i*4),.188*Math.cos(i*1.87)],.149)
    if(dog&&v===4)for(let i=0;i<18;i++)s.ball(fur,[.492*Math.sin(i*.349),.03+.391*Math.cos(i*.349),.006],.164)
    if(dog&&v!==1)s.egg('#ec686b',[0,-.241,.502],[.075,.088,.034])
    s.egg(dog?black:'#bf625a',[0,-.048,dog?.557:.493],[dog?.091:.05,dog?.067:.033,.033])
    s.line('#53302a',[[0,-.081,dog?.56:.499],[0,-.135,dog?.562:.497],[0,-.152,dog?.545:.49]],.009)
  })
}
function bird(s:Sculpt,v:number){
  const body=[black,'#fcf5ee','#64ad31','#50adce'][v],face=[black,white,'#ffdf21','#ffffff'][v]
  for(const a of [-1,1]){
    for(let j=-1;j<=1;j++)s.egg('#af623e',[a*.188+j*.061,-.595,.18],[.05,.072,.162],[0,-j*.21,0])
    s.egg(body,[a*.15,-.42,-.555],[.161,.116,.433],[.25,a*-.23,0])
  }
  s.egg(body,[0,-.133,0],[.562,.556,.482])
  s.egg(face,[0,.166,.056],[.494,.433,.434])
  for(const d of [-1,1]){
    s.egg(v<2?'#393444':body,[d*.464,-.119,-.086],[.201,.414,.24],[.5,0,d*.17])
    if(v>1){
      s.ball('#29479c',[d*.279,.043,.398],.072)
      for(let j=0;j<3;j++)s.ball('#32313f',[d*(.102+j*.069),-.064+j*.021,.44-j*.014],.023,10)
    }
    eye(s,d*.211,.214,.432)
  }
  s.egg(v<2?'#29202c':'#faa831',[0,.121,.488],v===0?[.135,.115,.224]:[.082,.082,.105],[.2,0,0])
  const velvet=coat(['#a42a3f','#254a98','#c02036','#6d3186'][v],.63)
  s.egg(velvet,[0,-.261,-.408],[.625,.46,.205],[.317,0,0])
  s.egg(velvet,[0,-.106,-.03],[.606,.146,.507])
  s.egg(white,[0,-.069,-.018],[.608,.074,.517])
  s.ball(s.brass,[0,-.098,.492],.066)
  s.group([.57,-.055,.192],[0,0,-.19],1,()=>{
    s.cyl(s.brass,[0,0,0],.036,.947)
    s.ball(s.brass,[0,-.476,0],.05)
    s.ring(s.brass,[0,.53,0],.118,.024,true)
    s.ball(red,[0,.53,0],.078)
    s.ball(s.brass,[0,.694,0],.047)
  })
  s.group([-.059,.501,0],[0,0,.133],1,()=>{
    s.cyl(s.brass,[0,.061,0],.209,.181,.252)
    s.ring(s.brass,[0,0,0],.206,.031)
    for(let i=0;i<6;i++){
      const a=tau*i/6
      s.cyl(s.brass,[.208*Math.sin(a),.186,.208*Math.cos(a)],.111,.186,.011,[0,0,0],6)
      s.ball(s.brass,[.21*Math.sin(a),.292,.21*Math.cos(a)],.042,12)
      s.ball(i%2?red:'#337acd',[.218*Math.sin(a),.082,.218*Math.cos(a)],.033,12)
    }
  })
}
function fish(s:Sculpt,v:number,deep=false){
  if(v===5){
    s.lathe(s.glass,[[0,-.611],[.46,-.611],[.61,-.49],[.745,-.232],[.8,0],[.755,.313],[.57,.57],[.544,.61],[.576,.638]])
    s.ring('#b8e5ea',[0,.633,0],.58,.028)
    s.lathe(coat('#96e1f3',.15,.01,.38),[[0,-.565],[.45,-.565],[.711,-.228],[.772,0],[.743,.243],[0,.243]])
    for(let i=0;i<18;i++)s.ball([white,'#73aed4','#ffa38f'][i%3],[Math.sin(i*4.396)*.345,-.493+Math.sin(i)*.043,Math.cos(i*3.451)*.331],.079,12)
    s.group([0,-.042,0],[0,.15,.19],.45,()=>fish(s,0))
    return
  }
  const c=deep?(v===3?'#6396bf':'#2c487a'):[white,'#f45218','#303145','#fbdfb0','#fca323'][v]
  const f=deep?'#9acbee':['#f8331e','#ff8937','#505065','#ea562a','#ffd048'][v]
  const fin=coat(f,.28,.02,.84)
  const size=v===4?.787:1
  s.egg(c,[-.126,0,0],[.655,.459*size,.376*size])
  for(const d of [-1,1]){
    s.egg(fin,[.668,d*.173,0],[.475,.206,.059],[0,0,d*.536])
    s.egg(fin,[.14,-.177,d*.333*size],[.251,.061,.162],[d*.27,0,-.493])
    s.egg(v===0?red:c,[-.524,.067,d*.237*size],[.158,.168,.115])
    eye(s,-.58,.064,d*.336*size,v===2?.159:.084)
    for(let i=0;i<7;i++){
      const z=d*(.38-.022*(i%4))*size
      if(v===0||v===3||deep)s.egg(v===3&&i%2?black:f,[-.334+i*.111,.156*Math.cos(i*4),z*.924],[.099,.076,.044],[0,.2,.43],14)
    }
  }
  s.egg(fin,[.082,.4*size,0],[.319,.143,.055],[0,0,.318])
  s.egg(v===2?black:rose,[-.758,-.069,0],[.05,.044,.109])
  if(deep&&v===4){
    s.line('#4a81ac',[[-.319,.349,0],[-.434,.829,0],[-.824,.759,0],[-.861,.652,0]],.035)
    s.ball('#fff89f',[-.861,.571,0],.127)
  }
}
function isopod(s:Sculpt,v:number){
  const c=['#252935','#f9f3ec','#73b9fc','#ea89b1','#8956be','#88a3c5'][v]
  for(let i=-5;i<=5;i++){
    const w=1-i*i*.021,z=i*.143
    s.part('shell'+i,[0,0,z],()=>{
      s.egg('#494751',[0,.035,z],[.473*w,.218*w,.153])
      s.egg(c,[0,.068-i*i*.0043,z],[.538*w,.377*w,.154],[i*.082,0,0])
      for(const d of [-1,1]){
        s.line('#675963',[[d*.32*w,-.092,z],[d*.471*w,-.183,z],[d*.49*w,-.285,z-.1]],.023,6)
        if(i===5){
          s.line(c,[[d*.105,0,.746],[d*.229,.152,.933],[d*.342,.159,1.07]],.027)
          eye(s,d*.164,.021,.817,.057)
        }
      }
      if(i===-5&&v!==5)s.ring(s.silver,[0,.168,-.743],.111,.021,true)
    })
  }
}
export function animal(s:Sculpt,id:string,v:number){
  if(id==='cat'||id==='dog')return pet(s,v,id==='dog')
  if(id==='bird')return bird(s,v)
  if(id==='fish')return fish(s,v)
  if(id==='bug'||(id==='deep'&&v===2)){
    isopod(s,id==='bug'?v:5)
    return
  }
  if(v>=3)return fish(s,v,true)
  const c=v===0?'#fb7e59':'#d39cf3'
  s.egg(c,[0,.153,0],[.632,v===0?.531:.496,.604])
  if(v===1)s.ring('#fae0ff',[0,.052,0],.61,.047)
  for(const d of [-1,1]){
    eye(s,d*.306,.083,.53,.069)
    if(v===0)s.egg(c,[d*.428,.526,.008],[.107,.283,.238],[0,0,-d*.722])
  }
  for(let i=0;i<8;i++){
    const a=i*pi/4
    if(!v)s.egg('#ff9266',[.467*Math.sin(a),-.221,.467*Math.cos(a)],[.198,.168,.244],[.043,a,0])
    else s.line(i%2?'#e1ccfe':'#8fd8f6',Array.from({length:7},(_,k):XYZ=>[.385*Math.sin(a)+.087*Math.cos(k+i),-.163-k*.125,.376*Math.cos(a)+.065*Math.sin(k)]),.053)
  }
}
