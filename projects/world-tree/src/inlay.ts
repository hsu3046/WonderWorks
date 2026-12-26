// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {fragment} from './light';

// Only the two pieces a visitor can inspect use this finish. The two
// panoramas are linear-light captures of the very same forest and sky.
// Equal angular lookups are stored logarithmically to preserve fireflies.
export const inlay=fragment+/* glsl */`
uniform sampler2D tSurround;
varying vec4 vRest;
varying float vShelter;
vec3 landscape(vec3 ray,float lod){
  vec2 at=vec2(dot(ray.xz,ray.xz)<1.e-9?0.:atan(ray.x,-ray.z),asin(clamp(ray.y,-1.,1.)));
  at=at/6.283185307+vec2(.5,.25+.5*vRest.w);
  float pad=exp2(lod)*.00067;
  at.y=clamp(at.y,pad+.5*vRest.w,.5-pad+.5*vRest.w);
  return (exp2(textureLod(tSurround,at,lod).rgb*8.)-1.)*.03125;
}
float lobe(vec3 r,vec3 axis,float width){
  return exp2((min(1.,dot(r,normalize(axis)))-1.)*width);
}
// Soft reflected sky, the amber heart and its much smaller points of light.
vec3 glints(vec3 r,vec3 toHeart,float finish){
  float a=lobe(r,vec3(-.55,.78,.52),86.*finish);
  float b=lobe(r,vec3(.89,-.13,.48),139.*finish);
  float c=lobe(r,uMoon,212.*finish);
  float d=lobe(r,toHeart,28.*finish);
  float e=lobe(r,vec3(-.31,-.96,.08),137.*finish);
  return vec3(1.,.83,.57)*(1.34*a+.73*e)+vec3(.51,.87,1.19)*(.85*b+1.52*c)+gold*.81*d;
}
float line(float d,float w,float aa){
  return 1.-smoothstep(max(.0,w-aa),w+aa,abs(d));
}
vec3 mineral(vec3 eye,vec3 normal,vec3 facet,vec3 p,float size,float shelter,float glow){
  bool cold=vTint.x>2.5,blade=vTint.z>.5&&vTint.z<1.5;
  // The stone is modelled in full, including its back. Trace the incident
  // ray to a second, inclined plane. Its reflected ray sees a different
  // part of the forest through each cut of the pavilion.
  vec3 n=normalize(mix(normal,facet,blade?.83:.79));
  float nv=clamp(dot(n,eye),0.,1.);
  vec3 r=reflect(-eye,n);
  float eta=cold?.765:.65;
  vec3 tr=refract(-eye,n,eta);
  vec3 back=normalize(normal*vec3(-1.,-1.,1.)+vec3(.14,-.09,.42));
  vec3 bounce=reflect(tr,back);
  float mip=clamp(1.12+log2(1.+size*490.),1.18,5.2);
  vec3 reflected=landscape(r,mip);
  vec3 through=landscape(tr,max(1.1,mip-.46)),internal=landscape(bounce,mip);
  vec2 st=vUv;
  float along=blade?st.y:st.y*.5+.5;
  float inward=blade?1.-abs(st.x):1.-min(1.,length(st));
  float depth=clamp(.12+.97*inward,.0,1.);
  vec2 inclusion=p.xy+vec2(p.z*.34,-p.z*.44)+tr.xy*(.037*depth);
  float ripple=windNoise(inclusion*29.+5.1);
  float vein=windNoise(inclusion*vec2(83.,41.)+ripple*1.9);
  float thread=line(vein-.57,.023,min(.28,size*28.))*(1.-smoothstep(.005,.024,size));
  vec2 cell=inclusion*85.;
  float speck=windHash(floor(cell));
  float bubbles=smoothstep(.845,.987,speck)*exp(-42.*sq(length(fract(cell)-.5)-.094))*(1.-smoothstep(.002,.009,size));
  float fres=.047+.953*pow(1.-nv,4.5);
  float centre=exp(-13.*dot(p.xy,p.xy));
  float ray=lobe(bounce,vec3(.46,.81,-.19),14.)+lobe(r,vec3(.29,-.32,.81),49.);
  float bright=smoothstep(.011,.29,dot(internal,vec3(.48,.84,.41)));
  // The pavilion splits a warm highlight into distinct reflected bands.
  // Their size follows a facet rather than the orientation of the screen.
  float plane=.5+.5*dot(facet,normalize(vec3(.83,-.37,.36)));
  float windowLight=lobe(r,vec3(-.53,.63,.33),9.)+lobe(r,vec3(.08,-.69,.71),11.);
  float sliver=exp(-sq((r.x-.34*r.y-.07)*15.))+.6*exp(-sq((r.y+.14)*32.));
  float flash=.85*ray+.69*windowLight+.4*sliver;
  float cut=.115+.21*depth+.27*bright+.25*ripple+.38*flash;
  vec3 transmitted;
  if(cold){
    // A fine silver fissure in a deep blue block of ice.
    vec3 blue=mix(vec3(.01,.066,.13),vec3(.105,.42,.62),smoothstep(.14,.83,cut));
    vec3 teal=mix(vec3(.017,.134,.192),vec3(.57,1.14,1.39),pow(clamp(flash,0.,1.),1.62));
    float light=smoothstep(.07,.85,plane+.074*ripple-.09);
    transmitted=mix(blue,teal,light)*(.49+.74*light);
    transmitted+=vec3(.18,.69,.93)*through*1.21+internal*vec3(.92,1.44,1.32);
    transmitted+=vec3(.43,.74,.92)*(.08*thread+.177*bubbles+.13*centre+.061*vein);
    transmitted*=.46+.15*along+.29*depth+.13*glow;
    if(blade){
      float rim=line(abs(st.x)-.94,.024,.012+size*4.);
      float spine=exp(-24.*abs(st.x))*(.7+.3*ripple);
      // Frost growing out from the centre vein, under the polished face.
      vec2 q=vec2(abs(st.x),st.y);
      float u=q.y*13.7-q.x*1.15+.15*ripple;
      float stem=line(fract(u)-.5,.024,.018+size*9.);
      float feather=line(fract(2.*u+.54*q.x)-.5,.021,.015+size*14.);
      float fern=(.37*stem+.15*feather)*smoothstep(.05,.22,q.x)
        *(1.-smoothstep(.66,.94,q.x))*(1.-smoothstep(.58,.91,q.y));
      // Fine, irregular strata seen through the refracting faces. Keep a
      // dark blue bevel between the ridge and the gold foil at the edge.
      float freeze=smoothstep(.09,.73,vein+.27*ripple);
      float fissure=windNoise(inclusion*vec2(19.,13.)+.6*windNoise(inclusion*38.));
      float crack=line(fissure-.519,.0075,.009+size*4.);
      float etched=fern*(1.-smoothstep(.004,.013,size))+.37*crack*freeze+.17*thread;
      transmitted*=vec3(.34,.42,.657)*(.36+.75*freeze+.32*ripple);
      transmitted*=.49+.51*smoothstep(.0,.35,1.-q.x);
      transmitted+=vec3(.42,.82,1.03)*(etched+.35*spine+.39*rim+.31*smoothstep(.72,1.09,along));
      transmitted+=vec3(.086,.37,.27)*pow(ripple,2.)*(.72-.44*q.x);
    }
  }else{
    // Warm sap, cloudy at the thick centre, with darker translucent edges.
    float lantern=exp(-13.*sq(length(st+tr.xy*.47)-.18));
    vec3 body=mix(vec3(.039,.003,.001),vec3(1.04,.19,.009),pow(clamp(cut-.18,0.,1.),1.45));
    transmitted=body*(.37+.56*depth+.24*along+.31*vein);
    transmitted+=vec3(1.28,.375,.038)*(internal.r*1.34+through.g+ray*.36+.053*thread);
    transmitted+=vec3(1.1,.71,.28)*(.54*bubbles+.043*vein);
    transmitted*=.56+.32*plane+.18*depth;
    transmitted+=vec3(.99,.338,.032)*glow*lantern*(.33+centre*.32)*(.58+.81*ripple);
    transmitted+=vec3(.28,.038,.005)*depth*(.26+.44*vein);
  }
  vec3 spark=glints(r,normalize(vec3(.01,.014,.35)-p),1.35);
  vec3 glitter=(reflected*1.51+spark)*(.16+fres*1.18);
  return (transmitted*(1.-fres*.73)+glitter+.41*spark+vec3(.37,.342,.276)*pow(sliver,2.)*(blade?.18:.54))*vTint.y*mix(.61,1.,shelter);
}
void main(){
  vec3 p=vRest.xyz;
  float size=max(.00001,length(fwidth(p)));
  vec3 eye=normalize(cameraPosition-vP);
  vec3 facet;
  // The plane normal must be in world space even when the cord twists.
  vec3 dp=cross(dFdx(vP),dFdy(vP));
  vec3 normal=normalize(vN);
  if(dot(eye,normal)<0.)normal=-normal;
  facet=dot(dp,dp)>1.e-21?normalize(dp):normal;
  if(dot(facet,eye)<0.)facet=-facet;
  vec2 stone=p.xy*3.27+p.z*vec2(.93,.36);
  vec3 pits=texture2D(tStoneN,stone).rgb*2.-1.;
  float fleck=texture2D(tStone,stone*.61).g;
  float kind=vTint.x;
  vec2 grain=vUv*vec2(1.0,.23);
  vec3 fibres=texture2D(tBarkN,grain).xyz*2.-1.;
  float ring=texture2D(tBark,grain).r;
  float fine=1.-smoothstep(.004,.028,size);
  float tooth=windNoise(p.xy*207.+p.z*111.);
  float age=windNoise(stone*4.+9.41);
  vec3 detail=kind<.5?fibres:pits;
  float strength=kind<.5?.285:kind<1.5?.174:kind>4.5?.28:.12;
  vec3 n=mapped(normal,vP,kind<.5?grain:stone,detail,strength*(.59+.41*fine));
  float nv=clamp(dot(n,eye),0.,1.);
  float fres=pow(1.-nv,3.);
  float rad=length(p.xy);
  vec3 toHeart=normalize(vec3(.006,.011,.136)-p);
  float heart=exp(-1.9*rad)*max(.0,dot(n,toHeart));
  float key=max(0.,dot(n,normalize(vec3(-.64,.66,.29))));
  float bounce=max(.0,dot(n,vec3(.32,-.82,.31)));
  float back=max(.0,dot(n,uMoon));
  float shelter=.078+.922*vShelter*vShelter;
  float glow=.88+.084*sin(uTime*1.34+1.3)+.041*sin(uTime*2.9);
  vec3 r=reflect(-eye,n);
  float edge=mix(.39,1.,smoothstep(-.083,.097,p.z));
  vec3 c;
  if(kind>1.5&&kind<3.5){
    c=mineral(eye,normal,facet,p,size,shelter,glow);
  }else{
    float rough=kind<.5?.68:kind<1.5?.24:kind<4.5?.33:kind<5.5?.48:.133;
    rough+=.147*(age-.45)+.151*fine*(tooth-.5)+.092*pits.y;
    float lod=clamp(rough*6.+log2(1.+size*324.),1.27,5.8);
    vec3 env=landscape(r,lod);
    vec3 spark=glints(r,toHeart,max(.33,1.73-1.87*rough));
    vec3 ambient=vec3(.074,.081,.123)+vec3(.91,.67,.34)*key
      +vec3(.104,.134,.162)*bounce+vec3(.31,.48,.72)*back+gold*heart*.59*glow;
    if(kind<.5){
      // Long undulating fibres follow the parallel-transport UVs of each
      // branch. Small saw marks and polished spots run across the grain.
      float knot=.58*windNoise(grain*vec2(13.,3.))+.42*ring;
      float fibresAt=vUv.x*144.51+knot*7.+.81*sin(vUv.y*3.)+ring*6.;
      float growth=smoothstep(.24,.93,.5+.5*sin(fibresAt));
      float roughCut=.72+.19*age+fine*(.16*tooth+.06*growth+.15*fibres.x);
      vec3 lignin=mix(vec3(.037,.006,.001),vec3(.383,.128,.029),
        clamp(.125+1.85*ring+.19*age+.18*growth*fine,0.,1.));
      c=lignin*roughCut*ambient*(.29+vTint.y*1.21)*(.71+.29*edge);
      c+=(env*.39+spark*.194)*(.31+fres*.71)+vec3(.59,.24,.08)*lobe(r,vec3(-.42,.74,.35),29.)*.26;
      c+=vec3(.11,.048,.013)*glow*heart;
    }else if(kind<1.5||kind>5.5){
      // Gilded ash. Raised edges catch the light, hollows age to bronze.
      float stain=smoothstep(.37,.79,age*.63+fleck+.42*tooth*fine*.45);
      vec3 leaf=mix(vec3(1.,.512,.109),vec3(.321,.118,.026),stain*.8);
      vec3 patina=mix(leaf,vec3(.15,.203,.123),smoothstep(.65,.98,stain)*.41);
      float lip=exp(-sq((r.y-.19)*7.7))+.82*exp(-sq((r.y+.59)*11.3));
      float cut=1.+fine*(.21*pits.x+.11*pits.y+.23*(tooth-.5));
      c=patina*(ambient*.235+env*2.41+spark*1.42+vec3(.021,.008,.005)+lip*.516)*cut;
      c+=vec3(.39,.218,.062)*(fres*.97+heart*.52);
      c+=vec3(1.,.64,.32)*(lobe(r,vec3(.41,.84,.33),19.)+lobe(r,vec3(-.63,-.13,.89),18.))*.53;
      if(kind>5.5)c+=vec3(1.,.51,.13)*(.39+.17*key+.23*glow);
    }else if(kind<4.5){
      vec3 red=mix(vec3(.126,.007,.01),vec3(.534,.021,.004),smoothstep(.59,1.3,vTint.y));
      c=red*(ambient+.13*back+.12*vec3(1.,.21,.065))*(.87+.15*age+.13*tooth*fine);
      c+=(env*.63+spark*.31)*(.38+fres*.91)+vec3(.033,.005,.003)*glow*edge;
      c+=vec3(.41,.206,.116)*lobe(r,vec3(-.49,.72,.52),23.);
      c+=vec3(.178,.232,.271)*smoothstep(.55,.93,n.y)*smoothstep(.46,.86,tooth+.12*age)*fine;
    }else{
      float u=abs(vUv.x-.5),v=vUv.y;
      float rib=v*7.8-4.1*u+.46*u*u+.13*age;
      float lateral=line(fract(rib+.5)-.5,.021,.015+size*13.)*fine;
      float vein=line(u,.026,.016+size*7.);
      vec3 green=mix(vec3(.009,.058,.021),vec3(.034,.173,.065),.34*tooth+.48*age+.23*v);
      c=green*(ambient+silver*.19+vec3(.053,.13,.071)*back);
      c+=(vec3(.111,.22,.086)*(.46*vein+.27*lateral)+env*.19+spark*.086)*(.35+.64*key);
      float frost=smoothstep(.31,.5,u)*smoothstep(.47,.89,tooth)*(.35+.62*max(.0,n.y));
      c+=vec3(.23,.35,.44)*frost*fine;
      if(vTint.z>.1)c=vec3(.055,.126,.044)*(.26+.73*key)+spark*.07;
    }
    c*=shelter;
  }
  c+=gold*pulse(vP)*(.29+.84*key);
  gl_FragColor=vec4(fog(max(vec3(0.),c),vP),1.);
}`;
