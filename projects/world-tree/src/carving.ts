// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The carver's units are one radius of the pendant. All paths are in the plane of its
// face with a third coordinate for over/under crossings, seed scales and suspended drops.
import {DoubleSide,DynamicDrawUsage,InstancedMesh,Matrix4,ShaderMaterial,Sphere,type Scene} from 'three';
import {onView} from './detail';
import {random,TAU,TOP} from './land';
import {Batch,V,spline,offset,type Tint,type Uniforms} from './model';
import {fragment,air} from './light';
import {inlay} from './inlay';
import {jewel,ray,recesses,rowan} from './lapidary';
import type {Grove} from './forest';
import {Glow,pearl,glacier} from './weather';

const ash:Tint=[0,.76,0], heartwood:Tint=[0,.42,0], rim:Tint=[1,.95,0];
const sap:Tint=[2,1,0], frost:Tint=[3,1,0], pip:Tint=[4,1,0], leaf:Tint=[5,1,0], vein:Tint=[6,.9,0];

const DROP=4.18,starRadius=5.3;
const vertex=air+/* glsl */`
attribute vec3 tint;
#ifdef CLOSE_CARVING
attribute float shelter;
varying vec4 vRest;
varying float vShelter;
#endif
varying vec3 vP,vN,vTint;
varying vec2 vUv;
void main(){
  vec3 pivot=instanceMatrix[3].xyz;
  float width=length(instanceMatrix[0].xyz);
  float phase=dot(pivot,vec3(.61,.27,.54));
  float breeze=(.48+.52*gustAt(pivot.xz))*uWind.z;
  float swing=breeze*.014*sin(phase+uTime*1.8/sqrt(width))+.004*breeze;
  float turn=.081*sin(phase+uTime*.79)+.024*breeze;
  if (pivot.y>155.) {swing=0.; turn=0.;}
  mat3 tilt=mat3(cos(swing),sin(swing),0.,-sin(swing),cos(swing),0.,0.,0.,1.);
  mat3 swivel=mat3(cos(turn),0.,-sin(turn),0.,1.,0.,sin(turn),0.,cos(turn));
  mat3 frame=tilt*mat3(instanceMatrix)*swivel;
  vP=pivot+frame*position;
  #ifdef CLOSE_CARVING
    vRest=pivot.y>155.?vec4(position/${starRadius},1.):vec4(position+vec3(0.,${DROP},0.),0.);
    vShelter=shelter;
  #endif
  vN=normalize(frame*normal);vTint=tint;vUv=uv;
  gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
}`;
const carved = fragment + /* glsl */`
void main(){
  vec3 normal=normalize(vN);
  vec3 v=normalize(cameraPosition-vP);
  if(dot(normal,v)<0.)normal=-normal;
  vec2 uv=vUv*vec2(1.3,.92);
  vec3 wood=texture2D(tBark,uv).rgb;
  vec3 detail=texture2D(tBarkN,uv).rgb*2.-1.;
  vec3 n=mapped(normal,vP,uv,detail,.32);
  vec3 sun=normalize(vec3(.45,.73,.62));
  float kind=vTint.x;
  float front=max(.0,dot(n,sun)), light=front*.85+.26;
  float r=pow(max(0.,1.-abs(dot(normal,v))),2.);
  float glint=pow(max(dot(normalize(v+sun),n),0.),36.);
  float vein=.5+.5*sin(95.*vUv.x+4.*sin(3.*vUv.y)+wood.r*12.);
  float variation=(.52+wood.r*2.35+vein*.24)*vTint.y;
  float response=pulse(vP);
  vec3 c=vec3(.364,.128,.032)*variation*light+vec3(.36,.205,.08)*glint+silver*r*.051;
  if(kind>.5) c=vec3(.692,.382,.11)*variation*light+vec3(1.,.89,.59)*glint+r*gold*.32;
  if(kind>1.5){
    vec3 facet=normalize(cross(dFdx(vP),dFdy(vP)));
    float shine=pow(max(0.,dot(reflect(-v,facet),sun)),12.);
    float grain=windNoise(vP.xy*6.+vP.z)*.48+windNoise(vP.yz*23.)*.18;
    float trap=.53+.47*sin(dot(facet,vec3(8.,6.,17.))+vP.y*4.);
    c=vec3(1.,.274,.037)*(.32+grain+trap*.78)*(.25+.71*(1.-r))+vec3(1.,.77,.27)*(shine+.19*r);
    if(kind>2.5)c=mix(vec3(.019,.119,.191),vec3(.49,.94,1.36),trap*.65+grain*.22+r*.5)+vec3(.71,.92,1.)*shine;
  }
  if(kind>3.5)c=vec3(.48,.016,.011)*(.14+front)*(.81+.6*wood.r)+vec3(.52,.29,.22)*glint+gold*r*.067;
  if(kind>4.5){
    float stalk=exp(-35.*abs(vUv.x-.5));
    float ribs=pow(.5+.5*cos(44.*vUv.y-26.*abs(vUv.x-.5)),8.);
    c=vec3(.017,.103,.057)*(.51+front)*variation+silver*glint*.18;
    c+=vec3(.044,.126,.069)*(.71*stalk+.28*ribs)*(.7+front*.36);
  }
  if(kind>5.5)c=vec3(2.1,1.18,.28)*(.7+front*.25);
  c+=gold*response*(.9+front*.82);
  gl_FragColor=vec4(fog(c,vP),1.);
}`;

