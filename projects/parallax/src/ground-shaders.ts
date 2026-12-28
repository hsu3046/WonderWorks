// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {cloudShader} from './clouds.ts';
const environment=`
uniform int kind,region;
uniform float alt,agl,cover,fine,drift,reach;
uniform vec3 up,light,east,north;
uniform vec2 home,phase,axes,materialOrigin;
uniform sampler2D stone,albedo,clouds,coast;
const float pi=3.14159265359;
bool gas(){return kind>=5&&kind<=8;}
bool airless(){return kind==1||kind==301;}
float sat(float q){return clamp(q,0.,1.);}
vec2 uvMap(vec2 geo){return vec2(.5+geo.x/360.,.5+geo.y/180.);}
`;

const relief=`
varying vec3 radial,relative,terrainNormal;
varying vec2 geo,km,localKm;
varying float elevation,shade,detail;
uniform vec4 localBounds,photoBounds,blocks;
`;

export const groundVertex=environment+relief+`
uniform highp isampler2D chart,inset;
uniform vec2 gridSize;
uniform vec4 shifts[13];
uniform int numSamples;

// Exact signed metre samples. Texture filtering and automatic mip generation
// for integer data are disabled, so the interpolation also matches the CPU.
float reading(highp isampler2D field,vec2 uv,bool wrapX){
  ivec2 count=textureSize(field,0);
  vec2 p=uv*vec2(count)-.5;
  vec2 f=fract(p);
  ivec2 a=ivec2(floor(p)),b=a+1;
  if(wrapX){a.x=(a.x+count.x)%count.x;b.x=(b.x+count.x)%count.x;}
  a=clamp(a,ivec2(0),count-1);b=clamp(b,ivec2(0),count-1);
  float tl=float(texelFetch(field,a,0).r),bl=float(texelFetch(field,ivec2(a.x,b.y),0).r);
  float br=float(texelFetch(field,b,0).r),tr=float(texelFetch(field,ivec2(b.x,a.y),0).r);
  return .001*mix(mix(tl,tr,f.x),mix(bl,br,f.x),f.y);
}
float weight(vec2 p){
  vec2 uv=(p-localBounds.xy)*localBounds.zw*vec2(1.,-1.);
  vec2 edge=min(uv,1.-uv);
  return smoothstep(0.,.1,min(edge.x,edge.y));
}
float heightAt(vec2 p){
  if(gas())return 0.;
  float m=weight(p);
  // Integer elevation grids start with their northern row. Only the
  // photographic maps use flipped texture coordinates on upload.
  vec2 gridUV=vec2(.5)+vec2(1./360.,-1./180.)*(home+p);
  float h=m<1.?reading(chart,gridUV,true):0.;
  if(m>0.){
    vec2 uv=(p-localBounds.xy)*localBounds.zw*vec2(1.,-1.);
    h=mix(h,reading(inset,uv,false),m);
  }
  return kind==399?max(0.,h):h;
}
// The outer corner of our last level is < .93 rad. Some mobile/Metal
// drivers wrap tiny negative sin arguments through 2π and turn centimetre
// motion into metre steps. Evaluate sin(a)/a directly on this bounded arc.
float arcSinc(float a){
  float q=a*a;
  return 1.+q*(-.16666666666667+q*(.00833333333333+
    q*(-.00019841269841+q*(.00000275573192-q*.00000002505211))));
}
float localAngle(float y,float x){
  if(x>0.&&abs(y)<.02*x){
    float t=y/x;
    return t*(1.+t*t*(-1./3.+t*t*.2));
  }
  return atan(y,x);
}
void main(){
  float r=axes.x,e=axes.y;
  // Align the perimeter exactly with the next coarser ring. Both the morph
  // and the tie-breaking parity depend on world position, never camera yaw.
  int level=int(position.z);
  vec4 shift=shifts[level];
  vec2 p=position.xy+shift.xy;
  float radius=max(abs(p.x),abs(p.y));
  float blend=smoothstep(.63*gridSize.y,gridSize.y-1.5,radius);
  p-=blend*mod(position.xy+shift.zw,2.);
  vec2 angle=p*(gridSize.x*exp2(float(level))*.0174532925199433);
  float cosLat=length(up.xz);
  // Compute the small normal delta analytically. Subtracting sin(lat)
  // from sin(lat+d) in a float loses metres on the face of a mountain.
  vec2 wholeSin=angle*vec2(arcSinc(angle.x),arcSinc(angle.y));
  vec2 halfSin=angle*.5*vec2(arcSinc(.5*angle.x),arcSinc(.5*angle.y));
  vec2 versine=2.*halfSin*halfSin;
  float cosNext=cosLat*(1.-versine.y)-up.y*wholeSin.y;
  vec3 delta=north*wholeSin.y-up*versine.y
    +cosNext*(east*wholeSin.x-vec3(-east.z,0.,east.x)*versine.x);
  vec2 degreesHere=angle*57.29577951308232;
  // In the polar caps and beyond the local patch use a tangent chart
  // to keep the mesh from pinching at the pole or missing the horizon.
  float arc=length(angle);
  float cap=max(smoothstep(.855,.965,abs(up.y)),smoothstep(.045,.2,arc));
  if(cap>0.){
    vec3 tangent=(east*angle.x+north*angle.y)*arcSinc(arc);
    float halfArc=.5*arc*arcSinc(.5*arc);
    tangent-=up*(2.*halfArc*halfArc);
    delta=mix(delta,tangent,cap);
    vec3 axis=up+delta;
    float lo=localAngle(dot(delta,east),max(1e-10,cosLat)+dot(delta,vec3(-east.z,0.,east.x)));
    float dr=(2.*dot(up.xz,delta.xz)+dot(delta.xz,delta.xz))/max(1e-10,cosLat+length(axis.xz));
    float la=localAngle(cosLat*delta.y-up.y*dr,1.+up.y*delta.y+cosLat*dr);
    degreesHere=vec2(lo,la)*57.29577951308232;
  }
  radial=up+delta;
  float nextLat=length(radial.xz);
  geo=degreesHere;
  km=phase+degreesHere*reach;
  localKm=materialOrigin+degreesHere*reach;
  elevation=heightAt(geo);
  detail=weight(geo);
  float A=sqrt(1.-e*radial.y*radial.y),B=sqrt(1.-e*up.y*up.y);
  float correction=r*e*delta.y*(radial.y+up.y)/(A*B*(A+B));
  vec3 rel=(delta*(r/A)+up*correction)*vec3(1.,1.-e,1.);
  relative=rel+radial*elevation-up*alt;
  shade=1.;
  terrainNormal=radial;
  float d=length(relative);
  if(!gas()&&fine>.01&&d<170.){
    vec2 resolution=vec2(360.,180.)/vec2(textureSize(chart,0));
    if(detail>.05)resolution=1./(localBounds.zw*vec2(textureSize(inset,0)));
    vec2 scale=r*.01745329252*vec2(max(.025,nextLat),1.);
    vec2 stepGeo=max(resolution*.76,vec2(d*.0028)/scale);
    vec2 dx=vec2(stepGeo.x,0.),dy=vec2(0.,stepGeo.y);
    vec2 change=vec2(heightAt(geo+dx)-heightAt(geo-dx),heightAt(geo+dy)-heightAt(geo-dy));
    vec2 slope=change/(2.*stepGeo*scale);
    terrainNormal=normalize(radial-east*slope.x-north*slope.y);
    // Trace a handful of terrain samples along the projected solar ray.
    float mu=dot(radial,light);
    if(mu>-.05&&mu<.98){
      vec2 axis=vec2(dot(light,east),dot(light,north))/scale;
      float lengthStep=max(.065,stepGeo.y*scale.y*1.7);
      float horizon=0.;
      for(int j=0;j<7;j++){
        if(j>=numSamples)break;
        float diff=heightAt(geo+axis*lengthStep)-elevation;
        horizon=max(horizon,diff/lengthStep-lengthStep/(2.*r));
        lengthStep*=2.05;
      }
      shade=.14+.86*smoothstep(-.035,.058,mu-horizon);
    }
  }
  vec4 clip=projectionMatrix*modelViewMatrix*vec4(relative,1.);
  // Keep clip.w in physical kilometres for perspective-correct interpolation.
  // Only depth is remapped, using the near band in front of the parent globe.
  clip.z=clip.w*(1.-.1*(.009+.58/(.18+d)));
  gl_Position=clip;
}`;

