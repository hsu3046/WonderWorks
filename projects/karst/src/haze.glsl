// SPDX-License-Identifier: GPL-3.0-only
// Low-resolution integration along the view ray. A fourth channel carries the
// air distance so the composite can reject light leaking from behind a rock.
uniform sampler2D tDepth,tPicture;
uniform mat4 uUnproject;
uniform float uLevel;
in vec2 vUv;
out vec4 frag;
// Integrate the local plume in front of the visible surface. It must not
// vanish at the point where a falling ribbon passes below the lake.
float plume(vec3 origin,vec3 radius,vec3 rd,float len) {
  vec3 o=(uEye-origin)/radius,d=rd/radius;
  float along=-dot(o,d)/dot(d,d);
  if(along>len+3.)return 0.;
  vec3 q=o+d*clamp(along,0.,len);
  float thickness=exp(-dot(q,q))*smoothstep(-2.4,2.4,len-along);
  vec2 f=vec2(q.x+q.z*.7,q.y-.56*q.z);
  return thickness*(.51+.72*noise2(f*3.3-uTime*.71)+.37*noise2(f*13.2-uTime*1.16));
}
void main(){
  float depth = texture(tDepth,vUv).r;
  vec4 w = uUnproject*vec4(vec3(vUv,depth)*2.-1.,1.);
  vec3 hit = w.xyz/w.w;
  vec3 rd = normalize(hit-uEye);
  float len = length(hit-uEye);
  float crossAt = (uLevel-uEye.y)/(abs(rd.y)>.00001 ? rd.y : .00001);
  if(crossAt>0. && crossAt<len){
    float z=uEye.z+rd.z*crossAt;
    if(uLevel==0.?z > -96.:z < -96.) len=crossAt;
  }
  float s = -uEye.z;
  vec3 glow = texture(tPicture,vUv).rgb;
  glow = clamp(glow-.52,0.,4.);
  vec3 sum = vec3(0.);
  if (s<164. && uEye.y>uLevel) {
    float facing = sat(dot(rd,sunRay));
    float seed = fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    const int samples = 56;
    float march = min(len,62.)/float(samples);
    vec3 d = rd*march, p = uEye+d*seed;
    for(int i=0;i<samples;i++,p+=d){
      vec3 c = sunUV(p);
      if(max(abs(c.x-.5), abs(c.y-.5))>.485) continue;
      float open = sunDepth(c);
      float direct = smoothstep(-.16,.14,p.y-open);
      float mist = .69 + .38*noise2(p.xz*.32+p.y*.23+uTime*.069);
      float halo = exp(-dot(c.xy-.5,c.xy-.5)*31.);
      sum += vec3(.62,.84,1.)*.053*halo*mist;
      sum += vec3(1.,.914,.728)*direct*(1.+facing*facing*2.73)*mist;
    }
    sum *= march*mix(.014,.009,smoothstep(72.,115.,s));
    sum*=1.-smoothstep(143.,164.,s);
    float vapour=0.;
    if(s<61.){
      vapour=plume(vec3(8.82,.38,-31.48),vec3(1.94,1.31,1.89),rd,len);
      vapour+=plume(vec3(12.,.27,-30.05),vec3(1.12,.89,1.23),rd,len);
      vapour*=1.-smoothstep(50.,61.,s);
    }else if(s>89.){
      vapour=plume(vec3(-6.14,-15.23,-127.1),vec3(3.7,2.57,2.87),rd,len);
      vapour+=plume(vec3(-10.1,-15.66,-126.7),vec3(2.02,1.34,1.62),rd,len);
      vapour*=smoothstep(89.,106.,s)*(1.-smoothstep(148.,164.,s));
    }
    sum+=vec3(.072,.119,.143)*vapour;
  }
  frag = vec4(sum+glow*.034,min(1.,len/64.));
}
