// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {pieces} from "./detail";
import {nursery,veil} from './nursery';
import {shelters,wildlifeSpace} from './habitat';
import type {Scene} from 'three';
import {anchors,bank,crown,ground,mix,random,smooth,TAU,TREE,verge,trailX,type Random} from './land';
import {Batch,V,offset,polar,spline,surface,type Uniforms} from './model';
import {Sprays} from './sprays';
import type {SnowBed} from './snowfield';
import {Rime} from './rime';
import {fragment,plain} from './light';

const bark = fragment + /* glsl */`
void main(){
  if(uCasting){gl_FragColor=vec4(0.);return;}
  vec3 N=normalize(vN);
  vec2 uv=vUv+vec2(.025*sin(vUv.y*4.+2.*vUv.x),0.);
  vec3 n=mapped(N,vP,uv,texture2D(tBarkN,uv).xyz*2.-1.,1.45);
  vec3 base=texture2D(tBark,uv).rgb;
  float fleck=windNoise(vP.xz*2.5+vP.y);
  float exposed=moonlight(vP+N*.13);
  vec3 c=(base*vec3(.84,.89,.95)+vec3(.006,.006,.011))*(vec3(.094,.132,.19)*vTint.x
    +silver*exposed*(.15+.96*max(dot(uMoon,n),0.)) + gold*((2.6-1.6*smoothstep(88.,148.,vP.y))*resin(vP)+pulse(vP)));
  float moss=smoothstep(.58,.82,fleck*.47+windNoise(vP.xz*.6+vP.y*.35)*.54+N.y*.10);
  c=mix(c,c*vec3(.54,1.19,.87),moss);
  float heart=(1.-smoothstep(9.,16.,length(vP.xz)))*(1.-smoothstep(12.,28.,vP.y));
  float grain=.78+.22*sin(2.*vP.y+3.5*fleck);
  c*=mix(vec3(1.),vec3(.29,.39,.61)*grain,heart);
  c+=vec3(.024,.053,.089)*heart*(.37+max(dot(n,vec3(-.6,.7,.22)),0.));
  float snow=smoothstep(.44,.72,N.y*.76+n.y*.24+fleck*.33)*vTint.y;
  c=mix(c,snowLight(vP,n,exposed,.78),max(snow,vTint.z));
  gl_FragColor=vec4(fog(c,vP),1.);
}`;

export interface Limb {anchor:V; a:number; size:number; order:number}
export interface Grove {layers:Limb[][]; feature:Limb; inside:V[][]; eaves:V[][]; stats:Record<string,number>}

