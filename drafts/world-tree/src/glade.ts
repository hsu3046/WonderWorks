// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {pieces} from "./detail";
import type {Scene} from 'three';
import {Batch,offset,surface,V,spline,type Uniforms} from './model';
import {wildlifeSpace} from './habitat';
import {bank,ground,random,TAU,trailX,verge} from './land';
import {fragment,plain} from './light';
import {Glow,pearl,honey,glacier} from './weather';
import {wintergreen} from './wintergreen';
import {Sprays} from './sprays';
import {Understory} from './understory';
import {snowAt} from './snowfield';

// Lines cut into standing stones. A branching tree repeats the silhouette above the glade.
const stele=fragment+/* glsl */`
float etch(vec2 p,vec2 a,vec2 b){
  vec2 d=b-a;
  return length(p-a-d*clamp(dot(p-a,d)/dot(d,d),0.,1.));
}
float carving(vec2 c){
  vec2 p=c-vec2(0.,.62);p.x=abs(p.x);
  float d=abs(length(p)-.158);
  d=min(d,abs(length(p)-.134));
  d=min(d,etch(p,vec2(0.,-.32),vec2(0.,.182)));
  d=min(d,etch(p,vec2(.0,.006),vec2(.073,.082)));
  d=min(d,etch(p,vec2(.0,.042),vec2(.037,.082)));
  d=min(d,etch(p,vec2(.0,-.036),vec2(.107,.034)));
  d=min(d,etch(p,vec2(.052,-.003),vec2(.052,.021)));
  d=min(d,etch(p,vec2(0.,-.037),vec2(.067,-.097)));
  d=min(d,etch(p,vec2(.0,-.074),vec2(.036,-.115)));
  d=min(d,etch(p,vec2(0.,-.147),vec2(.087,-.23)));
  d=min(d,etch(p,vec2(0.,-.215),vec2(.087,-.294)));
  d=min(d,etch(p,vec2(.0,-.32),vec2(.087,-.23)));
  d=min(d,etch(p,vec2(0.,.147),vec2(.036,.189)));
  d=min(d,etch(p,vec2(0.,.221),vec2(.036,.189)));
  d=min(d,abs(length(p-vec2(.0,-.363))-.014));
  return d;
}
void main(){
  if(uCasting){gl_FragColor=vec4(0.);return;}
  vec3 N=normalize(vN), v=normalize(cameraPosition-vP);
  vec2 st=vec2(vUv.x*vTint.x,vUv.y)*vTint.y;
  vec3 stone=texture2D(tStone,st).rgb;
  vec3 d=texture2D(tStoneN,st).xyz*2.-1.;
  vec3 n=mapped(N,vP,st,d,1.42);
  float lit=moonlight(vP+.1*N);
  vec3 base=stone*(.49+.47*windNoise(st*2.));
  vec3 c=base*(vec3(.06,.085,.141)+silver*(lit*max(0.,dot(n,uMoon))+.064));
  float a=(vUv.x-.5)*vTint.x;
  float dist=carving(vec2(a,vUv.y)+d.xy*.0041);
  float aa=clamp(fwidth(dist)*.55,.00045,.008);
  float cut=1.-smoothstep(.002,.005+aa,dist);
  float outer=1.-smoothstep(.005,.010+aa,dist);
  float frost=smoothstep(.41,.63,N.y+.17*d.y+.33*windNoise(vP.xz*2.));
  c=mix(c,snowLight(vP,n,lit,.89),frost);
  float shine=.84+.16*sin(uTime*1.46+vP.x*.19);
  float warm=smoothstep(.0,.1,vUv.y)*(1.-frost);
  c*=1.-.76*outer;
  c+=gold*(cut*(.093+.53*stone.r)+.082*exp(-dist*59.))*(shine+pulse(vP)*1.38)*warm;
  gl_FragColor=vec4(fog(c,vP),1.);
}`;

