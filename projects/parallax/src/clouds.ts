// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';

export function billows(buffer:ArrayBuffer){
  const side=128;
  if(buffer.byteLength!==side**3)throw Error('구름 밀도 데이터의 크기가 맞지 않습니다.');
  const t=new T.Data3DTexture(new Uint8Array(buffer),side,side,side);
  t.format=T.RedFormat;t.type=T.UnsignedByteType;
  t.wrapS=t.wrapT=t.wrapR=T.RepeatWrapping;
  t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;
  t.generateMipmaps=true;t.needsUpdate=true;
  return t;
}

// Shared by the sky and terrain shaders. Distances and the ray limit
// are in kilometres. The returned colour is premultiplied by opacity.
export const cloudShader=`
uniform highp sampler3D billow;
uniform float airDrift;
uniform int cloudSteps;
const float cloudBottom=2.55,cloudTop=6.85;
float billowsAt(vec3 p,float lod){
  return textureLod(billow,p/32.,max(0.,lod)).r;
}
vec3 windAt(vec2 uv){
  // Break the periodicity of the baked volume with world-scale, curved
  // fronts. Frequencies are whole turns at the antimeridian.
  vec2 q=uv*vec2(1536.,768.);
  vec2 f=fract(q);
  vec3 a=textureLod(stone,(floor(q)+f*f*(3.-2.*f)+.5)/512.,.0).rgb;
  vec3 b=textureLod(stone,uv*vec2(11.,5.5),.0).gbr;
  return (a-.5)*vec3(9.,11.,.162)+(b-.5)*vec3(2.7,2.1,.099);
}
float weather(vec2 position,float coverMap){
  return (billowsAt(vec3(position*.25,11.4),.75)-.54)*.37+(coverMap-.26)*.336;
}
float envelope(float z){
  return .19*(1.-smoothstep(2.72,3.56,z))+.25*smoothstep(3.96,6.70,z);
}
float densityAt(vec3 pos,float bank,float lod){
  float large=billowsAt(pos,lod);
  float detail=billowsAt(pos.zxy*4.+vec3(.7,-9.,4.),lod+1.06);
  float wave=.33*(large-.54)+.18*(detail-.54);
  float haze=.086*(1.-smoothstep(.0,.91,abs(pos.z-3.83+wave*5.)));
  float q=large*.65+detail*.35+bank+haze-envelope(pos.z+wave);
  if(q>.37&&q<.76&&lod<.72){
    float erosion=billowsAt(pos.yzx*12.,lod+1.82);
    q+=(erosion-.54)*.27*(1.-smoothstep(-.48,.72,lod));
  }
  float bound=smoothstep(cloudBottom,2.96,pos.z)*(1.-smoothstep(6.01,cloudTop,pos.z));
  float mist=.077*(1.-smoothstep(.03,.71,abs(pos.z-3.77-wave*6.)));
  return bound*(mist+.92*smoothstep(.526,.706,q));
}
// Solve intersections with two concentric layers using the local Earth
// curvature. The rationalized roots stay accurate close to either layer.
vec2 segment(float h,float limit){
  float k=max(1e-8,(1.-h*h)*.5/axes.x);
  float top=h*h+4.*k*(cloudTop-alt);
  if(top<=0.||(alt>=cloudTop&&h>=0.))return vec2(0.);
  float farT=h>=0.?2.*(cloudTop-alt)/(h+sqrt(top)):(sqrt(top)-h)/(2.*k);
  float nearT=alt>cloudTop?2.*(alt-cloudTop)/(sqrt(top)-h):0.;
  float bottom=h*h+4.*k*(cloudBottom-alt);
  if(alt<cloudBottom){
    nearT=h>=0.?2.*(cloudBottom-alt)/(sqrt(bottom)+h):(sqrt(bottom)-h)/(2.*k);
  }else if(h<0.&&bottom>0.){
    farT=min(farT,2.*(alt-cloudBottom)/(sqrt(bottom)-h));
  }
  return vec2(nearT,min(limit,farT));
}
vec2 atmosphereAxis(vec3 ray){
  return vec2(dot(ray,east)/max(.10,length(up.xz)),dot(ray,north));
}
vec3 cloudLight(float mu,float cosSun,float scatter,float altitude){
  vec3 zenith=mix(vec3(.28,.42,.63),vec3(.65,.78,.95),altitude);
  vec3 direct=mix(vec3(1.,.47,.22),vec3(1.,.982,.954),smoothstep(.0,.35,mu));
  float silver=pow(max(0.,cosSun),16.);
  vec3 colour=mix(zenith,direct,scatter)+(.04+silver*.38)*scatter*direct;
  return mix(vec3(.032,.046,.075),colour,smoothstep(-.18,.13,mu));
}
// Approximate the same columns from orbit when they project to a few
// pixels. Keep the global Solar System Scope cloud field in the coverage and shadows.
vec4 cloudLightAlong(vec3 ray,float limit,int count){
  float h=dot(ray,up);
  vec2 span=segment(h,limit);
  if(span.y<=span.x)return vec4(0.);
  vec2 horizontal=atmosphereAxis(ray);
  vec2 towardSun=atmosphereAxis(light);
  float mu=dot(light,up),sun=dot(light,ray);
  vec2 origin=phase+vec2(airDrift,0.);
  float path=span.y-span.x;
  float mid=span.x+.48*min(40.,path);
  vec2 point=origin+mid*horizontal;
  vec2 uv=uvMap(home+mid*horizontal/reach)+vec2(drift,0.);
  float lod=clamp(log2(max(1.,mid/150.)),.0,4.);
  float fraction=textureLod(clouds,uv,max(.0,lod-2.)).r;
  vec3 front=windAt(uv);
  point+=front.xy;
  float bank=weather(point,fraction)+front.z;
  float distant=smoothstep(25.,72.,span.x);
  vec4 farCloud=vec4(0.);
  if(distant>.0){
    float field=billowsAt(vec3(point,4.2),lod);
    float grain=billowsAt(vec3(point*5.,4.6),lod+1.15);
    float mass=.68*field+.32*grain+bank;
    vec2 local=uv*vec2(19.,13.);
    vec2 uv1=vec2(local.x,.19+.62*abs(fract(local.y)*2.-1.));
    vec2 uv2=vec2(local.y*3.,.22+.56*abs(fract(local.x*3.)*2.-1.));
    float filaments=textureLod(clouds,uv1,lod).r;
    float micro=textureLod(clouds,uv2,lod+1.).r;
    float whole=sat(fraction+.95*(filaments*.72+micro*.31-.28)*4.*fraction*(1.-fraction));
    float puffs=smoothstep(.451,.743,mass+.135*(filaments-.36));
    float layer=mix(puffs,sat(whole*1.38),smoothstep(12.,120.,alt)*.73+.17);
    float shade=smoothstep(.44,.73,mass+.18*(field-grain));
    vec3 distantColour=cloudLight(mu,sun,.17+.8*shade,.82);
    distantColour=mix(distantColour,horizonColor(mu),.64*smoothstep(95.,560.,mid));
    farCloud=vec4(distantColour,1.)*layer*smoothstep(.0,2.0,path);
  }
  vec4 cloud=vec4(0.);
  if(distant<1.){
    float range=min(34.,path);
    float curve=.5*(1.-h*h)/axes.x;
    vec3 solar=vec3(towardSun,mu);
    vec2 skyUV=uvMap(home)+vec2(drift,0.);
    vec2 horizontalUV=horizontal/vec2(40064.,20032.);
    // Stratify points along each ray. A single repeated offset used to
    // print a grid on the undersides of clouds. Keep it time independent.
    vec2 cell=mod(floor(gl_FragCoord.xy),2.);
    float seed=textureLod(stone,(floor(gl_FragCoord.xy*.5)+.5)/512.,0.).r;
    float jitter=fract(seed+dot(cell,vec2(.25,.5)));
    // Expand the steps with distance instead of slicing in altitude. In
    // particular a grazing ray samples the same depths as its neighbours.
    float expansion=log(1.+range*.38);
    float last=span.x;
    for(int j=0;j<44;j++){
      if(j>=count||cloud.a>.994)break;
      float t=float(j+1)/float(count);
      float next=span.x+(expansion<.0001?range*t:(exp(expansion*t)-1.)/.38);
      float d=mix(last,next,.048+.904*jitter),stepLength=next-last;
      jitter=fract(jitter+.618033989);
      last=next;
      float z=alt+d*(h+d*curve);
      vec2 sampleUV=skyUV+d*horizontalUV;
      vec3 curl=windAt(sampleUV);
      vec3 pos=vec3(origin+d*horizontal+curl.xy,z);
      float level=log2(max(.14,stepLength*1.74));
      float humidity=weather(pos.xy,textureLod(clouds,sampleUV,.0).r)+curl.z;
      float water=densityAt(pos,humidity,level);
      if(water<.0005)continue;
      // Cone samples approximate self-shadowing by the sunward column.
      vec3 a=pos+solar*.61,b=pos+solar*1.57;
      float first=billowsAt(a,.64)+humidity-envelope(a.z);
      float second=billowsAt(b,1.68)+humidity-envelope(b.z);
      float occlusion=.76*smoothstep(.408,.77,first)+.69*smoothstep(.4,.69,second);
      float scatter=exp(-2.2*occlusion-.23*water);
      float height=smoothstep(cloudBottom,6.1,z);
      vec3 lit=cloudLight(mu,sun,.12+.86*scatter,height);
      float haze=1.-exp(-.038*max(.0,d-2.)*exp(-max(.0,alt)*.055));
      lit=mix(lit,horizonColor(mu),haze);
      float alpha=1.-exp(-water*stepLength*2.55);
      cloud+=vec4(lit,1.)*((1.-cloud.a)*alpha);
    }
  }
  float limb=1.-smoothstep(1250.,1750.,mid);
  float inAir=mix(exp(-.00152*span.x*span.x),1.,smoothstep(4.,42.,alt));
  // Leave room for a pilot skimming an elevated glacier to see the rocks.
  float mountain=smoothstep(2.2,4.9,alt-agl)*(1.-smoothstep(.25,1.7,agl));
  return mix(cloud,farCloud,distant)*limb*inAir*(1.-mountain*.86);
}

float cloudShadow(vec2 km,float mu,float height,float coverage,vec2 uv){
  if(height>6.8||mu<.01)return .0;
  vec2 q=km+vec2(airDrift,0.)+atmosphereAxis(light)*(4.2-height)/max(.22,mu);
  vec3 front=windAt(uv+vec2(drift,0.));
  q+=front.xy;
  float v=billowsAt(vec3(q,4.2),1.15)*.72+billowsAt(vec3(q*5.,4.6),2.15)*.28;
  return smoothstep(.425,.65,v+weather(q,coverage)+front.z)*(1.-smoothstep(3.2,6.8,height));
}
`;
