// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// After the four monuments the district is an evocation, not a cadastral
// survey. Give blocks their own street direction, eaves, shutters and pots.
import {BufferAttribute,Vector3} from 'three'
import {Plaza,Structure,arch,build,half,random,sides,tint,windowArch} from './kit.ts'

const tones=[0xe6c296,0xc58b70,0xb77558,0xd3986c,0xf1ce8c,0xddc5aa,0xd9a066,0xe0b385,0xc8b698,0xe9caad,0xe9d9bb,0xad6a51,0xe4d3bf,0xe6a568]
const tiles=[0x98513e,0xa05a3b,0xbe714c,0x934d3c,0x884636,0xab6a51,0x9d5f46,0xa16246]
type Random=()=>number
function roof(p:Plaza,w:number,d:number,h:number,rand:Random,near:boolean){
  const key=tint(tiles[Math.floor(rand()*tiles.length)],6)
  const a=.5*w+.39,b=.5*d+.42,c=Math.max(.02,a-b*.8)
  const y=h+Math.min(3.985,b*.455)
  const v=(x:number,z:number)=>p.p(a*x,h,z*b)
  const tip=(sign:number)=>p.p(sign*c,y,0)
  for(const sign of sides){
    p.mesh.quad(key,v(-1,sign),v(1,sign),tip(1),tip(-1))
    p.mesh.triangle(key,v(sign,-1),v(sign,1),tip(sign))
    if(!near)continue
    p.box('timber',0,h-.195,sign*(b-.097),2*a,.204,.19)
    p.box('timber',sign*(a-.071),h-.19,0,.164,.19,2*b)
    for(const edge of sides)p.mesh.beam('sienna',v(sign,edge),tip(sign),.111,6)
  }
  if(near){
    p.mesh.beam('sienna',tip(-1),tip(1),.138,7)
    // A curved gutter, downpipes and narrow roof lights set into the tile.
    const details=random(Math.floor((p.x+272)*4321+(p.z+225)*129))
    for(const side of sides){
      p.mesh.beam('iron',p.p(-a,h-.043,b*side),p.p(a,h-.043,b*side),.09,6)
      const drains=Math.max(1,Math.ceil(w/14))
      for(let pipe=0;pipe<drains;pipe++){
        const x=-(a-.965)+(w-1.2)*pipe/drains
        const pt=p.p(x,h-.72,side*(b-.304))
        p.mesh.beam('bronze',pt,p.p(x,h-.044,side*b),.069,6)
        p.mesh.beam('bronze',pt,p.p(x,.194,side*(b-.304)),.069,6)
      }
      const windows=Math.round(c/4.9)
      for(let j=0;j<windows;j++){
        if(details()<.36)continue
        const x=(j+.5)*2*c/windows-c
        const edge=.27+details()*.27
        const corner=(u:number,v:number)=>p.p(x+u*.602,y-(y-h)*(edge+v/b)+.052,side*(edge*b+v))
        const glass=[corner(-1,0),corner(1,0),corner(1,.94),corner(-1,.94)]
        p.mesh.quad('pane',glass[0],glass[1],glass[2],glass[3])
        for(let k=0;k<4;k++)p.mesh.beam('iron',glass[k],glass[(k+1)%4],.056,5)
        p.mesh.beam('ash',corner(0,0),corner(0,.94),.022,4)
      }
    }
    const vents=Math.floor(rand()*w*.122)+1
    for(let i=0;i<vents;i++){
      const m=p.at((rand()-.5)*c*1.85,(rand()-.5)*b*1.06)
      const high=y+.11+rand()*.88
      m.box('brick',0,h,0,.568,high-h,.605)
      m.box('warm',0,high,0,.744,.172,.77)
      if(rand()>.4){
        m.column('tile',0,0,high+.163,high+.526,.205,.194,7)
        m.column('iron',0,0,high+.51,high+.545,.203,.216,7)
      }else{
        for(const s of sides)m.box('brick',s*.214,high+.172,0,.157,.224,.467)
        m.box('tile',0,high+.395,0,.735,.073,.682)
      }
    }
  }
}
function palazzo(p:Plaza,w:number,d:number,stories:number,rng:Random,arcades=false,tone?:number){
  const height=stories*3.477+.835
  const wall=tint(tone??tones[Math.floor(rng()*tones.length)],13)
  p.box(wall,0,-.14,0,w,height+.141,d)
  p.box('warm',0,height-.54,0,w+.23,.298,d+.228)
  p.box('ash',0,-.1,0,w+.176,.817,d+.167)
  roof(p,w,d,height,rng,true)
  const shutter=tint(rng()>.5?0x425449:0x3c4945,14)
  for(let face=0;face<4;face++){
    const length=face%2?d:w,at=face%2?w:d
    const home=p.at(0,0,face*half).at(0,at/2)
    const n=Math.max(2,Math.round(length/3.355))
    const step=length/n
    home.box('pearl',0,4.133,.03,length,.125,.177)
    for(let i=0;i<n;i++){
      const x=step*(i+.5)-length/2
      const q=home.at(x,0)
      if(arcades&&face%2===0){
        const r=step*.408
        windowArch(q,.025,r*2,3.835,.056,'void',false)
        arch(q,3.86-r,r,r+.213,.186,.233,'warm',10)
        q.box('pearl',-step*.5,.035,.135,step*.16,3.868-r,.318)
      }
      for(let j=arcades&&face%2===0?1:0;j<stories;j++){
        if(rng()<.044)continue
        const h=j*3.477+1.19,wndH=j===0?1.974:1.767
        if(j===0&&(i===1||i===n-2)){
          q.box('timber',0,.011,.026,1.723,3.09,.118)
          q.box('void',0,.026,.114,1.484,2.924,.156)
          q.box('marble',0,3.119,.134,2.126,.197,.437)
          continue
        }
        q.box('warm',0,h-.083,.026,1.384,wndH+.18,.089)
        q.box(rng()>.72?'pane':'void',0,h,.096,1.148,wndH,.104)
        q.box('pearl',0,h-.109,.107,1.446,.132,.38)
        if(rng()>.31){
          const f=rng()<.276
          for(const side of sides)q.box(shutter,side*(f?.294:.876),h,.178,.556,wndH,.091)
        }
      }
    }
    for(const sign of sides)for(let k=0;k<Math.round(height/.86);k++)
      home.box('warm',sign*(length*.5-.143),k*.858,.017,k%2?.367:.646,.776,.157)
  }
}

