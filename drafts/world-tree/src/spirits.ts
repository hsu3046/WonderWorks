// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Absolute flight time, a landing envelope and paired wings follow Stillwater's monarchs.
// The outer pair leads the lower wings by a fraction of a beat.
import {AdditiveBlending,DoubleSide,InstancedMesh,Object3D,ShaderMaterial,type Scene} from 'three';
import {air} from './light';
import {Batch,V,polar,type Tint,type Uniforms} from './model';
import {Glow,pearl,mint,glacier} from './weather';
import {random,smooth,TAU,crown,TOP} from './land';

const vertex=air+/* glsl */`
attribute vec3 tint;
varying vec3 vP,vN,vTint;
varying vec2 st;
void main(){
  vec3 p=position,n=normal;
  float id=float(gl_InstanceID);
  vec3 home=instanceMatrix[3].xyz;
  float phase=id*2.78+uTime*(22.5+2.4*sin(id*4.4));
  if(tint.x>1.5) {
    float beat=sin(phase-tint.y*.91-uv.x*.55);
    float fan=sign(p.x)*(.17+.97*beat);
    mat2 flap=mat2(cos(fan),-sin(fan),sin(fan),cos(fan));
    p.xz=flap*p.xz;
    n.xz=flap*n.xz;
    p.y+=abs(p.x)*.11*sin(phase-.85);
  } else {
    p.x+=sin(phase*.22)*.073*max(0.,-p.y);
  }
  vN=normalize(mat3(instanceMatrix)*n);
  vP=(instanceMatrix*vec4(p,1.)).xyz;
  st=uv;vTint=vec3(tint.xy,mod(id,3.));
  gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
}`;

const membrane=air+/* glsl */`
varying vec3 vP,vN,vTint;
varying vec2 st;
void main(){
  vec3 v=normalize(cameraPosition-vP),n=normalize(vN);
  float edge=pow(max(0.,1.-abs(dot(n,v))),2.);
  vec3 pigment=vTint.z<.5?vec3(.86,.61,.21):vTint.z<1.5?vec3(.2,.94,.61):vec3(.21,.69,1.);
  float flash=pulse(vP);
  if(vTint.x>1.5){
    float u=st.x,t=st.y;
    float rim=smoothstep(.38,.5,abs(t-.5))+.54*smoothstep(.83,1.,u);
    float spine=1.-smoothstep(0.,.036,abs(t-.51-.12*sin(4.*u)));
    float veins=1.-smoothstep(0.,.09,abs(fract(u*6.-abs(t-.5)*1.55)-.5));
    float sheen=.54+.46*sin(14.*u-6.*t+vP.x*.33+uTime);
    vec3 c=mix(pigment,vec3(.91,.94,1.),.12+.37*sheen);
    c*=.41+.44*edge+.91*rim+.46*veins+.35*spine+.46*flash;
    gl_FragColor=vec4(c,.55+.38*rim);
  }else{
    vec3 c=mix(pigment,vec3(1.,.72,.35),vTint.y);
    c*=.26+.63*max(dot(n,normalize(vec3(.5,.9,.4))),.0)+.8*edge+flash;
    if(vTint.x>.5)c+=vec3(1.12,.73,.22);
    gl_FragColor=vec4(fog(c,vP),1.);
  }
}`;

function sylph(){
  const body=new Batch(),wings=new Batch();
  const silk:Tint=[0,.1,0],light:Tint=[1,.88,0],twig:Tint=[0,.93,0];
  body.ellipsoid(new V(0,.168,0),new V(.078,.094,.073),light,12,8);
  body.ellipsoid(new V(0,.244,-.022),new V(.074,.052,.064),twig);
  body.tube([new V(0,.114,0),new V(0,.045,0),new V(0,-.04,0),new V(0,-.157,0)],
    t=>.045+.019*Math.sin(t*TAU)+.047*t,silk,9);
  for(let i=0;i<8;i++){
    const a=TAU*i/8;
    body.tube([polar(a,.036,-.022),polar(a,.087,-.143),polar(a,.16,-.232-.035*Math.cos(a*3.))],
      t=>.001+.065*Math.sin(t*Math.PI),i%2?twig:silk,6);
  }
  for(const s of [-1,1]){
    body.branch([new V(s*.029,.211,0),new V(s*.051,.294,0),new V(s*.158,.355,-.055)],.014,.002,light);
    const leg=[new V(s*.037,-.101,0),new V(s*.066,-.26,.022),new V(s*.095,-.39,-.124),new V(s*.129,-.438,-.125)];
    body.branch(leg,.029,.009,twig);
    const hand=new V(s*.218,-.032,.142);
    body.branch([new V(s*.041,.071,0),new V(s*.134,-.047,.035),hand],.025,.011,twig);
    body.ellipsoid(hand,new V(.016,.023,.013),light);
    for(let hind=0;hind<2;hind++){
      const U=20,W=6;
      for(let j=0;j<=W;j++)for(let i=0;i<=U;i++){
        const u=i/U,v=j/W;
        const spread=Math.sin(Math.PI*u)**.67*(.49+.76*u);
        const x=u*(hind?.50:.694);
        const y=(hind?-.28:.513)*u+(v-.5)*spread*(hind?.232:.311)+.082;
        const z=-.035-.106*u-.065*spread*Math.sin(v*Math.PI);
        const k=wings.length;
        wings.point(new V(s*x,y,z),new V(-.17*s,.25*Math.cos(v*3.14),1),u,v,[2,hind,0]);
        if(i&&j)wings.quad(k-U-2,k-U-1,k,k-1);
      }
    }
  }
  return [body.geometry(),wings.geometry()];
}