function menhir(b:Batch,x:number,z:number,h:number,angle:number,seed:number){
  const y=ground(x,z)-.21*h;
  const base=new V(x,y,z);
  const rows=22,sides=36;
  for(let i=0;i<=rows;i++){
    const t=i/rows, k=t>.81?1-(t-.81)**2*6.3:1.;
    for(let j=0;j<=sides;j++){
      const a=(j/sides-.5)*TAU;
      const rock=(v:number)=>Math.sign(v)*Math.pow(Math.abs(v),.48);
      const r=1+.052*Math.cos(a*6.0+t*4.+seed)+.053*Math.cos(a*8.+seed*13.)+.021*Math.sin(t*12.);
      const u=rock(Math.sin(a))*.239*k*r*(1.12-t*.22);
      const f=rock(Math.cos(a))*.145*r;
      const top=.97+.032*Math.sin(a*2.+seed)+.034*Math.cos(a+5.6*seed);
      const slope=t>.86?Math.pow((t-.86)/.14,1.4):0;
      const p=offset(base,angle,h*f*(1-slope),h*(t+(top-.97)*t**5));
      p.add(new V(h*(u*(1-slope)*Math.cos(angle)+.084*t*Math.sin(seed)),0,-h*u*(1-slope)*Math.sin(angle)));
      const n=new V(Math.sin(a+angle),slope*4,Math.cos(a+angle)).normalize();
      const id=b.length;
      // Keep the carved face planar in its own coordinates, despite the battered outline.
      const face=Math.abs(a)<1.4?u:Math.sign(a)*.39;
      b.point(p,n,.5+face,t,[1,h*.45,seed]);
      if(i&&j)b.quad(id-sides-2,id-sides-1,id,id-1);
    }
  }
}

const fungus=fragment+/* glsl */`
void main(){
  if(uCasting){gl_FragColor=vec4(0.);return;}
  vec3 n=normalize(vN);
  float gill=sin(vUv.x*100.53+.81*sin(vUv.y*6.283));
  float rib=mix(.79+.21*gill,.94+.06*gill,smoothstep(.21,.68,n.y));
  float pulse=.81+.18*sin(vP.z*.92+uTime*1.4);
  vec3 c=mix(vec3(.066,.081,.058),mix(gold,ice,vTint.y),vTint.x)*(.18*max(n.y,0.)+.24+.81*pow(1.-abs(n.y),4.));
  float speck=windNoise(vP.xz*51.+vP.y*14.);
  c*=rib*pulse*(.47+.74*speck);
  c+=smoothstep(.71,.92,speck)*vec3(.26,.38,.33)*vTint.x*max(n.y,0.);
  c+=mix(gold,ice,vTint.y)*pow(max(0.,1.-abs(dot(normalize(cameraPosition-vP),n))),4.)*vTint.x*.49;
  gl_FragColor=vec4(fog(c,vP),1.);
}`;

