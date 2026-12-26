// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. (https://www.aib.vote)
import {BufferAttribute,BufferGeometry,Float32BufferAttribute,Mesh,Points,ShaderMaterial,SRGBColorSpace,TextureLoader,Vector3 as V,Vector4,
  type Scene,type Texture,type PerspectiveCamera} from 'three';
import {air} from './light';
import {creatures} from './habitat';
import {faceWeights} from './face';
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
  const points=new Int16Array(data,12,n*3),index=new Uint16Array(data,12+10*n,i);
  g.setAttribute('position',new BufferAttribute(points,3,true));
  if(name==='hare'||name==='squirrel')g.setAttribute('bindPose',new BufferAttribute(faceWeights(name,points,index),2,true));
  g.setAttribute('uv',new BufferAttribute(new Uint16Array(data,12+6*n,n*2),2,true));
  g.setIndex(new BufferAttribute(index,1));
  const start=12+10*n+2*i;
  g.setAttribute('normal',new BufferAttribute(new Int8Array(data,start,n*3),3,true));
  g.setAttribute('fiber',new BufferAttribute(new Int8Array(data,start+n*3,n*4),4,true));
  if(pads)g.setAttribute('pad',new BufferAttribute(new Uint8Array(data,start+n*7,n),1,true));
  return g;
}

