// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {court,Plaza, type Plan} from './plaza'

// The north entrance is east of centre. The double relieving chevron sits
// inside the missing courses. Only its exterior is included in this model.
export function doorway(platform:Plaza){
  const p=platform.at(-7.9,0),s=p.mesh
  const stone=(outline:Plan,z:number,depth:number,material:string)=>{
    const [a,b,c,d]=outline.map(([x,y])=>p.p(x,y,z+.026*x))
    const [e,f,g,h]=outline.map(([x,y])=>p.p(x,y,z-depth))
    s.quad(material,a,b,c,d);s.quad(material,a,d,h,e)
    s.quad(material,b,f,g,c);s.quad(material,d,c,g,h)
    s.quad(material,a,e,f,b)
  }
  // A chipped sill recessed below the outer air face.
  // The courses below the threshold slope back into the cut. Stagger
  // their joints rather than leaving a free hanging slab over the mouth.
  for(let row=0;row<5;row++){
    const h=12.33+.735*row,depth=104.44-.59*row
    for(let i=-3;i<4;i++){
      const x=i*1.57+(row%2?.31:-.43)
      const reach=depth+.111*Math.cos(4.1*i+2.1*row)-Math.max(0,Math.abs(x)-3)*.347
      const slab=p.at(x,reach-1.95,.021*Math.sin(i*7+row))
      slab.solid((i+row*2)%5?'outcrop':'core',court(1.595,3.74,.09),h-.33,h+.711+
        .061*Math.cos(7*i+row),court(1.511,3.54,.16))
    }
  }
  for(let k=-2;k<=2;k++){
    const x=k*1.48
    p.at(x,99.926+.167*Math.sin(7*k)).solid(k===-2?'core':'outcrop',court(1.49,4.07,.142),15.814,16.93+.048*Math.cos(k*7),court(1.455,3.88,.211))
  }
  for(const side of [-1,1]){
    const slab=(x:number,y:number,w:number,h:number,depth:number,z:number,key:string)=>
      stone([[x*side,y],[(x+w)*side,y-.012],[(x+w-.038)*side,y+h-.022],[(x+.051)*side,y+h]],z,depth,key)
    slab(.543,16.97,1.94,1.19,2.6,100.68,'outcrop')
    slab(2.51,16.98,1.36,1.09,2.73,100.59,'core')
    slab(.01,18.174,2.53,.763,1.95,100.34,'outcrop')
    slab(2.571,18.11,1.521,.772,2.37,100.39,'outcrop')
    // Behind the relieving slabs the limestone is darker and considerably
    // less regular. The two masonry planes should meet at the shoulder.
    for(let j=0;j<5;j++){
      const h=17+.723*j
      p.at(side*(3.97+.164*Math.sin(j*4)),99.466-.48*j,-side*.073).solid(j===2?'core':'outcrop',
        court(1.21,3.155,.094),h-.103,h+.69,court(1.097,2.994,.238))
    }
    for(const level of [0,1]){
      const h=19.04+level*1.36,x=(level===0?3.89:4.21)*side
      stone([[.027*side,h+1.94],[x,h],[x*.929,h+1.239],[.062*side,h+3.21]],level?98.261:99.46,2.93,'outcrop')
      stone([[.033*side,h+1.96],[x,h],[x,h+.087],[.038*side,h+2.02]],level?98.28:99.48,1.4,'core')
    }
    s.triangle('core',p.p(0,20.99,99.41),p.p(side*3.91,18.92,99.43),p.p(0,18.91,99.43))
  }
  p.box('recess',0,16.905,100.38,1.167,1.278,.216)
  for(let i=-3;i<=3;i++)p.column('ironDark',i*.142,100.517,16.974,18.127,.012,.012,5)
}

// Irregular cover on the truncated summit, where a single smooth cap is
// particularly visible when looking down from the tops of other towers.
export function summit(p:Plaza,rng:()=>number){
  for(let j=-4;j<=4;j++){
    let x=-5.55
    while(x<5.2){
      const w=Math.min(.96+1.19*rng(),5.69-x)
      const b=p.at(x+w*.5,1.225*j+.064*rng(),(rng()-.5)*.074)
      const h=138.567+.217*rng()
      const bevel=.08+.22*rng()
      b.solid(rng()>.75?'core':'outcrop',court(w,1.228,.032),138.37,h,court(w-.097,1.09,bevel))
      x+=w+.013
    }
  }
}

// Windblown sand partially buries the bottom stones. Rows and rubble are
// intentionally not distributed with a fixed stride along the four faces.
export function apron(p:Plaza,n:number,rng:()=>number){
  const s=p.mesh
  for(let i=0;i<9;i++){
    const base=-106+i*25+(rng()-.5)*14
    const length=4+rng()*12,depth=2.65+rng()*5.69
    const height=.44+rng()*1.67
    const offset=114.57+rng()*1.27,slant=.15*(n-1.5)
    const pt=(j:number,k:number)=>{
      const x=j/16,z=k/7
      const blend=Math.max(0,1-x*x)
      const y=height*blend**1.63*(.14+.86*Math.sin(Math.PI*z)**.73)*
        (.87+.142*Math.cos(5*x+7*z+base)+.046*Math.sin(14*x-z*3))
      return p.p(base+x*length+slant*z*depth,k===7||k===0?0:y,offset+z*depth-2.11-.52*x*x)
    }
    for(let j=-16;j<16;j++)for(let k=0;k<7;k++)
      s.quad('blown',pt(j,k),pt(j,k+1),pt(j+1,k+1),pt(j+1,k))
  }
}
