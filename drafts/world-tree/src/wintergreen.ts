// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {pieces} from "./detail";
// Winter berries echo the material of the rowan carvings. Dwarf spruces hold snow
// along the upper spine of each spray, with dry bent grasses between them.
import type {Scene} from 'three';
import {bank,ground,random,TAU,trailX,verge} from './land';
import {wildlifeSpace} from './habitat';
import {Batch,V,offset,polar,surface,type Uniforms} from './model';
import {fragment,plain} from './light';
import {Glow,pearl,honey,glacier} from './weather';
import type {Pool} from './glade';
import type {Sprays} from './sprays';

const frost=fragment+/* glsl */`
void main(){
  if(uCasting){gl_FragColor=vec4(0.);return;}
  vec3 n=normalize(vN),v=normalize(cameraPosition-vP);
  float sun=moonlight(vP+.08*n);
  float grain=windNoise(vP.xz*51.+vP.y*27.);
  float highlight=pow(max(0.,dot(reflect(-v,n),normalize(vec3(-.2,.82,.68)))),24.);
  float f=max(.0,dot(n,vec3(.15,.76,.39)));
  float edge=sq(1.-min(1.,abs(dot(n,v))));
  vec3 c=vec3(.063,.046,.029)*(.44+.56*grain)*(.5+.5*f)+silver*edge*.03;
  if(vTint.x>.5){
    c=mix(vec3(.006,.043,.043),vec3(.059,.121,.089),grain*f);
    c+=silver*(highlight*.13+edge*.038);
  }
  if(vTint.x>1.5){
    c=mix(vec3(.27,.009,.006),vec3(.83,.102,.023),vTint.y)*(.51+.49*f);
    c+=vec3(.47,.46,.52)*highlight+gold*.09*edge;
    c+=gold*(.31*pulse(vP)+.08*resin(vP));
  }
  if(vTint.x>2.5)c=vec3(.159,.106,.054)*(.41+.59*f)*(.82+grain*.4);
  float dust=smoothstep(.49,.86,n.y+.38*grain)*vTint.z;
  c=mix(c,snowLight(vP,n,sun,.93),dust);
  gl_FragColor=vec4(fog(c,vP),1.);
}`;