const curve=(n:number, fn:(t:number)=>V) => Array.from({length:n+1},(_,i)=>fn(i/n));
const radial=(a:number,r:number,z=0)=>new V(Math.sin(a)*r,Math.cos(a)*r,z);
const circle=(b:Batch,centre:V,r:number,thick:number,tint:Tint,n=32,sides=6)=>{
  b.tube(curve(n,t=>radial(t*TAU,r).add(centre)),(t,a)=>thick*(sides>9?1+.032*Math.cos(t*TAU*31.+1.8*Math.sin(a*3.))+.019*Math.cos(a*6.):1),tint,sides,sides>9?1:.38,1.4);
};
const drop=(b:Batch,place:V,r:number,h:number,tint:Tint,facets=7)=>{
  const path=[-.99,-.43,.26,.72,1].map(d=>place.clone().add(new V(0,d*h,0)));
  const widths=[.003,.63,1,.65,.007];
  b.tube(path,t=>widths[Math.round(t*4)]*r,tint,facets);
};

// A folded blade with a raised midrib, toothed edge and irregular, gently curled tip.
function leaflet(b:Batch,from:V,to:V,wide:number,roll:number) {
  const axis=to.clone().sub(from);
  const side=new V(-axis.y,axis.x,roll*.12).normalize();
  const steps=18;
  for(let j=0;j<=steps;j++){
    const t=j/steps, span=wide*(.01+Math.sin(t*Math.PI)**.82)*(j%2?.82+.065*Math.sin(j+roll*7.):1.);
    for(let i=0;i<=4;i++){
      const u=(i-2)*.5;
      const p=from.clone().lerp(to,t).addScaledVector(side,span*u+.021*Math.sin(t*Math.PI)*roll);
      p.z+=span*(.83-.52*Math.abs(u)+.57*roll*u)+t*t*.066*roll+.006*u*Math.sin(t*14.+roll*5.);
      const n=new V(0,0,1).addScaledVector(side,u*.53-roll*.48+.16*Math.sin(14*t+roll));
      n.addScaledVector(axis,t*1.55-.45-.71*roll).normalize();
      const id=b.length;
      b.point(p,n,i*.25,t,leaf);
      if(i&&j)b.quad(id-6,id-5,id,id-1);
    }
  }
  b.tube(curve(8,t=>{
    const span=wide*(.01+Math.sin(t*Math.PI)**.82);
    const p=from.clone().lerp(to,t).addScaledVector(side,.021*Math.sin(t*Math.PI)*roll);
    p.z+=span*.83+t*t*.066*roll+.0016;
    return p;
  }),t=>.0024*(1-t)+.00049,[5,1,.45],4);
}

