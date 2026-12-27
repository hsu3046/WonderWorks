// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { dice } from './loop.ts';
import { field, type Machine } from './machine.ts';
import { type Wardrobe } from './fabric.ts';
import { kinds } from './prizes.ts';
import { box, face, cyl, screw, batch, print, texture, finish, lamp, type Finishes } from './parts.ts';
import { mural, lipSign, edgePrint, glow, gradMap, sign, canopy, panel } from './signs.ts';
import { base } from './arcade.ts';
import { bayWidth,bayDepth,extension } from './bay.ts';

// Add length only to panels and rails. Edge fittings retain their original size.
const {width:extra,depth:rear,height:rise}=extension;
const wing=extra/2;

export function lighting(renderer:T.WebGLRenderer,scene:T.Scene) {
  // A miniature studio for the metal and clearcoat. The bright shop windows are reflected, not drawn.
  const env=new RoomEnvironment();
  for(const d of [-1,1]){
    const m=lamp(d===-1?0xffb7a1:0x98e2ff,4);
    box(env,m,.18,7,1.1,d*3,.2,1.7);
    box(env,lamp(0xff60b8,2),1.6,.36,.16,d*1.6,-1.6,3.25);
    box(env,lamp(0xfff9ee,6),.26,6,.2,d*2.14,1,3.3);
  }
  const pmrem=new T.PMREMGenerator(renderer);
  const target=pmrem.fromScene(env,.023);
  scene.environment=target.texture;
  scene.environmentIntensity=.285;
  renderer.toneMapping=T.NeutralToneMapping;renderer.toneMappingExposure=1.06;
  pmrem.dispose();env.dispose();
  const key=new T.DirectionalLight(0xfff5ed,1.79);
  key.position.set(-.29,1.3+rise,.56);key.target.position.set(0,.12+rise/2,0);key.castShadow=true;
  const resolution=innerWidth<=650?1024:1536;
  key.shadow.mapSize.set(resolution,resolution);
  Object.assign(key.shadow.camera,{left:-.96,right:.96,top:1.04,bottom:-1.04,near:.18,far:2.64+rise});
  key.shadow.radius=7;key.shadow.normalBias=.0008;key.shadow.bias=-.00016;
  const soft=new T.HemisphereLight(0xf0f3ff,0xf397ac,.47);
  const rim=new T.DirectionalLight(0x94eaff,.76);rim.position.set(.46,.35,-.76);
  scene.add(key,key.target,soft,rim);
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
  renderer.shadowMap.autoUpdate=false;
  return target;
}

