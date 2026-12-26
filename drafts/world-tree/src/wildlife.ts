// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. (https://www.aib.vote)
import {BufferAttribute,BufferGeometry,Float32BufferAttribute,Mesh,Points,ShaderMaterial,SRGBColorSpace,TextureLoader,Vector3 as V,Vector4,
  type Scene,type Texture,type PerspectiveCamera} from 'three';
import {air} from './light';
import {creatures} from './habitat';
import {bound,behaviour} from './instinct';
import {clamp,random,smooth,TAU} from './land';
import type {Uniforms} from './model';

// Local, Y up, one unit across the longest dimension. Mesh pivots were measured from
// the four neutral poses. Keep toes fixed when the ears, muzzle, chest or tail move.
const animals=['owl','fox','hare','squirrel'] as const;
type Species=typeof animals[number];
const feet:Record<Species,readonly [number,number,number]>={
  owl:[.005,-.436,.21],fox:[.12,-.485,-.154],hare:[0,-.454,.04],squirrel:[0,-.399,-.059],
};
const file=(name:string)=>document.getElementById('animal-'+name)?.textContent||
  import.meta.env.BASE_URL+'animals/'+name;
async function mesh(name:Species|'stag'){
  const response=await fetch(file(name+'.bin'));
  if(!response.ok)throw Error('Could not load '+name+' mesh, HTTP '+response.status);
  const data=await response.arrayBuffer(),[version,n,i]=new Uint32Array(data,0,3);
  const pads=name==='hare';
  if(version!==(pads?0x32574146:0x31574146)||12+n*(pads?18:17)+2*i!==data.byteLength||!n||!i)throw Error('Invalid '+name+' mesh');
  const g=new BufferGeometry();
  g.setAttribute('position',new BufferAttribute(new Int16Array(data,12,n*3),3,true));
  g.setAttribute('uv',new BufferAttribute(new Uint16Array(data,12+6*n,n*2),2,true));
  g.setIndex(new BufferAttribute(new Uint16Array(data,12+10*n,i),1));
  const start=12+10*n+2*i;
  g.setAttribute('normal',new BufferAttribute(new Int8Array(data,start,n*3),3,true));
  g.setAttribute('fiber',new BufferAttribute(new Int8Array(data,start+n*3,n*4),4,true));
  if(pads)g.setAttribute('pad',new BufferAttribute(new Uint8Array(data,start+n*7,n),1,true));
  return g;
}