// Two braided roots wrap round the hanging thread, then separate to cradle the seed.
function cord(b:Batch,high:boolean) {
  const path=curve(high?124:6,t=>new V(.012*Math.sin(t*6.28),-3.2*t,0));
  b.branch(path,.017,.018,heartwood,high?8:4);
  if(high) for(let j=0;j<2;j++){
    b.tube(path.map((p,i)=>offset(p,i*.72+j*Math.PI,.017)),()=>.009,j?rim:ash,6);
    for(let i=0;i<9;i++){
      const y=-3.09+i*.195;
      const p=new V(.0,y,0);
      if(i%3===0)b.ellipsoid(p,new V(.072,.094,.072),i===3?frost:pip,9,7);
      b.tube([new V(0,y-.03,0),new V(0,y+.03,0)],()=>.034,rim,8);
    }
  }
  circle(b,new V(0,-3.13,0),.108,.032,rim,16);
}
const centre=new V(0,-DROP,0);

function rose(high:boolean) {
  const b=new Batch();
  cord(b,high);
  const rng=random(629);
  const n=high?104:20;
  const ring=(r:number,thick:number,mat:Tint,z:number)=>circle(b,new V(0,-DROP,z),r,thick,mat,n,high?16:5);
  ring(.94,.058,ash,0);
  ring(.86,.018,rim,0);
  ring(.269,.04,rim,.025);
  if(high){
    ring(.235,.013,heartwood,.071);ring(.215,.012,rim,.081);
    ring(.893,.0072,heartwood,.025);ring(.883,.0052,rim,.028);
    ring(.858,.0067,vein,.015);
    // Small, staggered granules along the inner bezel.
    for(let i=0;i<42;i++){
      const p=radial(TAU*i/42,.252,.069).add(centre);
      b.ellipsoid(p,new V(.012,.012,.011),i%7?rim:vein,7,5);
    }
  }
  const petals=6;
  for(let j=0;j<petals;j++){
    const a=j*TAU/petals;
    // Pointed ash leaves. Their two returning veins pass behind the adjacent leaves.
    const arc=(angle:number,r:number,z:number)=>radial(angle,r,z).add(centre);
    const leafShape=(side:number,t:number,d=0)=>arc(a+side*.49*Math.sin(t*Math.PI),
      .226+.72*t,.073*side*Math.sin(t*TAU)+d);
    if(high){
      // Wooden tendrils meet in a little gilded clasp. Close the exposed
      // ends with raised granules and let each hook support its weight.
      const collar=arc(a,.415,.027),tail=arc(a,.565,.065);
      b.ellipsoid(collar,new V(.037,.037,.039),rim,11,8);
      b.ellipsoid(arc(a,.415,.063),new V(.022,.022,.017),[0,.58,0],10,6);
      b.ellipsoid(arc(a,.415,.078),new V(.012,.012,.008),vein,8,5);
      b.ellipsoid(tail,new V(.021,.021,.019),rim,9,7);
      b.ellipsoid(arc(a,.56,.052),new V(.016,.017,.016),rim,8,6);
      const pin=arc(a,.225,.081);
      const clamp=arc(a,.182,.136);
      b.tube(spline([arc(a,.299,.03),pin,clamp],11),t=>.024-.013*t,rim,8);
      b.ellipsoid(clamp,new V(.013,.013,.014),rim,8,6);
      // The little curls are tied back to the outside ring.
      b.branch([arc(a,.691,.047),arc(a,.859,.004)],.014,.01,rim,7);
      b.ellipsoid(arc(a,.704,.046),new V(.026,.026,.021),rim,8,6);
    }
    for(const side of [-1,1]){
      b.tube(curve(high?34:6,t=>leafShape(side,t)),
        (t,u)=>(.036+.024*Math.sin(Math.PI*t))*(high?1.+.039*Math.sin(t*21.+u*4.+j):1.),
        ash,high?14:4,high?1:.5,2.5);
      if(high){
        b.tube(curve(34,t=>leafShape(side,t,.036+.023*Math.sin(t*Math.PI))),t=>.005+.003*Math.sin(t*Math.PI),rim,7);
        b.tube(curve(36,t=>{
          const p=arc(a,.59,.026), rad=.175*(1.-t*.84);
          const angle=a+side*(Math.PI+t*TAU*1.07);
          return p.add(radial(angle,rad,.038*t));
        }),t=>.028*(1.-t*.62),side>0?rim:heartwood,10);
      }
    }
    if(high){
      const stud=arc(a,.929,.066);
      circle(b,stud,.069,.014,rim,24,8);
      jewel(b,stud,new V(.069,.071,.061),sap,9,0,a);
    }else b.ellipsoid(arc(a,.929,.016),new V(.074,.073,.067),sap,5,4);
    if(high){
      const p=arc(a+Math.PI/6,.776,0);
      jewel(b,p,new V(.051,.058,.065),frost,9,0,a);
      const tri=arc(a+Math.PI/6,.964,.018);
      b.tube([p,tri],()=>.014,rim,5);
      // Rowan sprays, still holding their deep red berries.
      for(const s of [-1,1]){
        const base=arc(a,.94,.025);
        const tip=arc(a+s*.195,1.18,.026);
        b.branch([base,arc(a+s*.092,1.08,.02),tip],.022,.006,ash);
        for(let i=0;i<4;i++) {
          const p=arc(a+s*(.049+i*.044),1.044+i*.041,.038+(i%2)*.052);
          const seed=arc(a+s*(.011+i*.051+rng(-.028,.028)),1.064+i*.057+rng(-.025,.028),.048+(i%2)*.063);
          b.branch([p,seed],.012,.01,ash,5);
          rowan(b,seed,.052*rng(.84,1.22),a+.91*i*s,.57*Math.cos(a+i*4.7),.93+.26*Math.sin(8.11*i+s+a));
          leaflet(b,p,arc(a+s*(.27+i*.035+.023*Math.sin(a+i)),1.035+i*.04,.04),
            .056+.012*Math.cos(i+a),Math.sin(i*3.4+a+s));
        }
      }
    }
  }
  if(high)jewel(b,centre.clone().add(new V(0,0,.069)),new V(.21,.223,.142),[2,1,2],16,.13,.15);
  else drop(b,centre.clone().add(new V(0,0,.027)),.209,.252,sap,6);
  if(high){
    for(let i=0;i<2;i++) {
      const wire=curve(360,t=>radial(t*TAU,.947+.035*Math.sin(t*TAU*30+i*Math.PI),
          .052+.012*Math.cos(t*TAU*30+i*Math.PI)).add(centre));
      b.tube(wire,()=>.0087,i?rim:heartwood,7);
    }
    // A twisted cord of beaten gold and a row of flush pinheads.
    for(let i=0;i<60;i++){
      const a=TAU*(i+.5)/60,p=radial(a,.948,.059).add(centre);
      b.ellipsoid(p,new V(.0084,.0084,.0084),i%5===2?vein:rim,6,4);
    }
    for(let i=-3;i<=3;i++){
      const a=Math.PI+.245*i, start=radial(a,.94).add(centre);
      const length=(.46-.07*Math.abs(i))*rng(.81,1.14);
      b.branch([start,start.clone().add(new V(0,-length,0))],.009,.008,rim,5);
      const p=start.clone().add(new V(0,-length,0));
      b.ellipsoid(p,new V(.043,.052,.043),rim,12,8);
      const pendant=p.clone().add(new V(0,-length*.75,0));
      b.tube([p,p.clone().add(new V(0,-.058,0))],t=>.028+t*.036,rim,12);
      b.ellipsoid(p.clone().add(new V(0,-.055,0)),new V(.07,.013,.061),rim,12,6);
      jewel(b,pendant,new V(.083,length*.69,.078),[i%2?3:2,1,3],10,.33,i*.74);
    }
  }else drop(b,new V(0,-DROP-1.14,.0),.08,.21,frost);
  return b;
}

