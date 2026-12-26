// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The carver's units are one radius of the pendant. All paths are in the plane of its
// face with a third coordinate for over/under crossings, seed scales and suspended drops.
import {DoubleSide,DynamicDrawUsage,InstancedMesh,Matrix4,ShaderMaterial,Sphere,type Scene} from 'three';
import {onView} from './detail';
import {random,TAU,TOP} from './land';
import {Batch,V,spline,offset,type Tint,type Uniforms} from './model';
import {fragment,air} from './light';
import type {Grove} from './forest';
import {Glow,pearl,glacier} from './weather';

const ash:Tint=[0,.76,0], heartwood:Tint=[0,.42,0], rim:Tint=[1,.95,0];
const sap:Tint=[2,1,0], frost:Tint=[3,1,0], pip:Tint=[4,1,0], leaf:Tint=[5,1,0], vein:Tint=[6,.9,0];

const vertex=air+/* glsl */`
attribute vec3 tint;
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
  b.tube(curve(n,t=>radial(t*TAU,r).add(centre)),()=>thick,tint,sides,.38,1.4);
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
  const steps=14;
  for(let j=0;j<=steps;j++){
    const t=j/steps, span=wide*(.01+Math.sin(t*Math.PI)**.82)*(j%2?.86:1.);
    for(let i=0;i<=4;i++){
      const u=(i-2)*.5;
      const p=from.clone().lerp(to,t).addScaledVector(side,span*u+.021*Math.sin(t*Math.PI)*roll);
      p.z+=span*(.83-.52*Math.abs(u)+.42*roll*u)+t*t*.055*roll;
      const n=new V(0,0,1).addScaledVector(side,u*.46-roll*.32).normalize();
      const id=b.length;
      b.point(p,n,i*.25,t,leaf);
      if(i&&j)b.quad(id-6,id-5,id,id-1);
    }
  }
}

// Two braided roots wrap round the hanging thread, then separate to cradle the seed.
function cord(b:Batch,high:boolean) {
  const path=curve(high?124:6,t=>new V(.012*Math.sin(t*6.28),-3.2*t,0));
  b.branch(path,.017,.018,heartwood,high?8:4);
  if(high) for(let j=0;j<2;j++){
    b.tube(path.map((p,i)=>offset(p,i*.72+j*Math.PI,.017)),()=>.009,j?rim:ash,4);
    for(let i=0;i<9;i++){
      const y=-3.09+i*.195;
      const p=new V(.0,y,0);
      if(i%3===0)b.ellipsoid(p,new V(.072,.094,.072),i===3?frost:pip,9,7);
      b.tube([new V(0,y-.03,0),new V(0,y+.03,0)],()=>.034,rim,8);
    }
  }
  circle(b,new V(0,-3.13,0),.108,.032,rim,16);
}
const DROP=4.18;
const centre=new V(0,-DROP,0);

function rose(high:boolean) {
  const b=new Batch();
  cord(b,high);
  const rng=random(629);
  const n=high?64:20;
  const ring=(r:number,thick:number,mat:Tint,z:number)=>circle(b,new V(0,-DROP,z),r,thick,mat,n,high?9:5);
  ring(.94,.058,ash,0);
  ring(.86,.018,rim,0);
  ring(.269,.04,rim,.025);
  const petals=6;
  for(let j=0;j<petals;j++){
    const a=j*TAU/petals;
    // Pointed ash leaves. Their two returning veins pass behind the adjacent leaves.
    const arc=(angle:number,r:number,z:number)=>radial(angle,r,z).add(centre);
    const leafShape=(side:number,t:number,d=0)=>arc(a+side*.49*Math.sin(t*Math.PI),
      .226+.72*t,.073*side*Math.sin(t*TAU)+d);
    for(const side of [-1,1]){
      b.tube(curve(high?22:6,t=>leafShape(side,t)),(t)=>.036+.024*Math.sin(Math.PI*t),ash,high?9:4,.5,2.5);
      if(high){
        b.tube(curve(23,t=>leafShape(side,t,.045)),()=>.009,rim,5);
        b.tube(curve(24,t=>{
          const p=arc(a,.59,.026), rad=.175*(1.-t*.84);
          const angle=a+side*(Math.PI+t*TAU*1.07);
          return p.add(radial(angle,rad,.038*t));
        }),t=>.028*(1.-t*.62),side>0?rim:heartwood,6);
      }
    }
    b.ellipsoid(arc(a,.929,.016),new V(.074,.073,.067),sap,high?9:5,high?7:4);
    if(high){
      const p=arc(a+Math.PI/6,.776,0);
      b.ellipsoid(p,new V(.051,.058,.065),frost);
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
          b.ellipsoid(seed,new V(.052,.056,.049).multiplyScalar(rng(.84,1.22)),pip,12,9);
          b.ellipsoid(seed.clone().add(new V(0,.012,.054)),new V(.014,.011,.008),heartwood);
          leaflet(b,p,arc(a+s*(.27+i*.035+.023*Math.sin(a+i)),1.035+i*.04,.04),
            .056+.012*Math.cos(i+a),Math.sin(i*3.4+a+s));
        }
      }
    }
  }
  drop(b,centre.clone().add(new V(0,0,.027)),.209,.252,sap,high?12:6);
  if(high){
    for(let i=0;i<2;i++) {
      const wire=curve(192,t=>radial(t*TAU,.962+.026*Math.sin(t*TAU*22+i*Math.PI),
          .044*Math.cos(t*TAU*22+i*Math.PI)).add(centre));
      b.tube(wire,()=>.012,rim,5);
    }
    for(let i=-3;i<=3;i++){
      const a=Math.PI+.245*i, start=radial(a,.94).add(centre);
      const length=(.46-.07*Math.abs(i))*rng(.81,1.14);
      b.branch([start,start.clone().add(new V(0,-length,0))],.009,.008,rim,5);
      const p=start.clone().add(new V(0,-length,0));
      b.ellipsoid(p,new V(.048,.052,.048),rim);
      drop(b,p.clone().add(new V(0,-length*.75,0)),.089,length*.69,i%2?frost:sap);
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
function star(size:number,top=false) {
  const b=new Batch();
  if(!top)cord(b,false);
  const c=top?new V():centre, arms=top?8:6;
  const p=(a:number,r:number,z=0)=>radial(a,r*size,z*size).add(c);
  for(let i=0;i<arms;i++){
    const a=i*TAU/arms;
    const k=(i%2&&top?.74:1);
    const point=(r:number,z=0)=>p(a,r*k,z);
    const r=size*k;
    b.tube([point(.02),point(.32),point(.62),point(1.12)],
      t=>r*[.04,.129,.058,.002][Math.round(t*3)],frost,6);
    for(const s of [-1,1]){
      const line=[point(.08,.06),p(a+s*.285,.412*k,.11),point(.92,.033),point(1.12)];
      b.branch(line,r*.038,r*.005,rim,5);
      if(top) {
        const t=spline(line,16);
        b.branch(t,r*.016,r*.003,vein);
        const a2=a+s*TAU/arms;
        b.tube(spline([point(.47,.0),p(a+s*.31,.307,.031),p(a2,.52)],12),t=>size*(.008+.016*Math.sin(t*Math.PI)),rim,6);
      }
      for(const f of [.53,.71]){
        const tip=p(a+s*.21,(f+.17)*k,.0);
        b.branch([point(f),tip],r*.039,.003,frost);
      }
    }
    if(top){
      const t=curve(17,u=>p(a+Math.sin(u*Math.PI)*.32,.12+.68*u,-.1));
      b.branch(t,r*.047,r*.009,ash);
    }
  }
  circle(b,c,size*.188,size*.039,rim,36);
  drop(b,c,size*.18,size*.21,sap,12);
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
  const models=[rose(false),cone(),star(.93),rose(true),star(5.3,true),seedpod()];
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
  const names=['Ash rosettes','Gilded cones','Hoarfrost','The rowan reliquary','The North Star','Winter seeds'];
  for(const [j,b] of models.entries()){
    const group=matrices[j].map(matrix=>{
      const radius=matrix.getMaxScaleOnAxis();
      const point=new V().setFromMatrixPosition(matrix);
      if(j!==4)point.y-=2.82*radius;
      const bounds=new Sphere(point,(j===4?6.19:3.12)*radius);
      return {matrix,radius,bounds};
    });
    const levels=(j===4?[b]:[b,silhouette(j)]).map((model,level)=>{
      const mesh=new InstancedMesh(model.geometry(),material,group.length);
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
        const near=j===4||(!reflection&&size>(j===3?9:13));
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
