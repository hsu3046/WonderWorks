uniform highp sampler3D banks;

// Integrate through a curved cloud deck, front to back. Changing the eye
// height also changes parallax in the mirrored view seen across the lake.
vec3 sky(vec3 dir) {
  bool sunset=region==3;
  float h=max(.001,dir.z);
  float a=sat(dot(dir,sunlight));
  float b=length(sunlight-dir);
  vec3 skyColor;
  if(sunset){
    vec3 blue=mix(vec3(.876,.594,.629),vec3(.135,.355,.641),smoothstep(.025,.38,h));
    skyColor=mix(vec3(1.,.567,.301),blue,smoothstep(0.,.16,h));
    skyColor+=vec3(.308,.296,.255)*pow(a,8.);
  } else {
    skyColor=mix(vec3(.805,.876,.935),vec3(.159,.37,.653),1.-exp(-h*4.5));
    skyColor+=vec3(.27,.165,.064)*pow(a,4.);
  }
  vec2 wind=vec2(.00051,-.00014)*clock;
  vec2 slant=dir.xy/(h+.155);
  vec2 base=eye.xy*.000042+wind+slant*((sunset?.285:.241)-eye.z*.000042);
  // Fine, wind-sheared ice clouds above the lower deck.
  vec2 high=base*vec2(.59,1.98)+.38;
  high.y+=.045*fb(base*.7)+.048*high.x;
  float haze=.64*fb(high)+.25*fb(high*2.87)+.11*fb(high*7.35);
  vec3 ice=sunset?vec3(1.,.793,.689):vec3(.98,.992,1.);
  skyColor=mix(skyColor,ice,.41*smoothstep(.48,.81,haze)*smoothstep(.02,.23,h));
  vec2 p=base+(sunset?vec2(.19,.62):vec2(.05,.87));
  vec2 warp=texture(pattern,p*1.95+wind).rb-.5;
  p+=warp*.016;
  float erosion=.55*fb(p*6.35+wind)+.28*fb(p*19.4)+.17*fb(p*41.1)-.5;
  float trans=1.;
  vec3 scattered=vec3(0.);
  float path=(sunset?.64:.96)/(.31+h);
  for(int i=0;i<12;i++){
    float z=(float(i)+.5)/12.;
    vec2 uv=p+slant*(z-.36)*(sunset?.038:.064);
    vec4 cloud=textureLod(banks,vec3(uv,z),0.);
    float rho=max(0.,cloud.r*(.94+erosion*1.25)+erosion*.19-.043);
    if(rho<=0.) continue;
    float alpha=1.-exp(-rho*path);
    float light=(sunset?cloud.b:cloud.g)/max(.01,cloud.r);
    float top=cloud.a/max(.01,cloud.r);
    vec3 color;
    if(sunset){
      color=mix(vec3(.346,.309,.418),vec3(.65,.501,.55),top);
      color+=vec3(.62,.344,.158)*light+vec3(.313,.138,.042)*pow(a,12.);
    }else{
      color=vec3(.528,.637,.765)+vec3(.213,.208,.176)*top+vec3(.394,.353,.294)*light;
    }
    scattered+=trans*alpha*color;
    trans*=1.-alpha;
    if(trans<.015)break;
  }
  float amount=smoothstep(.029,.185,h)*(sunset?.87:.98);
  if(sunset) amount*=.32+.68*smoothstep(.064,.284,b);
  skyColor=mix(skyColor,skyColor*trans+scattered,amount);
  if(sunset) {
    skyColor+=vec3(.27,.173,.042)*exp(-b*13.)+vec3(.52,.488,.287)*exp(-b*41.);
    skyColor+=vec3(1.,.986,.782)*(1.-smoothstep(.008,.011,b));
  }
  return skyColor;
}