const vertex=air+/* glsl */`
attribute vec4 fiber;
#if KIND == 2
  attribute float pad;
#endif
varying vec3 vP,vN;
varying vec4 vT;
varying vec2 vUv;
varying float nearFeet;
uniform vec4 uGlance,uHabit,uSpring,uStride;
varying vec3 vRest;
mat2 spin(float a){float s=sin(a),c=cos(a);return mat2(c,s,-s,c);}
void main(){
  vec3 p=position*.5,n=normal,tangent=fiber.xyz;
  vRest=p;
  float y=p.y,flex=0.,face=0.;
  float act=uHabit.x,tail=uHabit.y,listen=uHabit.z,breath=uHabit.w;
  vec3 pivot=vec3(0.);
  #if KIND == 0
    face=.78;
    pivot=vec3(.006,.192,.274);
    flex=smoothstep(.091,.243,y);
    // A short mantle stretch, with the leading edge still held to the shoulder.
    float wing=smoothstep(.155,.31,abs(p.x))*(1.-smoothstep(-.02,.17,y));
    p.x+=sign(p.x)*wing*.079*act;
    p.y+=wing*.038*act;
    p.z+=.006*breath*smoothstep(-.36,.04,y);
  #elif KIND == 1
    face=.765;
    pivot=vec3(.291,.157,-.174);
    flex=smoothstep(.043,.227,y);
    float plume=(1.-smoothstep(-.3,-.095,p.x))*(1.-smoothstep(-.28,-.18,y));
    p.xz=spin(.35*tail*plume)*(p.xz-vec2(-.19,-.09))+vec2(-.19,-.09);
    p.y+=.035*plume*abs(tail);
    // Sweep the ears separately. Raise the near forepaw only while dipping.
    float ear=smoothstep(.353,.486,y);
    p.z-=ear*(.057*max(0.,listen*sign(p.x-.34))+.024*act);
    p.x+=ear*(p.x-.34)*.18*listen;
    float paw=smoothstep(.17,.30,p.x)*smoothstep(-.229,-.148,p.z)*(1.-smoothstep(-.42,-.12,y));
    p.y+=paw*.134*act;
    p.x+=paw*.059*act;
    p.x+=smoothstep(-.29,.09,y)*(.006*breath+.034*act);
    p.y-=.041*act*smoothstep(-.24,.143,y);
  #elif KIND == 2
    face=.36;
    pivot=vec3(.012,.018,.224);
    flex=smoothstep(-.074,.143,y)*smoothstep(-.07,.114,p.z+.22*y);
    float air=uSpring.x,press=uSpring.y;
    float drive=uStride.x,gather=uStride.y,reach=uStride.z,load=uStride.w;
    float fore=smoothstep(.081,.162,p.z);
    float back=1.-fore;
    // The two long toes are separate from the belly under the same
    // silhouette. In bind space the pads end at y=-.389, above which the
    // tendon runs back to the hock. Exclude the soft strip down the middle.
    float outside=smoothstep(.086,.108,abs(p.x));
    float toes=pad;
    float ankle=toes*smoothstep(-.258,-.181,p.z);
    float leg=smoothstep(-.374,-.201,p.z)*(1.-smoothstep(-.14,.032,p.z));
    float shank=outside*leg*(1.-smoothstep(-.401,-.259,y));
    float haunch=smoothstep(.064,.16,abs(p.x))*back*smoothstep(-.431,-.284,p.z)*(1.-smoothstep(-.257,-.082,y));
    float ear=smoothstep(.209,.403,y);
    float flick=max(listen*sign(p.x),0.);
    p.z-=ear*(.19*air+.109*flick+.051*act);
    p.y-=ear*(.062*air+.043*flick);
    p.x+=ear*sign(p.x)*(.036*flick+.038*air);
    // Rock over the planted hind toes. In flight turn the long foot
    // about its heel, never by translating the seated leg in one block.
    float offset=sign(p.x);
    float extension=drive*(1.+.055*offset);
    float curl=ankle*smoothstep(-.191,-.115,p.z);
    float rollFoot=2.24*extension-.31*gather;
    mat2 toeTurn=spin(rollFoot*curl);
    vec2 heel=vec2(-.428,-.146);
    p.yz=heel+toeTurn*(p.yz-heel);
    n.yz=toeTurn*n.yz;tangent.yz=toeTurn*tangent.yz;
    float heelWeight=max(shank,ankle);
    p.z+=heelWeight*(-.158*extension+.135*gather);
    p.y+=heelWeight*(.043*extension+.037*gather);
    p.z+=haunch*(1.-heelWeight)*(-.083*drive+.058*gather);
    p.y+=haunch*(1.-heelWeight)*(.051*gather-.025*drive);
    float stomach=(1.-heelWeight)*back*(1.-smoothstep(-.4,-.16,y));
    p.y+=stomach*(.087*drive+.052*air);
    p.x+=offset*(.019*gather-.012*drive)*haunch;
    // Wrists tuck against the chest, then unfold to take the landing.
    float paw=fore*(1.-smoothstep(-.423,-.204,y));
    float fold=.87*drive+.77*load;
    p.z+=paw*(.155*reach-.088*fold+.028*air*offset);
    p.y+=paw*(.139*fold+.009*reach+.014*offset*air);
    float spine=smoothstep(-.455,-.209,y)*(1.-heelWeight);
    float pitch=.139*load+.174*drive-.231*air*reach;
    mat2 bend=spin(-pitch*spine);
    vec2 hip=vec2(-.217,-.106);
    p.yz=hip+bend*(p.yz-hip);
    n.yz=bend*n.yz;tangent.yz=bend*tangent.yz;
    p.z+=spine*(.137*drive+.116*air-.095*press)*(p.z+.113);
    p.y-=press*.091*smoothstep(-.421,-.004,y);
    p.y+=.0065*breath*smoothstep(-.29,-.016,y);
    p.y+=tail*.029*(1.-smoothstep(-.4,-.27,p.z));
  #else
    face=3.14159265;
    pivot=vec3(0.,.094,-.218);
    flex=smoothstep(.006,.17,y)*(1.-smoothstep(-.07,.01,p.z));
    // Keep both paws and the cone together, with short bites between glances.
    float nut=(1.-smoothstep(-.389,-.18,p.z))*(1.-smoothstep(.025,.108,y))*smoothstep(-.256,-.16,y);
    p.y+=nut*act*(.054+.006*sin(23.*uTime));
    p.z+=nut*act*.037;
    float fur=smoothstep(.034,.202,p.z)*smoothstep(-.33,.15,y);
    p.x+=fur*.18*tail;
    p.z-=fur*.044*abs(tail);
    p.y+=(.012*breath-.031*act)*smoothstep(-.16,.2,y);
  #endif
  // Express the neck in the animal's own forward frame before bending it.
  // Rotate both the shading normal and its tangent so the fur turns with it.
  mat2 align=spin(face),yaw=spin(-face-flex*uGlance.x);
  mat2 bow=spin(-flex*uGlance.y),roll=spin(flex*uGlance.z);
  p-=pivot;
  p.xz=align*p.xz;n.xz=align*n.xz;tangent.xz=align*tangent.xz;
  p.yz=bow*p.yz;n.yz=bow*n.yz;tangent.yz=bow*tangent.yz;
  p.xy=roll*p.xy;n.xy=roll*n.xy;tangent.xy=roll*tangent.xy;
  p.xz=yaw*p.xz;n.xz=yaw*n.xz;tangent.xz=yaw*tangent.xz;
  p+=pivot;
  vP=(modelMatrix*vec4(p,1.)).xyz;
  vN=normalize(mat3(modelMatrix)*n);
  vT=vec4(normalize(mat3(modelMatrix)*tangent),fiber.w);
  vUv=uv;
  nearFeet=smoothstep(-.475,-.228,y);
  gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
}`;
const pixel=air+/* glsl */`
varying vec3 vP,vN;
varying vec4 vT;
varying vec2 vUv;
varying float nearFeet;
uniform sampler2D tFur,tFibre;
uniform vec4 uGlance;
varying vec3 vRest;
void main(){
  if(uCasting){gl_FragColor=vec4(0.);return;}
  vec3 N=normalize(vN),view=normalize(cameraPosition-vP);
  vec3 base=texture2D(tFur,vUv).rgb;
  vec3 ridge=texture2D(tFibre,vUv).xyz*2.-1.;
  // Eyelids are attached to measured landmarks in bind space. Both lids
  // move with the face, even through a full head turn.
  #if KIND == 0
    vec3 l=vec3(.051,.296,.462),r=vec3(.157,.299,.362);
    vec3 lid=vec3(.61,.533,.416);
    float radius=.044;
  #elif KIND == 1
    vec3 l=vec3(.327,.286,-.045),r=vec3(.41,.286,-.123);
    vec3 lid=vec3(.31,.072,.018);
    float radius=.027;
  #elif KIND == 2
    vec3 l=vec3(-.03,.131,.415),r=vec3(.128,.131,.353);
    vec3 lid=vec3(.58,.516,.473);
    float radius=.033;
  #else
    vec3 l=vec3(-.100,.197,-.371),r=vec3(.100,.197,-.371);
    vec3 lid=vec3(.245,.057,.014);
    float radius=.025;
  #endif
  vec3 socket=distance(vRest,r)<distance(vRest,l)?r:l;
  vec3 eye=(vRest-socket)/radius;
  float lids=1.-smoothstep(.76,1.16,length(eye));
  float opening=.93*(1.-uGlance.w);
  float fold=smoothstep(opening-.14,opening+.13,abs(eye.y)+dot(eye.xz,eye.xz)*.19);
  float seam=exp(-115.*eye.y*eye.y);
  vec3 closed=lid*(.76+.22*ridge.y-.66*seam);
  #if KIND == 3
    vec3 eyeSpace=vec3(abs(vRest.x)-.100,vRest.y-.197,vRest.z+.371);
    vec2 iris=vec2(dot(eyeSpace.xz,vec2(.54,.841665)),eyeSpace.y);
    iris=vec2(iris.x+.002,iris.y+.0007-.082*iris.x)/vec2(.0172,.0132);
    float ring=length(iris);
    float surround=1.-smoothstep(.019,.032,length(eyeSpace));
    float irisLid=abs(iris.y-.015)+.61*iris.x*iris.x+.20*max(0.,iris.y);
    float open=1.-smoothstep(.916-uGlance.w*1.15,1.054-uGlance.w*1.15,irisLid);
    float wet=(1.-smoothstep(.86,1.04,ring))*open*surround;
    float closedLine=exp(-95.*sq(iris.y+.10-.25*iris.x*iris.x));
    float tuft=windNoise(iris*vec2(4.,12.)+vec2(0.,iris.x*4.));
    vec3 fur=mix(vec3(.347,.079,.024),vec3(.64,.295,.112),
      .81*smoothstep(1.,1.53,ring));
    fur*=.86+.131*ridge.y+.27*tuft;
    fur*=1.-.73*closedLine*uGlance.w;
    float fade=1.-smoothstep(1.27,2.15,ring);
    base=mix(base,fur,surround*(1.-wet)*fade);
    float tail=smoothstep(-.05,.05,vRest.z);
    vec2 lay=vec2(vRest.x-.156*vRest.y-.25*vRest.z,vRest.y);
    float hair=windNoise(lay*vec2(357.,61.)+vRest.z*54.);
    base*=mix(1.,.704+.55*hair+.14*ridge.y,tail);
    // Short guard hairs follow the cheek towards the ear, separate from
    // the much longer tail fibres. Taper out before they turn subpixel.
    vec2 cheek=vec2(vRest.z+.33*vRest.y+.47*abs(vRest.x),vRest.y-.24*vRest.z-.51*abs(vRest.x));
    float fluff=windNoise(cheek*vec2(201.,573.)+ridge.xy*1.59+7.8*windNoise(cheek*37.));
    float coat=smoothstep(.098,.204,vRest.y)*(1.-tail)*(1.-smoothstep(.0006,.0027,length(fwidth(vRest))));
    base*=1.+coat*(fluff-.5)*.305;
    base=mix(base,base*vec3(.80,1.04,1.14),.78*coat+.61*tail);
    ridge.xy*=1.-.82*surround;
    lids=0.;
  #else
    base=mix(base,closed,lids*fold*smoothstep(.04,.72,uGlance.w));
  #endif
  vec3 T=normalize(vT.xyz-N*dot(N,vT.xyz));
  vec3 n=normalize(N+mat3(T,cross(N,T)*vT.w,N)*vec3(ridge.xy*.78,0.));
  float sun=moonlight(vP+n*.13);
  float rim=pow(1.-clamp(dot(N,view),0.,1.),3.);
  float diffuse=max(0.,dot(n,uMoon));
  float fill=max(0.,dot(n,normalize(vec3(-.53,.48,.62))));
  vec3 c=base*(vec3(.079,.145,.242)*(.85+.37*n.y)+vec3(.091,.102,.14)
    +silver*(.34+.66*sun)*(.086+diffuse*.96)+vec3(.51,.309,.128)*fill);
  float frost=pow(max(dot(n,normalize(view+uMoon)),0.),31.);
  // A grazing highlight inherits the colour of the fibres.
  vec3 sheen=sqrt(max(base,vec3(.005)))*vec3(.58,.76,.88);
  c+=sheen*(frost*.103+rim*(.046+.21*diffuse))*(.29+.71*sun);
  c+=base*gold*(resin(vP)+.95*pulse(vP));
  #if KIND == 0
    float iris=smoothstep(.23,.48,base.r-base.b)*smoothstep(.053,.16,base.g);
    c+=gold*iris*.39;
  #endif
  float catchLight=pow(max(0.,dot(reflect(-view,N),normalize(vec3(-.13,.48,.87)))),31.);
  c+=lids*(1.-uGlance.w)*(vec3(.021,.012,.003)+silver*catchLight*.87);
  #if KIND == 3
    // A dark limbus, brown iris and a single soft sky reflection. The lid
    // occludes all three together, including the tiny catchlight.
    float umber=smoothstep(.50,.75,ring)*(1.-smoothstep(.76,1.,ring));
    vec3 pupil=vec3(.0038,.0026,.0022)+vec3(.034,.012,.0035)*umber*(.64-.42*iris.y);
    float reflectSky=smoothstep(.01,.71,iris.y);
    pupil*=1.-.24*smoothstep(.29,.89,iris.y);
    pupil+=vec3(.012,.019,.028)*reflectSky;
    vec2 shine=iris-vec2(-.32+.12*view.x,.34-.16*view.y);
    pupil+=vec3(.32,.364,.41)*exp(-dot(shine,shine)*95.);
    pupil+=vec3(.053,.036,.019)*exp(-sq(length(iris-vec2(.36,-.36))*6.));
    c+=sheen*tail*(.039+.119*frost)*(.7+1.22*hair)*(.38+.56*diffuse);
    c=mix(c,pupil,wet);
  #endif
  c*=.56+.44*nearFeet;
  gl_FragColor=vec4(fog(c,vP),1.);
}`;

