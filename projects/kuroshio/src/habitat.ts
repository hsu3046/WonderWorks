// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { type Lamps, surface } from './light.ts';
import { tank, half, random } from './dimensions.ts';

function attach(scene:T.Scene, geo:T.BufferGeometry, mat:T.Material, x=0,y=0,z=0) {
  const mesh=new T.Mesh(geo,mat);
  mesh.position.set(x,y,z);
  scene.add(mesh);
  return mesh;
}

function boxes(scene:T.Scene, material:T.Material) {
  const parts:T.BufferGeometry[]=[];
  return {
    add(x:number,y:number,z:number,w:number,h:number,d:number) {
      parts.push(new T.BoxGeometry(w,h,d).translate(x,y,z));
    },
    finish() {
      const geo=mergeGeometries(parts);
      parts.forEach(p=>p.dispose());
      return attach(scene,geo,material);
    }
  };
}

const substrate = /* glsl */`
uniform sampler2D uBed;
uniform sampler2D uGravel;
uniform vec4 uShadow[9];
uniform vec2 uDirection[9];
void main() {
  vec2 p=vWorld.xz;
  vec2 q=p*.227+.045*texture2D(uRipple,p*.074).bg;
  vec3 tex=texture2D(uBed,q).rgb;
  vec3 n=normalize(texture2D(uGravel,q).rgb*2.-1.);
  float fleck=dot(tex,vec3(.56,.32,.12));
  float sand=clamp(.63+(fleck-.42)*1.64+n.x*.29+n.y*.25,.18,1.);
  sand*=.78+.32*texture2D(uRipple,p*.041).a;
  float shadow=0.;
  for(int i=0;i<9;i++) {
    vec4 s=uShadow[i];
    vec2 rel=p-s.xy-vec2(.12,.04)*s.z;
    vec2 local=vec2(dot(rel,uDirection[i]),dot(rel,vec2(uDirection[i].y,-uDirection[i].x)));
    vec2 uv=local/(vec2(abs(s.w),abs(s.w)*.31)+vec2(.13,.107)*s.z+.01);
    if(s.w<0.) uv.y*=.76;
    shadow+=exp(-2.*dot(uv,uv))*(.76-.054*s.z);
  }
  float bank=smoothstep(-26.,-14.,p.y)*(1.-smoothstep(10.,17.,abs(p.x)));
  float c=ripple(p+vec2(.91,-.25));
  float k=pool(p+vec2(.91,-.25));
  vec3 col=vec3(.069,.81,.98)*sand*(.48+bank*.47+(.4+.53*c)*k);
  col+=vec3(.24,.31,.29)*k*max(0.,c-.47);
  col*=1.-min(.69,shadow);
  float edge=smoothstep(.0,.66,-vWorld.z)*(1.-smoothstep(14.3,17.5,abs(p.x)));
  gl_FragColor=vec4(haze(col*(.64+.36*edge),vWorld),1.);
}
`;

async function bed(scene:T.Scene, lamps:Lamps) {
  const loader=new T.TextureLoader();
  const [albedo,normal]=await Promise.all(['gravel.webp','gravel-normal.webp'].map(async f=>{
    const map=await loader.loadAsync('./'+f);
    map.wrapS=map.wrapT=T.RepeatWrapping; map.anisotropy=4;
    return map;
  }));
  const floor=new T.PlaneGeometry(tank.width,tank.depth,210,150).rotateX(-Math.PI/2);
  floor.translate(0,.15,-tank.depth/2);
  const points=floor.getAttribute('position'), rnd=random(937);
  for(let i=0;i<points.count;i++){
    const x=points.getX(i), z=points.getZ(i);
    const slope=Math.max(0,Math.abs(x)-14)*.2 + Math.max(0,-z-23)*.27;
    const y=.18+slope+.057*Math.sin(x*1.7-z)*Math.cos(.65*z+x*.53)+.05*rnd()+.054*Math.cos(z*.42);
    points.setY(i,y);
  }
  floor.computeVertexNormals();
  attach(scene,floor,surface(lamps,substrate,{uniforms:{uBed:{value:albedo},uGravel:{value:normal}}}));
}