// Some roots grow under the bank. Others become arches of their own with smaller curling
// roots wrapped round them. The bark varies both round the stem and along its length.
function elder(wood:Batch,rng:Random,x:number,z:number,h:number,w:number,hero:boolean,rime?:Rime) {
  const py=ground(x,z)-1;
  const angle=rng(0,TAU),bend=hero?1.1:h*.044;
  const trunk=(t:number)=>new V(x+bend*(Math.sin(t*8+angle)-Math.sin(angle))*t,
    py+h*t,z+bend*Math.sin(t*7)*t-(hero?smooth(.43,1,t)*1.11:0));
  const girth=(t:number)=>w*(.937*Math.pow(1-t,.86)+.008+.51*Math.exp(-19*t))
    *(hero?1+.046*Math.sin(21*t)+.024*Math.cos(55*t)+.015*Math.sin(97*t):1);
  const stem=Array.from({length:hero?65:33},(_,i)=>trunk(i/(hero?64:32)));
  wood.tube(stem,(t,a)=>girth(t)*(1+.061*Math.sin(8*a-15*t)+.037*Math.cos(13*a+10*t)+.11*Math.sin(4*a+t*4)),[.96,.86,0],
    hero?68:38,Math.round(w*1.85),.22);
  const count=hero?17:9;
  for(let j=0;j<count;j++){
    const a=TAU*(j+rng(-.25,.25))/count+(hero?(j===0?.22:j===1?.08:j===16?-.103:0):0);
    const reach=w*rng(3.0,5.4);
    const start=rng(.07,.25);
    const bulge=rng(.64,1.5)*w;
    const pivot=rng(-.48,.48);
    // Two great root fans part at the spring. Guide each sweep (and its offshoots)
    // around the packed hollow before meshing, so the bark stays round all the way down.
    const guide=(point:V,r:number)=>{
      if(!hero||point.z<7.5||point.y>ground(point.x,point.z)+9)return point;
      const sign=j<8?1:-1,margin=2.67+r+Math.sin(point.z*.72+j)*.27;
      const d=(point.x-trailX(point.z))*sign;
      point.x+=sign*smooth(7.5,11.3,point.z)*Math.max(0,margin-d);
      return point;
    };
    const foot=(t:number)=>{
      const r=w*.57+reach*t, d=a+pivot*Math.sin(t*Math.PI)+.11*Math.sin(t*6);
      const p=new V(x+Math.sin(d)*r,0,z+Math.cos(d)*r);
      p.y=ground(p.x,p.z)-w*.26+bulge*Math.sin(t*Math.PI)*(.42+.21*Math.cos(t*7+j));
      return p;
    };
    const path=spline([offset(trunk(start),a-.55,w*.47),offset(trunk(start*.58),a-.2,w*.85),
      offset(trunk(.043),a,w*1.08),foot(.31),foot(.47),foot(.72),foot(1)],24);
    const R=(t:number)=>w*(.02+.34*Math.pow(Math.sin(Math.PI*t),1.5)+.055*(1-t));
    if(hero)path.forEach((p,i)=>guide(p,R(i/24)*1.16));
    wood.tube(path,(t,b)=>R(t)*(1+.1*Math.sin(b*5+t*7)),[.9,1,0],hero?15:9,Math.ceil(.62*w),.27);
    const line=path.map((p,i)=>offset(p,a+i*.32,R(i/24)*.91,Math.sin(i*.56)*w*.1));
    if(hero)line.forEach((p,i)=>guide(p,R(i/24)*.32));
    wood.tube(hero?spline(line,56):line,t=>R(t)*.23,[1.2,1,0],hero?11:6,1,.3);
    if(rime&&path[11].z>1)for(let k=6;k<=17;k++){
      const local=R(k/24);
      const below=offset(path[k],0,local*.82,-local*.19);
      rime.tuft(below,local*(.97+.41*Math.sin(k*11.3+j)),k%4!==2);
    }
    if(hero||z>132) {
      const moss=random(71+j+Math.floor(z));
      // Smaller roots follow the large sweep, split and plunge back under the snow.
      for(let k=0;k<8;k++){
        const phase=(k+j*.29)*2.4, start=4+Math.floor(moss(0,9));
        const reach=Math.floor(moss(5,11)), sign=k%2===0?1:-1;
        const thread:V[]=[];
        for(let i=0;i<=reach;i++){
          const u=i/reach,l=start+i,b=phase+.31*i;
          const p=offset(path[l],a+Math.PI*.5,R(l/24)*Math.cos(b),R(l/24)*Math.sin(b));
          p.addScaledVector(polar(a+.6*sign),w*.55*u*u);
          p.y=mix(p.y,ground(p.x,p.z)-.35*u,smooth(.48,1,u));
          thread.push(p);
        }
        const strength=w*moss(.024,.086);
        if(hero)thread.forEach(p=>guide(p,strength*1.2));
        wood.tube(spline(thread,17),t=>strength*(.16+.91*Math.sin(Math.PI*t)),[1.,.97,0],6,1,.58);
      }
    }
    if(hero || j%2===0){
      const limb=foot(.61), end=offset(limb,a+.78,w*1.5);
      end.y=ground(end.x,end.z)-.3;
      wood.branch(spline([path[14],limb,offset(end,a,-w*.5,w*.24),end].map(p=>guide(p.clone(),w*.21)),10),w*.19,.06,[.8,1,0]);
    }
  }
  return trunk;
}

const across=(a:number,w:number,slope:number)=>polar(a+Math.PI/2,w*Math.cos(slope),w*Math.sin(slope));

