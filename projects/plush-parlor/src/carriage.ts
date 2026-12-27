// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { add,box,ell,face,strip,screw,cyl,batch,type Finishes,finish } from './parts.ts';
import { badge, glow, gradMap } from './signs.ts';
import { pulleyY } from './suspension.ts';
import { hinge, links, type Machine } from './machine.ts';
import { bayWidth,extension,field } from './bay.ts';

// Revolved injection-moulded housing. Profile pairs run from the bottom to the top.
function shell(g:T.Group,m:T.Material,profile:number[][]){
  const o=add(g,new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),72),m);
  o.scale.set(1.06,1,.95);
}
function casework(m:Finishes){
  const g=new T.Group();
  shell(g,m.pearl,[[.001,-.030],[.046,-.03],[.064,-.029],[.072,-.026],[.079,-.021],[.082,-.017],[.084,-.012]]);
  shell(g,m.chrome,[[.083,-.014],[.085,-.012],[.086,-.008],[.086,-.006]]);
  shell(g,m.neon,[[.086,-.006],[.0865,-.005],[.087,.0005]]);
  shell(g,m.pink,[[.087,.0005],[.088,.005],[.089,.013],[.089,.025],[.087,.035],[.085,.038]]);
  shell(g,m.rim,[[.085,.038],[.084,.040]]);
  shell(g,m.cream,[[.084,.04],[.082,.046],[.075,.053],[.066,.058],[.057,.061],[.045,.063],[.023,.063],[.001,.062]]);
  cyl(g,m.silver,.035,.005,0,.065,0);
  cyl(g,m.seal,.025,.008,0,.067,0);
  cyl(g,m.cream,.022,.008,0,.072,0);
  cyl(g,m.rim,.017,.004,0,.077,0);
  cyl(g,m.seal,.023,.005,0,-.031,0);
  cyl(g,m.rim,.014,.003,0,-.034,0);
  cyl(g,m.neon,.006,.004,0,-.036,0);
  // A pink oval jewel stands slightly proud of the wraparound band.
  ell(g,m.chrome,0,.017,.076,.053,.036,.013);
  ell(g,m.cream,0,.017,.079,.051,.034,.012);
  ell(g,m.rose,0,.017,.081,.047,.0305,.011);
  ell(g,m.pink,0,.017,.082,.045,.029,.011);
  face(g,badge(),.087,.048,0,.018,.0934);
  for(const side of [-1,1]){
    for(let i=0;i<3;i++) {
      const a=side*(.65+i*.108);
      const w=box(g,i>0?m.honey:m.white,.0045,.012,.003,.094*Math.sin(a),.018,.084*Math.cos(a),.0014);
      w.rotation.y=a;
    }
    for(let i=0;i<6;i++) {
      // Slotted vents at the back of the lift motor.
      const a=side*(2.16+i*.078);
      box(g,m.rose,.003,.015,.002,.094*Math.sin(a),.018,.084*Math.cos(a),.0008).rotation.y=a;
    }
    cyl(g,m.silver,.018,.042,side*.071,-.007,0,'z');
    cyl(g,m.navy,.014,.045,side*.071,-.007,0,'z');
  }
  batch(g,true);return g;
}

function claw(m:Finishes,side:number) {
  const g=new T.Group();
  const local=(a:number)=>(a-hinge)*side;
  function link(a:number,b:number,c:number,d:number,t:number,h:number,mat:T.Material,z:number,round:number){
    const w=Math.hypot(a-c,d-b);
    box(g,mat,w+.002,t,h,local((a+c)/2),(b+d)/2,z,round).rotation.z=Math.atan2(d-b,side*(c-a));
  }
  for (const [a,b,c,d,width,depth] of links) {
    const paddle=d===-.178, bracket=b===0;
    if(paddle){
      link(a,b,c,d,.006,depth,m.chrome,0,.002);
      link(a,b+.0026,c,d+.0026,.004,depth-.004,m.rubber,0,.0017);
      // Ridges across the replaceable shoe.
      for(let i=1;i<7;i++)cyl(g,m.rose,.00064,depth-.006,local(a+(c-a)*i/7),b+(d-b)*i/7+.00463,0,'z',8);
      cyl(g,m.rubber,.0039,depth-.002,local(c),d,0,'z',16);
    }else{
      link(a,b,c,d,width,depth,bracket?m.pearl:m.acrylic,0,.0021);
      for(const s of [-1,1]) {
        link(a,b,c,d,.003,.0027,m.silver,s*(depth*.5-.0001),.00075);
        link(a+.0038,b,c+.0038,d,.0014,.0014,m.chrome,s*(depth*.5),.00044);
      }
      if(!bracket)link(a,b,c,d,.0028,.009,m.rim,0,.0013);
    }
    if(!paddle){
      cyl(g,m.chrome,.0078,.028,local(c),d,0,'z',18);
      cyl(g,m.cream,.0062,.029,local(c),d,0,'z',18);
      screw(g,m,local(c),d,.0147,.0032);
    } else {
      box(g,m.silver,.011,.009,.043,local(a),b,0,.0028);
      for(const s of [-1,1])cyl(g,m.seal,.0018,.002,local(a),b+.004,s*.013);
    }
  }
  batch(g,true);return g;
}