// The half-cylinder over the Aqua Room intrudes into the left of the field of view.
function aquaRoom(scene:T.Scene, lamps:Lamps) {
  const x=-13.85,y=.19,z=-6.9,r=4.07;
  function shell(radius:number, span:number) {
    return new T.CylinderGeometry(radius,radius,span,68,1,true,0,Math.PI)
      .rotateZ(Math.PI/2).rotateY(Math.PI/2);
  }
  const wall=surface(lamps,`
    void main() {
      vec3 p=vWorld;
      float glint=pow(1.-abs(dot(vNormal,normalize(cameraPosition-p))),2.);
      float bands=pow(max(0.,sin(p.y*10.+p.x*.37)),5.);
      vec3 col=vec3(.01,.32,.52)+glint*vec3(.07,.23,.29)+.10*bands*vec3(.15,.63,.71);
      float l=ripple(p.xz+vec2(.2,p.y*.5));
      col+=vec3(.01,.12,.13)*(l+.82)*sat(vNormal.y);
      gl_FragColor=vec4(haze(col,p),1.);
    }`,{side:T.DoubleSide});
  attach(scene,shell(r,10),wall,x,y,z);
  const rim=surface(lamps,`
    void main(){
      float f=sat(dot(vNormal,vec3(.27,.73,.4)));
      gl_FragColor=vec4(haze(vec3(.14,.54,.72)*(.30+f+.22*ripple(vWorld.xy)),vWorld),1.);
    }`,{side:T.DoubleSide});
  for(let i=-2;i<=2;i++)attach(scene,shell(r+.052,.136),rim,x,y,z+i*2.47);
  const arch=new T.RingGeometry(r-.48,r+.05,62,1,0,Math.PI);
  attach(scene,arch,rim,x,y,z+5.01);
  attach(scene,new T.CircleGeometry(r-.49,62,0,Math.PI),wall,x,y,z+5);
  const trim=boxes(scene,rim);
  trim.add(x+r,.36,z,.36,.27,10.35);
  trim.add(x,4.28,z,.23,.09,10.1);
  trim.finish();
}

function enclosure(scene:T.Scene, lamps:Lamps) {
  const blue=surface(lamps,`
    void main() {
      vec3 p=vWorld;
      float onEnd=step(.5,abs(vNormal.z));
      float u=mix(p.z,p.x,onEnd);
      vec2 t=vec2(u,p.y);
      float light=.18+smoothstep(1.,9.8,p.y)*.5+.26*texture2D(uRipple,t*.042).a;
      float seams=smoothstep(.484,.498,abs(fract(.28*u+.13)-.5));
      float gloss=texture2D(uRipple,t*vec2(.06,.016)+uTime*.001).a;
      vec3 col=vec3(.011,.16,.38)*light+vec3(0.,.048,.16)*gloss-vec3(.0,.04,.12)*seams;
      float backWall=step(p.z,-25.);
      float arch=step(abs(p.x+3.5),3.6)*step(abs(p.y-4.8),2.5)*backWall;
      float grid=step(.97,fract((p.x+7.1)/1.8))+step(.965,fract((p.y-2.3)/1.24));
      col=mix(col,vec3(.008,.047,.104)+grid*vec3(.05,.14,.22),arch);
      vec3 scat=haze(col,p);
      gl_FragColor=vec4(scat+(.13*arch+.089)*(col-vec3(.015,.156,.27)),1.);
    }`,{side:T.DoubleSide});
  const walls=boxes(scene,blue);
  walls.add(0,5,-27.1,35.5,10.5,.2);
  for(const side of [-1,1]) walls.add(side*17.6,5,-13.5,.2,10,27);
  walls.finish();
  const ribs=boxes(scene,surface(lamps,`
    void main() {
      vec3 c=vec3(.02,.17,.34)+.19*sat(dot(vNormal,vec3(.43,.61,.53)))*vec3(.12,.62,1.);
      gl_FragColor=vec4(mix(haze(c,vWorld),c,.065*(1.-smoothstep(12.,26.,-vWorld.z))),1.);
    }`));
  for(const sign of [-1,1]) {
    for(let i=0;i<8;i++)ribs.add(17.25*sign,4.9,-1-i*3.6,.4,9.8,.18);
    ribs.add(17.15*sign,7.8,-14,.32,.18,25);
    ribs.add(17.15*sign,1.12,-14,.32,.18,25);
  }
  for(let i=-3;i<=3;i++)ribs.add(i*4.2,4.65,-26.91,.29,9.3,.3);
  ribs.add(0,7.73,-26.87,35,.32,.3);
  ribs.add(0,1.13,-26.87,35,.25,.3);
  ribs.finish();
  aquaRoom(scene,lamps);
}

