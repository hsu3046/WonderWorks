// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import {Kit,V} from './gear';
import {air,type Environment} from './air';
import {loops,traffic} from './routes';

const pearl=0xf4f0e4, ink=0x243749, glass=0x265067, stripe=0xa7271d;
const wood=0x967052,shadow=0x817e79,chrome=0xbac2c1;
function cruiser(passenger:boolean,detail=false) {
  const kit=new Kit();
  // Transverse stations, from the bow to the stern, in units of half-beam.
  const stations=[[-1,0],[-.939,.205],[-.847,.491],[-.72,.742],[-.55,.914],
    [-.40,.982],[-.22,1],[.47,1],[.72,.945],[.875,.834],[.974,.641],[1,.43]];
  function hull(h:number,d:number,z:number,scale:number,shade:number){
    for(const [j,[a,r]] of stations.entries()){
      const lift=.078*a**6;
      const row=[[-r*.74,h],[-r*.966,h+d*.38],[-r,h+d],[r,h+d],[r*.966,h+d*.38],[r*.74,h]];
      for(const [i,[x,y]] of row.entries()){
        const n=kit.length;
        const front=Math.max(0,-a)**3;
        const pull=(.4-y)*Math.max(0.,-a)**4;
        kit.point(new V(x*scale,y+lift,z+4.45*a*scale+.44*pull),new V(),0,0,kit.paint(shade,.92+.08*front));
        if(i&&j)kit.quad(n-7,n-6,n,n-1);
      }
    }
  }
  function cabin(w:number,h:number,d:number,y:number,z:number,c:number){
    kit.shell([[y,z,w*.97,d*.974],[y+.009,z,w,d],[y+h-.012,z,w,d],[y+h,z,w*.989,d*.995],
      [y+h+.001,z,.001,.001]],[c],detail?36:16,.36);
  }
  hull(-.26,.61,0,1,pearl);
  hull(.029,.037,0,1.009,stripe);
  hull(.33,.057,0,1.012,ink);
  hull(.386,.02,.009,.974,wood);
  if(passenger){
    cabin(.868,.312,2.961,.384,.22,pearl);
    cabin(.878,.299,2.964,.677,.22,glass);
    cabin(.962,.041,3.171,.954,.204,shadow);
    cabin(.973,.064,3.205,.983,.204,pearl);
    cabin(.907,.013,3.104,1.044,.204,wood);
    cabin(.668,.212,1.914,1.055,.334,pearl);
    cabin(.674,.256,1.926,1.231,.334,glass);
    cabin(.745,.03,1.984,1.462,.324,shadow);
    cabin(.779,.058,2.039,1.487,.324,pearl);
    // Wheelhouse with a forward-raked windscreen.
    cabin(.512,.172,.479,1.051,-2.004,pearl);
    kit.shell([[1.212,-2.004,.491,.472],[1.46,-2.044,.54,.516],[1.46,-2.044,.001,.001]],[glass],24,.36);
    cabin(.578,.051,.571,1.442,-2.035,pearl);
    cabin(.59,.044,1.02,1.542,-.168,0xb7b8aa);
    cabin(.212,.092,.26,1.584,-.168,pearl);
    kit.ball(0,1.695,-.209,.102,.089,.102,pearl,10);
    kit.pipe([[0,1.5,1.32],[0,2.02,1.43]],.152,stripe,12);
    kit.pipe([[0,1.92,1.42],[0,2.06,1.44]],.163,ink,12);
    kit.pipe([[0,1.49,-1.91],[0,2.51,-1.83]],.018,pearl);
    kit.pipe([[-.29,2.05,-1.87],[.29,2.05,-1.87]],.018,pearl);
    kit.pipe([[0,.32,4.38],[0,1.24,4.57]],.025,ink);
    if(detail)railings(kit,stations);
    if(detail)for(const s of [-1,1]) {
      // Lower-deck glazing, portholes, stairs, life rings and railings.
      for(let i=-6;i<=7;i++)kit.ball(s*.981,.209,i*.288,.023,.029,.026,ink,8);
      for(const z of [-1.25,1.3]){
        const hoop=[];
        for(let i=0;i<=18;i++){
          const theta=i*Math.PI/9;
          hoop.push([s*.93,.592+.092*Math.sin(theta),z+.086*Math.cos(theta)]);
        }
        kit.pipe(hoop,.026,0xe14614,7);
        for(const i of [-1,1])kit.pipe([[s*.93,.583,z+i*.086],[s*.93,.613,z+i*.084]],.028,pearl);
      }
      for(let i=0;i<5;i++)kit.pipe([[s*.51,.449+i*.068,3.74-.094*i],[s*.86,.449+i*.068,3.74-.094*i]],.024,0x8b7359);
      for(let i=-6;i<=7;i++)kit.pipe([[s*.878,.668,i*.31],[s*.878,.961,i*.31]],.019,pearl,5);
      for(let i=-3;i<=5;i++)kit.pipe([[s*.673,1.21,i*.329],[s*.673,1.474,i*.329]],.018,pearl,5);
      for(let i=0;i<5;i++)kit.ball(s*1.013,.347,-1.4+i*.84,.048,.147,.051,ink,8);
    }
  }else{
    cabin(.79,.2,1.83,.397,.41,ink);
    cabin(.71,.44,.95,.515,-.96,glass);
    cabin(.724,.091,1.02,.93,-.96,pearl);
    for(const s of [-1,1])kit.pipe([[.6*s,.51,-1.89],[.61*s,1,-1.67],[.64*s,1,.03]],.028,pearl);
  }
  // The route points along local -Z.
  const geometry=kit.geometry(true);
  geometry.scale(1,1,passenger?1.25:.65);
  return geometry;
}

