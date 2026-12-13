// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
precision highp float;
precision highp int;
precision highp sampler2DShadow;
uniform vec3 eye, rightAxis, upAxis, forwardAxis, sunlight;
uniform vec2 field;
uniform vec4 survey;
uniform float clock;
uniform float reach;
float distant(float metres) {
  return smoothstep(reach*.52,reach*.98,metres);
}
uniform int region;
uniform sampler2D pattern, coast, mirrorView, relief;
uniform sampler2DShadow shadow;
uniform mat4 sunProject;

float sat(float a) { return clamp(a,0.,1.); }
float fb(vec2 pos) { return texture(pattern,pos).r; }
float grain(vec2 pos) { return texture(pattern,pos).g; }
vec4 chart(vec2 xy) { return texture(coast, (xy-survey.xy)*survey.z+.5+survey.w); }
vec3 ray(vec2 ndc) { return normalize(forwardAxis+rightAxis*ndc.x*field.x+upAxis*ndc.y*field.y); }
vec4 project(vec3 world){
  vec3 p = world-eye;
  float z = dot(forwardAxis,p);
  return vec4(vec2(dot(rightAxis,p),dot(upAxis,p))/field,z*1.00004-1.6,z);
}
float lit(vec3 p,vec3 normal) {
  float width = (region==0 ? .19 : region==2 ? .135 : 2.8);
  vec3 uv=(sunProject*vec4(p+normal*width+sunlight*width*.65,1.)).xyz*.5+.5;
  vec2 d=abs(uv.xy-.5);
  if(max(d.x,d.y)>.499) return 1.;
  return texture(shadow,uv);
}
vec3 air(vec3 col, vec3 pos) {
  vec3 v=pos-eye;
  float dist=length(v);
  float facing=max(0.,dot(v/dist,sunlight));
  if(region==1) {
    float fog=1.-exp(-dist*.000085);
    vec3 haze=mix(vec3(.29,.474,.668),vec3(.87,.905,.96),smoothstep(3200.,22500.,dist));
    col=mix(col,haze+vec3(.42,.28,.13)*pow(facing,6.),fog);
    // Wisps at fixed world positions, visible against the distant foothills.
    if(v.y>1600.) {
      for(int j=0;j<3;j++){
        vec3 center=j==0 ? vec3(-1850.,2370.,1180.) :
                    j==1 ? vec3(-3650.,5280.,1080.) : vec3(3420.,3070.,940.);
        float along=(center.y-eye.y)/v.y;
        vec2 delta=(eye.xz+along*v.xz-center.xz)*vec2(.00066,.0047);
        float rim=dot(delta,delta);
        if(along<0.||along>1.||rim>2.8) continue;
        vec2 p=delta*vec2(.34,.103)+vec2(.48+.3*float(j)+clock*.0006,.584);
        float mass=.77*fb(p)+.23*fb(3.8*p+.04);
        float hazeAmount=smoothstep(.314,.649,mass-.23*rim+.047);
        vec3 cloud=mix(vec3(.544,.612,.702),vec3(.998,.967,.943),sat(.59+.5*delta.y+mass-.43));
        col=mix(col,cloud,hazeAmount*.88*(1.-smoothstep(.83,1.,along)));
      }
    }
  } else if(region==3) {
    float az=sat(dot(normalize(v.xy),normalize(sunlight.xy)));
    vec3 haze=mix(vec3(.17,.233,.34),vec3(.434,.335,.344),pow(az,12.));
    col=mix(col,haze,1.-exp(-dist*.00017));
    col+=vec3(.432,.216,.07)*pow(facing,31.)*(1.-exp(-dist*.00036));
  } else {
    col=mix(col,region==0?vec3(.46,.61,.79):vec3(.47,.685,.82),1.-exp(-dist*(region==0?.00106:.00044)));
  }
  return col;
}