function balls() {
  const seed=dice(195),base=new T.Color(),origin=new T.Object3D();
  const palette=[0xffa3c5,0xfff9ec,0xff77a5,0xfffaff,0x84eceb,0xffcee3,0xfff9f5,0xffcfa6];
  const all:{x:number;y:number;z:number;r:number;color:T.Color}[]=[];
  for(let j=0;j<Math.ceil(bayDepth/.0297);j++) for(let i=0;i<Math.ceil(bayWidth/.0333);i++) {
    const x=-field.side+.014+i*.0333+(j%2)*.016+seed.between(-.0027,.0027),z=field.back+.015+j*.0297+seed.between(-.002,.002);
    // Keep even the largest balls behind the opaque liner at the drop opening.
    if(x>field.side-.013||z>field.front-.012||(x<field.lipX+.019&&z>field.lipZ-.019))continue;
    all.push({x,y:seed.between(-.019,-.013),z,r:seed.between(.015,.018),color:new T.Color(seed.pick(palette))});
  }
  const geo=new T.SphereGeometry(1,14,9),normal=geo.getAttribute('normal');
  const colors=[];
  for(let i=0;i<normal.count;i++){
    const sky=.43+.55*Math.max(0,normal.getY(i));
    colors.push(sky,sky*.93,sky);
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  const mat=finish(0xffffff,.08,.21);mat.vertexColors=true;
  const mesh=new T.InstancedMesh(geo,mat,all.length);
  mesh.receiveShadow=true;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  const locations:T.Vector3[]=[];
  function sync(g:Machine){
    for(const [i,d] of g.dolls.entries()){
      const v=locations[i]??=new T.Vector3();
      if(d.active)v.copy(d.body.translation());
      else v.set(5,5,5);
    }
    all.forEach(({x,y,z,r,color},i)=>{
      let cover=0;
      for(let j=0;j<g.dolls.length;j++){
        const p=locations[j],factor=g.dolls[j].scale;
        const d=((x-p.x)**2+(z-p.z)**2+.35*(p.y-.046*factor)**2)/(.015*factor*factor);
        if(d<1)cover=Math.max(cover,(1-d)**2);
      }
      origin.position.set(x,y-.003*cover,z);
      origin.scale.setScalar(r);origin.updateMatrix();
      mesh.setMatrixAt(i,origin.matrix);
      mesh.setColorAt(i,base.copy(color).multiplyScalar(.96-.69*cover));
    });
    mesh.instanceMatrix.needsUpdate=true; mesh.instanceColor!.needsUpdate=true;
  }
  return {mesh,sync};
}

// The enamel lining is 10 mm thick. The load-bearing deck butts up against
// its outside surface. Only the lining should be visible from inside the well.
const lining=.010;
function well(m:Finishes) {
  const g=new T.Group();
  const {side,front,lipZ,lipX,curb}=field;
  const w=lipX+side,d=front-lipZ,x=lipX-w/2,z=front-d/2;
  const inside=finish(0x592447,.22,.53),light=lamp(0xff5d91,1.4);
  const bands=[.0045,-.027,-.0565,-.1175,-.1785];
  for(const [i,col] of [m.pearl,m.shell,m.rose,inside].entries()){
    const h=bands[i]-bands[i+1],y=(bands[i]+bands[i+1])/2;
    box(g,col,w,h,lining,x,y,lipZ-lining/2);
    box(g,col,lining,h,d,lipX+lining/2,y,z);
    box(g,col,lining,h,d,-side-lining/2,y,z);
    box(g,col,w,h,lining,x,y,front+lining/2);
  }
  box(g,inside,w,.016,d,x,-.186,z);
  for(const a of [lipX,-side])box(g,light,.005,.005,d,a,-.06,z,.001);
  for(const a of [lipZ,front])box(g,light,w,.005,.005,x,-.06,a,.001);
  for(let i=0;i<2;i++){
    const a=i?lipX:-side;
    for(const b of [lipZ+.05,front-.05]) {
      box(g,m.rim,.004,.025,.036,a,-.034,b,.002);
      cyl(g,m.seal,.008,.007,a,-.034,b,'x');
    }
  }
  // Acrylic shield with polished edges and a shallow LED channel.
  box(g,m.clear,w,curb+.028,.007,x,curb/2-.014,lipZ,.002);
  box(g,m.clear,.007,curb+.028,d,lipX,curb/2-.014,z,.002);
  for(const k of [0,.0035]){
    box(g,k?m.chrome:m.white,w,.00125,.002,x,curb-k,lipZ,.0005);
    box(g,k?m.chrome:m.white,.002,.00125,d,lipX,curb-k,z,.0005);
  }
  for(const [a,b] of [[lipX,lipZ],[-side+.006,lipZ],[lipX,front-.007]]){
    cyl(g,m.chrome,.0033,curb+.024,a,curb*.5-.012,b);
    cyl(g,m.pink,.0047,.006,a,curb,b);
  }
  face(g,lipSign(),w*.76,.036,x,.013,lipZ+.0047);
  batch(g);
  return {g,light};
}

function showcase(m:Finishes,wardrobe:Wardrobe) {
  const group=new T.Group();
  const back=new T.Group();group.add(back);group.position.z=-rear;
  face(back,mural(),.946+extra,.769+rise,0,.343+rise/2,-.473);
  box(back,m.pearl,.94+extra,.86+rise,.029,0,.316+rise/2,-.489,.008);
  // Attach the rear display to the canopy. The reflector runs behind the
  // travel limit, leaving the carriage a clear path to the back of the pile.
  box(back,m.cream,.946+extra,.114,.072,0,.782+rise,-.464,.009);
  box(back,m.silver,.921+extra,.012,.06,0,.722+rise,-.464,.003);
  box(back,m.ice,.879+extra,.007,.012,0,.715+rise,-.435,.002);
  const y=.211+rise*.76;
  box(back,m.cream,.898+extra,.035,.162,0,y-.0175,-.39,.003);
  box(back,m.pink,.895+extra,.019,.009,0,y-.019,-.307,.002);
  box(back,m.ice,.887+extra,.003,.006,0,y-.004,-.303,.001);
  face(back,edgePrint(),.891+extra,.033,0,y-.028,-.3015);
  box(back,m.optic,.898+extra,y-.007,.004,0,y/2-.0305,-.304);
  box(back,m.clear,.892+extra,.004,.006,0,y-.034,-.304,.001);
  for(const s of [-1,1]){
    box(back,m.chrome,.012,.731+rise,.014,(.439+wing)*s,.35+rise/2,-.455);
    box(back,m.white,.006,.725+rise,.006,(.433+wing)*s,.35+rise/2,-.446);
    for(let j=0;j<15;j++)box(back,m.navy,.003,.012,.003,(.438+wing)*s,j*.054+.017,-.447);
    box(back,m.silver,.015,.009,.162,(.432+wing)*s,y-.034,-.39);
    box(back,m.cream,.022,.042,.012,(.431+wing)*s,y+.019,-.309,.004);
    screw(back,m,(.431+wing)*s,y+.029,-.302);
  }
  const display=kinds;
  const widths=[.097,.104,.107,.108,.101,.117,.101,.143];
  const models=display.map((k,i)=>{
    const scale=(k==='seal'?.591:k==='puppy'?.658:k==='chick'?.666:.72)*1.34;
    const sample=wardrobe.stitch(k,scale,false);
    const x=(-.439+widths.slice(0,i).reduce((a,b)=>a+b,0)+widths[i]/2)*bayWidth/.9;
    sample.obj.position.set(x,y+(k==='chick'?.057:k==='seal'?.052:.082)*scale,-.374);
    sample.obj.rotation.set(-.042,(3.5-i)*.051+.11*Math.sin(3.5*i),.05*Math.sin(i*5));
    sample.u.uDeck.value=y;
    group.add(sample.obj);
    return sample;
  });
  const shadows=new T.MeshBasicMaterial({map:gradMap(),transparent:true,depthWrite:false,color:0x3f2343,opacity:.49});
  for(const {obj} of models)face(back,shadows,.257,.151,obj.position.x,y+.0004,-.381).rotation.x=-Math.PI/2;
  batch(back);
  return group;
}

// Return hatch under the playing field. The IR beam has already registered the prize here.
// Use a second view of that exact specimen, at its actual scale, once it comes down the internal ramp.
function prizeHatch(fixed:T.Group,m:Finishes,wardrobe:Wardrobe) {
  const group=new T.Group(),door=new T.Group(),y=-.333;
  group.add(door);
  // Opening in the front of the enamel cabinet, with a dark recess behind the spring flap.
  box(fixed,m.cream,.951+extra,.17,.065,0,-.125,.322,.008);
  box(fixed,m.cream,.951+extra,.169,.065,0,-.54,.322,.008);
  for(const s of [-1,1]){
    box(fixed,m.cream,.277+wing,.255,.065,s*(.337+wing/2),y,.322,.008);
    box(fixed,m.pink,.029,.263,.04,s*.212,y,.361,.012);
    box(fixed,m.rim,.013,.25,.02,s*.201,y,.38,.005);
    box(fixed,m.navy,.012,.252,.234,s*.196,y,.263,.005);
    box(fixed,m.pink,.435,.029,.04,0,y+s*.129,.36,.011);
    box(fixed,m.rim,.399,.013,.021,0,y+s*.119,.38,.004);
    box(fixed,m.seal,.393,.013,.238,0,y+s*.118,.262,.003);
    cyl(fixed,m.silver,.011,.052,s*.148,y+.113,.381,'x',20);
  }
  box(fixed,m.navy,.397,.259,.017,0,y,.157,.004);
  const led=lamp(0xff85b1),readyLight=new T.Color(0x8fffea);
  box(fixed,led,.372,.006,.009,0,y-.109,.388,.002);
  door.position.set(0,y+.112,.39);
  const shade=finish(0x35223f,.17,.19);
  shade.transparent=true;shade.depthWrite=false;
  box(door,shade,.375,.219,.006,0,-.11,0,.0025);
  const mark=sign('PRIZE OUT','#30243b','#fff4de',.73);
  mark.transparent=true;mark.depthWrite=false;
  face(door,mark,.26,.05,0,-.109,.0035).renderOrder=4;
  box(door,m.rim,.311,.006,.009,0,-.203,.004,.002);
  let recent:Machine['wins'][number]|undefined,item:ReturnType<Wardrobe['stitch']>|undefined;
  function clear(){
    if(item){group.remove(item.obj);item.dispose();item=undefined;}
    recent=undefined;
  }
  function sync(g:Machine,reduced:boolean){
    const t=g.time-g.lastWin,win=g.wins.at(-1);
    if(win!==recent){
      clear();recent=win;
      if(win){
        item=wardrobe.stitch(win.kind,win.scale,false);
        item.obj.castShadow=false;item.u.uDeck.value=y-.11;
        group.add(item.obj);
      }
    }
    const shown=!!win&&t>=.05&&(t<5.4||g.phase==='empty');
    const lift=shown?T.MathUtils.smoothstep(t,.05,.16)*(g.phase==='empty'?1:1-T.MathUtils.smoothstep(t,5,5.4)):0;
    shade.opacity=.95-lift*.87;mark.opacity=1-lift;
    led.color.setHex(0xff85b1).lerp(readyLight,lift);
    const impact=Math.max(0,t-.18);
    door.rotation.x=shown&&!reduced?-Math.abs(Math.sin(impact*16))*.41*Math.exp(-impact*5.9):0;
    if(!item||!win)return;
    const obj=item.obj;obj.visible=shown;
    if(!shown)return;
    const sideways=win.kind!=='seal'&&win.scale*(win.kind==='rabbit'?.225:.18)>.209;
    const radius=sideways?.068:win.kind==='seal'?.052:win.kind==='chick'?.056:.082;
    const kick=Math.abs(Math.sin(impact*23))*Math.exp(-impact*14);
    const drop=reduced?0:.155*Math.max(0,1-Math.max(0,t-.05)**2/.0169)+.024*kick;
    obj.position.set(sideways?.025:0,y-.11+radius*win.scale+drop,.381-.078*win.scale);
    obj.rotation.set(-.22,.09,(sideways?Math.PI/2:0)+(!reduced?kick*.12:0));
    item.u.uRest.value.w=reduced||t<.18?0:Math.exp(-impact*12);
  }
  return {group,sync,clear};
}

export function parlor(m:Finishes,wardrobe:Wardrobe,aisle:T.Texture){
  const group=new T.Group(),fixed=new T.Group(),display=showcase(m,wardrobe);
  const bed=balls(),hole=well(m),hatch=prizeHatch(fixed,m,wardrobe);
  base(fixed,m);
  group.add(fixed,display,bed.mesh,hole.g,hatch.group);
  const {side,front,back,lipX,lipZ}=field;
  const rimZ=lipZ-lining,rimX=lipX+lining;
  box(fixed,m.shell,side*2,.042,rimZ-back,0,-.048,(rimZ+back)/2);
  box(fixed,m.shell,side-rimX,.042,front-rimZ,(side+rimX)/2,-.048,(front+rimZ)/2);
  box(fixed,m.rose,.91+extra,.035,.031,0,-.048,.331,.007);
  box(fixed,m.pink,.941+extra,.014,.017,0,-.062,.351,.005);
  box(fixed,m.chrome,.924+extra,.007,.012,0,-.051,.35,.002);
  box(fixed,m.white,.916+extra,.004,.013,0,-.049,.352,.001);
  box(fixed,m.clear,.89+extra,.065,.004,0,-.004,.329,.001);
  box(fixed,m.chrome,.895+extra,.003,.005,0,.028,.329,.0006);
  // Reflections belong to a piece of glass, and sample the shop across the
  // aisle along the reflected view ray. No screen-aligned overlay slides outside.
  const reflections=new T.ShaderMaterial({
    uniforms:{aisle:{value:aisle}},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`varying vec3 at;varying vec3 n;
      void main(){
        at=(modelMatrix*vec4(position,1.)).xyz;
        n=normalize(mat3(modelMatrix)*normal);
        gl_Position=projectionMatrix*viewMatrix*vec4(at,1.);
      }`,
    fragmentShader:`varying vec3 at;varying vec3 n;uniform sampler2D aisle;
      void main(){
        vec3 ray=normalize(at-cameraPosition);
        vec3 p=at+reflect(ray,n)*3.1;
        float horizon=dot(p,cross(vec3(0.,1.,0.),n));
        vec2 u=vec2(.5+horizon*.12,.57+p.y*.24);
        vec3 lamp=texture2D(aisle,u).rgb;
        float angle=clamp(-dot(ray,n),0.,1.);
        gl_FragColor=vec4(lamp,(.053+.095*pow(1.-angle,2.))*smoothstep(.015,.22,angle));
        #include <colorspace_fragment>
      }`,
  });
  face(fixed,reflections,.892+extra,.726+rise,0,.377+rise/2,.35).renderOrder=4;
  // White enamel side skirts and canopy enclose the drive and the return channel.
  const decor=panel();
  box(fixed,m.cream,.994+extra,.104,.868+rear,0,.857+rise,-.062-rear/2,.021);
  box(fixed,m.shell,1.008+extra,.137,.078,0,.818+rise,.365,.019);
  box(fixed,m.chrome,1.008+extra,.013,.081,0,.755+rise,.37,.005);
  face(fixed,canopy(),.949+extra,.113,0,.823+rise,.4046);
  box(fixed,m.neon,.969+extra,.012,.012,0,.758+rise,.408,.005);
  box(fixed,m.white,.936+extra,.004,.013,0,.756+rise,.412,.002);
  box(fixed,m.rose,.953+extra,.596,.026,0,-.356,-.484-rear,.01);
  box(fixed,m.rim,.943+extra,.014,.799+rear,0,-.593,-.089-rear/2,.005);
  for(const d of [-1,1]){
    box(fixed,m.cream,.027,.591,.793+rear,d*(.476+wing),-.354,-.088-rear/2,.01);
    face(fixed,decor,.770+rear,.425,d*(.4897+wing),-.29,-.088-rear/2,d*Math.PI/2);
    box(fixed,m.pink,.016,.611,.033,d*(.478+wing),-.351,-.479-rear,.005);
    box(fixed,m.white,.017,.59,.009,d*(.479+wing),-.351,-.48-rear,.004);
    for(let i=0;i<8;i++)box(fixed,m.rim,.012,.004,.129,d*(.489+wing),-.492+.013*i,-.357-rear,.0016);
    for(const h of [-.126,-.432])for(const z of [.251,-.428-rear]){
      cyl(fixed,m.silver,.007,.003,d*(.491+wing),h,z,'x',10);
      cyl(fixed,m.navy,.003,.0035,d*(.491+wing),h,z,'x',10);
    }
    box(fixed,m.pink,.032,.096,.83+rear,d*(.49+wing),.849+rise,-.08-rear/2,.014);
    box(fixed,m.ice,.009,.014,.83+rear,d*(.505+wing),.822+rise,-.08-rear/2,.003);
    box(fixed,m.shell,.013,.008,.82+rear,d*(.505+wing),.878+rise,-.08-rear/2,.002);
    // Side rails, rotating latches and the neighbouring machine's lit return.
    box(fixed,m.cream,.046,.875+rise,.058,d*(.459+wing),.38+rise/2,-.444-rear,.011);
    box(fixed,m.shell,.023,.873+rise,.026,d*(.445+wing),.3755+rise/2,-.422-rear,.01);
    box(fixed,m.silver,.032,.804+rise,.028,d*(.46+wing),.37+rise/2,back,.004);
    box(fixed,m.chrome,.007,.803+rise,.021,d*(.442+wing),.37+rise/2,back,.003);
    box(fixed,m.ice,.005,.794+rise,.011,d*(.438+wing),.37+rise/2,back+.004,.002);
    box(fixed,m.cream,.058,.068,.79+rear,d*(.471+wing),-.028,-.065-rear/2,.009);
    box(fixed,m.chrome,.008,.016,.786+rear,d*(.444+wing),-.002,-.065-rear/2,.002);
    box(fixed,m.silver,.045,.061,.86+rear,d*(.452+wing),.797+rise,-.066-rear/2,.012);
    cyl(fixed,m.chrome,.009,.812+rear,d*(.435+wing),.774+rise,-.059-rear/2,'z');
    box(fixed,m.white,.023,.018,.802+rear,d*(.398+wing),.78+rise,-.06-rear/2,.006);
    box(fixed,m.optic,.003,.796+rise,.803+rear,d*(.454+wing),.371+rise/2,-.069-rear/2);
    face(fixed,reflections,.795+rear,.723+rise,d*(.457+wing),.372+rise/2,-.069-rear/2,d*Math.PI/2).renderOrder=4;
  }
  // Both posts stay bolted in place. Walking behind the corner briefly occludes
  // a strip of the pile, then reveals the side window.
  for(const d of [-1,1]){
    const s=fixed;
    const x=(.474+wing)*d;
    box(s,m.cream,.073,.91+rise,.083,x,.31+rise/2,.337,.015);
    box(s,m.chrome,.011,.89+rise,.026,x-.032*d,.318+rise/2,.364,.004);
    box(s,m.pink,.049,.89+rise,.042,x+d*.006,.316+rise/2,.372,.012);
    box(s,m.rose,.034,.889+rise,.013,x+d*.007,.32+rise/2,.391,.005);
    box(s,m.shell,.022,.875+rise,.009,x+d*.007,.32+rise/2,.399,.003);
    box(s,m.white,.010,.871+rise,.008,x+d*.006,.32+rise/2,.402,.003);
    box(s,m.neon,.005,.861+rise,.008,x-d*.018,.32+rise/2,.391,.002);
    for(const y of [.035,.526+rise]){
      box(s,m.pearl,.062,.057,.036,x,.0+y,.395,.01);
      box(s,m.chrome,.008,.045,.01,x-d*.019,y,.411,.004);
      screw(s,m,x+d*.007,y+.014,.414,.004);
      screw(s,m,x+d*.007,y-.014,.414,.004);
    }
    const fog=face(s,glow(gradMap(),0xff77b5,.42),.14,1.93+rise,x,.301+rise/2,.419);
    fog.renderOrder=3;
  }
  // A narrow reflection on the front door, broken into strips like arcade ceiling fixtures.
  const pane=face(fixed,print(texture(1024,768,c=>{
    c.translate(442,326);c.rotate(.43);
    for(const [pos,width,op] of [[-413,46,.13],[-349,11,.11],[-250,120,.038],[186,22,.042],[218,10,.041],[392,84,.115],[489,18,.134]]){
      const grad=c.createLinearGradient(pos,0,pos+width,0);grad.addColorStop(0,'#ffffff00');grad.addColorStop(.82,'rgba(255,255,255,'+op+')');
      grad.addColorStop(1,'rgba(220,245,255,'+op*.5+')');c.fillStyle=grad;c.fillRect(pos,-720,width,1350);
    }
  }),true),.91+extra,.731+rise,0,.348+rise/2,.351);
  pane.renderOrder=6;

  face(fixed,sign('P L U S H   P A R L O R','#e23871','#fff4e9',.57),.434,.076,0,-.119,.356);
  for(const d of [-1,1]){
    box(fixed,m.pink,.036,.56,.02,d*(.441+wing),-.36,.36,.009);
    box(fixed,m.white,.006,.554,.005,d*(.44+wing),-.36,.371,.002);
    for(let i=0;i<9;i++)box(fixed,m.rim,.074,.004,.004,d*(.31+wing/2),-.4+.012*i,.355,.002);
  }
  batch(fixed);
  const readyLight=new T.Color(0x68ffe0);
  function sync(g:Machine,camera:T.Camera,reduced:boolean,refresh:boolean){
    if(refresh)bed.sync(g);
    hatch.sync(g,reduced);
    pane.material.opacity=T.MathUtils.smoothstep(camera.position.z,.38,1.41);
    const age=g.time-g.lastWin;
    const win=T.MathUtils.smoothstep(age,0,.18)*(1-T.MathUtils.smoothstep(age,1.45,1.95));
    hole.light.color.setHex(0xff6396).lerp(readyLight,win).multiplyScalar(1.32);
  }
  return {group,sync,display,dispose:hatch.clear};
}