// Fine work only on the ferry passing near the harness. All the
// posts, life rafts, planking and lamps are batched with the hull.
function railings(k:Kit,stations:number[][]){
  function guard(curve:number[][],h:number){
    const top=curve.map(([x,y,z])=>[x,y+h,z]);
    k.pipe(top,.011,wood,6);
    k.pipe(curve.map(([x,y,z])=>[x,y+h*.51,z]),.0064,chrome,5);
    for(let j=1;j<curve.length;j++){
      const v=new V(...curve[j-1]),w=new V(...curve[j]);
      const sections=Math.ceil(v.distanceTo(w)/.32);
      for(let l=0;l<sections;l++){
        const p=v.clone().lerp(w,l/sections);
        k.pipe([p.toArray(),[p.x,p.y+h,p.z]],.008,pearl,5);
      }
    }
  }
  for(const s of [-1,1]){
    guard(stations.map(([z,x])=>[x*.975*s,.391+.078*z**6,z*4.402]),.214);
    guard([[0,1.04,-2.97],[s*.594,1.04,-2.922],[s*.73,1.04,-2.76],[s*.862,1.04,-2.39],
      [s*.94,1.04,-1.846],[s*.94,1.04,2.38],[s*.84,1.04,2.939],[s*.67,1.04,3.22],[0,1.04,3.315]],.217);
    for(let i=0;i<5;i++){
      const z=.38+i*.381;
      k.ball(.59*s,1.615,z,.069,.068,.159,pearl,10);
      for(const b of [-1,1])k.pipe([[.522*s,1.557,z+b*.058],[.535*s,1.67,z+b*.058],[.64*s,1.67,z+b*.058],[.66*s,1.557,z+b*.058]],.009,shadow);
    }
    k.pipe([[0,1.678,1.34],[.12*s,1.71,1.42],[.12*s,1.925,1.444]],.025,chrome);
    k.pipe([[s*.208,1.507,-1.839],[0,1.87,-1.891]],.016,chrome);
    k.pipe([[0,2.09,-1.867],[s*.469,1.495,-1.75]],.0056,chrome);
    k.ball(s*.263,2.103,-1.87,.037,.048,.043,s<0?0xbd2810:0x008874);
    k.pipe([[s*.216,2.075,-1.865],[s*.216,2.34,-1.865]],.0068,ink);
    k.ball(s*.228,1.49,-2.4,.062,.05,.072,pearl);
    k.pipe([[s*.212,.418,-3.25],[s*.212,.538,-3.25]],.049,ink);
    k.pipe([[s*.127,.515,-3.25],[s*.297,.515,-3.25]],.029,chrome);
    for(let i=0;i<4;i++){
      const x=s*(i+.5)*.114;
      k.pipe([[x*.92,1.208,-2.478+.153*x*x],[x,1.447,-2.569+.15*x*x]],.0115,chrome);
    }
    for(let i=0;i<5;i++){
      const x=s*(i+.5)*.139;
      k.pipe([[x,.656,-2.751+.197*x*x],[x,.97,-2.751+.197*x*x]],.013,pearl);
    }
    k.pipe([[.826*s,1.099,2.249],[.602*s,1.177,2.674],[s*.248,1.172,2.954]],.057,wood);
  }
  for(const [y,r] of [[1.756,.159],[1.787,.159],[2.041,.168]]){
    k.pipe(Array.from({length:17},(_,i)=>[r*Math.cos(i*Math.PI/8),y,1.39+.184*(y-1.73)+r*Math.sin(i*Math.PI/8)]),.009,chrome);
  }
  k.pipe([[0,.404,-4.05],[0,1.011,-4.11]],.0096,pearl);
  k.ball(0,1.011,-4.11,.022,.022,.022,chrome);
  k.pipe([[0,2.364,-1.84],[0,2.475,-1.84]],.029,ink);
  k.ball(0,2.482,-1.84,.028,.051,.026,pearl);
  // A small stern ensign.
  for(let i=0;i<=6;i++)for(let j=0;j<2;j++){
    const index=k.length;
    k.point(new V(.04*Math.sin(i*1.42)+.018*i,1.189-.19*j-.021*i,4.57+i*.061),new V(),0,0,k.paint(stripe));
    if(j&&i)k.quad(index-3,index-2,index,index-1);
  }
}