const vertex=air+/* glsl */`
attribute vec4 fiber;
#if KIND >= 2
  attribute vec2 bindPose;
#endif
#if KIND == 2
  attribute float pad;
#endif
varying vec3 vP,vN;
varying vec4 vT;
varying vec2 vUv;
varying float nearFeet;
uniform vec4 uGlance,uHabit,uSpring,uStride;
varying vec3 vRest;
#if KIND == 3
  varying float vHead;
#endif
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
    pivot=vec3(.018,.071,.282);
    flex=bindPose.x;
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
    // Move the neck joint with the spine. Stretch the back on takeoff,
    // then carry the rigid cheek, nose and eyes by the same translation.
    pivot.yz=hip+bend*(pivot.yz-hip);
    float stretch=spine*(.137*drive+.116*air-.095*press);
    vec3 shift=vec3(.010*act,.0065*breath-press*.091,stretch*(pivot.z+.113)+.027*act);
    p.z+=mix(stretch*(p.z+.113),shift.z,flex);
    p.x+=shift.x*flex;
    p.y+=mix(.0065*breath*smoothstep(-.29,-.016,y)-press*.091*smoothstep(-.421,-.004,y),shift.y,flex);
    p.y+=tail*.029*(1.-smoothstep(-.4,-.27,p.z));
    pivot+=shift;
  #else
    face=3.14159265;
    pivot=vec3(0.,.138,-.240);
    flex=bindPose.x;
    vHead=flex;
    float grip=bindPose.y,bite=uSpring.x;
    // The lower jaw closes under the incisors. The bridge of the nose,
    // whiskers and sockets all turn rigidly about the base of the skull.
    float chin=flex*(1.-smoothstep(.062,.091,y))*smoothstep(.285,.374,-p.z);
    // Smooth the lower lip across split UV normals in the resting mesh.
    float down=flex*(1.-smoothstep(.076,.103,y))*smoothstep(.238,.326,-p.z)
      *(1.-smoothstep(.386,.438,-p.z))*(1.-smoothstep(.028,.092,abs(p.x)));
    vec3 muzzle=normalize(vec3(1.14*p.x,1.47*(y-.129),p.z+.315));
    n=normalize(mix(n,muzzle,.94*down));
    p.y+=chin*(.0166-.0096*act+.0055*bite);
    p.z-=chin*.010;
    float cheek=flex*exp(-sq((y-.112)*28.)-sq((p.z+.353)*19.));
    p.x+=p.x*cheek*.049*bite;
    // The leading scale on the cone only reaches the lip once the
    // squirrel has straightened its head. Its fingers turn with the cone.
    float angle=grip*(.032*tail+.024*bite);
    mat2 rock=spin(angle);
    vec2 gripPoint=vec2(.064,-.403);
    p.yz=gripPoint+rock*(p.yz-gripPoint);
    n.yz=rock*n.yz;tangent.yz=rock*tangent.yz;
    // During the last few millimetres both grips enter the head's
    // reference frame. The leading bract then sits just below the lip,
    // including when a glance, a breath and a bite happen together.
    p+=grip*vec3(0.,mix(-.039,.0133,act)+.0028*bite,-.012-.013*act);
    flex=max(flex,grip*smoothstep(.72,.98,act));

    float fur=smoothstep(.034,.202,p.z)*smoothstep(-.33,.15,y);
    p.x+=fur*.18*tail;
    p.z-=fur*.044*abs(tail);
    float rise=.006*breath;
    p.y+=rise*max(max(flex,grip),smoothstep(-.31,.085,y));
    pivot.y+=rise;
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
#if KIND == 3
  varying float vHead;
#endif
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
    vec3 l=vec3(.3296,.2842,-.0460),r=vec3(.4156,.2842,-.1241);
    vec3 lid=vec3(.31,.072,.018);
    float radius=.027;
  #elif KIND == 2
    vec3 l=vec3(-.036,.132,.410),r=vec3(.133,.133,.350);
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
  #if KIND == 1
    // Project into the fox's own brow plane. The baked highlights sit
    // above the pupils, so cover the entire old iris, even during a blink.
    vec3 delta=vRest-socket;
    float side=sign(socket.x-.37);
    float across=dot(delta.xz,vec2(.7214,-.6925));
    vec2 almond=vec2(across,delta.y-.129*side*across)/vec2(.0179,.0128);
    float zone=1.-smoothstep(.024,.037,length(delta));
    float close=uGlance.w;
    float aperture=1.-close;
    float arc=1.-min(1.,pow(abs(almond.x),1.72));
    float crease=.17*almond.x*almond.x-.16;
    float top=crease+1.15*arc*aperture;
    float bottom=crease-.79*arc*aperture;
    float edge=max(abs(almond.x)-1.,max(almond.y-top,bottom-almond.y));
    float wet=(1.-smoothstep(-.086,.009,edge))*zone*smoothstep(.04,.22,aperture);
    float lining=zone*(1.-smoothstep(.025,.235,edge));
    float mask=(1.-smoothstep(1.04,1.48,length(almond*vec2(.91,.82))))*zone;
    float hair=windNoise(almond*vec2(4.7,18.)-vec2(0.,almond.x*side*3.1));
    vec3 brow=lid*(.55+.35*hair+.22*ridge.y)*(.56+.44*smoothstep(.47,1.52,abs(almond.y)));
    base=mix(base,brow,mask);
    base=mix(base,vec3(.016,.006,.0035),lining*.93);
    ridge.xy*=1.-.92*mask;
    lids=0.;
  #elif KIND == 2
    // Follow each eye's own tangent plane. The hare faces across the
    // model's axes, and the two outer canthi have different positions.
    vec3 d=vRest-socket;
    vec2 iris=vec2(dot(d.xz,socket.x<0.?vec2(.526,.851):vec2(.239,.971)),d.y);
    iris=vec2(iris.x,iris.y+.12*iris.x)/vec2(.0227,.0178);
    float ring=length(iris);
    float mask=1.-smoothstep(.022,.034,length(d));
    float lidEdge=abs(iris.y+.045)+.69*iris.x*iris.x+.16*max(iris.y,0.);
    float wet=mask*(1.-smoothstep(.886,1.018,ring))*(1.-smoothstep(.81-1.10*uGlance.w,1.-1.10*uGlance.w,lidEdge));
    float crease=exp(-116.*sq(iris.y+.081-.19*iris.x*iris.x));
    float orbit=mask*(1.-smoothstep(1.,1.56,ring));
    vec3 fur=lid*(.57+.28*ridge.y+.27*windNoise(iris*vec2(5.,16.)));
    fur*=1.-.69*crease*uGlance.w;
    base=mix(base,fur,orbit*(1.-wet));
    ridge.xy*=1.-.71*orbit;
    lids=0.;
  #elif KIND == 3
    vec3 eyeSpace=vec3(abs(vRest.x)-.100,vRest.y-.197,vRest.z+.371);
    vec2 iris=vec2(dot(eyeSpace.xz,vec2(.54,.841665)),eyeSpace.y);
    iris=vec2(iris.x+.002,iris.y+.0007-.082*iris.x)/vec2(.0196,.0152);
    float ring=length(iris);
    float surround=1.-smoothstep(.022,.036,length(eyeSpace));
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
    // Soft fur rolls over the lip. Suppress the bright baked triangles
    // inside the mouth without recolouring fingers or pine scales.
    if(vHead>.2&&vRest.y<.117){
      float edge=abs(vRest.x);
      float zone=(1.-smoothstep(.033,.068,edge))*(1.-smoothstep(.084,.105,vRest.y))
        *smoothstep(.255,.328,-vRest.z)*(1.-smoothstep(.400,.435,-vRest.z))*vHead;
      float curve=.077-.0028*sq(min(1.,edge*32.));
      float lip=exp(-sq((vRest.y-curve)*173.)-sq(vRest.x*32.));
      vec3 under=vec3(.293,.148,.073)*(.89+.24*fluff+.091*ridge.y);
      base=mix(base,mix(under,vec3(.031,.010,.008),lip),zone);
      float palate=(1.-smoothstep(.019,.042,edge))*smoothstep(.314,.349,-vRest.z)
        *(1.-smoothstep(.375,.397,-vRest.z))*smoothstep(.073,.086,vRest.y)
        *(1.-smoothstep(.099,.116,vRest.y));
      base=mix(base,vec3(.055,.021,.012),palate);
      ridge.xy*=1.-.64*max(zone,palate);
    }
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
  #if KIND == 1
    if(wet>0.){
      // A dark-adapted pupil occupies most of the opening. Leave a thin
      // umber iris in the lower crescent, shaded by the upper eyelashes.
      vec2 disk=vec2(almond.x*1.35,almond.y)+vec2(.061*side,.006);
      float r=length(disk);
      float pupil=smoothstep(.69,.81,length(disk*vec2(1.34,.92)));
      float ring=pupil*(1.-smoothstep(.831,1.043,r));
      float rays=.88+.25*windNoise(disk/max(.001,r)*23.);
      vec3 cornea=vec3(.0048,.0032,.0028)+vec3(.193,.073,.014)*ring*rays*(.53-.43*disk.y);
      cornea*=.45+.55*smoothstep(.09,.58,top-almond.y);
      cornea+=vec3(.014,.025,.036)*smoothstep(-.11,.53,disk.y)*(1.-smoothstep(.68,1.,r));
      vec2 gleam=(disk-vec2(-.265+.11*view.x,.24-.104*view.y))*vec2(.9,1.2);
      cornea+=vec3(.45,.51,.58)*exp(-dot(gleam,gleam)*76.);
      cornea+=vec3(.052,.033,.015)*exp(-sq(length(disk-vec2(.397,-.541))*6.));
      c=mix(c,cornea,wet);
    }
  #elif KIND == 2
    if(wet>0.){
      float umber=smoothstep(.48,.77,ring)*(1.-smoothstep(.77,1.,ring));
      vec3 cornea=vec3(.005,.003,.002)+vec3(.112,.051,.017)*umber*(.61-.38*iris.y);
      cornea+=vec3(.013,.024,.032)*smoothstep(.014,.66,iris.y);
      vec2 light=iris-vec2(-.263+.13*view.x,.265-.1*view.y);
      cornea+=vec3(.26,.31,.354)*exp(-dot(light,light)*85.);
      c=mix(c,cornea,wet);
    }
  #elif KIND == 3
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
      if(item.name==='squirrel')jump.x=act.bite;
    }
  }
  return {count:creatures.length,update,hear:()=>({patter,thump,pan}),dispose:()=>textures.forEach(t=>t.dispose())};
}