const atmosphere=`
vec3 horizonColor(float mu){
  float sun=smoothstep(-.18,.16,mu);
  vec3 tone=kind==399?vec3(.81,.89,.97):kind==4?vec3(1.,.76,.55):
    kind==2?vec3(1.,.78,.42):kind==5?vec3(.95,.78,.64):kind==6?vec3(.97,.85,.63):
    kind==7?vec3(.62,.93,.96):vec3(.43,.65,.98);
  vec3 dusk=kind==4?vec3(.44,.49,.66):vec3(1.,.48,.235);
  return mix(vec3(.029,.047,.083),mix(dusk,tone,smoothstep(-.025,.21,mu)),sun);
}
vec4 noise4(vec2 coordinate){return texture2D(stone,coordinate/512.);}
float fractal(vec2 p){
  vec4 a=noise4(p),b=noise4(vec2(p.x-p.y,p.y+p.x)*1.79);
  vec4 c=noise4(p*6.84),d=noise4(vec2(-p.y,p.x)*15.9);
  return dot(vec4(a.r,b.g,c.b,d.a),vec4(.51,.26,.15,.08));
}
vec3 skyTone(vec3 ray,float mu,float h){
  vec3 horizon=horizonColor(mu);
  vec3 zenith=kind==399?vec3(.072,.3,.61):kind==4?vec3(.53,.295,.17):
    kind==2?vec3(.78,.46,.13):horizon*.43;
  vec3 top=mix(vec3(.007,.014,.04),zenith,smoothstep(-.18,.29,mu));
  return mix(horizon,top,1.-exp(-max(0.,h)*2.96));
}
`;