const solid=air+/* glsl */`
varying vec3 vPlace,vN,vHue,vLocal;
uniform sampler2D tPattern;
void main(){
  vec3 eye=normalize(cameraPosition-vPlace);
  vec3 face=normalize(cross(dFdx(vPlace),dFdy(vPlace)));
  vec3 roundN=normalize(vN);
  if(dot(roundN,eye)<0.)roundN=-roundN;
  vec3 n=normalize(face*.77+roundN*.23);
  float shade=shadow(vPlace)*openSky(vPlace);
  float grey=smoothstep(.3,.76,vHue.r)*smoothstep(.22,.73,vHue.g);
  float glass=smoothstep(.051,.089,vHue.b-vHue.r)*smoothstep(.029,.07,vHue.g);
  float under=1.-smoothstep(.34,1.1,vLocal.y);
  float mask=1.-.22*(1.-max(n.y,0.))*under;
  float falloff=1.-smoothstep(90.,550.,length(cameraPosition-vPlace));
  float grime=texture(tPattern,vPlace.xz*.081+vPlace.y*vec2(.125,.253)).b;
  mask*=.95+.083*grime;
  float underRoof=max(smoothstep(.675,.978,vLocal.y)*(1.-step(.97,vLocal.y)),
                      smoothstep(1.161,1.465,vLocal.y)*(1.-step(1.465,vLocal.y)));
  mask*=1.-falloff*.31*underRoof;
  float sky=.68+.32*n.y;
  float facing=max(0.,dot(n,uSun));
  vec3 paint=vHue*(1.-grey*.179)*mask;
  float waterline=1.-smoothstep(.059,.42,vLocal.y);
  float bouncePattern=pow(sat(.5+.5*sin(17.*vLocal.z+23.*vLocal.x+4.*vLocal.y+28.*grime-.77*uTime)),7.);
  vec3 bounce=mix(vec3(.069,.168,.177),vec3(.077,.081,.092),sky);
  bounce+=vec3(.101,.19,.22)*bouncePattern*waterline;
  vec3 radiance=uFill*sky+bounce+uBeam*shade*(.055+.86*facing);
  vec3 rgb=paint*radiance;
  float spec=pow(sat(dot(n,normalize(eye+uSun))),63.)*shade;
  rgb+=uBeam*spec*.162;
  if(glass>.01){
    vec3 reflected=reflect(-eye,n);
    float zone=step(1.13,vLocal.y);
    float vertical=mix((vLocal.y-.665)/.318,(vLocal.y-1.219)/.237,zone);
    float edge=1.-abs(dot(n,eye));
    vec3 window=mix(vec3(.013,.054,.076),clearSky(reflected)*.34,smoothstep(-.29,.31,reflected.y));
    float id=floor((vLocal.z+.16)*2.7)+floor(7.42*vLocal.x);
    float pane=fract(id*.6178);
    window=mix(window,mix(vec3(.018,.049,.069),vec3(.06,.119,.151),pane),.29);
    window+=uFill*.91*edge*edge;
    window*=mix(.68,1.,pane)*(.673+.47*sat(vertical))*(1.-.57*underRoof);
    window+=uBeam*shade*(.63*spec+.098*pow(1.-abs(dot(eye,n)),3.));
    float brass=1.-smoothstep(.011,.022,abs(fract(4.*vLocal.x+.5)-.5));
    window=mix(window,vec3(.4)*radiance,falloff*brass*step(vLocal.z,-1.51));
    rgb=mix(rgb,window,glass);
  }
  gl_FragColor=vec4(grade(haze(rgb,vPlace)),1.);
  #include <colorspace_fragment>
}`;

