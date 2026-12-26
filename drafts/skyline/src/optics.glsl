// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Linear-light shading. Only the radiance display curve is applied at the end.
uniform sampler2D faces;
uniform vec4 feet[20];
uniform int count;
uniform int slot;
uniform float probe;
vec3 linearize(vec3 c){return c*c;}
vec3 displayColor(vec3 radiance){
  vec3 x=max(vec3(0.),radiance*.82);
  return sqrt(clamp(x*(2.51*x+.03)/(x*(2.43*x+.59)+.14),0.,1.));
}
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
// The two elevation maps are rendered from the actual adjacent geometry.
// Intersect reflection rays with their positions in metres. Close side views
// shift in the glass when the camera or the set of buildings changes.
vec3 reflectedBlocks(vec3 ray,vec3 point,float rough,vec3 environment){
  if(count<2||abs(ray.x)<.047||slot<0)return environment;
  int dir=ray.x>0.?1:-1;
  for(int j=1;j<=3;j++){
    int idx=slot+dir*j;
    if(idx<0||idx>=count)break;
    vec4 b=feet[idx];
    float dist=(b.x-point.x)/ray.x;
    if(dist<.01||dist>1550.)continue;
    vec2 loc=vec2((point.z+ray.z*dist)*float(dir)/(b.z*1.04)+.5,
       ((point.y+dist*ray.y)/b.w-.5)/1.02+.5);
    if(max(abs(loc.x-.5),abs(loc.y-.5))>.499)continue;
    vec2 cell=vec2(float(idx%10),float(idx/10)+(dir<0?2.:0.));
    vec2 uv=(clamp(loc,vec2(.006),vec2(.994))+cell)*vec2(.1,.25);
    vec2 delta=(.52+1.8*rough)/vec2(textureSize(faces,0));
    vec4 pixel=.4*texture2D(faces,uv);
    pixel+=.15*(texture2D(faces,uv+delta)+texture2D(faces,uv-delta));
    delta.y=-delta.y;
    pixel+=.15*(texture2D(faces,uv+delta)+texture2D(faces,uv-delta));
    if(pixel.a<.05)continue;
    vec3 adjacent=linearize(pixel.rgb/max(pixel.a,.025));
    float amount=.956*pixel.a*exp2(-dist*.00098)*(1.-.88*rough*rough);
    return mix(environment,adjacent,amount);
  }
  return environment;
}
vec3 panorama(vec3 p,vec3 r,float rough){
  float dotSun=sat(dot(r,sun));
  float halo=pow(dotSun,8.);
  float edge=smoothstep(-.104-.28*rough,.018+.143*rough,r.y);
  vec3 sky=air(r);
  // The face looking away from the low sun reflects the cool, clear side of the sky.
  vec3 cool=mix(vec3(.196,.417,.636),vec3(.165,.302,.481),amber);
  float high=smoothstep(.04,.72,r.y);
  sky=mix(sky,mix(cool*vec3(2.29,1.57,1.29),cool,high),
          (1.-halo)*(.57-.27*high)*(1.-night));
  vec2 uv=r.xz*(1.72/(max(.002,r.y)+.06));uv.x+=clockTime*.009;
  uv=mat2(.88,.45,-.45,.88)*uv;
  vec2 q=uv*vec2(.83,2.8)+2.7*noise(uv*.44);
  float cloud=smoothstep(.49,.84,fbm(q+vec2(.14*clockTime/15.,0.)))*smoothstep(.012,.14,r.y);
  sky=mix(sky,mix(vec3(1.),vec3(1.,.739,.526),amber),cloud*.58*(1.-night));
  vec3 sand=mix(vec3(.84,.633,.43),vec3(.864,.464,.213),amber);
  vec2 hit=p.xz+max(.1,p.y)*r.xz/max(.052,-r.y);
  float ripple=fbm(hit*vec2(.003,.007));
  float wave=sin(hit.y*.041+.65*sin(hit.x*.012)+ripple*6.);
  sand*=.704+.45*(ripple-.5)+.14*wave*(1.-rough);
  sand=mix(sand,vec3(.621,.491,.415),.13+.37*rough);
  sand=mix(sand,vec3(.137,.13,.165),night);
  vec3 env=linearize(mix(sand,sky,edge));
  env*=mix(.74,1.,smoothstep(-.062,.25,r.y));
  env+=sunColor*halo*(.136+.23*amber)*(1.-night);
  env=mix(env,linearize(mix(vec3(.62,.621,.643),vec3(.57,.446,.43),amber)),rough*rough*.74);
  return reflectedBlocks(r,p,rough,env);
}
vec3 irradiance(vec3 n,float h,float direct,float occ){
  vec3 zen=mix(vec3(.395,.512,.68),vec3(.336,.368,.498),amber);
  vec3 earth=mix(vec3(.364,.248,.153),vec3(.329,.157,.083),amber);
  float aspect=.5+.5*dot(n,normalize(vec3(.61,.13,.78)));
  float scale=.62+.29*aspect+.26*max(0.,n.y);
  vec3 ambient=mix(earth,zen,sat(.591+.565*n.y))*scale;
  ambient+=earth*.22*exp2(-max(0.,h)*.027);
  vec3 beam=mix(vec3(1.457,1.327,1.116),vec3(1.381,.708,.316),amber);
  return ambient*occ*(.31+.69*occ)+beam*direct*(.58+.42*occ);
}