function cone() {
  const b=new Batch();cord(b,false);
  b.ellipsoid(centre,new V(.51,1.02,.51),heartwood,9,9);
  for(let i=0;i<7;i++){
    const t=(i+.5)/7, r=.29+.29*Math.sin(Math.PI*t);
    for(let j=0;j<8;j++){
      const a=TAU*(j+i*.45)/8;
      const p=offset(centre,a,r*.47,.93-t*1.85);
      const tip=offset(p,a,r*.92,-.31);
      b.tube([p,offset(p,a,r*.61,-.26),tip],u=>.038+.15*Math.sin(u*Math.PI),i%2?ash:rim,5,.5,1.,.66);
      if(i%2)b.ellipsoid(tip,new V(.054,.059,.054),sap,5,4);
    }
  }
  drop(b,new V(0,-DROP-1.13,0),.095,.26,sap);
  return b;
}
// A split fir cone. Ribs peel back from a drop of gold sap. The outer whorl
// projects past the foot so it also reads as a carved snowflake viewed from below.
function seedpod(){
  const b=new Batch();cord(b,false);
  drop(b,centre,.52,1.12,sap,10);
  for(let j=0;j<8;j++){
    const a=TAU*j/8;
    const hull=curve(13,t=>offset(centre,a+.72*t,.045+.795*Math.sin(Math.PI*t)**.79,1.21-2.41*t));
    b.tube(hull,t=>.037+.056*Math.sin(t*Math.PI),j%2?heartwood:ash,6);
    b.tube(hull.map((p,i)=>offset(p,a+i*.056,.072)),()=>.016,vein,4);
    const dent=offset(centre,a+.65,.78,-.64);
    b.branch([hull[8],dent,offset(dent,a+.62,.27,-.082)],.041,.004,rim,5);
    drop(b,dent,.081,.218,j%2?frost:sap);
  }
  for(const y of [-.93,.96]){
    b.tube(curve(28,t=>offset(centre,t*TAU,.48,y)),()=>.037,rim,6);
  }
  drop(b,offset(centre,0,0,-1.3),.128,.32,frost);
  return b;
}
function star(size:number,top=false,inset=false) {
  const b=new Batch();
  if(!top)cord(b,false);
  const c=top?new V():centre, arms=top?8:6;
  const p=(a:number,r:number,z=0)=>radial(a,r*size,z*size).add(c);
  for(let i=0;i<arms;i++){
    const a=i*TAU/arms;
    const k=(i%2&&top?.74:1);
    const point=(r:number,z=0)=>p(a,r*k,z);
    const r=size*k;
    if(inset)ray(b,a,r,i);
    else b.tube([point(.02),point(.32),point(.62),point(1.12)],
      t=>r*[.04,.129,.058,.002][Math.round(t*3)],frost,6);
    for(const s of [-1,1]){
      const line=[point(.08,.06),p(a+s*.285,.412*k,.11),point(.92,.033),point(1.12)];
      if(inset){
        // The steps in the cut echo the perimeter. The gold wire is sunk in
        // an ash rail with two tiny ridges burnished free of bark.
        const rail=[point(.082,.067),p(a+s*.289,.406*k,.076),point(.928,.052),point(1.12,.001)];
        const route=rail.slice(0,-1).flatMap((p,i)=>curve(9,t=>p.clone().lerp(rail[i+1],t)).slice(0,-1)).concat(rail[3]);
        b.tube(route,(t,u)=>r*(.032-.028*t)*(1.+.049*Math.sin(u*5.+t*7.)),ash,12,1,.34);
        const wire=route.map((p,j)=>p.clone().add(new V(0,0,r*(.03-.028*j/27))));
        b.branch(wire,r*.016,r*.0024,rim,10);
        const tangent=new V(Math.cos(a),-Math.sin(a),0);
        b.tube(wire.map((p,j)=>p.clone().addScaledVector(tangent,s*r*.022*(1.-j/27))),
          t=>r*(.0055-.0048*t),vein,6);
      }else b.branch(line,r*.038,r*.005,rim,5);
      if(top) {
        const t=spline(line,16);
        if(!inset)b.branch(t,r*.016,r*.003,vein);
        const a2=a+s*TAU/arms;
        b.tube(spline([point(.47,.0),p(a+s*.31,.307,.031),p(a2,.52)],12),t=>size*(.008+.016*Math.sin(t*Math.PI)),rim,inset?10:6);
      }
      for(const f of [.53,.71]){
        const tip=p(a+s*.21,(f+.17)*k,.0);
        if(inset){
          const root=point(f);
          b.tube([root,root.clone().lerp(tip,.35),root.clone().lerp(tip,.62),tip],
            u=>r*[.019,.029,.016,.0002][Math.round(u*3)],frost,7);
        }else b.branch([point(f),tip],r*.039,.003,frost);
      }
    }
    if(top){
      const t=curve(17,u=>p(a+Math.sin(u*Math.PI)*.32,.12+((inset?(i%2?.818:1.084):.8)-.12)*u,
        inset?-.12*(1-u):-.1));
      b.branch(t,r*.047,r*.009,ash,inset?12:6);
      if(inset){
        b.tube(t.map((q,j)=>q.clone().add(new V(0,0,r*(.047-.038*j/17)))),
          u=>r*(.008-.005*u),rim,7);
        const pin=p(a+.391,.335,.073);
        circle(b,pin,size*.024,size*.007,rim,16,6);
        jewel(b,pin,new V(.021,.021,.024).multiplyScalar(size),sap,8,0,a);
      }
    }
  }
  if(inset){
    circle(b,new V(0,0,size*.108),size*.183,size*.027,heartwood,72,14);
    circle(b,new V(0,0,size*.131),size*.181,size*.014,rim,72,12);
    circle(b,new V(0,0,size*.143),size*.158,size*.006,vein,72,8);
    for(let i=0;i<32;i++){
      const a=TAU*i/32,q=p(a,.176,.15);
      if(i%4===0){
        const cap=p(a,.127,.196);
        b.branch([p(a,.206,.099),q,cap],size*.023,size*.009,rim,9);
        b.ellipsoid(cap,new V(.013,.014,.014).multiplyScalar(size),rim,9,7);
      }else b.ellipsoid(q,new V(.009,.009,.011).multiplyScalar(size),rim,8,6);
    }
    jewel(b,p(0,0,.124),new V(.158,.165,.112).multiplyScalar(size),[2,1,2],16,.036,.19);
  }else{
    circle(b,c,size*.188,size*.039,rim,36);
    drop(b,c,size*.18,size*.21,sap,12);
  }
  if(top){
    for(const s of [-1,1]){
      b.tube(curve(56,t=>p(s*t*TAU,.29+.029*Math.sin(t*TAU*8),.046*Math.cos(t*TAU*8+s))),
        ()=>.048,ash,7);
      b.tube(spline([new V(0,-5.12,-.4),p(Math.PI+s*.24,.77,-.18),p(Math.PI+s*.48,.43,-.15),c],30),
        t=>.175*(1.-t*.8),ash,9);
    }
  }
  return b;
}
// Below a few pixels the fine saw cuts would shimmer. Keep the outline,
// the suspension and the material of each hanging piece at that distance.
function silhouette(type:number){
  const b=new Batch();
  b.branch([new V(),new V(0,-3.31,0)],.023,.022,ash,3);
  if(type===2){
    for(let j=0;j<6;j++){
      const tip=radial(TAU*j/6,1.043).add(centre);
      b.branch([centre,tip],.127,.025,frost,4);
    }
    drop(b,centre,.201,.205,sap,4);
  }else if(type===1){
    drop(b,centre,.702,1.1,heartwood,6);
    for(let j=0;j<8;j++){
      const a=TAU*j/8;
      b.branch([offset(centre,a,.27,.58),offset(centre,a,.76,-.36)],.151,.095,rim,4);
    }
  }else if(type===5){
    drop(b,centre,.52,1.12,sap,5);
    for(let j=0;j<6;j++){
      const a=TAU*j/6;
      b.branch([offset(centre,a,.0,1.14),offset(centre,a+.41,.85,.01),offset(centre,a+.6,0,-1.13)],.095,.055,rim,3);
    }
  }else{
    circle(b,centre,.931,.079,ash,12,3);
    for(let j=0;j<6;j++)b.branch([centre,radial(TAU*j/6,.91).add(centre)],.099,.054,rim,3);
    drop(b,centre,.254,.254,sap,5);
  }
  drop(b,new V(0,-DROP-1.135,0),.097,.21,frost,4);
  return b;
}

