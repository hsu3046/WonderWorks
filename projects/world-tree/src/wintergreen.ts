// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {pieces} from "./detail";
// Winter berries echo the material of the rowan carvings. Dwarf spruces hold snow
// along the upper spine of each spray, with dry bent grasses between them.
import type {Scene} from 'three';
import type {Understory} from './understory';
import {snowAt} from './snowfield';
import {bank,random,TAU,trailX,verge} from './land';
import {wildlifeSpace} from './habitat';
import {Batch,V,offset,polar,spline,surface,type Uniforms} from './model';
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
  float cover=0.;
  if(vTint.x>.5&&vTint.x<1.5){
    float rib=abs(vUv.x),along=vUv.y;
    float crease=exp(-sq(rib*15.));
    float veins=exp(-sq(sin((along-rib*.095)*17.)*5.))*smoothstep(.09,.59,rib);
    vec3 spruce=mix(vec3(.011,.041,.029),vec3(.045,.126,.067),vTint.y);
    c=spruce*(.27+.37*grain+.83*f);
    c+=vec3(.057,.076,.039)*(.71*crease+.32*veins);
    c+=silver*(highlight*.081+edge*.017);
    float rime=windNoise(vP.xz*24.+vP.y*14.);
    cover=smoothstep(.83,1.12,.54*rime+.27*grain+.24*rib+.27*n.y)*vTint.z;
  }else if(vTint.x>1.5){
    c=mix(vec3(.166,.005,.007),vec3(.496,.037,.009),vTint.y)*(.34+.73*f);
    c*=.85+.24*grain;
    c+=vec3(.29,.19,.14)*highlight+gold*.041*edge;
    c+=gold*(.31*pulse(vP)+.08*resin(vP));
    // A shallow calyx on the underside and a granular cap above it.
    float calyx=1.-smoothstep(.056,.12+.035*sin(vUv.x*31.416),vUv.y);
    c=mix(c,vec3(.029,.011,.007),calyx);
    cover=smoothstep(.94,1.13,n.y+.24*grain)*vTint.z;
  }else cover=smoothstep(.53,.91,n.y+.34*grain)*vTint.z;
  c=mix(c,snowLight(vP,n,sun,.93),cover);
  gl_FragColor=vec4(fog(c,vP),1.);
}`;

export function wintergreen(scene:Scene,uniforms:Uniforms,sprays:Sprays,lights:Glow,pools:Pool[],plants:Understory){
  const b=new Batch(true),rand=random(579);
  const bark=[0,0,.92] as const;
  function leaf(p:V,a:number,h:number){
    const across=polar(a+Math.PI/2),forward=polar(a);
    const inclination=.13+.49*Math.sin(a*5.+p.x*13.);
    const seed=.5+.5*Math.sin(a*3.79+p.z);
    for(let j=0;j<=6;j++){
      const u=j/6,arc=Math.sin(u*Math.PI),roll=.41*Math.cos(p.z*1.4+a+u);
      const width=h*(.013+.249*arc**.68*(.84+.26*u));
      const spine=offset(p,a,h*u,h*(inclination*u+.145*arc));
      for(const k of [-1,0,1]){
        const point=spine.clone().addScaledVector(across,width*k);
        point.y+=width*(roll*k+.23*Math.abs(k));
        const slope=inclination+.145*Math.PI*Math.cos(u*Math.PI);
        const n=new V(0,1,0).addScaledVector(across,-roll-.46*k).addScaledVector(forward,-slope).normalize();
        b.point(point,n,k,u,[1,seed,.95]);
        if(j&&k>-1)b.quad(b.length-5,b.length-4,b.length-1,b.length-2);
      }
    }
  }
  function bush(p:V,h:number){
    const young=random(Math.floor(p.z*915003));
    plants.tuft(p,h*.39,p.z,'moss');
    for(let j=0;j<5;j++){
      const a=j*2.4+h*12,length=h*rand(.69,1.29);
      const base=offset(p,a+.2,.029,.09),fork=offset(base,a,.26*length,.5*length);
      const tip=offset(fork,a+.44,.32*length,.44*length);
      const branch=spline([p,base,fork,tip],6);
      b.branch(branch,.016*h,.004,bark,5);
      const bud=branch[young()<.42?2:3],angle=a+young(-1.3,1.3);
      const low=offset(bud,angle,h*young(.17,.31),h*young(.07,.16));
      b.branch([bud,low],h*.006,.0023,bark,4);
      for(let k=0;k<3;k++)leaf(low,angle+2.4*k,h*young(.081,.16));
      for(const s of [-1,1]){
        const turn=a+s*rand(.67,1.27);
        const joint=j%2&&s<0?fork:tip,stem=offset(joint,turn,h*.271,h*.089);
        const sprig=spline([joint,offset(joint,turn-.31*s,h*.148,.089*h),stem],4);
        b.branch(sprig,h*.009,.0026,bark,4);
        for(let l=0;l<6;l++)leaf(sprig[Math.min(4,l+1)],turn+l*2.4,h*rand(.107,.236));
        if((j+s)%3===0)continue;
        for(let l=0;l<4;l++){
          const theta=turn+2.4*l,rad=h*rand(.023,.041);
          const berry=offset(stem,theta,.047*h,rand(-.049,.026)*h);
          b.branch([stem,berry],.0023,.0014,bark,3);
          b.ellipsoid(berry,new V(rad,rad*1.036,rad),[2,rand(),.86],9,6);
        }
      }
    }
  }
  function drift(p:V,h:number){
    const count=5,twig=random(Math.floor(h*7469+p.z*16774+p.x*872921));
    plants.bed.contact(p.x,p.z,.15+h*.62,.49);
    for(let k=0;k<count;k++){
      const level=k/count+twig(.106,.154);
      const stem=offset(p,.3,.05*level,h*level);
      const d=h*(1-k/count)*.78;
      for(let j=0;j<5;j++){
        const a=j*1.25664+k*2.37+p.z*1.62+twig(-.21,.21);
        const reach=d*rand(.64,1.09);
        const q=offset(stem,a,reach,reach*rand(-.41,.09));
        const side=polar(a+Math.PI/2,reach*.83,reach*twig(-.31,.26));
        sprays.add(stem,q,side,reach*.139,.13*reach,.91,1.,rand(),(k+j)%2);
        const nose=offset(stem,a,reach*.55,.135*reach+.55*(q.y-stem.y));
        for(const s of [-1,1]){
          const turn=a+s*twig(.71,1.14);
          sprays.add(nose,offset(nose,turn,reach*.39,-reach*twig(.106,.36)),polar(turn+Math.PI/2,.36*reach),.062*reach,.083*reach,.86,.94,rand(),j%2);
        }
      }
    }
    // Shorter shoots fill the spaces between older drooping whorls.
    // A few upright buds wrap the tip of the leader.
    for(let i=0;i<24;i++){
      const t=i<19?.21+.687*(i+twig(-.39,.39))/19:twig(.89,.991);
      const base=offset(p,.3,.05*t,h*t);
      const radius=h*(1.04-t)*twig(.33,.74);
      const a=2.39996*i+p.z*.86;
      const end=offset(base,a,radius,i<19?radius*twig(-.45,.34):h*twig(.054,.137));
      sprays.add(base,end,polar(a+Math.PI/2,radius*.87,radius*twig(-.32,.14)),
        radius*.093,radius*.176,.89,twig(.66,.98),twig(),i%2);
    }
    b.branch([p,offset(p,.3,.05,h)],.024*h,.0022,bark,6);
  }
  function reed(p:V,h:number){
    // Preserve the placement stream (one wind sample and thirteen four-
    // component stems) independently of the new blade count and detail.
    let seed=rand();
    for(let i=0;i<13;i++)seed+=rand()+rand()+rand()+rand();
    plants.tuft(p,h,seed,'reed');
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
    const x=trailX(z)+dx,p=new V(x,snowAt(x,z)-.073,z);
    bush(p,h);
    plants.bed.contact(x,z,h*.52,.48);
    // The tiny lights hover above the fruit, never in a regular row of bulbs.
    for(let j=0;j<7;j++){
      const v=offset(p,rand(0,TAU),rand(.12,.94),rand(.23,2.12));
      lights.add(v,rand(.13,.47),j%4?pearl:glacier,rand(1.78,5.94),rand(.062,.26));
    }
    for(let k=0;k<6;k++){
      const q=offset(p,rand(0,TAU),rand(.3,1.61));
      q.y=snowAt(q.x,q.z)-.043;
      if(verge(q.x,q.z)<1.46||bank(q.x,q.z)<.24||wildlifeSpace(q.x,q.z,-.23))continue;
      if(k<3)drift(q,h*rand(.46,1.44));else reed(q,h*rand(.38,.85));
    }
    pools.push({x,z,tint:-.36,radius:.75});
  }
  for(let i=0;i<430;i++){
    const z=rand(14,230),sign=i%2?1:-1;
    const x=trailX(z)+sign*rand(1.32,4.8),h=rand(.15,.68);
    if(bank(x,z)<.18||wildlifeSpace(x,z,-.06))continue;
    const p=new V(x,snowAt(x,z)-.061,z);
    if(i%6===0)drift(p,h);
    else reed(p,h);
    if(i%15===0)lights.add(offset(p,1.72,.47,rand(.49,1.8)),.38,honey,3.2,.18);
  }
  pieces(surface(scene,'Wintergreen · berries and ice',b.geometry(),uniforms,plain,frost),b.shapes,23,15,39,false);
}
