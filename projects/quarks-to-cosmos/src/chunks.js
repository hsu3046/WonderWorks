// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// GLSL shared by the scenes.
export const NOISE = `
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 h22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
vec3 lin(vec3 c){return pow(c,vec3(2.2));}
// box-filtered line of width w (0..1 of the period) at integer x; f = footprint
float line(float x,float w,float f){f=max(f,1e-5);x=fract(x+.5)-.5;float a=clamp((w*.5+f*.5-abs(x))/f,0.,1.);return mix(a,w,smoothstep(.35,1.,f));}
`;

// Studio lighting: three-tone surround, one soft key light, two strip lights for metal.
export const LIGHT = `
uniform vec3 uE0,uE1,uE2,uKd,uKc,uKl;uniform float uKs;
vec3 env(vec3 d,float r){
  float k=mix(.06,.9,r);
  vec3 c=mix(uE1,uE2,smoothstep(0.,mix(.7,1.1,r),d.y));c=mix(c,uE0,smoothstep(k*.35,-k,d.y));
  float w=mix(.02,.75,r),s=dot(d,uKd);c+=uKc*smoothstep(uKs-w,uKs+w,s)*mix(1.,.45,r);
  vec3 q=normalize(vec3(-uKd.z,.35,uKd.x));float t=abs(dot(d,q)-.55);c+=uKc*.28*smoothstep(.10+w*.5,.02,t)*smoothstep(-.1,.4,d.y);
  return c;}
vec3 irr(vec3 n){return mix(mix(uE0,uE1,.35),mix(uE1,uE2,.6),n.y*.5+.5);}
vec3 shade(vec3 N,vec3 V,vec3 alb,float metal,float rough,float ao,float sh){
  float nv=clamp(dot(N,V),.001,1.);vec3 F0=mix(vec3(.04),alb,metal);
  vec4 r=rough*vec4(-1.,-.0275,-.572,.022)+vec4(1.,.0425,1.04,-.04);float a4=min(r.x*r.x,exp2(-9.28*nv))*r.x+r.y;vec2 AB=vec2(-1.04,1.04)*a4+r.zw;
  float so=clamp(pow(nv+ao,2.)-1.+ao,0.,1.);
  vec3 c=env(reflect(-V,N),rough)*(F0*AB.x+AB.y)*mix(ao,so,.5);
  float nl=max(dot(N,uKd),0.);vec3 H=normalize(V+uKd);float a=max(rough*rough,.003),nh=max(dot(N,H),0.),d=nh*nh*(a*a-1.)+1.,D=a*a/(3.1416*d*d),vis=.25/mix(nl*nv*4.,1.,.35+a*.4);
  vec3 F=F0+(1.-F0)*pow(1.-max(dot(V,H),0.),5.);
  c+=uKl*nl*sh*min(D,60.)*vis*F;
  return c+alb*(1.-metal)*(irr(N)*ao+uKl*nl*sh*.318*3.);}
`;

// Instanced rounded box / cylinder. i0 = centre.xyz, corner radius; i1 = half size.xyz, packed heading and tilt; i2 = colour, metal; i3 = rough, kind, seed, glow
export const BOXV = `in vec3 aP,aN;in vec4 i0,i1,i2,i3;
out vec3 vP,vN,vL;flat out vec3 vH;flat out vec4 vC,vM;invariant gl_Position;uniform float uSink; // 1 = buildings still below ground
void main(){float r=min(i0.w,min(i1.x,min(i1.y,i1.z)));vec3 p=aP*(i1.xyz-r)+aN*r;vL=p;vH=i1.xyz;
float q=floor(i1.w),th=(q-512.)*.00613592,ph=(i1.w-q-.5)*3.2057067,c=cos(th),s=sin(th),e=cos(ph),h=sin(ph);mat3 R=mat3(c,0.,-s,0.,1.,0.,s,0.,c)*mat3(1.,0.,0.,0.,e,h,0.,-h,e);vP=R*p+i0.xyz;vN=R*aN;
if(uSink>0.){float g=clamp((1.-uSink)*2.3-min(length(i0.xz),18.)*.055-.2*fract(i0.x*7.31+i0.z*3.17),0.,1.);g=1.-(1.-g)*(1.-g)*(1.-g);vP.y=vP.y*g-.02*(1.-g);}vC=i2;vM=i3;gl_Position=uVP*vec4(vP,1.);}`;

// Top-down height map: one texture gives ambient occlusion and soft sun shadows.
export const HEIGHTF = `in vec3 vP;out vec4 o;void main(){o=vec4(vP.y,0.,0.,1.);}`;
export const HM = `uniform sampler2D uHM;uniform vec4 uHB;  // centre.xz, half extent, floor height
float hm(vec2 p){vec2 q=(p-uHB.xy)/uHB.z;return max(abs(q.x),abs(q.y))>.995?uHB.w:textureLod(uHM,q*.5+.5,0.).r;}
float ign(){return fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));}
float hao(vec3 p,vec3 n,float R){float s=0.;float a0=ign()*6.283;for(int i=0;i<10;i++){float k=(float(i)+.6)/10.,a=a0+float(i)*2.4;vec2 o=vec2(cos(a),sin(a))*R*k*k;vec2 q=p.xz+o+n.xz*R*.04;float d=hm(q)-p.y-R*.012;float l=length(o)+R*.03;s+=clamp(d/(abs(d)+l),0.,1.);}
  return clamp(1.-s*.155,0.,1.);}
float hsh(vec3 p,vec3 n,vec3 l,float R){float s=1.,j=ign();vec3 q=p+n*R*.012;for(int i=0;i<18;i++){float t=R*(float(i)+j)/18.;t*=t/R;vec3 r=q+l*t;float d=hm(r.xz)-r.y;s=min(s,1.-smoothstep(-.02,.06,d/(t+R*.03)));}return s;}
`;