export function wintergreen(scene:Scene,uniforms:Uniforms,sprays:Sprays,lights:Glow,pools:Pool[]){
  const b=new Batch(true),rand=random(579);
  const bark=[0,0,.92] as const;
  function leaf(p:V,a:number,h:number){
    const middle=offset(p,a,h*.53,h*.36);
    const span=polar(a+Math.PI/2,h*.23,h*.076*Math.sin(a));
    const end=offset(p,a,h,h*.23);
    for(const k of [-1,1]){
      const n=new V(span.x*k,h*.68,span.z*k).normalize();
      for(const point of [p,middle.clone().addScaledVector(span,k),end,middle]){
        b.point(point,n,k,0,[1,0,.4]);
      }
      b.quad(b.length-4,b.length-3,b.length-2,b.length-1);
    }
  }
  function bush(p:V,h:number){
    for(let j=0;j<5;j++){
      const a=j*2.4+h*12,length=h*rand(.69,1.29);
      const base=offset(p,a,.046,.09),fork=offset(base,a,.26*length,.5*length);
      const tip=offset(fork,a+.44,.32*length,.44*length);
      b.branch([p,fork,tip],.023*h,.004,bark,5);
      for(const s of [-1,1]){
        const turn=a+s*rand(.67,1.27);
        const stem=offset(j%2?fork:tip,turn,h*.271,h*.089);
        b.branch([j%2?fork:tip,stem],h*.013,.0037,bark,4);
        for(let l=0;l<6;l++)leaf(stem,turn+l*2.4,h*rand(.124,.274));
        if((j+s)%3===0)continue;
        for(let l=0;l<4;l++){
          const theta=turn+2.4*l,rad=h*rand(.023,.041);
          const berry=offset(stem,theta,.047*h,rand(-.049,.026)*h);
          b.ellipsoid(berry,new V(rad,rad*1.07,rad),[2,rand(),.83],6,4);
        }
      }
    }
  }
  function drift(p:V,h:number){
    const count=5;
    for(let k=0;k<count;k++){
      const stem=offset(p,.3,.05,h*(k/count+.13));
      const d=h*(1-k/count)*.78;
      for(let j=0;j<5;j++){
        const a=j*1.26+k*2.37;
        const reach=d*rand(.64,1.09);
        const q=offset(stem,a,reach,reach*rand(-.44,.27));
        const side=polar(a+Math.PI/2,reach*.91,.031);
        sprays.add(stem,q,side,reach*.139,.13*reach,.91,1.,rand(),(k+j)%2);
        const nose=offset(stem,a,reach*.55,.135*reach+.55*(q.y-stem.y));
        for(const s of [-1,1]){
          const turn=a+s*.93;
          sprays.add(nose,offset(nose,turn,reach*.39,-reach*.23),polar(turn+Math.PI/2,.36*reach),.062*reach,.083*reach,.86,.94,rand(),j%2);
        }
      }
    }
    b.branch([p,offset(p,.3,.05,h)],.028,.005,bark,5);
  }
  function reed(p:V,h:number){
    const wind=rand(-.77,.45);
    for(let j=0;j<13;j++){
      const a=rand(0,TAU);
      const stem=offset(p,a,h*rand(.0,.27)),reach=h*rand(.45,1);
      const bend=offset(stem,a,reach*.26,reach*.61);
      const tip=offset(bend,a+wind,reach*.42,reach*rand(-.21,.37));
      const span=polar(a+Math.PI/2,h*.018);
      const n=polar(a,.71,.71);
      for(const point of [stem,bend,tip]){
        const w=point===tip?.026:1;
        for(const sign of [-1,1])b.point(point.clone().addScaledVector(span,sign*w),n,0,0,[3,0,.56]);
        if(point!==stem)b.quad(b.length-4,b.length-3,b.length-1,b.length-2);
      }
    }
  }
  const garden=[
    [222.28,2.1,.77],[221.87,-3.09,.85],[219.51,2.47,.61],[216.6,-3.45,.59],
    [213.73,2.42,.92],[208.61,3.34,.82],[205.3,-3.17,.74],[199.6,3.14,.72],
    [190.64,2.26,.59],[184.49,-2.34,.62],[166.1,4.5,.81],[152.7,3.25,.64],
    [147.5,-2.74,.69],[128.29,2.65,.7],[118.22,3.59,.69],[88.5,3.4,.86],
    [73.11,3.37,.54],[64.1,-2.7,.62],[53.4,2.53,.73],[42,-2.54,.55],
    [31.99,2.97,.69],[24.1,-2.56,.92],[19.83,2.16,.61],[15.1,-2.42,.74]
  ];
  for(const [z,dx,h] of garden){
    const x=trailX(z)+dx,p=new V(x,ground(x,z)-.073,z);
    bush(p,h);
    // The tiny lights hover above the fruit, never in a regular row of bulbs.
    for(let j=0;j<7;j++){
      const v=offset(p,rand(0,TAU),rand(.12,.94),rand(.23,2.12));
      lights.add(v,rand(.13,.47),j%4?pearl:glacier,rand(1.78,5.94),rand(.062,.26));
    }
    for(let k=0;k<6;k++){
      const q=offset(p,rand(0,TAU),rand(.3,1.61));
      q.y=ground(q.x,q.z)-.043;
      if(verge(q.x,q.z)<1.46||bank(q.x,q.z)<.24||wildlifeSpace(q.x,q.z,-.23))continue;
      if(k<3)drift(q,h*rand(.46,1.44));else reed(q,h*rand(.38,.85));
    }
    pools.push({x,z,tint:-.36,radius:.75});
  }
  for(let i=0;i<430;i++){
    const z=rand(14,230),sign=i%2?1:-1;
    const x=trailX(z)+sign*rand(1.32,4.8),h=rand(.15,.68);
    if(bank(x,z)<.18||wildlifeSpace(x,z,-.06))continue;
    const p=new V(x,ground(x,z)-.061,z);
    if(i%6===0)drift(p,h);
    else reed(p,h);
    if(i%15===0)lights.add(offset(p,1.72,.47,rand(.49,1.8)),.38,honey,3.2,.18);
  }
  pieces(surface(scene,'Wintergreen · berries and ice',b.geometry(),uniforms,plain,frost),b.shapes,37,7,23,false);
}
