// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {BufferGeometry,Float32BufferAttribute,Vector2,Vector3} from 'three'
import {random,tau} from './kit.ts'

// One paving mesh per damaged contact. All lengths here are fractions of
// the calculated reach. A shared spine keeps both sides of a split joined.
export function splits(radius:number,sun:Vector3,seed:number){
  const rand=random(seed)
  const pos:number[]=[],tone:number[]=[],indices:number[]=[]
  const at=(a:number,r:number)=>new Vector2(r*Math.cos(a),r*Math.sin(a))
  function put(p:Vector2,brightness:number,alpha=1){
    pos.push(p.x,0,p.y)
    tone.push(brightness,alpha)
    return tone.length/2-1
  }
  function shard(p:Vector2,a:number,size:number){
    const x=p.clone().add(at(a,size*(.54+rand())))
    const z=p.clone().add(at(a+1.2+rand(),size*.79))
    const centre=p.clone().add(x).add(z).multiplyScalar(1/3)
    const c=put(centre,.42+.23*rand())
    const left=put(p,.16,.86),right=put(x,.49+.44*rand()),top=put(z,.89,.57)
    indices.push(c,left,right,c,right,top,c,top,left)
  }
  function split(path:Vector2[],width:number){
    let previous=-1
    const last=path.length-1
    for(let j=0;j<=last;j++){
      const p=path[j],a=path[Math.max(0,j-1)],b=path[Math.min(last,j+1)]
      const cross=new Vector2(a.y-b.y,b.x-a.x).normalize()
      const d=width*(.55+.76*rand())*(1-j/last)**.76
      const facing=(cross.x*sun.x+cross.y*sun.z)>0
      const v=(u:number)=>p.clone().addScaledVector(cross,d*u)
      const start=put(v(-2.1),.48,0)
      put(v(-1.25),facing?1.04:.31,.9)
      put(v(-.74),.139,.96)
      put(v(-.18),.042)
      put(v(.62),.088)
      put(v(1.12),facing?.34:1.04,.94)
      put(v(1.81),.5,0)
      if(previous>=0)for(let k=0;k<6;k++){
        const u=previous+k,w=start+k
        indices.push(u,w,w+1,u,w+1,u+1)
      }
      if(rand()<.4)shard(v((rand()>.5?-1:1)*1.49),rand()*tau,d*(.6+rand()*2.7))
      previous=start
    }
  }
  function fissure(origin:Vector2,end:Vector2,level:number){
    const line=[origin]
    function bend(a:Vector2,b:Vector2,n:number){
      if(!n){line.push(b);return}
      const offset=new Vector2(a.y-b.y,b.x-a.x)
      const centre=a.clone().lerp(b,.35+.3*rand()).addScaledVector(offset,(rand()-.5)*(n>3?.24:.51))
      bend(a,centre,n-1);bend(centre,b,n-1)
    }
    bend(origin,end,level)
    return line
  }
  const count=6+Math.round(2.75*Math.sqrt(radius))
  const veins:Vector2[][]=[]
  for(let k=0;k<count;k++){
    const angle=tau*(k+.64*rand())/count
    const length=k===0?1:.46+.53*rand()
    const line=fissure(at(angle,.018),at(angle,length),5)
    const width=.007+.008*rand()
    split(line,width)
    veins.push(line)
    for(let j=0;j<4;j++){
      const origin=line[4+Math.floor(rand()*22)]
      const turn=angle+(rand()>.5?1:-1)*(.43+.85*rand())
      const size=Math.min(.085+.26*rand(),1-origin.length())
      const tip=origin.clone().add(at(turn,size))
      const branch=fissure(origin,tip,4)
      split(branch,width*(.19+.3*rand()))
      if(j===0){
        const from=branch[6]
        split(fissure(from,from.clone().add(at(turn-.74,size*.39)),3),width*.17)
      }
    }
  }
  // Short broken connections, rather than complete concentric circles.
  for(let k=0;k<count;k++){
    const a=veins[k],b=veins[(k+1)%count]
    if(rand()<.88)split(fissure(a[5+Math.floor(rand()*4)],b[4+Math.floor(rand()*4)],3),.006)
    if(rand()<.51)split(fissure(a[14],b[15+Math.floor(rand()*6)],4),.003)
  }
  // Crush and splinter the small area inside the first branches.
  const centre=put(new Vector2(),.073)
  for(let k=0;k<25;k++){
    const a=tau*k/25
    const edge=at(a,.066+.065*rand())
    put(edge,.18+rand()*.28,.91)
    indices.push(centre,centre+1+k,centre+1+(k+1)%25)
  }
  for(let k=0;k<178;k++){
    const angle=rand()*tau
    const distance=.033+.31*rand()**2.2
    shard(at(angle,distance),angle+2.2,(.013+.048*rand())*(1-distance*2.3))
  }
  const geo=new BufferGeometry()
  geo.setAttribute('position',new Float32BufferAttribute(pos,3))
  geo.setAttribute('tone',new Float32BufferAttribute(tone,2))
  geo.setIndex(indices)
  return geo
}
