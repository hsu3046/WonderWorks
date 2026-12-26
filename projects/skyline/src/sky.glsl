// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
uniform mat3 toWorld;
uniform float angle,aspect,baseline,shiftX;
varying vec2 canvasUv;
uniform mat3 equator;
uniform sampler2D milky,lunarSurface;

// Sky texture: plate carrée in equatorial coordinates. Remove point sources
// with a low-pass lookup. The magnitude catalogue supplies the sharp lights.
vec3 evening(vec3 d){
  const float pi=3.14159265;
  vec3 eq=equator*d;
  vec2 skyUv=vec2(.5-atan(eq.y,eq.x)/(2.*pi),.5-asin(clamp(eq.z,-1.,1.))/pi);
  vec3 belt=textureLod(milky,skyUv,.64).rgb;
  float clear=smoothstep(.008,.283,d.y);
  float lat=max(0.,d.y);
  vec3 zen=vec3(.009,.021,.064);
  vec3 haze=vec3(.338,.312,.402);
  vec3 blue=vec3(.032,.078,.168);
  vec3 sky=mix(blue,zen,smoothstep(.02,.71,lat));
  float horizonBand=exp(-lat*9.8);
  sky=mix(sky,haze,.927*horizonBand);
  sky+=vec3(.117,.044,.017)*exp(-lat*14.5)*(.57+.43*d.x);
  float dust=dot(belt,vec3(.22,.65,.13));
  vec3 milk=.216*belt*vec3(.91,1.,1.14)+vec3(.083,.103,.126)*dust;
  float strands=fbm(eq.xy*68.43+eq.zz*18.);
  float cloudMass=fbm(eq.zy*18.5+eq.xx*7.4);
  sky+=clear*milk*(.768+.482*strands+.367*(cloudMass-.5));
  // A little high-altitude haze. No random frame-to-frame twinkle.
  vec2 q=d.xz/(lat+.115)*vec2(1.49,3.99);
  float veil=smoothstep(.58,.86,fbm(q+noise(q*.33)));
  sky+=vec3(.036,.033,.052)*veil*smoothstep(0.,.13,lat);
  // Moon atlas: near-side colour on top, height data below. Sample a
  // spherical disc, with earthshine on the limb opposite the solar crescent.
  float theta=length(d-sun);
  sky+=vec3(.165,.214,.289)*(.38*exp(-theta*6.9)+.55*exp(-theta*31.)+.383*exp(-theta*94.));
  const float angularRadius=.0084;
  float edge=max(.00004,fwidth(theta)*.52);
  if(theta<angularRadius+edge*1.2){
    vec3 right=normalize(cross(sun,vec3(0.,1.,0.)));
    vec3 up=cross(right,sun);
    vec2 xy=vec2(dot(d,right),dot(d,up))/angularRadius;
    vec3 normal=normalize(vec3(xy,sqrt(max(0.,1.-dot(xy,xy)))));
    vec2 uv=vec2(.5+atan(normal.x,normal.z)/(2.*pi),.25-asin(clamp(normal.y,-1.,1.))/(2.*pi));
    float albedo=textureLod(lunarSurface,uv,1.85).r;
    float sunlight=smoothstep(-.048,.143,dot(normal,normalize(vec3(.893,-.439,-.261))));
    vec3 shadow=sky*(.709+.251*albedo);
    vec3 lit=vec3(1.,.954,.854)*(.381+.885*albedo);
    float opacity=1.-smoothstep(angularRadius-edge,angularRadius+edge,theta);
    sky=mix(sky,mix(shadow,lit,sunlight),opacity);
  }
  return sky;
}
void main(){
  vec2 d=canvasUv*2.-1.;
  vec3 rd=normalize(toWorld*vec3((d.x+shiftX)*angle*aspect,d.y*angle,-1.));
  if(ortho>.5)rd=normalize(vec3(d.x*.325*aspect,(canvasUv.y-baseline)*.72,-1.));
  if(night>.5){
    gl_FragColor=vec4(evening(rd)*(1.-.037*dot(d,d))+dither()*.0048,1.);
    return;
  }
  float altitude=max(.002,rd.y);
  vec3 color=air(rd);
  float sunDist=length(rd-sun);
  float solar=1.-smoothstep(.0142,.0156,sunDist);
  float tint=exp(-sunDist*4.);
  // Thin high clouds drawn on a curved shell. Flow changes gradually with altitude.
  vec2 uv=rd.xz*(1.72/(altitude+.06));uv.x+=clockTime*.009;
  uv=mat2(.88,.45,-.45,.88)*uv;
  vec2 q=uv*vec2(.83,2.8);
  q+=2.7*noise(uv*.44);
  float structure=fbm(q+vec2(.14*clockTime/15.,0.));
  float clouds=smoothstep(.49,.84,structure)*smoothstep(.012,.14,altitude);
  float cirrus=pow(sat(fbm(q*vec2(1.45,4.)+structure*4.)-.14),2.)*smoothstep(.04,.29,altitude);
  vec3 cloudlight=mix(vec3(1.,.996,.972),vec3(1.,.723,.545),amber);
  color=mix(color,cloudlight,(clouds*.48+cirrus*.29)*(1.-.88*night));
  color+=sunColor*(solar*1.09+exp(-sunDist*31.)*.209+tint*.025);
  color*=1.-.047*dot(d,d);
  gl_FragColor=vec4(color+dither()*.005,1.);
}