// A narrow cone of open air above the spring. Its aperture falls with
// altitude: large, old limbs can cross in FRONT of it, young shoots behind it.
// Keep the actual ray to the star clear, not a vertical wedge of the crown.
function shaft(y:number) {
  const u=smooth(18,154,y);
  const depth=(158.6-y)/151.8;
  const radius=.42+6.63*Math.max(0,depth)**1.12+.27*(1-u)*Math.sin(y*.45);
  return {x:1.8*depth,z:13*depth+.4+1.13*depth,r:radius};
}
function gap(p:V){
  const {x,z,r}=shaft(p.y);
  return Math.hypot(p.x-x,p.z-z)-r;
}
class Canopy extends Sprays {
  override add(p:V,end:V,side:V,arch:number,sag:number,open:number,snow:number,seed:number,kind:number){
    if(Math.abs(p.x)<26&&p.z> -8&&p.z<34){
      const d=shaft(p.y),dx=end.x-p.x,dz=end.z-p.z;
      const t=Math.max(0,Math.min(1,((d.x-p.x)*dx+(d.z-p.z)*dz)/(dx*dx+dz*dz+.0001)));
      const q=p.clone().lerp(end,t);
      const lip=(.42+.11*seed)*Math.hypot(side.x,side.z);
      if(gap(q)<lip)return;
    }
    super.add(p,end,side,arch,sag,open,snow,seed,kind);
  }
}

// Snow pulls the lower fans down. Newer tips at the summit sweep upwards.
// The inner forks travel around the little skylight, then branch across it.
// Draw them from a separate seed so they don't move the carved ornaments.
function leaderFans(wood:Batch,needles:Sprays,trunk:(t:number)=>V,eaves:V[][]) {
  const rng=random(313493);
  let count=0;
  for(let y=23.4;y<154;y+=rng(.61,1.26)*mix(3.91,.49,smooth(68,156,y))){
    const high=smooth(70,152,y),r=crown(y),slot=shaft(y);
    const side=count++%2?1:-1;
    const p=trunk((y-4.7)/149.3);
    const h=Math.max(.86,r*rng(.56,.92)),dip=h*mix(rng(.09,.24),rng(-.29,.06),high);
    const target=rng(-.42,.37);
    // The elbow grows to one side of the light well. The outer branches
    // can then hang across one another when seen from the brook.
    const elbow=slot.x+side*slot.r*rng(1.39,1.76);
    const knee=new V(elbow,y-dip*.15,slot.z);
    const shoulder=p.clone().lerp(knee,.53);shoulder.x+=side*slot.r*.43;
    const middle=new V(elbow*.84+target*h*.13,y-dip*.57,
      Math.max(h*.69,slot.z+slot.r*1.46));
    const tip=new V(target*h+p.x*.52,y-dip+h*rng(.015,.14),Math.max(h,middle.z*1.14));
    const spine=spline([p,shoulder,knee,middle,tip],12);
    const thick=Math.max(.022,h*.014);
    if(y<76)eaves.push(spine.slice(3,9).map((p,k)=>offset(p,0,0,-thick*(.72-.071*k))));
    wood.tube(spine,t=>thick*(.08+(1-t)**1.25),[.69,1,0],5,1,.43);
    for(let j=3;j<=12;j++){
      const origin=spine[j],u=j/12;
      const shade=.41+.51*u;
      for(let s=-1;s<=1;s+=2){
        const a=s*rng(.54,1.38)+(target-.1)*u;
        const L=h*(.155+.198*(1-u))*rng(.71,1.42)+.12;
        const fall=L*mix(rng(-.83,-.25),rng(-.23,.49),high);
        const end=offset(origin,a,L,fall);
        const mid=offset(origin,a+s*.08,L*.52,fall*.4+L*.1);
        if(j%3===2&&gap(mid)>thick&&gap(end)>thick)
          wood.branch([origin,mid,end],thick*.36,.012,[.66,1,0],4);
        needles.add(origin,end,across(a,L*rng(.72,1.),rng(-.55,.54)),L*.116,L*.54,shade,.89,rng(),j%2);
        for(let k=0;k<4;k++){
          const q=(k+.57)/4;
          const base=origin.clone().lerp(end,q);base.y+=L*.46*q*(1-q);
          const b=a+(k%2?.64:-.89)*s+rng(-.36,.36);
          const len=L*rng(.47,.83)*(1-q*.39);
          const last=offset(base,b,len,len*(rng(-1.08,-.31)+high*.65));
          needles.add(base,last,across(b,len*.84,rng(-.77,.87)),len*.13,len*.21,
            shade*rng(.86,1.17),rng(.53,.94),rng(),k%2);
        }
      }
    }
  }
  return count;
}