const surf=air+/* glsl */`
varying vec3 vPlace;
varying vec2 vSheet;
uniform float uSpray;
uniform sampler2D tFroth,tPattern;
void main(){
  if(uMirror>0.)discard;
  float t=1.-vSheet.y;
  vec2 p=vPlace.xz-uTravel*.084;
  vec4 fleck=texture(tFroth,p*.0117+uTime*vec2(.007,-.009));
  vec4 cells=texture(tPattern,p*.0046);
  float rf=abs(vSheet.x*2.-1.);
  float across=rf*(t+.063);
  float offset=t*.672+.033-across;
  float drift=.0046*fleck.a+.057*(cells.b-.5);
  float bias=offset+drift*(.43+t);
  float w=fwidth(offset);
  float band=.005+.012*t+.65*w;
  // Twin diverging wakes and a longer, loose trail of propeller wash.
  float lip=exp(-sq(bias/band));
  float echo=exp(-sq((bias-.029-t*.055)/band));
  float track=exp(-sq((across+drift*t*1.9)/(.026+.049*t)));
  float decay=1.-smoothstep(.14,1.,t);
  float fringe=.53+.47*sin(363.*bias+sin(17.*t)+fleck.b*.35);
  float churn=(.67*lip+.36*echo+.85*track)*(1.+.41*fleck.a+1.23*(cells.r-.5));
  float lace=(.067+.111*fringe)*smoothstep(-.008,.05,bias)*(.42+cells.g);
  vec4 tufts=texture(tFroth,p*.137+uTime*vec2(.069,-.043));
  float specks=clamp(.73+.241*tufts.a+.163*fleck.a,.08,1.);
  float close=1.-smoothstep(75.,630.,distance(vPlace,cameraPosition));
  float density=sat(churn+lace)*decay*min(1.,.049/band)*(1.-smoothstep(.88,1.,rf));
  density*=mix(.83,specks,close)*uSpray;
  vec3 foam=mix(vec3(.324,.79,.78),vec3(1.23),sat(churn+.26*fleck.a));
  vec3 c=foam*(uFill+uBeam*.68*shadow(vPlace)*openSky(vPlace));
  gl_FragColor=vec4(grade(haze(c,vPlace)),density*.87);
  #include <colorspace_fragment>
}`;

