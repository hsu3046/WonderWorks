// SPDX-License-Identifier: GPL-3.0-only
import { CatmullRomCurve3, DodecahedronGeometry, OctahedronGeometry, IcosahedronGeometry, Vector3 } from 'three'
import { sweep } from './emblems'
import { WOOD } from './spoils'
import { Mason, TAU, bronze, matrix, white, type V3 } from './mason'
import { random } from './maze.ts'

// The vessel turns around the Y axis. A second, dark wall returns down the neck.
function amphora(squat: boolean, coarse=false) {
  const b = new Mason(coarse), terracotta = 0xaa572a, slip = 0x241711
  const outline = (squat ?
    [[.175,0],[.198,.066],[.186,.124],[.358,.25],[.44,.46],[.394,.62],[.192,.77],[.175,.848],[.214,.881],[.209,.92]] :
    [[.15,0],[.19,.047],[.152,.123],[.181,.214],[.307,.443],[.35,.719],[.318,.836],[.165,.981],[.145,1.116],[.188,1.154],[.19,1.207],[.16,1.241]])
  const profile = new CatmullRomCurve3(outline.map(([r,y]) => new Vector3(r,y,0)))
  b.patch(coarse?12:36,coarse?12:32,(u,v)=>{
    const p = profile.getPoint(v)
    const angle = u*TAU, r = p.x*(1+.005*Math.sin(p.y*135))
    return new Vector3(r*Math.sin(angle),p.y,r*Math.cos(angle))
  },white,4,[.496,.998],[.502,0])
  const h = squat ? .92 : 1.241
  b.lathe([0,0,0],[[squat ? .21 : .16,h],[.123,h-.003],[.111,h-.048],[.102,h-.224],[.001,h-.232]],slip,3)
  for (const s of [-1,1]) {
    const path: V3[] = squat ?
      [[.32*s,.677,0],[.443*s,.692,0],[.493*s,.59,0],[.38*s,.508,0]] :
      [[.139*s,1.104,0],[.267*s,1.117,0],[.335*s,1.015,0],[.304*s,.83,0]]
    sweep(b,path,t=>.025+.017*Math.pow(2*t-1,2),squat?terracotta:slip,3)
  }
  return b.build()
}
export function vessels(jars: boolean, variant: number, coarse=false) {
  const b = new Mason(coarse)
  if (!jars) b.add(variant?brokenBowl(0,coarse):amphora(false,coarse),matrix([0,.002,0],[0,variant ? .312 : -.24,0]))
  else {
    b.add(variant===2 ? brokenBowl(1,coarse) : amphora(true,coarse),matrix([-.183,0,.045],[0,.216,0],[.68,.76,.68]))
    b.add(amphora(false,coarse),matrix([.275,.002,.11],[0,.87,0],[.53,.67,.53]))
    if (variant===1) b.add( brokenBowl(2,coarse),matrix([.018,.001,.416],[0,.21,0],[.47,.54,.47]))
  }
  return b.build()
}

// A storage jar as high as the chest, banded with raised rope and closed by boards.
export function pithos(coarse=false) {
  const b=new Mason(coarse), clay=0xb0673e
  const profile=new CatmullRomCurve3([[.19,0],[.225,.03],[.25,.1],[.355,.3],[.425,.56],[.41,.77],[.31,.94],[.245,1.0],[.25,1.03],[.298,1.06],[.3,1.1],[.262,1.115]].map(([r,y])=>new Vector3(r,y)))
  b.patch(coarse?14:44,coarse?10:34,(u,v)=>{
    const p=profile.getPoint(v), a=u*TAU, r=p.x*(1+.006*Math.sin(p.y*88)+.008*Math.sin(a*3+p.y*5))
    return new Vector3(r*Math.sin(a),p.y,r*Math.cos(a))
  },clay,3,[3.4,2.2])
  for(const [y,r] of [[.33,.373],[.57,.431],[.79,.408]]) {
    const n=coarse?14:46
    for(let i=0;i<n;i++) {
      const a=i/n*TAU
      b.oval([Math.sin(a)*r,y,Math.cos(a)*r],[.036,.019,.017],0xc98254,3,[.5*Math.cos(a),a,.5],coarse?4:6)
    }
  }
  for(const s of [-1,1]) sweep(b,[[.3*s,.96,0],[.43*s,.95,0],[.46*s,.84,0],[.4*s,.74,0]],()=>.026,clay,3)
  for(let i=0;i<4;i++) b.block([0,1.118,-.18+i*.12],[2*Math.sqrt(.265**2-(Math.abs(-.18+i*.12)-.03)**2),.024,.112],white,.005,WOOD,undefined,i*2)
  b.block([.02,1.14,0],[.05,.024,.43],0xd2aa80,.005,WOOD)
  return b.build()
}
export function crate(variant:number, coarse=false) {
  const b=new Mason(coarse)
  function box(x:number,y:number,z:number,w:number,h:number,d:number,a:number) {
    const turn=matrix([x,y,z],[0,a,0]), e=new Mason(coarse), t=.024, rows=4
    for(let i=0;i<rows;i++) {
      const v=(i+.5)*h/rows, tall=h/rows-.009
      for(const s of [-1,1]) {
        e.block([0,v,s*(d/2-t)],[w-.03,tall,t],white,.004,WOOD,undefined,i*1.9+s)
        e.block([s*(w/2-t),v,0],[d-.03,tall,t],white,.004,WOOD,[0,Math.PI/2,0],i*2.7+s)
      }
      e.block([0,h-.004,-d/2+(i+.5)*d/rows],[w-.01,t,d/rows-.009],0xefe3d6,.004,WOOD,undefined,i*3.1)
    }
    for(const s of [-1,1]) for(const q of [-1,1]) {
      e.block([s*(w/2-.02),h/2,q*(d/2-.02)],[.05,h+.012,.05],0xd8c4ae,.005,WOOD)
      for(const v of [.08,h-.08]) e.block([s*(w/2-.03),v,q*(d/2+.007)],[.1,.03,.008],0x4a3b2e,0,1)
    }
    e.block([0,h*.5,d/2+.002],[Math.hypot(w,h)*.83,.05,.02],0xd8c4ae,.004,WOOD,[0,0,Math.atan2(h,w)])
    b.add(e.build(),turn)
  }
  box(0,.008,0,.68,.58,.6,.05)
  if(variant) box(.05,.606,-.04,.42,.34,.38,-.34)
  return b.build()
}

