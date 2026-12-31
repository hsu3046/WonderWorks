// SPDX-License-Identifier: GPL-3.0-only
in vec3 vPoint;
out vec4 frag;
#ifndef BAT
uniform sampler2D tBody;
in vec3 vNormal;
in vec2 vUv;
in float vPale;
#endif
void main(){
  vec3 p=vPoint;
  vec3 v=normalize(uEye-p);
  float flash=cone(p,v);
  float sky=lamp(opening(p)-p,17.);
  float sun=sunAt(p);
  #ifdef BAT
    vec3 n=normalize(cross(dFdx(p),dFdy(p)));
    float edge=pow(1.-sat(dot(n,v)),2.);
    vec3 c=vec3(.025,.016,.011)*(.27+flash+.53*sky+sun*.72+edge);
  #else
    vec4 base=texture(tBody,vUv);
    if(base.a<.27) discard;
    vec3 n=normalize(gl_FrontFacing?vNormal:-vNormal);
    float illumination=sky*(.68+.88*max(0.,n.y))+.56*sun;
    vec3 diffuse=mix(base.rgb,mix(base.rgb,vec3(.74,.66,.61),.49),vPale);
    vec3 ambient=vec3(.07,.18,.17)+illumination*vec3(.74,.92,1.);
    ambient+=vec3(1.,.81,.55)*flash*(.54+.78*max(dot(n,v),0.));
    float shine=pow(max(0.,dot(n,normalize(v+sunRay))),24.);
    vec3 c=diffuse*ambient;
    c+=vec3(.52,.71,.84)*(.16+illumination)*shine;
  #endif
  frag=vec4(c,1.);
}