export function hang(scene:Scene,uniforms:Uniforms,grove:Grove){
  const rng=random(163);
  const models=[rose(false),cone(),star(.93),rose(true),star(starRadius,true,true),seedpod()];
  const matrices:Matrix4[][]=models.map(()=>[]);
  const add=(type:number,pivot:V,scale:number,angle:number)=>{
    const matrix=new Matrix4().makeRotationY(angle).scale(new V(scale,scale,scale)).setPosition(pivot);
    matrices[type].push(matrix);
  };
  const place=grove.feature.anchor.clone().add(new V(-.22,.01,3.55));
  add(3,place,2.09,.17);
  const feature=place.clone().add(new V(0,-DROP*2.09,0));
  const embers=new Glow();
  for(const {anchor,a,size,order} of grove.layers.flat()){
    if(order>24||anchor.distanceTo(place)<8||rng()<.39)continue;
    const width=rng(.83,1.53)*(.26+.86*Math.sqrt(size/42));
    add(Math.floor(rng(0,3)),anchor,width,a+rng(-.47,.47));
    if(order<6)embers.add(anchor.clone().add(new V(0,-width*DROP,0)),width*2.3,pearl,2,.07);
  }
  const seed=random(714);
  for(const [i,points] of grove.inside.entries()){
    if(i>18&&i%4!==0)continue;
    const point=points[i%3+1];
    const scale=seed(.87,1.54)*Math.min(1.8,.79+point.y*.012);
    const type=[5,2,0,1,5,0,2][i%7];
    add(type,point,scale,Math.atan2(1.8-point.x,13-point.z)+seed(-.43,.43));
    const p=point.clone().add(new V(0,-scale*DROP,0));
    embers.add(p,scale*4.1,type===2?glacier:pearl,2.78,.03);
    if(type===5)embers.add(p.add(new V(0,-scale*1.09,0)),scale*2.16,pearl,5.14,-.5);
  }
  for(const [i,points] of grove.eaves.entries()){
    if(i%3===2)continue;
    const point=points[i%4+1],scale=seed(.35,.59)*Math.sqrt(point.y/26);
    add([2,5,1,0][i%4],point,scale,seed(-.74,.84));
    embers.add(point.clone().add(new V(0,-scale*(DROP+1.19),0)),scale*4.41,i%3?pearl:glacier,3.89,-.33);
  }
  add(4,new V(0,TOP,0),1,.08);
  const material=new ShaderMaterial({uniforms,vertexShader:vertex,fragmentShader:carved,side:DoubleSide});
  const close=new ShaderMaterial({uniforms,vertexShader:vertex,fragmentShader:inlay,
    defines:{CLOSE_CARVING:1},side:DoubleSide});
  const names=['Ash rosettes','Gilded cones','Hoarfrost','The rowan reliquary','The North Star','Winter seeds'];
  for(const [j,b] of models.entries()){
    const group=matrices[j].map(matrix=>{
      const radius=matrix.getMaxScaleOnAxis();
      const point=new V().setFromMatrixPosition(matrix);
      if(j!==4)point.y-=2.82*radius;
      const bounds=new Sphere(point,(j===4?6.19:3.12)*radius);
      return {matrix,radius,bounds};
    });
    const hero=j===3||j===4;
    const levels=[b,j===4?star(starRadius,true):silhouette(j)].map((model,level)=>{
      const detail=hero&&level===0;
      const g=model.geometry();
      if(detail)recesses(g,j===4?starRadius:1,j===4?0:-DROP);
      const mesh=new InstancedMesh(g,detail?close:material,group.length);
      mesh.instanceMatrix.setUsage(DynamicDrawUsage);
      mesh.name=names[j]+(level?' #far':'');
      mesh.frustumCulled=false;mesh.count=0;
      scene.add(mesh);
      return mesh;
    });
    onView(scene,(frustum,camera,scale,reflection)=>{
      for(const mesh of levels)mesh.count=0;
      for(const {matrix,radius,bounds} of group){
        if(!frustum.intersectsSphere(bounds))continue;
        const size=radius*scale/Math.max(1,bounds.center.distanceTo(camera.position));
        if(size<.48&&j!==4)continue;
        const near=!reflection&&size>(j===4?8:j===3?19:13);
        const mesh=levels[near?0:1];
        mesh.setMatrixAt(mesh.count++,matrix);
      }
      for(const mesh of levels){
        mesh.visible=mesh.count>0;
        if(mesh.visible)mesh.instanceMatrix.needsUpdate=true;
      }
    });
  }
  for(let j=0;j<8;j++){
    const a=TAU*j/8, r=(j%2?.74:1)*5.91;
    embers.add(radial(a,r,.12).add(new V(0,TOP,0)),2.1,j%2?glacier:pearl,2.7,-1);
  }
  embers.build(scene,uniforms,'Drops of light');
  return {feature,count:matrices.reduce((v,a)=>v+a.length,0)};
}
