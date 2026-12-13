layout(location=0) in vec4 anchor;
layout(location=1) in vec4 normalAo;
layout(location=2) in vec4 offsetSize;
layout(location=3) in vec4 variation;
uniform int kind;
out vec3 world, N;
out vec4 info;
out vec2 blade;
void main(){
  vec3 v=anchor.xyz;
  N=normalAo.xyz;
  blade=normalAo.xy;
  info=vec4(anchor.w,normalAo.w,variation.zw);
  if(kind!=0) {
    float a=variation.x, width=variation.y;
    mat2 rot=mat2(cos(a),sin(a),-sin(a),cos(a));
    float h=dot(v,vec3(61.1,83.2,17.9))+variation.w*483.;
    float jitter=fract(sin(h)*841.342)-.5;
    if(kind==1){
      // Squared shoulders, a broken top plane, tilted strata.
      v *= 1.+jitter*.32;
      v.z=clamp(v.z,-.7,.59+variation.z*.32)+.23*v.x;
      v.xy+=vec2(.35,-.21)*v.z;
      v.x*=width;
      v.y*=.68+.53*variation.w;
    } else if ((kind==3||kind==6)&&anchor.w>0.) {
      float nz=normalAo.w;
      N=vec3(vec2(cos(normalAo.z),sin(normalAo.z))*sqrt(max(0.,1.-nz*nz)),nz);
      vec2 across=vec2(-sin(normalAo.z),cos(normalAo.z));
      N.xy+=.33*blade.x*across;
      N.z-=.35*blade.y;
      float extension=1.+.22*sin(5.*normalAo.z+variation.w*19.);
      v.xy*=width*(.87+.23*variation.w)*extension;
      v.z+=.047*sin(3.*normalAo.z+variation.z*22.);
      v.z+=.065*v.x;
      info.y=normalAo.w;
    } else if (kind==5) {
      v.xy*=width*(1.+.34*jitter);
      v.z+=jitter*.092;
      N.z+=jitter*.69;
    } else if(anchor.w>0.) {
      if(kind==2) {
        v.xy*=width;
        v.z+=.017*cos(13.*normalAo.z+variation.z*8.);
      }
      float aLeaf=normalAo.z+(kind==2?.33:.78)*blade.x;
      N=vec3(cos(aLeaf),sin(aLeaf),kind==2?.66:1.2-blade.y*1.4);
      if(kind==4||kind==7) v.z+=.009*blade.x*sin(normalAo.z*3.+blade.y*6.+variation.z);
    }
    v.xy=rot*v.xy;
    N.xy=rot*N.xy;
    float scale=offsetSize.w;
#ifndef SUN
    // Keep the shadow map fixed. Morph each instance towards its own base,
    // using radial distance so a camera pan cannot toggle whole tiles.
    if(region==1 || region==3) scale*=1.-distant(distance(offsetSize.xyz,eye));
#endif
    world=offsetSize.xyz+v*scale;
  } else world=v;
#ifdef SUN
  gl_Position=sunProject*vec4(world,1.);
#else
  gl_Position=project(world);
#endif
}