export async function loadWildlife(){
  const loader=new TextureLoader();
  return Promise.all(([...animals,'stag'] as const).map(async name=>{
    const [geometry,colour,fibre]=await Promise.all([mesh(name),loader.loadAsync(file(name+'.webp')),
      loader.loadAsync(file(name+'-n.webp'))]);
    colour.colorSpace=SRGBColorSpace;
    for(const t of [colour,fibre]){
      t.flipY=false;t.anisotropy=4;
    }
    return {name,geometry,colour,fibre};
  }));
}
// A fine, quick spray at the last footprint. Each grain starts on the
// actual snow rather than following the hare into its next leap.
function powder(scene:Scene,uniforms:Uniforms,count:number){
  const dust=Array.from({length:count},()=>new Vector4(0,0,0,-3));
  const rng=random(2301),seed=[];
  for(let i=0;i<count;i++)for(let j=0;j<26;j++)seed.push(i,rng(0,TAU),rng(.33,1.1));
  const g=new BufferGeometry();
  g.setAttribute('position',new Float32BufferAttribute(seed,3));
  const m=new ShaderMaterial({uniforms:{...uniforms,uLanding:{value:dust}},
    depthWrite:false,transparent:true,vertexShader:air+/* glsl */`
    uniform vec4 uLanding[${count}]; varying float density;
    void main(){
      vec4 mark=uLanding[int(position.x)];
      float t=mark.w,phase=position.y,speed=position.z;
      vec3 p=mark.xyz;
      p.xz+=vec2(cos(phase),sin(phase))*(.117+.61*t*speed);
      p.y+=.016+t*(1.17*speed-4.905*t);
      vec4 eye=viewMatrix*vec4(p,1.);
      gl_Position=projectionMatrix*eye;
      gl_PointSize=clamp((.007+.06*t)*uPixels.y*projectionMatrix[1][1]/max(1.,-eye.z),1.,26.);
      density=.67*(1.-smoothstep(.016,.253,t));
      if(t<0.||t>.26)gl_Position=vec4(0.,0.,3.,1.);
    }`,fragmentShader:`
    varying float density;
    void main(){
      vec2 q=gl_PointCoord*2.-1.;
      gl_FragColor=vec4(.46,.72,.97,density*exp(-dot(q,q)*2.72));
    }`});
  const snow=new Points(g,m);
  snow.layers.set(1);snow.renderOrder=80;snow.name='Snow kicked up by paws';
  snow.frustumCulled=false;snow.visible=false;
  scene.add(snow);
  return {dust,snow};
}
export function wildlife(scene:Scene,uniforms:Uniforms,models:Awaited<ReturnType<typeof loadWildlife>>,marks:Vector4[]){
  const textures:Texture[]=[];
  const {dust,snow}=powder(scene,uniforms,marks.length);
  let patter=0,thump=0,pan=0;
  const actors=creatures.map((item,index)=>{
    const kind=animals.indexOf(item.name),{name,geometry,colour,fibre}=models[kind];
    const look=new Vector4(),habit=new Vector4(),jump=new Vector4(),step=new Vector4();
    const mat=new ShaderMaterial({vertexShader:vertex,fragmentShader:pixel,defines:{KIND:kind},
      uniforms:{...uniforms,tFur:{value:colour},tFibre:{value:fibre},uGlance:{value:look},uHabit:{value:habit},uSpring:{value:jump},uStride:{value:step}}});
    const m=new Mesh(geometry,mat);
    m.name='Winter coat · '+name;
    m.layers.set(1);
    m.scale.setScalar(item.size);
    const anchor=new V(...feet[item.name]).multiplyScalar(item.size);
    m.rotation.y=item.yaw;
    m.position.copy(anchor).applyQuaternion(m.quaternion).negate().add(item.p);
    // A moving animal must not leave a permanent silhouette in the moon map.
    const runner=name==='hare'?index-creatures.findIndex(c=>c.name==='hare'):-1;
    m.visible=runner<0;
    scene.add(m);
    return {m,anchor,runner,look,habit,jump,step,item,index};
  });
  for(const model of models)textures.push(model.colour,model.fibre);
  function update(t:number,camera:PerspectiveCamera,echo:Vector4,height:number){
    snow.visible=false;
    const screen=camera.projectionMatrix.elements[5]*height*.5;
    for(const {item,m,index,runner,anchor,look,habit,jump,step} of actors){
      if(runner>=0){
        const hop=bound(runner,t);
        const age=hop.contact;
        dust[runner].set(hop.landing.x,hop.landing.y,hop.landing.z,age);
        if(age<.26&&age>=0&&hop.p.distanceToSquared(camera.position)<225)snow.visible=true;
        m.rotation.y=hop.direction;
        m.position.copy(anchor).applyQuaternion(m.quaternion).negate().add(hop.p);
        jump.set(hop.air,hop.press,0,0);
        step.set(hop.drive,hop.gather,hop.reach,hop.load);
        marks[runner].set(hop.p.x,hop.p.z,item.size+.59*hop.rise,1-.66*hop.air);
      }
      const p=m.position;
      const distance=p.distanceTo(camera.position);
      m.visible=item.size*screen>distance*3.25;
      if(!m.visible)continue;
      if(runner>=0&&distance<8){
        const age=dust[runner].w;
        const stamp=1+runner+Math.round((t-age)*100)*10;
        if(age>=0&&age<.086&&stamp>patter){
          patter=stamp;thump=1/(1+.2*distance*distance);
          pan=clamp((p.x-camera.position.x)/Math.max(.01,distance),-1,1);
        }
      }
      const heading=Math.atan2(camera.position.x-p.x,camera.position.z-p.z)-m.rotation.y;
      const dx=p.x-echo.x,dy=p.y-echo.y,dz=p.z-echo.z;
      const attention=Math.exp(-.34*(dx*dx+dy*dy+dz*dz)-1.76*Math.max(0,t-echo.w));
      const near=1-smooth(4,12,distance);
      const act=behaviour(index,t,heading,near,attention);
      const mobile=runner<0?1:clamp(1-jump.x*.83);
      look.set(act.yaw*mobile,act.nod*mobile,act.tilt,act.blink);
      habit.set(act.action*mobile,act.tail,act.listen,act.breath);
    }
  }
  return {count:creatures.length,update,hear:()=>({patter,thump,pan}),dispose:()=>textures.forEach(t=>t.dispose())};
}