interface Approach {when:number; offset:V}
interface Route {p:V; radius:number; size:number; phase:number; pace:number; swing:number; approach?:Approach}
function glide(r:Route,time:number,out:V) {
  const a=r.phase+time*r.pace, t=a*1.51;
  const land=smooth(.81,.984,Math.cos(a*.43));
  const speed=1-land*.91;
  const x=r.radius*Math.sin(a)*speed;
  const y=r.radius*.39*Math.cos(t)*speed+r.size*(.105*Math.sin(5.3*time+r.phase)-land*.17);
  const z=r.radius*.41*Math.cos(a*.91)*speed;
  out.set(x,y,z).add(r.p);
  // Look back along the same curved path for every mote. This keeps a trail attached
  // when its keeper banks towards a freshly lit branch, even at low frame rates.
  if(r.approach){
    const {when,offset}=r.approach,age=time-when;
    const lure=smooth(.0,1.48,age)*(1-smooth(1.71,4.47,age));
    const bend=lure*Math.sin(age*1.89+r.phase)*.46;
    out.addScaledVector(offset,lure);
    out.x+=offset.z*bend;
    out.z-=offset.x*bend;
    out.y+=Math.min(1.8,r.size*1.15)*lure*(1+Math.cos(2.3*age));
  }
  return out;
}
export function spirits(scene:Scene,uniforms:Uniforms,feature:V) {
  const paths:Route[]=[], glow=new Glow(),rng=random(46);
  function add(p:V,radius:number,size:number,pace:number){
    paths.push({p,radius,size,pace,phase:rng(0,TAU),swing:rng(-.38,.38)});
    const tone=[pearl,mint,glacier][(paths.length-1)%3];
    glow.add(p,size*2.8,tone,1.6,0);
    for(let j=1;j<=24;j++)glow.add(p,size*.32*(1.-j/38),tone,3.25*(1-j/27),.0);
  }
  add(feature.clone().add(new V(-3.53,.05,1.35)),1.19,.98,1.06);
  add(feature.clone().add(new V(3.71,1.48,1.37)),1.04,.76,.91);
  add(feature.clone().add(new V(2.81,-2.12,1.21)),.83,.59,1.25);
  add(new V(-3.9,6.7,32.2),1.71,.91,1.24);
  add(new V(4.12,7.42,35.4),2.45,.8,1.29);
  add(new V(1.29,8.91,28.4),2.66,.68,1.01);
  add(new V(-6.08,3.48,163),2.84,.87,.78);
  add(new V(7.04,6.37,155),2.71,.81,.89);
  add(new V(-5.5,TOP+.24,1.76),2.82,1.24,1.05);
  add(new V(6.15,TOP-.74,2.34),2.37,1.4,.95);
  for(let i=0;i<7;i++){
    const h=rng(19,148), a=rng(-1.62,1.62);
    add(polar(a,crown(h)+rng(2.,12.),h),rng(3.1,8.9),rng(1.4,2.42),rng(.43,.82));
  }
  const models=sylph().map((geo,i)=>{
    const mat=new ShaderMaterial({uniforms,vertexShader:vertex,fragmentShader:membrane,side:DoubleSide,
      transparent:i>0,depthWrite:i===0,...(i?{blending:AdditiveBlending}:{})});
    const mesh=new InstancedMesh(geo,mat,paths.length);
    mesh.frustumCulled=false;
    mesh.renderOrder=i?82:1;mesh.name=i?'Veined wings':'Keepers of the tree';
    scene.add(mesh);
    return mesh;
  });
  const motes=glow.build(scene,uniforms,'Luminous pollen');
  const dummy=new Object3D(),q=new V(),v=new V();
  function update(time:number){
    for(let i=0;i<paths.length;i++){
      const r=paths[i];
      glide(r,time,dummy.position);
      glide(r,time+.015,q);
      v.subVectors(q,dummy.position);
      dummy.rotation.set(.14+.19*Math.sin(time*.91+i),r.swing+.61*Math.sin(time*1.05+i),-v.x*4.5);
      dummy.scale.setScalar(r.size);dummy.updateMatrix();
      for(const m of models)m.setMatrixAt(i,dummy.matrix);
      for(let j=0;j<25;j++){
        const age=j*.042;
        glide(r,time-age,q);
        q.y-=r.size*age*age*.74;
        q.x+=r.size*age*.13*Math.cos(i+13*j+time*3.42);
        motes.setXYZ(i*25+j,q.x,q.y,q.z);
      }
    }
    for(const m of models)m.instanceMatrix.needsUpdate=true;
    motes.needsUpdate=true;
  }
  function beckon(at:V,time:number) {
    for(const r of paths){
      const distance=r.p.distanceTo(at);
      if(distance>34)continue;
      // A keeper finishes its excursion before answering again. Repeated clicks
      // cannot teleport it, nor displace it far enough to cross the entire crown.
      if(r.approach&&time>=r.approach.when-.68&&time<r.approach.when+5.61)continue;
      const offset=at.clone().sub(r.p);
      offset.multiplyScalar(Math.min(.56,5.4/Math.max(.01,distance)));
      r.approach={when:time+distance/52,offset};
    }
  }
  return {update,beckon,count:paths.length};
}