// Render the soft, optically integrated field at a bounded resolution.
// The terrain shader still tests every full-resolution fragment against
// the front of the layer and integrates a shortened ray inside a ridge.
export const skyPass=environment+atmosphere+cloudShader+`
varying vec3 direction;
void main(){
  gl_FragColor=cloudLightAlong(normalize(direction),1900.,cloudSteps);
}`;
const cloudComposite=cloudShader+`
uniform sampler2D volume;
uniform vec2 reciprocalViewport;
vec4 projectedCloud(vec3 ray,float limit,float height){
  vec2 interval=segment(dot(ray,up),1900.);
  if(interval.x>=limit||interval.y<=interval.x)return vec4(.0);
  if(height>cloudBottom&&limit<min(interval.y,interval.x+34.)){
    return cloudLightAlong(ray,limit,12);
  }
  // Reconstruct a smooth cloud column from interleaved samples, before
  // compositing. Terrain silhouettes and spacecraft stay at full resolution.
  vec2 uv=gl_FragCoord.xy*reciprocalViewport;
  vec2 s=vec2(.68)/vec2(textureSize(volume,0));
  return .25*(textureLod(volume,uv+s,0.)+textureLod(volume,uv-s,0.)
      +textureLod(volume,uv+vec2(s.x,-s.y),0.)+textureLod(volume,uv+vec2(-s.x,s.y),0.));
}
`;