export function vessels(scene:T.Scene,env:Environment) {
  const paint=new T.ShaderMaterial({
    uniforms:env,fragmentShader:solid,side:T.DoubleSide,
    vertexShader:/* glsl */`
      attribute vec3 tint;
      varying vec3 vPlace,vN,vHue,vLocal;
      void main(){
        vLocal=position;
        vN=mat3(modelMatrix)*normal;vHue=tint;
        vPlace=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(vPlace,1.);
      }`,
  });
  const foam=(spray:number)=>new T.ShaderMaterial({
    uniforms:{...env,uSpray:{value:spray}},depthWrite:false,transparent:true,side:T.DoubleSide,forceSinglePass:true,
    polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-14,fragmentShader:surf,
    vertexShader:/* glsl */`
      varying vec3 vPlace;
      varying vec2 vSheet;
      void main(){
        vSheet=uv;vPlace=position;
        gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
      }`,
  });
  const large=cruiser(true),ferry=cruiser(true,true),small=cruiser(false);
  let nearest=Infinity;
  function vessel(index:number,passenger:boolean,phase:number,speed:number) {
    const path=loops[index];
    const ship=new T.Mesh(passenger?large:small,paint);
    ship.scale.setScalar(passenger?4.28:1.65);
    const length=passenger?speed*66:speed*20;
    const count=64;
    const strip=new T.PlaneGeometry(1,1,1,count);
    const trail=new T.Mesh(strip,foam(passenger?.94:.79));
    trail.frustumCulled=false;
    const pos=strip.getAttribute('position') as T.BufferAttribute;
    pos.setUsage(T.DynamicDrawUsage);
    scene.add(ship,trail);
    const prev=new V(),centre=new V(),axis=new V();
    return (t:number,eye:T.Vector3)=>{
      const d=t*speed+phase;
      path(d,ship.position);
      const dist=ship.position.distanceTo(eye);
      trail.visible=ship.visible=dist<(passenger?10500:6600);
      if(!ship.visible)return;
      if(passenger)ship.geometry=dist<590?ferry:large;
      const heading=axis.subVectors(path(d+1,centre),ship.position).normalize();
      if(passenger&&dist<nearest){
        nearest=dist;
        env.uHull.value.set(ship.position.x,ship.position.z,heading.x,heading.z);
      }
      ship.rotation.set(.009*Math.sin(t*1.76+phase),Math.atan2(-heading.x,-heading.z),.012*Math.sin(t*1.19),'YXZ');
      path(d,prev);
      for(let i=0;i<=count;i++){
        const x=i/count;
        path(d-(i*length/count+(passenger?11:2))*Math.sign(speed),centre);
        axis.subVectors(centre,prev).normalize();
        const w=(x+.063)*length*(passenger?.432:.249);
        const {x:a,y:b,z:c}=centre;
        pos.setXYZ(2*i,a+axis.z*w,b,c-axis.x*w);
        pos.setXYZ(2*i+1,a-axis.z*w,b,c+axis.x*w);
        prev.copy(centre);
      }
      pos.needsUpdate=true;
    };
  }
  const ships=traffic.map(([basin,liner,offset,speed])=>vessel(basin,liner,offset,speed));
  function update(time:number,eye:T.Vector3){
    env.uHull.value.set(0,0,0,0);
    nearest=Infinity;
    for(const move of ships)move(time,eye);
  }
  return {update,resources:[large,ferry,small]};
}