function worldTree(wood:Batch,sprays:Sprays,rng:Random,rime:Rime) {
  const trunk=elder(wood,rng,0,0,TREE-ground(0,0)+1,8.05,true,rime);
  const layers:Limb[][]=[],inside:V[][]=[];
  let feature:Limb|undefined;
  const levels=32;
  for(let k=0;k<levels;k++){
    const f=k/(levels-1), height=mix(29,152.7,1-Math.pow(1-f,1.26));
    const reach=crown(height), first=k*2.4+rng(-.15,.15), count=Math.floor(13-f*6);
    const layer:Limb[]=[];
    for(let j=0;j<count;j++){
      const special=k===2&&j===0;
      const a=special?-.07:first+TAU*(j+rng(-.17,.17))/count;
      const sign=rng(-.19,.19);
      const radius=reach*(special?1.47:rng(.82,1.12));
      const start=trunk((height-4.7)/149.3);
      start.y+=rng(-1,1)*(1-f*.6);
      const load=mix(.26,.02,f)+rng(-.075,.048);
      const tip=rng(.11,.21)+.32*f*f;
      const skylight=shaft(height);
      const line=new V(skylight.x,height,skylight.z).sub(start);
      const delta=a-Math.atan2(line.x,line.z),side=Math.atan2(Math.sin(delta),Math.cos(delta));
      const turn=Math.sign(side)*(1.18+.11*Math.sin(3*k+j))*(1-.22*smooth(95,152,height))*Math.max(0,1-Math.abs(side)/1.78);
      const bow=(t:number)=>{
        const angle=a+sign*(t-.5)+.022*Math.sin(t*8+j)+turn*(1-smooth(line.length()+1,line.length()+17,radius*t));
        const y=radius*(tip*t**4 - load*Math.pow(t,1.24) + .028*Math.sin(6.28*t));
        return offset(start,angle,radius*t,y);
      };
      const R=(t:number)=>.047+radius*.034*(1-t)**1.12;
      wood.tube(Array.from({length:13},(_,i)=>bow(i/12)),R,[.84,1,0],8,Math.ceil(radius*.069),.32);
      if(k<23&&Math.cos(a)>.52){
        // Sockets on the underside, not just the exposed tips. Each group
        // follows its own limb and keeps the actual thickness of that limb.
        const points=[.235,.31,.41,.52,.66,.8].map(t=>{
          const p=bow(t);p.y-=R(t)*.74;
          return p;
        });
        inside.push(points);
      }
      const density=Math.floor(9+radius*.36);
      for(let b=0;b<density;b++){
        const t=.17+.81*b/density;
        const p=bow(t), wide=radius*(.085+.24*(1-t)**.65);
        for(const s of [-1,1]){
          const theta=a+s*rng(.7,1.32);
          const len=wide*rng(.7,1.27);
          const dy=len*rng(-.58,.13)+f*f*len*.65;
          const end=offset(p,theta,len,dy);
          const mid=offset(p,theta+s*.09,len*.5,dy*.27+len*.085);
          const strength=.32+t*.68;
          if(b%2===0&&radius>9&&gap(mid)>.08&&gap(end)>.08)wood.branch([p,mid,end],R(t)*.43,.035,[.86,1,0],4);
          sprays.add(p,end,across(theta,len*.75,s*rng(.12,.48)),len*.105,len*.59,strength,.83,rng(),rng()<.5?0:1);
          // Pendant branchlets are individually oriented. Undersides show through the snow.
          const fingers=radius>12?5:3;
          for(let n=0;n<fingers;n++){
            const q=(n+.4)/fingers, point=p.clone().lerp(end,q);
            point.y+=len*.41*q*(1-q);
            const fan=theta+(n%2?-.76:.65)*s*(1.35-q)+rng(-.28,.24);
            const length=(.37+.24*(1-q))*len*rng(.59,1.03);
            const dip=rng(-1.4,-.3)+f*f;
            const e=offset(point,fan,length*.72,dip*length);
            if(k<2&&b%3===0&&n===3&&e.z>11&&e.z<41&&Math.abs(e.x)<29) {
              if(gap(e)>0)rime.tuft(point.clone().lerp(e,.91),1.65+.78*Math.sin(j*1.8+b),b%4!==0);
            }
            sprays.add(point,e,across(fan,length*rng(.52,.91),rng(-.9,.9)),length*.07,length*.25,
              strength*.91,rng(.39,.97),rng(),n%2);
          }
        }
        const h=radius*(.14-.035*t);
        sprays.add(p,offset(p,a,h*.89,h*rng(.10,.53)),across(a,h*.64,rng(-.3,.3)),h*.15,h*.41,strengthAt(t),1,rng(),b%2);
      }
      const anchor=bow(.93), limb={anchor,a,size:radius,order:k};
      if(k<3&&anchor.z>13){
        for(let i=0;i<7;i++){
          const u=.78+i*.036;
          const sock=bow(u);
          sock.y-=R(u)*.58;
          rime.tuft(sock,(1.4+.67*Math.sin(i*2.4+j))*(special?.56:1.1),i%4!==0);
        }
      }
      if(special) {
        feature=limb;
        // Follow the bowed tip all the way to the knot holding the rosette.
        const knot=offset(anchor,-.062,3.56,.01);
        wood.branch(spline([bow(.917),anchor,offset(knot,a,-.48,.0),knot],13),.19,.061,[.97,1,0],9);
      }
      layer.push(limb);
    }
    layers.push(layer);
  }
  for(let j=0;j<240;j++){
    const a=rng(0,TAU), y=rng(140,154), h=(154-y)*.24+.95;
    const p=trunk((y-4.7)/149.3);
    sprays.add(p,offset(p,a,h*rng(.64,1.4),h*rng(-.15,1.25)),across(a,h*.88,rng(-.7,.7)),h*.19,h*.28,.95,.91,rng(),j%2);
  }
  if(!feature) throw Error('Missing the near branch');
  const eaves:V[][]=[];
  const leaders=leaderFans(wood,sprays,trunk,eaves);
  return {layers,feature,inside,leaders,eaves};
}
function strengthAt(t:number){return .45+t*.55}

