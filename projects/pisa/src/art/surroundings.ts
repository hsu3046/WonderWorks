// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {Structure,Plaza,arch,around,ball,build,cross,diamond,half,rim,sides,spire,tau,windowArch} from './kit.ts'
import {pillar} from './columns.ts'
import {cupola,duomo} from './duomo.ts'

function baptistery(p:Plaza){
  const r=17.06,n=20
  p.column('wall',0,0,.05,1,r+.55,r+.55,100)
  p.column('stripes',0,0,.91,13.75,r-.44,r-.44,100)
  p.column('wall',0,0,13.66,25.74,r-1.89,r-1.89,100)
  p.column('stripes',0,0,25.65,30.847,r-2.38,r-2.38,100)
  for(const [y,size,h] of [[1,17.34,.36],[13.14,17.17,.29],[13.36,17.36,.43],[24.13,16.68,.42],[24.52,16.71,.16],[30.64,15.12,.31]])rim(p,y,size,h,2.84,'marble',100)
  for(let i=0;i<n;i++){
    const a=i*tau/n
    const bay=around(p,a,r-.125),edge=around(p,a-Math.PI/n,r-.123)
    pillar(edge,1.18,10.386,.362,'marble',1)
    arch(bay,10.386,2.192,2.58,.386,.874,'marble')
    arch(bay,10.386,2.546,2.643,.458,.165,'ash')
    if(i%5===0){
      windowArch(bay,1.1,3.21,7.186,.154,'timber')
      arch(bay,6.563,1.621,2.054,.439,.324,'marble',15,'warm')
      for(const s of sides)pillar(bay.at(s*1.842,.225),1,6.621,.181,'marble',1)
    }else if(i%2)windowArch(bay,5.02,1.191,4.477,.054,'void')
    else diamond(bay,10.75,1.113,.078)
    const upper=around(p,a,14.97)
    for(const sign of sides)windowArch(upper.at(sign*.669,.058),25.695,.777,3.479,.08,'pane')
    arch(upper,28.935,1.42,1.641,.148,.517,'marble')
    for(const sign of sides)p.mesh.beam('clean',upper.p(sign*1.945,28.804,.149),upper.p(0,32.057,.079),.174,6)
    spire(upper.at(0,.1),32.023,.197,1.19)
    // Triangular Gothic tracery punctuates the Romanesque arcades.
    for(let k=0;k<2;k++){
      const front=around(p,a+k*Math.PI/n,16.293)
      const post=around(p,a+(k-.5)*Math.PI/n,16.397)
      pillar(post,13.793,20.52,.196,'marble',0)
      arch(front,20.52,1.112,1.307,.216,.53,'clean',12)
      windowArch(front.at(0,-.914),15.378,.911,4.04,.03,'void',false)
      p.mesh.triangle('pearl',front.p(-1.299,21.364,.052),front.p(1.299,21.364,.052),front.p(0,25.113,.052))
      diamond(front,22.632,.637,.078)
      for(const sign of sides)p.mesh.beam('clean',front.p(sign*1.271,21.33,.164),front.p(0,25.112,.164),.114,5)
      spire(post,21.83,.293,k?4.33:3.41)
    }
  }
  cupola(p,14.79,30.945,18.93,80,true)
  p.column('pearl',0,0,49.74,51.754,2.044,1.934,20)
  p.column('lead',0,0,51.72,52.869,2.095,.185,20)
  cross(p,52.66,2.201)
}
function camposanto(p:Plaza){
  // Long walled cloister with an uncovered, planted centre.
  for(const sign of sides){
    p.box('wall',0,.016,sign*17.887,129,10.51,10.756)
    p.box('wall',sign*59.146,.015,0,10.642,10.512,26.09)
    for(const edge of sides){
      const a=sign*17.887
      p.mesh.quad('pantile',p.p(-64.695,10.495,a+edge*5.742),p.p(64.695,10.495,a+edge*5.742),p.p(64.695,12.1,a),p.p(-64.695,12.1,a))
      p.mesh.quad('pantile',p.p(sign*59.146+edge*5.627,10.5,-12.59),p.p(sign*59.146+edge*5.627,10.5,12.59),p.p(sign*59.146,12.1,13.25),p.p(sign*59.146,12.1,-13.25))
    }
  }
  for(let j=0;j<43;j++){
    const bay=p.at((j-21)*3,23.227)
    bay.box('marble',-1.474,.07,.121,.295,7.013,.315)
    arch(bay,7.081,1.351,1.548,.284,.41,'clean',11)
    if(j===23||j===39)windowArch(bay,.111,2.489,5.971,.15,'timber')
    if(j%2===1)diamond(bay,7.357,.723,.08)
  }
  p.box('clean',0,9.641,23.363,129.474,.336,.315)
  const chapel=p.at(40,-16)
  chapel.column('wall',0,0,8,14.363,5.56,5.56,32)
  cupola(chapel,5.64,14.363,6.01,40)
  const tab=p.at(6,24)
  for(const sign of sides)pillar(tab.at(sign*1.63,0),5.728,10.72,.149,'marble',0)
  arch(tab,10.65,1.52,1.79,.184,.66,'marble')
  spire(tab,12.4,.649,3.951)
  ball(p.mesh,'pearl',tab.p(0,11.336,0),.44,.9,8)
}
export function precinct(){
  const s=new Structure(),p=new Plaza(s)
  duomo(p)
  baptistery(p.at(-173,-43,half))
  camposanto(p.at(-102,-111))
  return build(s)
}