export interface Pool {x:number; z:number; tint:number; radius:number}
// The ring is incomplete, with masons' marks disappearing into the snow.
export function glade(scene:Scene,uniforms:Uniforms) {
  const plants=new Understory();
  const rock=new Batch(), shrooms=new Batch(true), tufts=new Sprays(plants.bed), lights=new Glow();
  const rng=random(903),pools:Pool[]=[];
  const locations=[
    [-12.8,159,5.9,.39],[15.7,162,3.77,-.48],
    [-5.65,32,5.15,.24],[6.68,28.6,4.12,-.3],[-12.4,23.3,4.1,.53],[13.9,19,6.37,-.7],
    [-14.7,94,4.52,.43],[18.9,117,6.3,-.48],
  ];
  for(const [i,[x,z,h,a]] of locations.entries())menhir(rock,x,z,h,a,i+.7);
  surface(scene,'Ring of cairns · the winter mark',rock.geometry(true),uniforms,plain,stele);
  for(let j=0;j<115;j++){
    const z=rng(10,42), x=rng(-23,23);
    if(Math.abs(x)<3.7&&z>24)continue;
    const h=rng(.4,1.67);
    // Keep all three placement samples so the mushroom rings stay put.
    plants.tuft(new V(x,0,z),h,rng()+rng()+rng(),j%3?'heath':'grass');
  }
  const scatter=random(3911);
  // The mycelium follows the edge of the packed snow, gathering on the darker
  // side of old trunks. A few clumps mark the way to the river in the distance.
  const patches=[
    [222.3,-2.4],[219.18,2.44],[215.37,3.08],[213.81,-2.85],[208.11,2.08],[205.97,-3.24],
    [200.41,4.46],[192.8,-3.06],[183.8,3.37],[172.1,3.47],[155.75,-1.78],[143.83,2.83],
    [132.4,-2.18],[126.9,2.26],[111.6,3.44],[99.48,3.4],[88.48,3.16],[78.18,-2.25],
    [66.51,2.62],[60,-2.71],[52.37,2.82],[45.11,-2.64],[33.2,2.5],[22,2.46],[18.09,-2.28],
  ];
  for(let j=0;j<50+patches.length;j++){
    const a=rng(0,TAU), r=rng(9,23);
    const patch=patches[j-50];
    const spot=patch?new V(trailX(patch[0])+patch[1],0,patch[0]):j<locations.length?offset(new V(locations[j][0],0,locations[j][1]),0,1.05):
      new V(Math.sin(a)*r,0,18+Math.cos(a)*r);
    if(!patch&&Math.abs(spot.x)<3.3)continue;
    const count=Math.floor(rng(4,11)),tint=j%3?1:0;
    const base=patch?rng(.17,.357):rng(.23,.68);
    for(let i=0;i<count;i++){
      const direction=rng(0,TAU);
      const p=offset(spot,direction,rng(.03,patch?.741:1.74));
      if(patch&&(bank(p.x,p.z)<.05||verge(p.x,p.z)<1.36||wildlifeSpace(p.x,p.z,-.39)))continue;
      p.y=snowAt(p.x,p.z)-.068;
      if(p.y<-.08)continue;
      const h=base*rng(.52,1.34),w=h*rng(.25,.54);
      const q=offset(p,direction,h*rng(.16,.52),h);
      const hue=tint?rng(.74,1):rng(.0,.12);
      // Even the young fruit bodies bend towards the gap in the canopy.
      const stem=spline([p,offset(p,direction,h*.23,h*.54),q],5);
      shrooms.branch(stem,w*.23,w*.111,[.079,hue,1],6);
      const tilt=rng(-.3,.3),tall=rng(.39,1.15);
      const profile=[[.06,.09],[.55,.17],[.98,.04],[1,0],[.89,.38],[.63,.74],[.34,.91],[.012,1]];
      const spokes=12;
      for(const [k,[r,y]] of profile.entries())for(let s=0;s<=spokes;s++){
        const theta=s*TAU/spokes;
        const rim=1+.124*Math.sin(3*theta+j*.8)+.052*Math.cos(5*theta+a);
        const side=offset(q,theta,w*r*rim,w*(y*tall+tilt*Math.sin(theta+a)*r));
        const n=new V(Math.sin(theta)*r,k<3?-.61:1.4*(1-r),Math.cos(theta)*r).normalize();
        const id=shrooms.length;
        shrooms.point(side,n,s/spokes,k/7,[k<4?.91:.64,hue,0]);
        if(k&&s)shrooms.quad(id-spokes-2,id-spokes-1,id,id-1);
      }
      lights.add(q,w*6.6,tint?glacier:honey,patch?1.29:.85,.006);
      if(patch&&i%2===0)lights.add(offset(q,direction,.17,.3+rng()),rng(.17,.54),tint?glacier:pearl,rng(2,4.1),.21);
      pools.push({x:p.x,z:p.z,radius:.26+w*2.69,tint:(tint?1:-1)*(.29+w*2.5)});
      for(let k=0;k<3;k++) {
        const foot=offset(p,scatter(0,TAU),scatter(.13,.39));
        const length=scatter(.19,.47);
        plants.tuft(foot,length,scatter(0,TAU),k===2?'heath':'moss');
      }
    }
  }
  wintergreen(scene,uniforms,tufts,lights,pools,plants);
  tufts.build(scene,uniforms,'Winter heath',1,2);
  pieces(surface(scene,'Foxfire · the fairy ring',shrooms.geometry(),uniforms,plain,fungus),shrooms.shapes,37,6.5,26,false);
  // Cold sparks rise between the exposed roots.
  for(let i=0;i<590;i++){
    const z=rng(8,33),x=rng(-15,15),y=ground(x,z)+rng()**2*9;
    lights.add(new V(x,y,z),rng(.14,.85),i%7?pearl:glacier,rng(.91,3.1),rng(.12,.59));
  }
  lights.build(scene,uniforms,'Root glimmers');
  return {pools,plants};
}