function coil(){
  const pts=[];
  for(let i=0;i<=320;i++){
    const k=i/320, a=k*Math.PI*2*13.5;
    pts.push(new T.Vector3(.019*Math.cos(a),k,.019*Math.sin(a)));
  }
  const geo=new T.TubeGeometry(new T.CatmullRomCurve3(pts),320,.0027,7,false);
  // Only the axial pitch changes with the extension. The cable keeps its gauge.
  const track=geo.getAttribute('position'), values=new Float32Array(track.count);
  for(let i=0;i<values.length;i++)values[i]=Math.floor(i/8)/320;
  geo.setAttribute('rise',new T.BufferAttribute(values,1));
  const length={value:.11};
  const mat=finish(0x4b384c,.19,.33);
  mat.onBeforeCompile=shader=>{
    shader.uniforms.reach=length;
    shader.vertexShader='attribute float rise;uniform float reach;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','vec3 transformed=position; transformed.y+=rise*(reach-1.);');
  };
  const cable=new T.Mesh(geo,mat);
  cable.frustumCulled=false;
  return {cable,length};
}

export function carriage(m:Finishes){
  const group=new T.Group(),head=casework(m),bridge=new T.Group(),motor=new T.Group(),rod=new T.Group();
  const fingers=[claw(m,-1),claw(m,1)], {cable,length}=coil();
  group.add(head,bridge,motor,rod,cable,...fingers);
  // Cross-slide, toothed belt path, drive enclosure and four paired skate wheels.
  box(bridge,m.cream,bayWidth+.01,.032,.089,0,.766,0,.009);
  box(bridge,m.silver,bayWidth+.004,.007,.08,0,.747,0);
  for(const s of [-1,1]){
    cyl(bridge,m.chrome,.006,bayWidth+.01,0,.737,s*.028,'x');
    box(bridge,m.navy,bayWidth+.008,.006,.009,0,.741,s*.041);
    box(bridge,m.rim,.05,.047,.114,(field.side-.019)*s,.747,0,.007);
    for(const t of [-1,1])cyl(bridge,m.seal,.016,.018,s*(field.side-.017),.766,t*.042,'x');
  }
  box(motor,m.pearl,.146,.039,.11,0,.724,0,.009);
  box(motor,m.cream,.139,.036,.107,0,.702,0,.012);
  cyl(motor,m.rim,.034,.008,0,.683,0);
  cyl(motor,m.chrome,.015,.08,0,.643,0);
  for(const s of [-1,1])screw(motor,m,s*.042,.716,.056);
  batch(bridge);batch(motor);
  const shaft=cyl(rod,m.chrome,.010,1,0,0,0);
  const sleeve=cyl(rod,m.silver,.012,1,0,0,0);
  const lock=cyl(rod,m.seal,.013,.006,0,0,0);
  const cord=new T.Group();
  strip(cord,m.seal,[[.019,0,0],[.035,-.005,0],[.037,-.014,0]],.0027,12,7);
  cyl(cord,m.seal,.005,.006,.037,-.012,0);head.add(cord);cord.position.y=.077;
  const lamp=face(head,glow(gradMap(),0xff4281,.34),.216,.035,0,-.004,.093);
  const socket=new T.Vector3(),axis=new T.Vector3(),up=new T.Vector3(0,1,0);
  function sync(g:Machine,reduce:boolean){
    bridge.position.set(0,extension.height,g.z);motor.position.set(g.x,extension.height,g.z);
    head.position.copy(g.head.translation());head.quaternion.copy(g.head.rotation());
    head.scale.setScalar(g.scale);
    // The sleeve pivots between the actual moving neck of the head and the
    // fixed slide socket. The coiled lead follows that same line as it unwinds.
    socket.set(0,.077*g.scale,0).applyQuaternion(head.quaternion).add(head.position);
    axis.set(g.x,pulleyY,g.z).sub(socket);
    const reach=axis.length();
    rod.position.copy(socket);rod.quaternion.setFromUnitVectors(up,axis.normalize());
    rod.scale.set(g.scale,1,g.scale);
    shaft.scale.y=reach;shaft.position.y=reach*.5;
    sleeve.scale.y=reach*.62;sleeve.position.y=reach*.69;lock.position.y=reach*.38;
    cable.position.copy(socket);cable.quaternion.copy(rod.quaternion);
    cable.scale.set(g.scale,1,g.scale);length.value=reach;
    g.fingers.forEach((f,i)=>{
      fingers[i].position.copy(f.body.translation());fingers[i].quaternion.copy(f.body.rotation());
      fingers[i].scale.setScalar(g.scale);
    });
    lamp.material.opacity=reduce?.26:g.time-g.lastWin<1.2?.8:.32+.09*Math.sin(g.time*2.3);
  }
  return {group,head,sync};
}
