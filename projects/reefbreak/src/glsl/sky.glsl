// Shared radiance lookup for the camera, reflected sky and sun path.
uniform sampler2D coast;
uniform vec3 sun;
uniform float mood;
uniform float distanceS;
uniform float region;
uniform float clock;
vec3 environment(vec3 ray) {
  float a=atan(ray.x,-ray.z);
  float offset=region<.5?.541:region<1.5?.539:region>2.5?.62:.535;
  float u=offset+a*.457 + .019*sin(distanceS*.003)*(1.-mood);
  float shore=region<.5?.142:region<1.5?.115:region>2.5?.135:.132;
  float v=shore+asin(clamp(ray.y,-.999,.999))*(region>2.5?1.83:1.334);
  // Compress only the extreme side rays so a hard carve still sees the
  // same weather, cloud bank and colour of horizon as the forward view.
  float blend=smoothstep(-.43,-.11,u)*(1.-smoothstep(1.11,1.43,u));
  float bounded=u<.151?.151*(1.+tanh((u-.151)/.151)):u>.849?.849+.151*tanh((u-.849)/.151):u;
  float skyV=v>.798?.798+.201*tanh((v-.798)/.201):max(v,shore);
  vec3 c=texture2D(coast,vec2(bounded,skyV)).rgb;
  vec3 air=mix(vec3(.70,.884,.98),vec3(.012,.374,.733),smoothstep(.0,.76,ray.y));
  air=mix(air,mix(vec3(.968,.494,.317),vec3(.204,.119,.296),smoothstep(.0,.77,ray.y)),mood);
  c=mix(air,c,blend*(1.-smoothstep(.98,1.39,v)));
  // Blend below the horizon into the haze at the ocean mesh boundary.
  vec3 haze=mix(vec3(.51,.777,.898),vec3(.88,.594,.456),mood);
  c=mix(c,haze,smoothstep(0.,.005,-ray.y));
  float sd=max(dot(sun,ray),0.);
  vec3 glow=mix(vec3(1.,.952,.827),vec3(1.,.51,.19),mood);
  float glare=.135*pow(sd,9.)+.27*pow(sd,96.)+.67*pow(sd,600.)+2.75*pow(sd,4800.);
  if(region>1.5&&region<2.5){
    glare+=.22*pow(sd,38.)+.62*pow(sd,460.)+1.88*pow(sd,8200.);
    glow=vec3(1.,.889,.666);
  }
  return c+glow*glare*(1.-.83*mood);
}