const ceiling = /* glsl */`
void main() {
  vec3 p=vWorld;
  vec2 uv=p.xz*vec2(.148,.28);
  vec2 shift=vec2(.026,.013)*uTime;
  vec2 n=texture2D(uRipple,uv+shift).gb-.5;
  vec2 m=texture2D(uRipple,uv.yx*.73-shift).gb-.5;
  vec2 warp=(n+m*.52);
  vec3 R=reflect(normalize(p-cameraPosition),normalize(vec3(warp.x*.36,-1.,warp.y*.29)));
  vec2 q=p.xz+warp*.52;
  float c=ripple(q);
  float sky=pool(q);
  float windowA=exp(-sq((q.x+3.7)*.37)-sq((q.y+5.2)*.81));
  float windowB=exp(-sq((q.x-4.2)*.51)-sq((q.y+7.4)*.55));
  float b=windowA+.74*windowB;
  float grating=.23+.77*smoothstep(.56,.95,abs(sin(q.x*3.57+q.y*.33+warp.y)));
  float edges=1.-smoothstep(6.8,16.,abs(q.x));
  float light=pow(sat(-R.y+.18),3.)*(1.+1.2*sky)+.23*b;
  float mirror=texture2D(uRipple,R.xz*.34+shift).a;
  vec3 col=mix(vec3(.008,.179,.436),vec3(.015,.48,.76),.63*mirror+.36*sky);
  col+=vec3(.23,.44,.52)*(light*(.37+grating*c)+.5*c)+vec3(.88,.97,.96)*b*grating*.87;
  col+=vec3(.92,.89,.84)*sky*pow(sat(c-.29),2.);
  col*=.59+.43*edges+.16*sky;
  col+=vec3(.56,.52,.43)*b*(.48+.72*mirror);
  float distanceFade=smoothstep(6.,22.,-p.z+warp.x*1.6);
  float sideFade=smoothstep(9.,17.,abs(p.x));
  float f=1.-(1.-distanceFade)*(1.-sideFade);
  // The far reflected wall vanishes in the same scatter as the real wall.
  vec3 waterline=mix(vec3(.016,.136,.293),vec3(.014,.093,.279),sideFade);
  vec3 throughWater=mix(col,haze(col,p),.86);
  vec3 rim=haze(waterline,p);
  throughWater=mix(throughWater,rim,f*.99);
  gl_FragColor=vec4(throughWater,1.);
}`;