function fir(wood:Batch, sprays:Sprays, rng:Random, x:number, z:number, h:number, w:number, ancient=false) {
  const foot=new V(x,ground(x,z)-.49,z);
  const stem=ancient?elder(wood,rng,x,z,h,w*.23,false):(t:number)=>offset(foot,0,0,h*t);
  if(!ancient)wood.branch([foot,stem(.46),stem(1)],.019*h,.011,[.64,1,0],6);
  const tiers=ancient?20:Math.floor(9+h*.23);
  for(let k=0;k<tiers;k++){
    const f=(k+.2)/tiers, t=mix(ancient?.36:.11,.99,f);
    const a=rng(0,TAU);
    const r=(w*(1-f)**.78+.019*h)*(ancient && z>125?.78:1);
    const count=ancient?7:5;
    for(let j=0;j<count;j++){
      const theta=a+TAU*(j+rng(-.2,.2))/count, len=r*rng(.67,1.20);
      const point=stem(t+rng(-.02,.02)), dy=len*(mix(-.57,.42,t*t)+rng(-.19,.18));
      const end=offset(point,theta,len,dy);
      const middle=point.clone().lerp(end,.49);middle.y+=len*.126;
      if((ancient||k%3===0)&&h>9)wood.branch([point,middle,end],.03*r,.018,[.81,1,0],4);
      sprays.add(point,end,across(theta,len*.69,rng(-.34,.34)),len*.13,len*.58,.65+t*.35,.95,rng(),j%2);
      if(ancient||h<10||k%2===0){
        for(let u=0;u<(ancient?7:3);u++){
          const f=(u+.5)/(ancient?7:3), sub=point.clone().lerp(end,f);
          sub.y+=len*f*(1-f)*.52;
          const turn=theta+(u%2?.88:-.88), d=len*rng(.23,.54);
          sprays.add(sub,offset(sub,turn,d,rng(-1.25,-.09)*d),across(turn,d*.7,rng(-.89,.89)),d*.13,d*.24,
            .6+t*.4,rng(.54,.96),rng(),u%2);
        }
      }
    }
  }
}