export function hanging(coarse=false) {
  const b = new Mason(coarse)
  const rng = random(174), fringe = Float32Array.from({length:129},()=>rng())
  b.patch(coarse?36:128,coarse?5:10,(u,v)=>{
    const t = u*TAU
    const worn = .25*Math.abs(u-.5) + fringe[Math.round(u*128)]**3*.31 + .157*Math.sin(t*4.6)
    const y = .702 + v*2.789 + (1-v)**6*(.57*Math.abs(u-.5)+worn)
    const fold = .038*Math.sin(t*4.62+v*.91)+.027*Math.sin(t*7.44+v)+.018*Math.sin(t*1.87+v*2)
    return new Vector3((u-.5)*1.47+.03*Math.sin(v*3),y,.155+fold*(1.5-.63*v))
  },white,5,[.498,1],[.001,0])
  b.bar([-.882,3.498,.151],[.882,3.498,.151],.039)
  for (const s of [-1,1]) {
    b.oval([s*.874,3.498,.151],[.066,.067,.067],bronze,1)
    b.bar([s*.791,3.498,0],[s*.791,3.498,.159],.033)
  }
  return b.build()
}

export function fragments(variant: number, coarse=false) {
  const b = new Mason(coarse), rng = random(152+variant*942)
  for (let j=0;j<52;j++) {
    const wedge = rng() < .27, s = rng()**4
    const x = (rng()-.5)*3.75, z = -.097 + (.26+1.24*(1-s))*rng()**2
    const r = .011 + .153*s
    const shape = coarse ? new OctahedronGeometry(1) : wedge ? new DodecahedronGeometry(1) : new IcosahedronGeometry(1)
    const y = r*(.23+rng()*.467)
    const shade = wedge ? 0x7b5542 : [0x887d6a,0xc2b296,0x756e5c,0xa69a83][Math.floor(rng()*4)]
    b.add(shape,matrix([x,y*.26,z],[rng()*.28,rng()*6,rng()*.35],[r,y,r*(.48+rng()*.59)]),shade)
  }
  if(variant) for (let i=0;i<3;i++) {
    const r = rng()*.178+.244
    b.block([i*.613-.491,r*.151,rng()*.24],[r*1.49,r*.58,r],0x9b8970,.022,0,[rng()*.26,rng()*.71,rng()*.48],rng())
  }
  return b.build()
}

// Build both surfaces of the broken wall from the same fracture line.
// The exposed earthen edge curls back towards the unglazed interior.
function brokenBowl(variant:number, coarse=false) {
  const rng=random(1607+variant*783)
  const b=new Mason(coarse)
  const profile=new CatmullRomCurve3([[.175,0],[.19,.047],[.172,.107],[.24,.182],
    [.329,.31],[.34,.471],[.311,.61],[.188,.711]].map(([r,y])=>new Vector3(r,y)))
  const notches=Array.from({length:32},(_,i)=>{
    const angle=i/32*TAU
    return .64-.25*Math.cos(angle+.63)+.097*Math.sin(angle*3.8)+.13*(rng()-.5)
  })
  function edge(u:number) {
    const x=u*32, i=x|0, t=x-i
    return Math.min(.986,notches[i%32]*(1-t)+notches[(i+1)%32]*t)
  }
  const clay=0xc66d3a
  function wall(u:number,v:number,depth:number) {
    const p=profile.getPoint(v*edge(u))
    const phi=u*TAU, r=p.x-.026*depth
    return new Vector3(Math.sin(phi)*r,p.y+.005*depth,Math.cos(phi)*r)
  }
  b.patch(coarse?12:32,coarse?5:11,(u,v)=>wall(u,v,0),white,4,[.496,.652],[.502,.018])
  b.patch(coarse?12:32,coarse?3:8,(u,v)=>wall(1-u,v,1),0x643525,3)
  b.patch(coarse?12:32,1,(u,v)=>wall(u,1,v),0xeea369,3)
  b.cylinder([0,.034,0],.171,.16,.066,0x422119,3)
  for(let i=0;i<18;i++) {
    const x=(rng()-.5)*1.152,z=.25+rng()*.493
    const r=.034+rng()**2*.095
    b.add(new IcosahedronGeometry(1),
      matrix([x,.016,z],[rng()*.43,rng()*TAU,rng()*.35],[r,.017+r*.044,r*.683]),i%3===0?0x5a3520:clay,3)
  }
  sweep(b,[[.24,.016,.51],[.342,.037,.457],[.427,.055,.555],[.341,.043,.65]],t=>.021+.011*t,0x83412a,3,10,6)
  return b.build()
}