function battlements(p:Plaza,len:number){
  p.box('brick',0,-.35,0,len,9.16,2.4)
  p.box('limestone',0,8.71,0,len,.337,2.533)
  const steps=Math.floor(len/2.825)
  for(let k=0;k<steps;k++)p.box('brick',len*((k+.5)/steps-.5),9.04,0,1.75,1.01,2.121)
  for(let i=0;i<len;i+=52.31){
    const gate=p.at(i-len/2,0)
    gate.box('brick',0,.02,0,8.3,14.3,7.72)
    gate.box('warm',0,14.27,0,8.71,.327,8.1)
    for(const sign of sides)for(let j=-1;j<=1;j++){
      gate.box('brick',j*3.498,14.581,sign*3.387,1.3,1.54,1.15)
      gate.box('brick',sign*3.531,14.581,j*3.365,1.15,1.54,1.264)
      gate.box('void',j*2.012,9.91,sign*3.87,.382,2.471,.132)
    }
    windowArch(gate.at(0,3.86),.06,3.181,6.468,.05)
  }
}

export function district(){
  const s=new Structure(),p=new Plaza(s),rng=random(1259)
  battlements(p.at(-229,-59,half),229)
  battlements(p.at(-101,-155),257)
  const warm=0xd2a673
  // The long hospital facing the south lawn, the museum court to the east,
  // and a quieter line of painted stucco beyond the north path.
  palazzo(p.at(-117,53.53,Math.PI),117,18,3,rng,true,0xd1bc9a)
  palazzo(p.at(-189.7,55.8,Math.PI),28,21,3,rng,false,0xd2a178)
  palazzo(p.at(-39.4,52.64,Math.PI),35.41,17,3,rng,false,0xdac5b3)
  palazzo(p.at(-6.55,52.68,Math.PI),26,17,4,rng,false,0xc79666)
  palazzo(p.at(31.03,50.79,.081),34,18,3,rng,true,0xdfbd91)
  palazzo(p.at(39,32.15,-.215),30.5,12,3,rng,false,0xdfbb8b)
  palazzo(p.at(53,-16,-half),49.19,15,3,rng,true,0xdab182)
  palazzo(p.at(30.44,-56,-.11),50,13,3,rng,false,0xdcbc91)
  palazzo(p.at(2.982,-92.47,half),56,15,3,rng,false,warm)
  palazzo(p.at(-18.74,-114.22,.027),23.94,15,3,rng,false,warm)
  for(const sign of sides)for(let j=0;j<5;j++)
    palazzo(p.at(10+sign*16.55,71+j*27.27,-sign*half+.063),26.8,16+3*rng(),2+Math.floor(rng()*3),rng)
  for(let i=0;i<3;i++){
    palazzo(p.at(-35.4-i*28.12,81.4,Math.PI),25,16.274,3+i%2,rng)
    palazzo(p.at(49.6+i*24.512,73.612,Math.PI-.105),22.3,15,2+i%2,rng)
  }
  palazzo(p.at(51.7,-111,half),71,18.255,3,rng,true)
  palazzo(p.at(73.23,-16,-half),64,17,3,rng)
  // Back streets are built at lower cost. Rooves are real hip geometry
  // even in the distance, so they continue to parallax from the platform.
  for(let row=-21;row<=21;row++){
    const z=row*24
    for(let x=-597+rng()*35;x<557;){
      const w=12+24*rng(),d=10+11*rng()
      const left=x
      x+=w+1+4*rng()
      if(z>=-173&&z<70&&x>-255&&left<81)continue
      if(z>=70&&z<217&&x>-14&&left<36)continue
      const kind=tint(tones[Math.floor(tones.length*rng())],12)
      // Partial streets open into gardens. Long blocks turn slightly and
      // step in height instead of repeating the same facade on a lattice.
      if(rng()<(Math.abs(z)>391?.21:.062))continue
      const az=.076*Math.sin(row*1.45)+.14*Math.cos(x*.024)
      const m=p.at(left+w/2,z+(rng()-.5)*3.41+Math.sin(x*.019)*3.37,az+(rng()-.5)*.165)
      const h=3.377*(2+Math.floor(rng()*3))+.422+rng()*.96
      m.box(kind,0,-.39,0,w,h+.39,d)
      roof(m,w,d,h,rng,false)
      if(rng()<.44){
        const f=m.at((rng()-.5)*w*.59,(rng()-.5)*d*.343)
        f.box('brick',0,h-.04,0,1.178,4.313,1.085)
        f.box('warm',0,h+4.257,0,1.41,.216,1.224)
      }
      if(rng()<.008){
        m.box('brick',0,0,0,5.386,h+17.613,5.481)
        m.box('warm',0,h+16.49,0,5.747,.411,5.797)
        for(const side of sides){
          m.box('void',side*2.696,h+12,0,.043,3.69,1.495)
          m.box('void',0,h+12,side*2.741,1.495,3.69,.043)
        }
        m.column('pantile',0,0,h+17.51,h+23.132,4.17,.353,4)
      }
    }
  }
  const g=build(s)
  // A building's own axes set the window rhythm. At the next corner the
  // row starts afresh, without cutting a window in half at the quoin.
  const pos=g.attributes.position,data=g.attributes.stone
  const uv=new Float32Array(pos.count*2)
  const from=new Vector3(),to=new Vector3()
  for(let i=0;i<pos.count;i++){
    if(data.getW(i)!==12)continue
    from.fromBufferAttribute(pos,i)
    const width=from.distanceTo(to.fromBufferAttribute(pos,i+1))
    const height=from.distanceTo(to.fromBufferAttribute(pos,i+3))
    const across=Math.max(2,Math.round(width/3.515))
    const floors=Math.max(2,Math.round((height-.884)/3.377))
    uv[(i+1)*2]=uv[(i+2)*2]=across
    uv[(i+2)*2+1]=uv[(i+3)*2+1]=floors
    i+=3
  }
  g.setAttribute('uv',new BufferAttribute(uv,2))
  return g
}
