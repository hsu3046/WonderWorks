// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { Sculpt, white, black, red, gold, coat, pi, tau, type XYZ, type Paint } from './sculpt'
import { animal } from './animals'
import { treat } from './treats'
import { catalog } from './catalog'

const ink='#1a2643',blue='#177fe3'
function machine(s:Sculpt,v:number,old=false){
  const enamel=old?[white,'#feffff','#f8f5ee','#ebdaa8','#ffbf11'][v]:['#fcfdfa','#ea6795','#64b3f0','#6bd3b8','#a58ada'][v]
  const trim=old?[red,blue,'#08a566',red,blue][v]:ink
  s.block(enamel,[0,-.397,0],[.96,1.01,.837],.081)
  s.block(enamel,[0,.483,-.326],[.955,.821,.171],.048)
  s.block('#293034',[-.234,-.626,.416],[.302,.321,.039],.035)
  s.block(enamel,[0,-.886,0],[1.021,.085,.95],.035)
  s.block(enamel,[0,.871,0],[.99,.112,.887],.039)
  for(let i=0;i<(old?6:18);i++){
    const a=i%3-1,b=Math.floor((i%9)/3),back=i>=9
    const p:XYZ=[.265*a+.023*Math.sin(i*1.4),.252+b*.22+(back?.02:0),back?-.095:.167]
    const radius=old?.128:.113
    const ball=()=>{
      s.ball([red,gold,blue,'#85ce64','#ee74a7','#f48a23'][i%6],p,radius,18)
      s.egg('#ffffff',p,[radius*1.025,.011,radius*1.025],undefined,14)
      s.egg(s.glass,[p[0],p[1]+.022,p[2]],[radius*.965,radius*.889,radius*.966])
    }
    if(old)s.part('ball'+i,p,ball);else ball()
  }
  s.block(s.glass,[0,.453,.077],[.947,.721,.719],.095)
  s.disk(trim,[-.035,-.233,.418],.202,.048)
  s.part('dial',[-.035,-.233,.466],()=>{
    s.disk(white,[-.035,-.233,.466],.159,.073)
    s.block(enamel,[-.035,-.233,.511],[.305,.076,.087],.027)
    s.ball(trim,[.104,-.233,.536],.014,12)
  })
  s.label([.244,-.53,.428],.264,.086,'CAPSULE',trim,white)
  s.block(trim,[-.234,-.787,.453],[.348,.044,.147],.012)
  s.label([0,.738,.442],.702,.107,old?['おもちゃ','おまけ','おたのしみ','宝さがし','ラッキー'][v]:'MINI  CAPSULE',trim,white)
  s.disk(s.silver,[.314,-.331,.425],.042,.028)
  s.disk(s.silver,[.29,-.052,.419],.096,.042)
  s.block(black,[.29,-.052,.448],[.018,.134,.008],.002)
  if(!s.small)s.label([-.295,-.051,.425],.243,.112,old?'200':'300',trim,white)
  if(!old)s.ring(s.silver,[0,1,0],.111,.026,true)
  else s.block(trim,[0,.098,0],[.991,.076,.903],.035)
}
function camera(s:Sculpt,v:number){
  const retro=v<=1,body=retro?s.silver:coat('#232731',.54)
  s.block(body,[0,0,0],[1.55,.817,.492],.081)
  s.block('#23232b',[0,-.074,0],[1.557,.531,.511],.071)
  if(retro){
    for(let i=0;i<3;i++){
      s.block('#32313a',[.212+i*.212,.282,.249],[.174,.132,.038],.024)
      s.block('#76909b',[.213+i*.21,.289,.267],[.124,.071,.02],.012)
    }
  }else{
    s.block(body,[0,.414,0],[.655,.271,.455],.078)
    s.block(body,[-.674,0,.21],[.325,.839,.533],.141)
    s.block('#202332',[0,.066,-.274],[.953,.559,.05],.027)
    s.block('#3f535f',[0,.067,-.303],[.849,.48,.012],.005)
    s.disk('#ad2740',[-.672,.277,.442],.036,.047)
  }
  for(const i of [-1,1]){
    s.cyl(body,[i*.553,.453,0],.146,.122)
    s.cyl('#343434',[i*.553,.51,0],.106,.021)
    s.cyl(s.silver,[i*.553,.53,0],.073,.021)
  }
  const lens=v===4?1.571:v===3?.814:.469, r=[.301,.389,.334,.395,.364][v]
  s.disk(s.silver,[0,0,.281],r+.034,.11)
  s.disk(v===4?white:retro?s.silver:'#2e2d34',[0,0,.305+lens/2],r,lens)
  for(let i=0;i<5;i++){
    s.disk(v>=3&&i===4?red:i%2?body:'#14131c',[0,0,.372+.205*lens*i],r+.012,lens*(i===4?.024:.097))
  }
  for(let i=0;i<40;i++){
    const a=i*tau/40
    s.block('#33363a',[Math.sin(a)*(r+.014),Math.cos(a)*(r+.014),.364+lens*.399],[.021,.017,.17*lens],.005,[0,0,-a])
  }
  const l=.32+lens
  s.disk('#0e1920',[0,0,l],r+.016,.093)
  s.ring('#6b6361',[0,0,l+.047],r*.866,.008,true)
  s.disk('#08101a',[0,0,l+.043],r*.712,.019)
  s.ring('#32516a',[0,0,l+.054],r*.582,.013,true)
  s.egg(coat('#164c5f',.09,.55),[0,0,l+.056],[r*.494,r*.494,.022])
  s.egg('#81c6d3',[-.054,.062,l+.075],[.037,.016,.007],[0,0,.659])
}
function retro(s:Sculpt,v:number){
  if(v===2){
    s.block('#212029',[0,-.241,0],[1.26,.508,1.07],.164)
    s.block('#24232d',[0,-.043,-.243],[1.163,.554,.49],.109)
    s.group([0,.022,.195],[.37,0,0],1,()=>{
      s.cyl(s.silver,[0,0,0],.399,.038)
      s.cyl(black,[0,.021,0],.163,.059)
      s.cyl(white,[0,.054,0],.137,.02)
      for(let i=0;i<10;i++)s.cyl('#343440',[.295*Math.sin(i*.551),.037,.295*Math.cos(i*.551)],.061,.025)
    })
    s.block(black,[0,.342,-.242],[1.588,.207,.314],.099)
    for(const a of [-1,1]){
      s.cyl(black,[a*.668,.21,-.243],.23,.297,.167)
      s.ring('#35323e',[a*.664,.118,-.243],.216,.027)
    }
    return
  }
  if(v===1){
    s.cyl(white,[0,0,0],.705,.826,.732)
    s.ring(s.silver,[0,-.416,0],.653,.039)
    s.cyl('#36353d',[0,.406,0],.659,.06)
    s.ring(s.silver,[0,.433,0],.634,.019)
    s.cyl('#f5f0dc',[0,.437,0],.588,.019)
    for(let i=0;i<144;i++){
      const r=.54*Math.sqrt(i/144),a=i*2.399963
      s.egg(i%4?'#fffcee':'#f6edd7',[Math.cos(a)*r,.44+.015*Math.sin(i*5),Math.sin(a)*r],[.062,.029,.034],[0,a*1.61,0],9)
    }
    s.block('#73a18e',[0,.43,-.685],[.327,.149,.127])
    s.part('lid',[0,.463,-.67],()=>{
      s.cyl('#b5dfcd',[0,.509,0],.751,.117)
      s.block('#77c5a8',[0,.627,0],[.682,.134,.153])
      s.cyl(s.silver,[0,.451,0],.594,.013)
      s.ring('#555a5e',[0,.449,0],.507,.014)
      s.cyl(white,[0,.44,0],.061,.032)
    })
    s.block('#bdcbc3',[0,-.066,.69],[.356,.361,.12],.063)
    s.block('#e96738',[0,-.101,.759],[.188,.116,.106])
    for(const a of [-1,1])s.block('#64a787',[a*.739,.197,0],[.253,.131,.287])
    return
  }
  const radio=v===4
  s.block(radio?'#4b5362':v===0?'#a95b2e':'#d74432',[0,0,0],[1.69,.994,.774],.111)
  if(v===3){
    for(const a of [-1,1]){
      s.block(s.silver,[0,.494,a*.157],[1.26,.04,.182],.018)
      s.block(black,[0,.52,a*.157],[1.207,.024,.139],.008)
      s.block('#bb6232',[0,.621,a*.157],[.988,.483,.106],.053)
      s.block('#ffcd72',[0,.618,a*.157],[.891,.403,.109])
    }
    s.block(black,[.855,.053,0],[.169,.087,.204])
    s.disk(s.silver,[.587,-.214,.395],.157,.081)
    return
  }
  s.block(radio?s.silver:'#e8c396',[0,0,.39],[1.58,.891,.046])
  if(radio){
    for(const a of [-1,1]){
      s.disk(black,[a*.517,-.072,.438],.247,.055)
      for(let i=1;i<=6;i++)s.ring('#61646c',[a*.517,-.072,.471],i*.037,.009,true)
      s.block(black,[a*.673,.646,0],[.08,.36,.109])
    }
    s.block(black,[0,.806,0],[1.437,.09,.124])
    s.block('#28262e',[0,-.109,.433],[.512,.423,.1])
    s.block('#495159',[0,-.114,.489],[.392,.209,.017])
    s.block('#2e3441',[0,.293,.431],[1.452,.135,.052])
    s.block(red,[.21,.294,.463],[.031,.117,.017])
    for(let j=0;j<6;j++)s.block(j?black:red,[-.35+j*.14,.532,.188],[.12,.127,.153],.018)
  }else{
    s.block(black,[-.138,0,.413],[1.176,.813,.171],.08)
    s.block(coat('#537281',.166,.138),[-.138,0,.442],[1.056,.715,.191],.092)
    for(const i of [0,1]){
      s.disk(black,[.599,.273-i*.269,.461],.107,.127)
      s.disk(s.silver,[.599,.273-i*.269,.518],.079,.03)
      s.line(s.silver,[[0,.47,0],[(i-.5)*1.28,1.086,0]],.017)
    }
    for(let i=0;i<6;i++)s.block(black,[.599,-.171-i*.034,.416],[.239,.013,.026],.004)
    for(const i of [-1,1])s.block(black,[i*.54,-.548,0],[.127,.196,.492])
  }
}
function guitar(s:Sculpt,v:number){
  const paint=['#1a1724','#bf6228','#f7ad23',white,'#6a2d1c'][v],n=v>2?4:6
  for(const d of [-1,1]){
    s.line('#2b3037',[[0,-.47,-.188],[d*.291,-.923,-.187],[d*.311,-1.151,-.201],[d*.307,-1.152,.227],[d*.296,-1.064,.216]],.031)
    s.ball('#101216',[d*.296,-1.064,.216],.041)
  }
  s.line('#23242b',[[0,-1.157,-.425],[0,-.705,-.195],[0,.623,-.095]],.032)
  s.block('#363537',[.141,.623,-.023],[.467,.072,.074])
  const outline:[number,number][]=[[-.302,-.495],[-.425,-.388],[-.464,-.205],[-.39,-.062],[-.275,.063],[-.275,.151],[-.392,.329],[-.414,.487],[-.352,.572],[-.29,.487],[-.268,.337],[-.203,.28],[-.04,.289],[.155,.185],[.222,.177],[.293,.341],[.352,.38],[.389,.295],[.352,.17],[.29,.049],[.304,-.008],[.423,-.176],[.453,-.304],[.385,-.444],[.213,-.516],[-.141,-.532]]
  s.group([0,-.59,0],[0,0,-.137],1,()=>{
    s.flat(paint,[0,0,0],outline,.127,.041)
    const guard:Paint=v===3||v===2? '#342234':white
    s.flat(guard,[.039,.029,.116],[[-.213,-.283],[-.208,.127],[-.328,.316],[-.193,.221],[.062,.19],[.214,.047],[.315,.15],[.233,-.047],[.277,-.286],[.178,-.355],[-.058,-.163]],.01,.009)
    s.block('#d99447',[0,.894,.14],[.16,1.466,.095],.019)
    s.block('#643625',[0,.899,.189],[.14,1.461,.019],.007)
    for(let i=0;i<18;i++)s.block(s.silver,[0,.222+.077*i,.207],[.146,.009,.011],.004)
    for(let i=0;i<3;i++)s.block(v===3?black:white,[0,.091-i*.113,.154],[.268,.061,.039],.017)
    s.block(s.silver,[0,-.24,.157],[.221,.078,.073])
    s.flat('#e5a45d',[0,1.581,.14],[[-.068,0],[-.084,.472],[-.011,.492],[.068,.47],[.12,.354],[.092,.216],[.068,.029]],.045,.022)
    for(let i=0;i<n;i++){
      s.cyl(s.silver,[-.102,1.62+i*.398/n,.139],.022,.103,.021,[0,0,pi/2])
      s.line(s.silver,[[-.05+i*.102/(n-1),-.281,.206],[-.044+i*.092/(n-1),1.582,.216],[-.041,1.612+i*.398/n,.194]],.0036,3)
    }
    for(let i=0;i<3;i++)s.disk(s.silver,[.213,-.1-.087*i,.167],.033,.06)
  })
}
function buttons(s:Sculpt,v:number,quiz:boolean){
  const c=[red,blue,'#279b68',gold,white][v]
  if(quiz){
    s.block('#272533',[0,-.17,0],[1.269,.421,1.15],.077)
    if(v!==4){
      s.cyl(s.silver,[0,.086,0],.483,.114)
      s.cyl(black,[0,.14,0],.425,.109)
      s.part('key',[0,.207,0],()=>{
        s.egg(c,[0,.207,0],[.394,.253,.394])
        s.ring(c,[0,.211,0],.377,.027)
      })
      s.block(s.silver,[.411,.355,-.356],[.071,.76,.066])
      s.part('led',[.411,.778,-.356],()=>s.ball('#fa2121',[.411,.778,-.356],.141))
    }else for(const d of [-1,1]){
      s.part(d===1?'key':'wrong',[d*.307,.082,.081],()=>{
        s.cyl(d===1?red:blue,[d*.307,.082,.081],.234,.135)
        if(d===1)s.ring(white,[.307,.151,.081],.119,.019)
        else for(const a of [-1,1])s.block(white,[-.307,.159,.081],[.031,.016,.264],.006,[0,a*.74,0])
      })
    }
    s.label([0,-.147,.582],.863,.156,'QUICK  BUZZER','#272533',white)
  }else{
    s.block('#dfded5',[0,0,0],[1.519,.906,.396],.095)
    s.disk('#4f4e54',[0,0,-.186],.326,.086)
    if(v===4){s.part('led',[0,0,.206],()=>s.label([0,0,.206],1.29,.604,'販売中','#19272c','#49fb82'));return}
    s.label([0,.225,.207],1.321,.278,v<2?'つめた～い':'あたたかい',v<2?blue:red,white)
    s.block('#26252c',[0,-.124,.236],[1.29,.397,.14],.067)
    s.part('key',[-.354,-.129,.334],()=>s.block(s.silver,[-.354,-.129,.334],[.476,.255,.159],.079))
    const led=v%2?'売切れ':s.small?'販売中':v<2?'￥150':'￥120'
    s.part('led',[.223,-.124,.315],()=>s.label([.223,-.124,.315],.679,.243,led,'#161922',v%2?'#ff6458':'#c5f779'))
  }
}
function mushroom(s:Sculpt,v:number){
  const c=[blue,red,'#f57aa8','#edc31c','#18bd86','#914fd9'][v]
  s.lathe(white,[[0,-.715],[.171,-.715],[.238,-.68],[.233,-.473],[.143,-.128],[.169,.247],[0,.247]])
  s.lathe(coat(c,.106,.27),[[.03,.102],[.622,.102],[.666,.157],[.589,.341],[.394,.586],[.208,.71],[.063,.753],[0,.76]])
  for(let j=0;j<16;j++){
    const a=j*2.4,t=j%2,r=t?.551:.329
    s.egg(white,[r*Math.sin(a),t?.379:.638,r*Math.cos(a)],[.063,.018,.061],[t?.84:.468,a,0])
  }
  for(let i=0;i<34;i++){
    const a=i*tau/34
    s.line('#efe5cc',[[.151*Math.sin(a),.09,.151*Math.cos(a)],[.62*Math.sin(a),.111,.62*Math.cos(a)]],.014,2)
  }
}
export function miniature(index:number,v:number,small=false){
  const s=new Sculpt(small),{id,group}=catalog[index]
  if(group==='간식')treat(s,id,v)
  else if(group==='동물')animal(s,id,v)
  else switch(id){
    case 'station': case 'vintage':machine(s,v,id==='vintage');break
    case 'camera': camera(s,v);break
    case 'retro': retro(s,v);break
    case 'guitar':guitar(s,v);break
    case 'button': case 'quiz':buttons(s,v,id==='quiz');break
    case 'mushroom':mushroom(s,v);break
    default:throw Error('No sculpt for '+id)
  }
  return s.finish()
}
export function pose(id:string,v:number):[number,number]{
  if(id==='fish'||id==='deep'&&v>=3)return [.221,.46]
  if(id==='sushi'||id==='matcha'||id==='bread'&&v>=2||id==='bug'||id==='fruit'||id==='quiz'||id==='retro'&&v===2)return [.51,-.346]
  if(id==='guitar')return [.08,-.19]
  if(id==='retro'&&v===1)return [.376,-.31]
  if(id==='camera')return [.255,-.644]
  return [.171,-.305]
}
