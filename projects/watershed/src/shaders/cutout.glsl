uniform sampler2D leaves;
uniform int kind;
in vec3 world, N;
in vec4 info;
in vec2 blade;
vec3 branch;
float fringe(){
  if((kind==3||kind==6) && info.x>0.) {
    vec4 leaf=texture(leaves,blade*.5+.5,-.72);
    // Preserve the outer sprays as individual leaves become sub-pixel.
    float footprint=max(length(dFdx(blade)),length(dFdy(blade)))*128.;
    float cutoff=mix(.48,.23,smoothstep(2.,15.,footprint));
    cutoff+=.11*smoothstep(.36,.94,dot(blade,blade));
    if(leaf.a<cutoff)discard;
    branch=leaf.rgb/leaf.a;
    return 1.;
  }
  if(kind==5 && info.x>0.) {
    vec2 q=vec2(.58*world.x+.41*world.y,world.z-.17*world.x);
    vec4 needles=texture(pattern,q*vec2(.038,.021));
    float lacy=needles.b*.55+needles.r*.45;
    if(lacy+.38*(info.y-.7)<.364)discard;
    return .37+1.08*lacy;
  }
  if((kind!=2 && kind!=4 && kind!=7) || info.x<0.) return 1.;
  float t=blade.y, s=abs(blade.x);
  float a=t-s*(kind==2?.21:.065)+.013*s*s;
  float id=(kind==2 ? 17. : 38.)*a+info.w*12.+blade.x*.43;
  float v=fract(sin(floor(id)*95.19)*721.51);
  float barb=abs(fract(id)-.5);
  float px=fwidth(id);
  float margin=kind==2 ? .92-.57*pow(t,6.) : 1.-.28*pow(t,4.);
  if(s>margin*(.66+v*.45)) discard;
  if((s>.055 && barb>.49-s*.28 && px<.8) || (s>.18 && v<.075)) discard;
  float rib=1.-smoothstep(.01,.065,s);
  return .75+.36*v+.29*rib-.24*barb+.09*(1.-s);
}
