// SPDX-License-Identifier: GPL-3.0-only
uniform sampler2D tLeaf;
uniform vec3 uRim;
in vec2 vUv;
in vec3 vPoint,vNormal;
in float vShade;
out vec4 frag;
void main(){
  vec3 p = vPoint;
  float range = distance(uEye,p);
  vec4 base = texture(tLeaf,vUv,-.36);
  if(vUv.x<0.) base = vec4(.069,.041,.021,1.);
  if(base.a < mix(.45,.19,smoothstep(4.,30.,range))) discard;
  vec3 n = normalize(gl_FrontFacing ? vNormal : -vNormal);
  vec3 v = normalize(uEye-p);
  vec3 toSky = uRim-p, l = normalize(toSky);
  float sky = lamp(toSky,16.)*(.41+.59*abs(dot(l,n)));
  float sun = sunAt(p) * (.28+.72*abs(dot(sunRay,n)));
  float front = cone(p,v)*max(.23,dot(n,v));
  vec3 light = vec3(.16,.24,.31) + vec3(1.06,1.16,1.27)*sky*1.36
             + vec3(1.,.95,.58)*(sun*4.+front*1.67);
  float shine = pow(max(0.,dot(n,normalize(v+l))),35.);
  vec3 pigment = base.rgb*vec3(1.54,1.72,1.33);
  // Thin green laminae glow yellow at the edges when viewed against a shaft.
  vec3 leaf = light*pigment*vShade;
  leaf += shine*(sky+sun)*vec3(.22,.37,.29)*vShade;
  leaf += smoothstep(.3,.85,dot(-v,sunRay))*pigment*sun*vec3(1.32,1.42,.48);
  frag = vec4(leaf,1.);
}