export function plantForest(scene:Scene,uniforms:Uniforms,bed:SnowBed):Grove {
  const wood=new Batch(true), limb=new Canopy(), front=new Sprays(bed), back=new Sprays();
  const rng=random(121225);
  const rime=new Rime();
  const hero=worldTree(wood,limb,rng,rime);
  nursery(wood,front,rime);
  rime.build(scene,uniforms);
  const trees:{x:number;z:number;r:number}[]=[];
  for(const [i,{x,z}] of anchors.entries()){
    if(i===0)continue;
    const height=rng(56,78);
    fir(wood,front,rng,x,z,height,rng(13,18),true);
    trees.push({x,z,r:11});
  }
  function add(x:number,z:number,h:number,w:number) {
    if(bank(x,z)<1.6&&z>30)return;
    if(verge(x,z)<2.5+w*1.35||wildlifeSpace(x,z,w*.9))return;
    if(z>80 && (Math.abs(x)-w*.91)/(203-z)<.37 && h>12) return;
    if(trees.some(p=>(p.x-x)**2+(p.z-z)**2<(p.r+w*.47)**2))return;
    trees.push({x,z,r:w*.46});
    fir(wood,front,rng,x,z,h,w);
  }
  for(const side of [-1,1]){
    for(let i=0;i<112;i++){
      const z=rng(-50,201), clearance=z>39?11+Math.min(1,(201-z)/62)*.21*(201-z):42;
      const x=side*(clearance+rng(0,67));
      if(z>29&&z<85&&Math.abs(x)<38)continue;
      const h=rng(9,44);
      add(x,z,h,h*rng(.15,.24));
    }
    for(let i=0;i<60;i++){
      const z=rng(35,192), x=side*rng(9,41);
      if(Math.abs(x)<14&&z>170)continue;
      const h=rng(1.35,8.9);
      add(x,z,h,h*rng(.19,.32));
    }
  }
  const drift=random(12124);
  // Close the forest behind the walker as well. A full turn should reveal a wood.
  for(let i=0;i<146;i++){
    const x=drift(-59,81),z=drift(200,271),h=drift(11,57),w=h*drift(.139,.24);
    if(bank(x,z)<1.2||verge(x,z)<3+w*1.19||wildlifeSpace(x,z,w))continue;
    if(trees.some(t=>Math.hypot(t.x-x,t.z-z)<t.r+w*.43))continue;
    trees.push({x,z,r:.52*w});fir(wood,front,drift,x,z,h,w);
  }
  for(let i=0;i<65;i++){
    const side=i%2?1:-1,z=drift(192,233),x=trailX(z)+side*drift(3.36,12.4),h=drift(1.44,8.85),w=h*.253;
    if(verge(x,z)<2.4+w*1.29||bank(x,z)<1||wildlifeSpace(x,z,w*1.27))continue;
    trees.push({x,z,r:.46*w});fir(wood,front,drift,x,z,h,w);
  }
  // Rows on the far slopes keep their own world parallax, even from above the canopy.
  let distant=0;
  for(let j=0;j<6000;j++){
    const x=rng(-433,433),z=rng(-447,353);
    if(Math.abs(x)<83&&z>-59&&z<258)continue;
    const h=rng(15,55), a=rng(-.65,.65);
    const base=new V(x,ground(x,z)-.116*h,z);
    const wide=h*rng(.35,.57);
    for(let i=0;i<2;i++)
      back.upright(base,h*1.18,wide,a+i*Math.PI/2,2+j%2,rng(.67,1.15),Math.cos(a)*h*.03);
    distant++;
  }
  pieces(surface(scene,'Spiral grain · heartwood and roots',wood.geometry(),uniforms,plain,bark),wood.shapes,54,0,12);
  limb.build(scene,uniforms,'World tree · pendent branchlets',3,2);
  front.build(scene,uniforms,'Grove · rims and saplings');
  back.build(scene,uniforms,'Northern ridge',1,1);
  return {...hero,stats:{trunks:trees.length+1+veil.length+shelters.length,distant,whorls:hero.layers.length,
    boughs:hero.layers.flat().length+hero.leaders,sprays:limb.count+front.count}};
}
