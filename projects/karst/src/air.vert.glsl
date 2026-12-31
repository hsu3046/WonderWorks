// SPDX-License-Identifier: GPL-3.0-only
in vec4 details;
out vec2 vUv;
out float vAlpha,vTone;
flat out float vKind;
out vec3 vColour;
void main(){
  float phase=details.z;
  float kind=details.y;
  float radius=details.x;
  vKind=kind;
  vec3 p=position;
  float d=length(p-cameraPosition);
  vec2 size=vec2(radius);
  vUv=(uv-.5)*2.;
  vTone=phase;
  vAlpha=1.;
  float t=uTime+phase;
  if (kind==0.) {
    bool wet=p.y<levelAt(p);
    p.x+=.28*sin(t*.362+p.y*.71);
    p.y+=.19*cos(t*.56+p.z);
    p.z+=.36*cos(t*.47+p.x);
    float glow = sunAt(p)*.59+.27*cone(p,normalize(uEye-p));
    vAlpha = (glow+.019)*(1.-smoothstep(4.6,16.,d))*smoothstep(.63,1.74,d);
    vAlpha *= wet?.74:.9;
    vColour=wet?vec3(.36,.79,1.):vec3(1.,.93,.72);
    size=min(size*1.24,vec2(d*.012));
  } else if(kind<1.5){
    // Slightly offset the luminous organ towards the eye to avoid z fighting.
    p+=.012*normalize(cameraPosition-p);
    size=vec2(max(min(radius,d*.032),d*.0048));
    float growth=smoothstep(.033,.17,radius);
    vColour=mix(vec3(.009,.37,.76),vec3(.039,.81,.53),fract(phase));
    vAlpha=(.81+.19*cos(phase+uTime*.25))*(.28+1.26*growth);
    vAlpha*=1.22-.71*cone(p,normalize(uEye-p));
  } else if(kind<2.5) {
    p.y-=radius*(1.-uv.y);
    p.x+=.014*(1.-uv.y)*sin(.66*t);
    size=vec2(max(.0024,d*.00112),.0);
    vAlpha=(.068+.53*cone(p,normalize(uEye-p)))*(1.-smoothstep(2.,10.5,d));
    vColour=vec3(.42,.87,1.);
  } else {
    float age=mod(t,details.w);
    float level=levelAt(p);
    p.y-=4.905*age*age;
    size=vec2(min(max(radius,.00095*d),d*.006),min(radius+.079*age,.021*d));
    vColour=vec3(.56,.83,.97);
    vAlpha=step(level,p.y)*(.15+sunAt(p)*.62+.26*uTorch)*(1.-smoothstep(7.,21.,d))*smoothstep(.64,1.54,d);
  }
  vec4 eye=viewMatrix*vec4(p,1.);
  eye.xy+=size*vUv;
  gl_Position=projectionMatrix*eye;
  if(vAlpha<.0015) gl_Position=vec4(2.,2.,2.,1.);
}