function gallery(scene:T.Scene,lamps:Lamps) {
  const top=tank.opening+tank.sill;
  const frame=boxes(scene,surface(lamps,`
    void main(){
      vec3 p=vWorld;
      float a=exp(-abs(p.z)*.61);
      float b=sat(.52-vNormal.y*.33+.18*vNormal.x);
      float grout=abs(fract(p.x/2.5)-.5);
      float grainy=grain(gl_FragCoord.xy);
      vec3 c=vec3(.008,.012,.026)+vec3(.012,.059,.125)*b*a*(.6+ripple(p.xz*.42)*.33);
      c*=(.84+.16*smoothstep(.001,.009,grout));
      gl_FragColor=vec4(c+grainy*.004,1.);
    }`));
  // A single clear panel. The black reveal and the lip below it occupy real depth.
  frame.add(0,top+3,.32,42,6,1.68);
  frame.add(0,tank.sill-1,.28,42,2,1.33);
  for(const sign of [-1,1]) frame.add(sign*(half+5),4.5,.22,10,12,1.56);
  frame.add(0,top+.005,1.45,30,.14,2.04);
  frame.finish();
  const metal=boxes(scene,surface(lamps,`
    void main() {
      float shine=pow(sat(dot(normalize(vNormal),normalize(vec3(.41,1.,.1)))),3.);
      gl_FragColor=vec4(vec3(.008,.019,.037)+vec3(.012,.11,.18)*shine,1.);
    }`));
  metal.add(0,.376,.70,22.6,.035,.48);
  metal.add(0,top-.033,.58,22.6,.071,.33);
  for(let i=-9;i<=9;i++)metal.add(1.16*i,top-.075,1.53,.42,.025,.54);
  for(let i=-9;i<=9;i++)metal.add(i*1.24,.34,1.14,.033,.68,.038);
  metal.add(0,.696,1.14,22.5,.041,.046);
  metal.add(0,.229,1.14,22.5,.018,.018);
  metal.finish();
  const floor=surface(lamps,`
    void main(){
      vec3 p=vWorld;
      vec2 tex=p.xz*vec2(.28,.62);
      vec3 v=normalize(cameraPosition-p);
      float grainy=grain(gl_FragCoord.xy);
      float tile=smoothstep(.48,.50,max(abs(fract(p.x/1.2)-.5),abs(fract(p.z/.62)-.5)));
      float spec=sq(1.-v.y)*(1.-smoothstep(.8,10.,p.z))*(.52+.48*texture2D(uRipple,tex*.32).a);
      float lit=exp(-max(0.,p.z-1.)*.23);
      vec3 c=vec3(.009,.013,.024)+vec3(.007,.07,.118)*lit+vec3(.009,.21,.312)*spec;
      gl_FragColor=vec4(c*(.88+.18*grainy-.22*tile),.46);
    }`,{transparent:true,depthWrite:false});
  attach(scene,new T.PlaneGeometry(44,28).rotateX(-Math.PI/2),floor,0,0,13.3);
  // A grazing-angle glint, without a sheet of white over the animals.
  const window=surface(lamps,`
    void main(){
      vec3 v=normalize(cameraPosition-vWorld);
      vec2 u=vWorld.xy;
      float edge=1.-smoothstep(0.,.18,min(11.25-abs(u.x),4.1-abs(u.y-4.46)));
      float f=pow(1.-sat(v.z),3.);
      float g=grain(gl_FragCoord.xy);
      float ghost=texture2D(uRipple,u*vec2(.024,.109)-v.xy*.35).a;
      gl_FragColor=vec4(vec3(.075,.32,.57)*(.85+g*.23),.012+.18*f+.12*edge+.012*ghost);
    }`,{transparent:true,depthWrite:false});
  attach(scene,new T.PlaneGeometry(tank.pane,tank.opening),window,0,tank.sill+tank.opening/2,tank.acrylic).renderOrder=4;
}

export async function habitat(scene:T.Scene, lamps:Lamps) {
  scene.background=new T.Color(0x010615);
  gallery(scene,lamps);
  enclosure(scene,lamps);
  attach(scene,new T.PlaneGeometry(tank.width,tank.depth).rotateX(Math.PI/2),
    surface(lamps,ceiling),0,tank.height,-tank.depth/2);
  await bed(scene,lamps);
}