export const domeVertex=`
varying vec3 ray;
void main(){
  ray=position;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;
export const domeFragment=environment+atmosphere+cloudComposite+`
varying vec3 ray;
void main(){
  vec3 v=normalize(ray);
  float sun=dot(light,up),h=dot(up,v),mu=max(0.,dot(v,light));
  float angle=acos(min(1.,mu));
  float day=smoothstep(-.2,.16,sun);
  if(airless()){
    gl_FragColor=vec4(0.,0.,0.,.64*day*exp(-max(0.,agl)*.035));
    return;
  }
  float H=kind==399?8.5:kind==4?11.:kind==2?36.:55.;
  float density=exp(-max(0.,alt)/H);
  float horizon=sqrt(2.*max(0.,alt)/axes.x);
  float elev=max(0.,h+horizon);
  float visible=pow(1.-smoothstep(.0,.42,elev),4.);
  float rayDepth=min(1.,density/(max(.015,h)+.018));
  float tangent=exp(-max(0.,alt-min(0.,h)*min(0.,h)*axes.x*.5)/H);
  vec3 col=skyTone(v,sun,elev);
  col*=mix(.42,1.,sat(.53+1.7*sun));
  float scatter=exp(-angle*4.3)*.38+.3*exp(-angle*12.)+.55*exp(-angle*47.);
  col+=scatter*mix(vec3(1.,.59,.29),vec3(.97,.97,.91),smoothstep(.03,.35,sun))*day;
  float depth=max(rayDepth,.94*smoothstep(0.,.13,tangent)*visible);
  if(kind==399||kind==4)depth=mix(depth,1.,1.-smoothstep(4.,24.,alt));
  else depth=max(depth,.95*(1.-smoothstep(15.,150.,alt)));
  if(kind==399){
    // The closest point on a downward sight line can be in the lower
    // stratosphere even while the observer is above the atmosphere.
    float down=max(.0,-h),r=axes.x+max(.0,alt);
    float lowest=alt-r*down*down/(1.+sqrt(max(0.,1.-down*down)));
    float thickness=sqrt(.637*H/r);
    float radial=exp(-max(0.,lowest)/H)/sqrt(thickness*thickness+max(.0,h)*max(.0,h));
    float column=radial*(1.+down/sqrt(down*down+thickness*thickness));
    float lightAtLimb=sun+down*(dot(v,light)-sun*h);
    float visibleSun=smoothstep(-.18,.08,lightAtLimb);
    vec3 blue=pow(1.-exp(-vec3(.028,.12,.415)*column),vec3(.55));
    vec3 rim=mix(vec3(.038,.075,.155),mix(vec3(1.,.43,.18),blue,
      smoothstep(-.04,.17,lightAtLimb)),visibleSun);
    rim+=vec3(.092,.20,.29)*exp(-.13*column)*visibleSun;
    rim+=day*scatter*vec3(1.,.83,.74);
    float airlight=1.-exp(-column*.91);
    float blend=smoothstep(3.,31.,alt);
    float opacity=mix(1.,airlight,blend);
    col=mix(col,rim*airlight,blend)/max(.0001,opacity);
    depth=opacity;
  }
  if(kind==399||kind==4){
    float disc=(1.-smoothstep(.004,.006,angle))*day;
    col+=vec3(1.,.9,.62)*disc;
  }
  if(kind==399){
    vec4 cloud=projectedCloud(v,1900.,.0);
    col=col*(1.-cloud.a)*depth+cloud.rgb;
    depth=mix(depth,1.,cloud.a);
    col/=max(.00001,depth);
  }
  gl_FragColor=vec4(col,depth*cover*(kind==399?1.:1.-smoothstep(95.,160.,agl)));
}`;
export const groundFragment=environment+relief+atmosphere+cloudComposite+`
uniform sampler2D photo,lights,plate;
uniform vec4 plateBounds;
uniform float mixPhoto,plateGain;

