in vec2 ndc;
out vec4 color;
vec2 ripples(vec2 p,float scale) {
  vec2 q=p*scale;
  vec2 a=texture(pattern,q*vec2(.023,.051)+clock*vec2(.003,.012)).rb;
  vec2 b=texture(pattern,q.yx*vec2(.014,.008)-clock*vec2(.001,.0026)).br;
  return a*.6+b*.44-.52;
}
// Two crossing trains of short wind waves. Mipmaps reduce their slopes
// continuously with distance, keeping distant reflections stable.
vec2 wavelets(vec2 p,vec2 flow) {
  vec2 q=p+1.12*flow;
  vec2 drift=vec2(.006,.022)*clock;
  mat2 turn=mat2(.8,.6,-.6,.8);
  q+=.32*(texture(pattern,p*.047+drift*.49).rb-.5);
  float a=texture(relief,q*.037+drift).a-.5;
  float b=texture(relief,turn*q*.059-drift*.81).a-.5;
  float c=texture(relief,q.yx*.093+drift.yx*1.24).a-.5;
  return vec2(.23*a-.55*b+.63*c,a+.76*b+.16*c);
}
vec3 surf(vec2 p,vec3 view) {
  vec2 wind=ripples(p,1.);
  vec2 capillary=wavelets(p,wind);
  vec2 wet=p+wind*.77+capillary*.28;
  vec4 data=chart(wet);
  float depth=(data.r-.25)*112.;
  float headland=max(smoothstep(40.,65.,p.y),1.-smoothstep(-89.,-68.,p.y));
  depth+=headland*(15.+9.*fb(p*.013));
  float shore=min((.5-data.b)*14.,3.)*8.6;
  float rock=data.g*6.;
  float structure=fb(wet*.034)*.52+fb(wet*.117)*.31+fb(wet*.303)*.17;
  float reef=smoothstep(.413,.669,structure+.195*fb(wet*.091)-.114);
  float bottom=depth+4.1*(structure-.46);
  float coral=smoothstep(13.,22.,bottom)*(1.-smoothstep(26.,49.,bottom));
  vec3 sand=mix(vec3(.87,.816,.715),vec3(.586,.776,.747),smoothstep(-.5,13.,bottom));
  vec3 water=mix(sand,vec3(.068,.545,.513),smoothstep(10.,28.,bottom));
  water=mix(water,vec3(.021,.344,.378),smoothstep(25.,57.,bottom));
  water=mix(water,vec3(.046,.143,.265),smoothstep(46.,87.,bottom));
  water*=1.-coral*(reef*.52+.11*structure);
  vec4 fine=texture(pattern,wet*.109+vec2(.003,.007)*clock);
  vec4 veins=texture(pattern,wet*.062+wind*.027-clock*.003);
  vec4 lace=texture(pattern,p*.048+wind*.041+capillary*.014+vec2(.012,-.004)*clock);
  float glints=pow(1.-min(veins.a,lace.a),4.);
  float caustic=exp(-12.*abs(lace.a-.14))*(1.-smoothstep(1.,18.,bottom));
  water+=vec3(.093,.112,.079)*caustic;
  water+=vec3(.084,.096,.079)*(fine.r-.51+glints*.85)*(1.-smoothstep(5.,36.,bottom));
  water*=.86+.21*structure+.09*fine.g;
  float boundary=min(shore,rock+.12*shore);
  float wave=depth-1.38+3.35*(clock-24.4)+3.6*(fb(p*.016)-.5)+wind.x+.87*(fine.r-.5);
  float crest=abs(mod(wave-6.4+12.,24.)-12.);
  float breaker=1.-smoothstep(.24,3.68,crest);
  breaker*=smoothstep(0.,4.,depth)*(1.-smoothstep(17.,31.,depth));
  breaker*=1.-smoothstep(45.,64.,p.y);
  breaker*=.72+.38*fb(p*.03+wind*.04);
  breaker*=.12+.88*smoothstep(-83.,-55.,p.y);
  float wash=1.-smoothstep(.1,4.2,boundary+sin(clock*2.+p.y*.25)*.48);
  float split=1.-smoothstep(.38,4.6,rock+1.13*(fine.r-.5)+.56*sin(p.x*2.4+clock*2.));
  float backwash=sin(clock*2.13+fb(p*.023)*2.8+.14*p.y);
  float shorebreak=1.-smoothstep(.05,1.68+.83*backwash,shore);
  float foam=max(1.16*breaker,max(1.04*split,shorebreak))*(.73+.51*lace.r);
  float bubbles=fine.r*.36+veins.r*.25+fine.b*.16+veins.g*.23;
  float froth=smoothstep(.387,.69,bubbles+foam*.34-.273+.24*(lace.b-.5))*smoothstep(.02,.54,foam);
  float wisps=glints*(wash+.25*breaker)*.9;
  vec3 spume=mix(vec3(.599,.799,.818),vec3(.985,.997,1.),sat(.53+bubbles-.41+.45*(lace.r-.5)));
  water=mix(water,spume,sat(.94*froth+wisps+.21*wash+.16*split+.12*shorebreak));
  water=mix(water,vec3(.81,.953,.962),.289*breaker);
  // Two wind directions and a narrow microfacet lobe break up the solar reflection.
  vec2 halfDir=normalize(sunlight-view).xy;
  vec2 slope=wind*.59+capillary*.31+vec2(fine.g-.5,veins.b-.5)*.16;
  slope.x+=sin(p.x*1.08+p.y*.249+clock*2.)*.044;
  float lobe=exp(-29.*dot(halfDir,halfDir));
  float sparkle=texture(pattern,p*.008+wind*.004+clock*.00091).g;
  float glitter=lobe*(.16*exp(-230.*dot(slope,slope))+1.31*smoothstep(.62,.923,sparkle)*sat(.4+wind.x*2.4));
  vec2 spec=slope-halfDir;
  glitter+=.78*exp(-766.*dot(spec,spec));
  glitter*=smoothstep(2.,21.,depth)*(1.-.88*foam);
  float sheen=dot(normalize(vec3(slope,1.)),-view);
  water+=vec3(.104,.153,.175)*(pow(1.-sat(sheen),3.)+capillary.y*.66);
  float horizon=pow(1.-sat(-view.z),3.);
  water+=glitter*vec3(1.,.956,.821)*.92;
  water+=vec3(.084,.111,.142)*(wind.x+wind.y);
  water+=smoothstep(.56,.92,fine.g)*vec3(.11,.127,.142);
  water+=vec3(.105,.218,.288)*pow(1.-sat(-view.z),1.9);
  water+=vec3(.084,.143,.19)*horizon*(.88+wind.y);
  float visibility=lit(vec3(p,.04),vec3(0,0,1));
  return water*(.61+.39*visibility);
}
vec3 current(vec2 p,vec3 view){
  float t=clock;
  vec2 warp=ripples(p,.44);
  vec2 chop=wavelets(p-vec2(.55,2.39)*t,warp);
  vec2 flow=p+vec2(-.64*t,-2.85*t)+warp*1.2+.28*chop;
  vec4 snow=chart(p);
  float width=abs((snow.r-.25)*560.);
  float rocks=chart(p-vec2(.14,1.4)+warp).g;
  vec4 froth=texture(pattern,flow*vec2(.073,.036));
  float rush=fb(flow*.037)*.35+froth.r*.38+fb(flow*.32)*.27;
  vec3 c=mix(vec3(.025,.071,.123),vec3(.181,.361,.412),sat(rush*1.72-.42));
  float aeration=(1.-smoothstep(.06,.98,rocks))*.25 + .13*exp(-width*.78)+rush;
  float threads=texture(pattern,flow*vec2(.178,.068)+warp*.03).a;
  float splash=smoothstep(.66,.972,aeration+froth.g*.083+.13*(.5-threads)+.17*chop.y);
  c=mix(c,vec3(.685,.82,.856),splash*.89);
  float vis=lit(vec3(p,.12),vec3(0,0,1));
  c+=pow(1.-threads,3.)*.24*splash+(1.-froth.a)*.074+pow(froth.g,9.)*.35;
  c+=vec3(.092,.124,.136)*(chop.x+chop.y);
  c+=pow(sat(dot(normalize(vec3(warp,.47)),normalize(sunlight-view))),29.)*.34;
  return c*(.51+.55*vis);
}
vec3 lake(vec2 p,vec3 view) {
  vec2 slope=ripples(p,region==1?.051:.086);
  vec2 fine=ripples(p,.32);
  vec2 waves=wavelets(p*(region==1?.27:.42),slope);
  vec3 normal=normalize(vec3(slope*.16+fine*.11+waves*.134,1.));
  float fresnel=pow(1.-sat(dot(normal,-view)),2.);
  float small=grain(p*.006+clock*.0005)-.5;
  vec2 offset=(slope+.43*fine+.31*small+.71*waves)*vec2(.016,.037)*(.78+fresnel*1.93);
  vec3 reflected=texture(mirrorView,ndc*.5+.5+offset).rgb;
  float shore=chart(p+fine*6.).r;
  vec3 lakeFloor;
  if(region==1){
    float shelf=smoothstep(-.011,.24,shore+.084*(fb(p*.009)-.5));
    lakeFloor=mix(vec3(.008,.131,.164),vec3(.17,.553,.427),shelf*.78);
    lakeFloor*=.79+.31*fb(p*.0038);
    float gleam=smoothstep(.57,.9,reflected.g);
    float rippled=.218+.149*gleam+.52*fresnel+.116*waves.y;
    return mix(lakeFloor,reflected*vec3(.62,.735,.74),sat(rippled));
  }
  lakeFloor=mix(vec3(.045,.155,.226),vec3(.125,.284,.339),fb(p*.002));
  float reflection=sat(.431+.481*fresnel+.091*waves.y);
  vec3 col=mix(lakeFloor,reflected,reflection);
  vec3 halfRay=normalize(sunlight-view);
  float highlight=sat(dot(normal,halfRay));
  col+=vec3(.71,.364,.142)*pow(highlight,183.)+vec3(1.,.852,.576)*pow(highlight,1880.);
  return col;
}
void main(){
  vec3 direction=ray(ndc);
  if(direction.z>=-.001|| (region==1&&abs(direction.z)<eye.z/22700.)) { color=vec4(sky(direction),1.);return; }
  vec3 p=eye-direction*(eye.z/direction.z);
  vec3 water;
  if(region==2) water=surf(p.xy,direction);
  else if(region==0) water=current(p.xy,direction);
  else water=lake(p.xy,direction);
  color=vec4(air(water,p),1.);
}
