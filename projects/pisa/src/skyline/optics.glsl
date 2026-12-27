// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Filtered stone joints and GGX reflection from The World’s Tallest Structures.
float pow5(float f){float t=f*f;return t*t*f;}
float waveIntegral(float x,float coverage){
  return floor(x)*coverage+min(coverage,fract(x));
}
// Box-filtered line coverage. At distance a slender mullion keeps its true area.
float grout(float p,float halfWidth){
  float dx=clamp(fwidth(p),.00035,2.);
  float a=p+halfWidth;
  float cov=(waveIntegral(a+dx*.5,2.*halfWidth)-waveIntegral(a-dx*.5,2.*halfWidth))/dx;
  return mix(sat(cov),2.*halfWidth,smoothstep(.54,1.46,dx));
}
vec3 fresnel(vec3 f0,float nv,float rough){
  return f0+(max(vec3(1.-rough),f0)-f0)*pow5(1.-nv);
}
vec3 specularSun(vec3 n,vec3 v,float rough,vec3 f0,float shadowing){
  // Broaden a sub-pixel lobe by the normal variance covered by this pixel.
  // Keep the BRDF identical in motion and at rest; no lighting mode switch.
  vec3 dx=dFdx(n),dy=dFdy(n);
  float slope=min(.033,.29*(dot(dx,dx)+dot(dy,dy)));
  float nl=sat(dot(n,sun)),nv=max(.016,dot(n,v));
  if(nl<.001||shadowing<.001)return vec3(0.);
  vec3 halfAngle=normalize(sun+v);
  float nh=sat(dot(n,halfAngle)),vh=sat(dot(v,halfAngle));
  float a=rough*rough+.001,a2=a*a+.00163+slope;
  float den=nh*nh*(a2-1.)+1.;
  float D=a2/(3.14159*den*den);
  float gv=nl*sqrt(nv*nv*(1.-a2)+a2);
  float gl=nv*sqrt(nl*nl*(1.-a2)+a2);
  float G=.5/max(.0001,gv+gl);
  vec3 F=f0+(1.-f0)*pow5(1.-vh);
  vec3 light=mix(vec3(3.96,3.64,3.19),vec3(3.91,2.11,.968),amber);
  vec3 lobe=light*F*D*G*nl*shadowing;
  float peak=max(max(lobe.r,lobe.g),lobe.b);
  return lobe/(1.+peak*.925);
}