uniform float wind;
// The grain tile is 512 samples wide. Use harmonics of four so a 128 km
// origin shift changes neither the albedo nor the surface-normal detail.
float rockNoise(vec2 p){
  vec4 a=noise4(p*16.),b=noise4(vec2(p.x-p.y,p.y+p.x)*28.);
  return dot(vec4(a.r,b.g,noise4(p*108.).b,noise4(p*256.).a),vec4(.51,.26,.15,.08));
}
float cracks(vec2 p){
  vec4 a=noise4(p),b=noise4(vec2(p.x-p.y,p.y+p.x)*2.);
  return dot(vec4(a.r,b.g,noise4(p*7.).b,noise4(p*16.).a),vec4(.54,.26,.14,.06));
}
float strataWave(float angle){
  // Filter the signal before it folds above the Nyquist frequency.
  return sin(angle)*(1.-smoothstep(.72,3.8,fwidth(angle)));
}
vec3 sea(vec3 ray,vec3 n,float mu,vec3 image,float ridges){
  float dist=length(relative);
  vec2 p=localKm;
  // Long, wind-aligned swells modulate shorter cross waves. The normal
  // changes the reflected skyline and the solar glint independently.
  // Keep both wave phase and direction continuous across origin shifts.
  vec4 longWave=noise4(mat2(4.,4.,-4.,8.)*p+wind*vec2(-.015625,.078125));
  vec4 wave=noise4(mat2(12.,12.,-4.,32.)*p+longWave.xy+wind*vec2(.015625,.25));
  vec4 crest=noise4(mat2(40.,80.,-36.,88.)*p+wave.xz+wind*vec2(.125, .765625));
  vec4 shortWave=noise4(mat2(156.,148.,-60.,368.)*p+wind*vec2(1.125,3.125));
  vec2 chop=(longWave.xy-.5)*.09+(wave.zy-.5)*.14+(crest.zy-.5)*.19+(shortWave.xy-.5)*.27;
  // Two travelling wave trains. Integer periods across the 128 km
  // material and clock wraps keep their phase fixed under camera rebasing.
  vec2 swells=6.2831853*(vec2(dot(p,vec2(9.,14.)),dot(p,vec2(-19.,23.)))-wind*vec2(.15625,.21875));
  vec2 atten=1.-smoothstep(vec2(.7),vec2(3.1),fwidth(swells));
  vec2 roll=cos(swells+longWave.yx*1.7)*atten;
  chop+=vec2(.054,.082)*roll.x+vec2(-.043,.052)*roll.y;
  vec3 normal=normalize(n+east*chop.x+north*chop.y);
  vec3 refl=reflect(ray,normal);
  float grazing=1.-sat(-dot(normal,ray));
  float f=.035+.54*pow(grazing,4.);
  float glitter=pow(max(0.,dot(refl,light)),430.)*1.32;
  float path=pow(max(0.,dot(reflect(ray,n),light)),31.)*.24;
  float cap=smoothstep(.721,.89,dot(vec4(wave.y,crest.g,shortWave.a,ridges),vec4(.23,.26,.32,.19)));
  float hue=longWave.r*.065+wave.y*.045+crest.r*.033;
  vec3 water=mix(vec3(.016,.097,.165),vec3(.072,.313,.36),sat(image.g*1.6));
  water+=vec3(.39,.74,1.)*(hue-.061)+vec3(.014,.025,.027)*chop.y;
  float foam=0.;
  if((region==2||region==3)&&detail>.001){
    vec2 uv=(geo-localBounds.xy)*localBounds.zw*vec2(1.,-1.);
    float beach=texture2D(coast,uv).r*925.;
    float reachShore=detail*(1.-smoothstep(15.,260.,beach));
    water=mix(water,vec3(.05,.45,.42)*(.76+wave.y*.42),reachShore*.82);
    float front=beach*.268+wind*.9817477+wave.y*3.2+crest.z*1.6;
    float breaking=smoothstep(.38,1.,sin(front))*(1.-smoothstep(.72,3.2,fwidth(front)));
    foam=reachShore*(1.-smoothstep(15.,90.,beach))*(.29+breaking*.69)*
      smoothstep(.17,.58,.43*wave.x+.57*shortWave.z);
  }
  water*=.16+sat(mu)*.98;
  vec3 sheen=skyTone(refl,mu,dot(refl,n))*(.53+.46*sat(mu));
  vec3 surf=mix(water,sheen,f)+vec3(1.,.91,.76)*(glitter+path)*smoothstep(-.1,.2,mu);
  return mix(surf,vec3(.68,.84,.91)*sat(mu+.23),max(foam,cap*.83)/(1.+.08*dist));
}
void main(){
  vec3 n=normalize(radial),ray=normalize(relative);
  float d=length(relative),h=dot(n,light),mu=dot(up,light);
  vec2 uv=uvMap(home+geo);
  vec3 mapped=texture2D(albedo,uv).rgb;
  // Interpolated gradients avoid the spokes of the view-dependent mesh.
  vec3 N=normalize(terrainNormal);
  float steep=1.-sat(dot(N,n));
  float scale=max(.08,length(n.xz));
  vec2 stoneUV=localKm+elevation*vec2(.37,.56);
  float high=dot(vec3(noise4(stoneUV*4.).r,noise4(stoneUV*8.).a,noise4(stoneUV*16.).b),vec3(.66,.24,.10));
  float mid=rockNoise(stoneUV);
  vec4 chips=noise4(stoneUV*84.);
  vec4 grain=noise4(stoneUV*540.);
  vec4 sand=noise4(stoneUV*2180.);
  float pebbles=dot(abs(vec3(chips.x,grain.z,sand.y)-.5),vec3(.37,.39,.24));
  float rough=(high-.5)*.17+(mid-.5)*.148+(chips.g-.5)*.15+(grain.r-.5)*.132+(sand.g-.5)*.08;
  float edge=smoothstep(.13,.52,steep+rough);
  float day=smoothstep(-.08,.12,h);
  vec3 dust=mapped;
  // Feather the local photos independently from the measured heights.
  // This removes the straight borders visible on a high oblique approach.
  float localBlend=detail;
  if(kind==399){
    vec2 tile=(geo-localBounds.xy)*localBounds.zw*vec2(1.,-1.);
    float radialDistance=length((tile-.5)*2.);
    localBlend*=1.-smoothstep(.45,1.04,radialDistance+.135*(high-.5));
    localBlend*=1.-smoothstep(8.,35.,d);
  }
  float layer=localBlend*smoothstep(.001,.02,abs(elevation));
  if(kind==399){
    vec2 stamp=(geo-photoBounds.xy)*photoBounds.zw*vec2(1.,-1.);
    vec3 aerial=texture2D(photo,stamp).rgb;
    float valid=smoothstep(.009,.075,dot(aerial,vec3(.333)));
    float bright=dot(aerial,vec3(.29,.6,.11));
    float snowLine=4.65*scale+.32+(region==1?.64:0.);
    float snow=smoothstep(snowLine-.45,snowLine+.35,elevation+rough*4.-steep*2.);
    float moisture=sat(mapped.g*2.7-mapped.r*.78);
    vec3 grass=mix(vec3(.44,.33,.2),vec3(.117,.245,.102),moisture);
    vec3 rock=mix(vec3(.31,.29,.25),vec3(.53,.5,.45),mid);
    float treeLine=smoothstep(2.3*scale,4.5*scale,elevation);
    vec3 slope=mix(grass,rock,max(treeLine,edge));
    if(region==1)slope=mix(slope,vec3(.34,.32,.30),.50*layer);
    if(region==2||region==3){
      vec3 canopy=mix(vec3(.068,.154,.109),vec3(.29,.366,.159),high);
      float bare=smoothstep(.13,.42,steep+rough);
      slope=mix(slope,mix(canopy,rock,bare),layer);
    }
    if(region==4){
      float levels=elevation*33.+high*.47;
      float strata=strataWave(levels)*.05+.044*strataWave(levels*2.43)+.029*strataWave(levels*7.);
      vec3 sandstone=mix(vec3(.52,.24,.138),vec3(.77,.51,.31),high+.35*steep)+strata;
      slope=mix(slope,sandstone,layer);
    }
    vec3 actual=mix(slope,aerial,valid*mixPhoto*layer*(region==4?.38:.57));
    if(region==1)snow=mix(snow,layer*smoothstep(.54,.92,bright),mixPhoto*.8);
    actual=mix(actual,mix(vec3(.71,.77,.84),vec3(.9,.92,.96),mid),snow*(1.-edge*.72));
    dust=mix(mapped,actual,.67+.33*localBlend);
    if(region==3&&d<4.){
      vec2 cell=blocks.xy+geo*(14./.0036);
      vec2 town=cell*vec2(.02389,.02854)-vec2(0.,.222);
      float district=max(max(1.-length(town/vec2(2.95,1.46)),
        .87-length((town+vec2(2.6,.19))/vec2(1.5,.98))),
        .93-length((town-vec2(2.23,.43))/vec2(1.4,1.1)));
      float density=smoothstep(.02,.09,district)*smoothstep(.001,.006,elevation)
        *(1.-smoothstep(.16,.42,steep))*(1.-smoothstep(1.3,3.5,d));
      cell.x-=1.18*sin(cell.y*.142)+cell.y*.11;
      cell+=blocks.zw;
      vec2 delta=abs(mod(cell+vec2(2.,2.5),vec2(5.,6.))-vec2(2.5,3.))*vec2(23.89,28.54);
      float street=min(delta.x,delta.y);
      float aa=clamp(fwidth(street),.2,5.);
      float curb=1.-smoothstep(5.4-aa,5.4+aa,street);
      float lane=1.-smoothstep(4.-aa,4.+aa,street);
      float stripe=(1.-smoothstep(.07,.14+aa,street))*.16/max(.16,aa);
      float plot=max(abs(fract(cell.x)-.5),abs(fract(cell.y)-.5));
      vec3 block=mix(vec3(.39,.38,.34),vec3(.18,.245,.12),smoothstep(.29,.49,plot));
      block=mix(block,vec3(.53,.52,.47),curb);
      block=mix(block,vec3(.16,.17,.18)+vec3(.68,.46,.1)*stripe,lane);
      dust=mix(dust,block,density*(.83+.17*curb));
    }
    dust*=1.+rough*1.28;
    if(region==1)dust*=1.-.27*smoothstep(.09,.58,steep)*localBlend;
  }else if(gas()){
    vec2 swirl=km*vec2(.18,.52);
    float wind=fractal(swirl+high*1.75);
    dust=mapped*(.74+wind*.52)+vec3(.88,.83,.73)*(.12+rough);
    N=normalize(n+east*(mid-.5)*.32+north*(wind-.5)*.55);
  }else{
    float seam=elevation*22.+high*.75;
    float stratified=.041*strataWave(seam)+.026*strataWave(seam*3.35);
    float grey=dot(mapped,vec3(.31,.57,.12));
    if(kind==4){
      dust=mix(vec3(.53,.29,.17),vec3(.83,.54,.33),sat(grey*.94+mid*.65));
      dust=mix(dust,vec3(.45,.236,.16),edge*.82);
      dust+=stratified*smoothstep(.002,.14,steep);
      if(region==8){
        float ctx=texture2D(photo,(geo-photoBounds.xy)*photoBounds.zw*vec2(1.,-1.)).r;
        vec3 bed=mix(vec3(.28,.158,.096),vec3(.88,.605,.411),smoothstep(.018,.49,ctx));
        dust=mix(dust,bed,detail*.85*smoothstep(.0,.045,ctx));
      }
    }else if(kind==2){
      dust=mix(vec3(.52,.31,.085),vec3(.98,.67,.27),grey);
    }else{
      float regolith=(kind==301?.36:.34)+.44*grey;
      dust=vec3(1.01,.99,.97)*(regolith-.083*edge);
    }
    dust*=1.+rough*1.35;
  }
  // Mineral seams and narrow ledges break up broad interpolated DEM faces.
  // Filter small-scale shading out before the features become sub-pixel.
  if(!gas()&&(kind!=399||elevation>.001)){
    float exposed=kind==399&&region!=4?smoothstep(.035,.29,steep):.44+.56*edge;
    float textureRange=1.-smoothstep(.55,3.8,d);
    vec2 plane=stoneUV*vec2(16.,28.)+vec2(elevation*5.,-elevation*11.);
    vec2 vein=vec2(cracks(plane+mid*1.65),cracks(plane.yx*2.+high));
    vec2 ridge=abs(vein-.5);
    float width=max(.016,.64*max(fwidth(vein.x),fwidth(vein.y)));
    float breaks=(1.-smoothstep(0.,.026+width,min(ridge.x,ridge.y)))*.042/(.026+width);
    float seams=strataWave(elevation*490.+mid*3.6+high*13.2+vein.x*2.4);
    float layers=region==4||kind==4?smoothstep(.06,.64,steep)*seams*.072:0.;
    dust*=1.+exposed*textureRange*(.056+layers-.225*breaks);
    vec2 chip=plane+mid*1.65;
    vec2 slopes=vec2(noise4(chip+vec2(.1,0.)).x-noise4(chip-vec2(.1,0.)).x,
                     noise4(chip+vec2(0.,.1)).x-noise4(chip-vec2(0.,.1)).x);
    slopes*=smoothstep(.5-width,.5+width,vein.x)*2.-1.;
    vec3 bump=east*slopes.x+north*slopes.y;
    N=normalize(N-bump*1.23*exposed*textureRange);
  }
  float crags=1.-smoothstep(.2,2.4,d);
  vec2 facets=(grain.bg-.5)*.26+(chips.gb-.5)*.18+(sand.xy-.5)*crags*.21;
  dust*=1.+(pebbles-.23)*crags*.65;
  N=normalize(N+(east*facets.x+north*facets.y)*fine);
  float diffuse=max(0.,dot(N,light));
  float direct=pow(diffuse,.68)*shade*day;
  vec3 ambient=airless()?vec3(.13,.132,.15):kind==399?vec3(.29,.341,.452):vec3(.32,.265,.235);
  ambient*=.21+.81*smoothstep(-.22,.08,h);
  vec3 sun=mix(vec3(1.,.5,.23),vec3(1.045,.984,.895),smoothstep(-.025,.32,h));
  vec3 nearColour=dust*(ambient+sun*direct);
  float shadow=0.,regional=0.;
  vec3 context=vec3(.0);
  if(kind==399){
    // Address the NASA geographic plate in local degrees. Feather the
    // edges in both distance and geodetic space to avoid a rectangle
    // across the view. The closest peaks still use their detailed inset.
    vec2 loc=(geo-plateBounds.xy)*plateBounds.zw*vec2(1.,-1.);
    vec2 edgeDistance=min(loc,1.-loc);
    regional=plateGain*smoothstep(.006,.17,min(edgeDistance.x,edgeDistance.y))
      *smoothstep(5.,28.,d)*(1.-smoothstep(650.,1320.,d));
    vec3 observed=texture2D(plate,loc).rgb;
    float seaMask=smoothstep(.002,.052,observed.b-max(observed.r,observed.g))
        *(1.-smoothstep(.21,.39,observed.r));
    vec3 earth=1.21*pow(observed,vec3(.83))+vec3(.016,.029,.052);
    vec3 water=vec3(.012,.064,.121)+observed*vec3(.32,.64,.91);
    context=mix(earth,water,seaMask)*(.018+1.08*pow(max(.0,h),.35))*day;
    float weatherMap=texture2D(clouds,uv+vec2(drift,0.)).r;
    shadow=cloudShadow(km,h,elevation,weatherMap,uv);
    shadow=mix(shadow,sat(1.24*weatherMap),smoothstep(20.,86.,agl));
    if(elevation<.00035)nearColour=sea(ray,n,h,mapped,high);
    // Shadows belong on the land or water. Multiplying the sky haze as
    // well paints dark horizontal marks on a distant coastline.
    nearColour=mix(nearColour,context,regional*.83);
    nearColour*=1.-.24*shadow*day;
    nearColour+=texture2D(lights,uv).rgb*(1.-day)*.73;
  }
  if(kind==301)nearColour*=1.04+.18*dot(-ray,light);
  if(kind==2)nearColour=mix(nearColour,dust,.27);
  if(!airless()){
    float H=kind==399?8.5:kind==4?12.:kind==2?22.:45.;
    float density=exp(-max(0.,elevation+alt)*.5/H);
    float depth=density*d*(kind==399?.041:kind==4?.02:kind==2?.19:.034);
    float grazing=pow(1.-sat(-dot(ray,n)),4.);
    float strength=sat(1.-exp(-depth));
    vec3 extinction=horizonColor(mu);
    if(kind==399){
      // Oblique sight lines lose contrast over successive ridges. Blend
      // back to the same horizon tint that terminates the sky dome.
      vec3 haze=vec3(.36,.535,.75)*(.09+.91*day);
      extinction=mix(haze,extinction,smoothstep(.19,1.08,strength));
    }
    nearColour=mix(nearColour,extinction,strength);
    nearColour+=extinction*grazing*(kind==399?.018:.054);
  }
  // Blend the orbital colour plates and the local surface along the descent.
  vec3 farColour=mapped*(.024+1.12*pow(max(0.,h),.41));
  if(kind==399){
    float water=smoothstep(.035,.145,mapped.b-mapped.r)*smoothstep(.01,.055,mapped.b-mapped.g);
    vec3 globe=mapped*mix(vec3(1.),vec3(.35,.63,.86),water);
    farColour=mix(globe*(.025+1.04*pow(max(0.,h),.33)),context,regional*.975)*(1.-.42*shadow);
    farColour+=texture2D(lights,uv).rgb*(1.-day);
    float limb=pow(1.-sat(dot(-ray,n)),3.);
    farColour+=vec3(.10,.29,.54)*limb*day;
    farColour=mix(farColour,vec3(.79,.935,1.)*day,smoothstep(.66,.97,limb)*.87);
  }
  vec3 excess=max(vec3(0.),nearColour-.82);
  nearColour-=excess*excess/(excess+.18);
  vec3 result=mix(nearColour,farColour,smoothstep(16.,100.,agl));
  if(kind==399){
    vec4 cloudsOver=projectedCloud(ray,d,elevation);
    result=result*(1.-cloudsOver.a)+cloudsOver.rgb;
  }
  gl_FragColor=vec4(result,cover);
}`;
