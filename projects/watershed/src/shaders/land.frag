out vec4 color;
// Blend three projections on the geometric normal. The cliff faces retain
// their bedding and fractures even on nearly vertical sections.
vec4 bedrock(vec3 p, vec3 normal) {
  vec3 w=normal*normal;
  w*=w;
  w/=max(.001,w.x+w.y+w.z);
  vec3 a=texture(relief,p.yz).rgb-.5;
  vec3 b=texture(relief,p.xz).rgb-.5;
  vec3 c=texture(relief,p.xy).rgb-.5;
  vec3 slopes=vec3(0.,a.xy)*w.x+vec3(b.x,0.,b.y)*w.y+vec3(c.xy,0.)*w.z;
  return vec4(slopes-normal*dot(normal,slopes),dot(w,vec3(a.z,b.z,c.z)));
}
vec3 rock(vec3 normal, float sun, float ao, float n, float detail, float snow){
  vec3 pos=world*(region==1&&kind==0?.105:1.);
  vec2 plane=vec2(pos.x*.9+pos.y*.55+pos.z*.19,pos.z*.58-pos.x*.26);
  float fissure=abs(fb(plane*.043+detail*.009)-.47);
  float seams=abs(fb(vec2(pos.x-pos.y*.22,pos.z*.038+pos.y*.68)*.16)-.56);
  float ledge=smoothstep(.02,.075,fissure)*.6+smoothstep(.009,.08,seams)*.4;
  float dip=pos.z+.22*pos.x-.12*pos.y;
  vec2 bedding=vec2(pos.x*.55+pos.y*.73,dip+detail*.33+n*.6);
  vec3 bands=texture(relief,bedding*vec2(.014,.066)).rgb;
  float beddingLight=.33*(bands.b-.5)+.19*(bands.g-.5);
  float textureLight=.62+.53*detail+.17*n+.28*(ledge-.6)+beddingLight;
  textureLight*=.81+.19*smoothstep(.04,.39,bands.b);
  float glint=pow(max(0.,dot(normal,normalize(sunlight+normalize(eye-world)))),8.);
  vec3 cold = region==1 ? vec3(.385,.383,.392):vec3(.415,.39,.36);
  vec3 tint = mix(cold,vec3(.609,.535,.447),sat(n*1.9-.37));
  vec3 stone=tint*textureLight*(vec3(.24,.31,.43)+sun*vec3(1.06,1.,.91))+.086*glint*sun;
  if(region==2) {
    float wet=1.-smoothstep(.18,1.44,world.z+.34*(bands.b-.5));
    stone*=.68-.34*wet;
    stone+=vec3(.093,.117,.125)*glint*wet;
    stone*=.79+.51*texture(pattern,plane*.021).g;
  }
  vec3 frost=vec3(.413,.525,.657)+sun*vec3(.66,.597,.48);
  if(region==1) frost=vec3(.31,.424,.565)+sun*vec3(.82,.77,.7);
  float drift=texture(relief,plane*.062).a;
  frost*=.926+.107*detail+.09*(drift-.5);
  return mix(stone,frost,snow)*ao;
}
uniform sampler2D canopyMap, canopyTile;
vec3 distantForest(vec3 base, float density, float sun, float ao, float variation) {
  float fade=distant(distance(eye,world));
  vec2 uv=(world.xy-survey.xy)*survey.z+.5;
  vec2 planted=texture(canopyMap,uv).rg;
  // Coordinates are stationary in world space, including the reflection pass.
  vec2 q=world.xy*.00181+.029*variation;
  vec2 crowns=texture(canopyTile,q).rg;
  float border=max(abs(uv.x-.5),abs(uv.y-.5));
  float outer=smoothstep(.39,.51,border);
  if(region==1) outer=smoothstep(.236,.317,border);
  vec2 imprint=mix(planted,crowns*density,outer);
  float cover=imprint.r;
  float light=imprint.g+.32*(crowns.g-.44*crowns.r)*cover;
  vec3 shade=region==1?vec3(.031,.067,.059):vec3(.035,.055,.04);
  vec3 tips=region==1?vec3(.215,.302,.118):vec3(.326,.296,.086);
  vec3 trees=shade*cover+tips*light*(.44+1.34*sun);
  float amount=mix(.31,.9,fade);
  return base*(1.-amount*cover)+amount*trees*ao;
}
vec3 ground(vec3 normal,float sun,float ao,float n,float fine, float vis) {
  float height=world.z;
  vec2 xy=world.xy;
  if(region==0){
    float snow=smoothstep(.42,.76,normal.z+.39*(fine-.5)-.36*info.x);
    return rock(normal,sun,ao,n,fine,snow);
  }
  if(region==2){
    float beach=1.-smoothstep(1.03,1.63,height+.39*(n-.5));
    float wet=smoothstep(.0,.74,height+.18*(fine-.5));
    vec3 sand=mix(vec3(.76,.65,.53),vec3(1.,.91,.818),wet);
    float grains=texture(relief,xy*.23).b;
    sand*=.904+.124*n+.093*fine+.115*(grains-.5);
    sand+=vec3(.109,.114,.107)*(1.-wet)*pow(sat(dot(normal,normalize(sunlight+normalize(eye-world)))),18.);
    sand*=mix(vec3(.402,.46,.523),vec3(1.04,1.01,.96),sun);
    float edge=smoothstep(.01,.29,info.x+.25*(n-.5));
    vec3 dark=mix(vec3(.037,.069,.04),rock(normal,sun,ao,n,fine,0.),edge);
    return mix(dark,sand,beach*(1.-edge));
  }
  float green=fb(xy*.0017+.006*n);
  float leaf=texture(pattern,xy*.00158).b;
  float dots=fb(xy*.021);
  float shadows=smoothstep(.28,.48,fb(xy*.000245+.53)+.08*(n-.5));
  float patches=.31+.69*shadows;
  if(region==1){
    float summit=smoothstep(685.,1240.,height+380.*(n-.42));
    float shelf=smoothstep(562.,657.,height)*(1.-smoothstep(707.,844.,height));
    float drift=.48*(fine-.5)+.24*(n-.5)+.22*(1.-ao);
    float snow=smoothstep(.397,.71,normal.z+.31*max(summit,shelf)+drift-.304);
    snow*=max(summit,shelf);
    float icecap=1.-smoothstep(187.,341.,distance(xy,vec2(1380.,181.))+68.*(n-.5));
    snow=max(snow,icecap*smoothstep(.08,.62,normal.z)*smoothstep(534.,614.,height));
    vec3 cliff=rock(normal,sun*patches,ao,n,fine,snow);
    if(kind==0) {
      vec2 mineral=vec2(world.x+world.y*.38,world.z*.88-world.y*.61);
      float strata=texture(pattern,mineral*.00176).b;
      cliff*=.815+.314*strata;
    }
    float grass=(1.-snow)*smoothstep(.45,.86,normal.z+.23*(green-.53))*(1.-smoothstep(450.,800.,height+356.*(n-.5)));
    grass*=smoothstep(-3.,9.,height+9.*(fine-.6));
    float grove=sat(info.x+leaf*.25-.11)*(1.-smoothstep(310.,490.,height));
    vec3 meadow=mix(vec3(.43,.494,.166),vec3(.654,.655,.218),green);
    vec3 trees=mix(vec3(.049,.105,.065),vec3(.256,.335,.115),dots);
    vec3 field=mix(meadow,trees,grove);
    field*=vec3(.192,.245,.299)+patches*sun*vec3(1.21,1.17,.91);
    vec3 brush=texture(relief,xy*.004+.01*green).rgb;
    float grassLight=dot(brush.rg-.5,sunlight.xy);
    field*=(.78+.27*fine+.24*(leaf-.25)+.38*grassLight+.39*(brush.b-.5))*ao;
    field=distantForest(field,grove,patches*sun,ao,green);
    vec3 valley=mix(cliff,field,grass);
    if(xy.y>356.&&xy.y<2450.){
      float y=xy.y;
      float axis=.19*y-179.+42.*sin(y*.008)+21.*sin(y*.026)+6.*sin(y*.082);
      float bank=abs(xy.x-axis+4.*(fine-.5));
      float width=6.+3.*n;
      float channel=1.-smoothstep(width-1.,width+3.,bank);
      float foam=fb(vec2(xy.x*.017,y*.007-clock*.034));
      valley=mix(valley,mix(vec3(.04,.19,.23),vec3(.86,.93,.92),foam),
        channel*(1.-smoothstep(1820.,2440.,y)));
    }
    return valley;
  }
  vec3 forest=mix(vec3(.016,.034,.026),vec3(.088,.136,.024),green*.41+n*.55);
  float canopy=smoothstep(.29,.69,fb(xy*.0095));
  forest+=vec3(.129,.112,.016)*canopy*(.23+.77*leaf);
  float back=smoothstep(.41,.83,n+.16*leaf)*(.4+.6*vis);
  forest+=vec3(.37,.316,.084)*(sun*1.33+.084+back*.205)*(.17+.83*info.x);
  forest*=ao*(.43+.81*dots+.497*leaf);
  vec3 litter=texture(relief,xy*.062).rgb;
  forest*=.69+.41*litter.b+.21*litter.r;
  forest=distantForest(forest,.36+.62*info.x,sun,ao,green);
  float scree=1.-smoothstep(.43,.75,normal.z+.21*n);
  return mix(forest,rock(normal,sun,ao,n,fine,0.),scree);
}
void main() {
  float strands=fringe();
  if(world.z<0.) discard;
  vec3 normal=normalize(N);
  vec2 uv=world.xy+vec2(.31,.61)*world.z;
  vec3 col;
  float ao=info.y;
  if(kind<=1) {
    float scale=(region==1&&kind==0)?.00126:region==3?.0023:.041;
    vec4 rough=texture(pattern,uv*scale);
    vec4 small=texture(pattern,uv*(scale*6.73));
    float n=rough.r, fine=small.r*.74+rough.b*.26;
    vec3 face=normalize(cross(dFdx(world),dFdy(world)));
    face*=sign(dot(face,normal));
    float crag=kind==1?.47:.27*(1.-smoothstep(.4,.99,normal.z));
    normal=normalize(mix(normal,face,crag));
    vec3 macroNormal=normal;
    if(kind==1 || region==1 || region==0 || region==2){
      bool massif=region==1 && kind==0;
      vec3 p=world*(massif?.0027:.053);
      p.z+=.21*p.x-.17*p.y;
      vec4 layers=bedrock(p,normal);
      vec4 chips=bedrock(p*4.69+vec3(.11,.29,.77),normal);
      float amount=kind==1?1.04:massif?.36+.77*(1.-normal.z):region==0?.32:.16+.71*info.x;
      vec3 reliefN=layers.xyz+.63*chips.xyz;
      normal=normalize(normal+amount*(reliefN+.47*(vec3(n,rough.b,fine)-.5)));
      float edge=layers.w+.69*chips.w;
      fine=sat(fine+.63*edge);
      ao*=clamp(1.+amount*edge*.49,.58,1.13);
    } else normal=normalize(normal+.46*(vec3(n,rough.b,fine)-.5));
    float vis=lit(world,macroNormal);
    float sun=vis*sat(.12+1.12*dot(normal,sunlight));
    if(kind==0) col=ground(normal,sun,ao,n,fine,vis);
    else {
      float snow=region==0?smoothstep(.07,.43,normal.z+.45*(n-.5)):0.;
      col=rock(normal,sun,ao,n,fine,snow)*(.75+.41*info.z);
    }
  } else {
    vec4 tex=texture(pattern,uv*(region==2?.093:.048));
    float n=tex.r, detail=tex.b;
    float vis=lit(world,normal);
    float facing=dot(normal,sunlight);
    float sun=vis*sat(.32+.73*facing+.36*(n-.5));
    if(info.x<0.) {
      vec2 bark=vec2(world.x*.24+world.y*.17,world.z*.027);
      float grainBark=texture(relief,bark).b;
      float ring=kind==4?sin(31.*world.z+4.*n):0.;
      col=vec3(.31,.215,.128)*(.51+.78*sun)*(.48+.39*n+.62*grainBark+.13*ring);
    } else if(kind==2) {
      vec3 blue=vec3(.033,.072,.131);
      float snow=smoothstep(.36,.74,n+.18*detail+.28*blade.y-.17);
      vec3 bough=mix(blue,vec3(.306,.405,.522),snow);
      col=(bough+sun*vec3(.71,.64,.52)*(.44+.68*snow))*strands*(.72+.34*ao);
      col*=.78+.28*info.x;
    } else {
      float leaf=tex.g*.65+tex.b*.55;
      float light=sat(.37+.95*info.z);
      if(kind==4||kind==7){
        vec3 lime=mix(vec3(.102,.243,.067),vec3(.447,.546,.142),info.z);
        lime=mix(lime,vec3(.545,.347,.127),smoothstep(1.05,1.24,info.x));
        col=lime*(.33+vis*(.45+.65*abs(facing)))*strands;
        col*=.59+.51*ao+.24*(leaf-.5)+.16*(n-.5);
      } else if(kind==5) {
        col=mix(vec3(.045,.082,.046),vec3(.345,.406,.12),sun*light);
        col*=ao*(.63+.64*leaf+.18*n)*strands;
        if(region==3) col+=vec3(.43,.314,.055)*vis*max(0.,facing)*.8;
      } else {
        float farLeaf=region==3?.81:1.;
        // Tangent-space grain avoids stretching the leaf texture on steep sprays.
        float speckle=texture(pattern,blade*.039+info.w).b;
        float spray=fb(blade*.22+info.w);
        float variation=clamp(branch.r+.68*(speckle-.5)+.51*(spray-.5)+.29*(detail-.5),.06,1.);
        vec3 branchNormal=normalize(normal+vec3((branch.gb-.5)*2.17,.09));
        float diffuse=sat(.32+.78*dot(branchNormal,sunlight));
        float canopy=fb(world.xy*(region==2?.007:.003))*.4+.65;
        float tint=info.z*.7+.3*detail;
        float local=clamp(.78*info.x+.17,.23,1.);
        float tips=vis*(.18+.94*diffuse)*(.38+1.09*variation);
        vec3 dark=vec3(.031,.074,.089)+vec3(.041,.121,.011)*tint;
        vec3 yellow=mix(vec3(.084,.207,.102),vec3(.473,.586,.131),tint);
        if(region==3) {
          yellow=mix(yellow,vec3(.896,.731,.172),.49);
          tips+=vis*.275+.11;
          dark+=vec3(.021,.038,.009);
        }
        col=(dark*(.44+1.04*variation)+yellow*(tips*tips*.46+.57*tips))*local*canopy*farLeaf;
        // Thin sunlit tips transmit warm light towards the viewer.
        vec3 view=normalize(eye-world);
        float transmission=pow(sat(-dot(view,sunlight)),4.)*(1.-diffuse);
        float sheen=pow(sat(dot(branchNormal,normalize(view+sunlight))),19.);
        col+=vis*(vec3(.204,.184,.066)*transmission*variation+
          vec3(.151,.163,.126)*sheen+vec3(.093,.112,.052)*smoothstep(.67,.96,variation));
        if(region==3) {
          vec3 distanceColor=mix(vec3(.052,.095,.049),vec3(.225,.244,.09),n*detail);
          col=mix(col,distanceColor+.45*col,smoothstep(600.,1800.,length(world-eye))*.81);
        }
      }
    }
  }
  color=vec4(air(col,world),1.);
}
