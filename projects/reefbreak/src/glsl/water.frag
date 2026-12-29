uniform sampler2D spectrum;
uniform sampler2D froth;
uniform sampler2D bubbles;
uniform vec4 washGrid;
uniform vec4 yachtWake[2];
uniform vec4 breachFoam[8];
uniform vec3 rider;
uniform float yaw;
uniform float speed;
uniform float fever;
uniform float foamLift;
uniform float tumble;
uniform float air;
uniform float wetness;
uniform vec2 rails;
uniform float bank;
varying vec3 world;
varying vec4 surfaceInfo;
varying vec4 wave;
varying vec4 wake;
float sat(float f){return clamp(f,0.,1.);}
float pow2(float x){return x*x;}
float gaussian(vec2 p){return exp(-dot(p,p));}
vec2 spinUV(vec2 p){return vec2(.8*p.x-.6*p.y,.6*p.x+.8*p.y);}
// @immersion
void main(){
  vec3 view=cameraPosition-world;
  float dist=length(view);
  view/=dist;
  float along=-world.z;
  float f=surfaceInfo.w;
  float top=wave.y;
  float wall=1.-smoothstep(.0,.80,wave.x);
  float waveHeight=wave.z;
  float depth=wave.x;
  float base=max(0.,wave.w);
  float t=clock;
  // Two directions of gravity waves, then wind ripples on their local tangent.
  vec2 film=vec2(f-.94*t,along-.25*t);
  vec3 slow=texture2D(spectrum,film*vec2(.069,.046)).rgb-.5;
  vec3 mid=texture2D(spectrum,spinUV(vec2(f-.58*t,along+.31*t))*.171+slow.xy*.038).rgb-.5;
  vec3 wind=texture2D(spectrum,vec2(f*.781-.31*t,along*.51+.095*t)+.087*mid.xy).rgb-.5;
  vec2 ripples=slow.xy*.414+mid.xy*.33+wind.xy*.164;
  float chop=slow.b+.44*mid.b+.27*wind.b;
  #ifdef LIP
    // The long surface grid can stretch dramatically as a pocket folds
    // underneath. Give entrained air a second, metre-scaled velocity field
    // across that grid so caustics do not become parallel vertical bars.
    float run=sat((.14-abs(wave.x+.42))/.13);
    float exposed=smoothstep(.16,.29,run);
    float agitation=smoothstep(.2,.73,run)*(.43+.57*sat(top));
    vec2 local=vec2(.76*world.x-.59*world.y+.32*along,
                    .64*world.y+.78*world.x-.48*along);
    vec2 drift=vec2(-.44*t,.26*t);
    vec3 swirl=texture2D(spectrum,local*.228+drift*.59).rgb-.5;
    vec3 fizz=texture2D(spectrum,spinUV(local*.61-drift)+swirl.rg*.099).rgb-.5;
    ripples=mix(ripples,.66*swirl.rg+.27*fizz.gr+ripples*.48,agitation);
    chop+=agitation*(.73*swirl.b+.38*fizz.b);
  #endif
  vec3 N=normalize(surfaceInfo.xyz+vec3(0.,.00001,0.));
  vec3 tangent=normalize(vec3(N.y,-N.x,0.));
  vec3 bitangent=cross(tangent,N);
  N=normalize(N+tangent*ripples.x*(1.12+.3*wall)+bitangent*ripples.y*(.94-.39*wall));
  if(dot(N,view)<0.)N=-N;
  float nv=sat(dot(N,view));
  vec3 refl=reflect(-view,N);
  vec3 light=environment(normalize(vec3(refl.x,abs(refl.y),refl.z)));
  float fresnel=.027+.91*pow(1.-nv,4.61);
  // Sunlit, thin water over the lip transmits green. The trough looks into deep water.
  float crest=smoothstep(.14,1.,waveHeight+.13*chop);
  float lagoon=smoothstep(.4,2.38,depth+chop*.4);
  float shelf=smoothstep(1.8,8.,depth+chop);
  float wallShade=wall*(1.-crest);
  vec3 c=mix(vec3(.007,.181,.268),vec3(.002,.489,.464),crest);
  c=mix(c,vec3(.008,.427,.537),lagoon);
  c=mix(c,vec3(.06,.775,.765),shelf);
  float lit=sat(N.y*.68+N.x*.24+.33);
  c*=.65+.41*lit;
  float mottling=chop*.28+slow.r*.23;
  c+=vec3(.006,.165,.189)*(lit+chop*.6);
  c+=vec3(.012,.185,.228)*mottling;
  float glass=sat(crest*1.12+.22*chop+top*.15);
  vec3 jade=mix(vec3(.064,.771,.682),vec3(.35,.952,.834),sat(crest+.38*chop));
  c=mix(c,jade,glass*(.43-.25*mood));
  float beam=texture2D(spectrum,vec2(f*.039,along*.192-t*.18)+slow.xy*.037).b;
  c+=vec3(.06,.245,.181)*wall*(.14+glass)*beam*beam;
  // Projected shallow reef. Two crossing caustic ridges are broken by wind.
  vec2 reef=vec2(world.x,along)*.047+slow.xy*.13;
  vec3 bed=texture2D(spectrum,reef).rgb;
  float ray=abs(texture2D(spectrum,reef*2.+wind.rg*.062-t*.023).b-.5);
  c+=shelf*(vec3(.16,.182,.065)*(bed.b-.45)+vec3(.31,.25,.12)*exp(-55.*ray)*bed.r);
  float shade=sat(-wave.w*(.99+.28*chop));
  c*=mix(vec3(1.),vec3(.51,.66,.74),shade);
  c*=1.-.16*step(2.5,region);
  c*=mix(vec3(1.),vec3(.44,.32,.49),mood);
  float rear=smoothstep(.0,.22,-refl.y);
  light=mix(light,vec3(.03,.282,.365)+glass*vec3(.10,.49,.455),rear*(.58+.42*wallShade));
  vec3 H=normalize(view+sun);
  float glint=max(dot(N,H),0.);
  float sparkle=(pow(glint,1370.)*2.35+pow(glint,167.)*.46)*(1.-.79*shade);
  float shimmer=pow(max(dot(refl,sun),.0),12.);
  c=mix(c,light,fresnel*(.89-.26*wall)+.093+.22*mood);
  c+=vec3(1.,.973,.85)*(.073*shimmer+sparkle)*(1.-wall*.62)*mix(vec3(1.),vec3(1.,.58,.305),mood);
  // Sunlight crosses a long path in the hollow and only a few
  // centimetres of water at the feathering edge.
  float hollow=smoothstep(.09,.28,-depth)*(1.-smoothstep(.32,.49,-depth))
    *smoothstep(.038,.56,base)*step(.5,region);
  float shoulder=smoothstep(.04,.27,-depth)*(1.-smoothstep(.6,.8,-depth))
    *step(.5,region)*smoothstep(.41,.95,waveHeight);
  c*=mix(vec3(1.),vec3(.51,.63,.86),hollow);
  c*=mix(vec3(1.),vec3(.65,.84,.97),shoulder);
  // A small normal band concentrates sunlight onto isolated wind ripples.
  // Keep highlights much narrower than the broad reflected sky.
  vec3 grains=texture2D(spectrum,vec2(f*.94-.65*t,along*1.37-.62*t)+.15*wind.rg).rgb-.5;
  vec3 facet=normalize(N+.61*grains.x*tangent+.74*grains.y*bitangent);
  float dazzle=pow(max(0.,dot(facet,H)),1060.);
  float bright=(.43+.83*shoulder)*(1.-.87*shade)*sat(1.+grains.b*2.8);
  c+=vec3(1.,.918,.724)*2.3*dazzle*bright*step(.5,region);
  // Convected filament texture: broken crests, edge turbulence and trailing whitewater.
  vec2 roll=vec2(f*.31-t*.393,along*.215-t*.063);
  vec2 warp=slow.xy*.074+mid.xy*.025;
  float web=texture2D(froth,roll+warp).r;
  float lace=texture2D(froth,spinUV(vec2(f*.48-t*.61,along*.31))+.055*wind.xy).r;
  float fleck=texture2D(froth,vec2(f*.072-.19*t,along*.065)+warp*.69).r;
  // Cross the material flow with wind-driven lace in world space. This
  // breaks up the mirror-like edge when looking up into a hollow section.
  vec2 shear=vec2(world.x+.67*world.y,along+.31*world.y)*.27;
  float torn=texture2D(froth,shear+vec2(-.29,.11)*t+warp).r;
  // The lace flows around the arch. Two fronts travel from opposite
  // faces to meet on the nose, so a turned-under lip keeps its rotation.
  float bend=abs(wave.x+.42);
  // A common time offset keeps phase gradients bounded on long rides.
  vec2 sweep=vec2(.245*along-.161*t,.108*f+4.9*bend+.56*t);
  vec3 eddy=texture2D(spectrum,sweep*.426+warp*.51).rgb-.5;
  float thread=texture2D(froth,spinUV(sweep*vec2(1.73,1.43))+eddy.xy*.114+warp*.46).r;
  #ifdef LIP
    // Once bubbles enter the tumbling rim, decouple their pattern
    // from the surface arc length. Otherwise a short patch of foam
    // is stretched down the entire height of a collapsing shoulder.
    vec2 churnUV=local*.33+drift+.13*swirl.gr+.08*fizz.gb;
    float patchFoam=texture2D(froth,churnUV).r;
    float lather=texture2D(froth,spinUV(churnUV*2.21)+.09*eddy.gb).r;
    web=mix(web,patchFoam,.91*agitation);
    lace=mix(lace,lather,.92*agitation);
    thread=mix(thread,max(.69*lather,patchFoam),.79*agitation);
  #endif
  float pocket=smoothstep(.18,.76,.32+eddy.b+.33*base+.18*chop+.34*(thread-.22));
  float rim=smoothstep(.05,.82,top+.26*chop+.17*(torn-.18));
  float frothBand=pow2(crest)*(.083+.38*base)*(.27+.93*pocket);
  c+=vec3(.045,.129,.092)*glass*(.27+1.9*eddy.g+thread*.57)*(.94-.55*mood);
  float streak=smoothstep(.096,.3,abs(beam-.5))*(.2+crest*.89);
  float foam=(.092*wall+.065*lagoon)*smoothstep(.44,.83,fleck)*web;
  foam+=frothBand*(.077+.56*web+.32*lace+.47*torn+.81*thread);
  foam+=rim*(.1+.74*pocket)*(.061+.79*thread+.53*lace+.48*torn);
  foam+=rim*.39*thread+pow2(streak)*(.25*lace+.14*web);
  foam+=smoothstep(.34,.83,web+.42*chop)*(.022+.084*wall);
  foam+=smoothstep(.22,.295,world.y)*shelf*(.32+.56*lace);
  float shore=wake.z+2.*chop+.5*sin(.54*along);
  float surf=1.-smoothstep(.34,3.4,abs(shore));
  float breaker=1.-smoothstep(.2,1.15,abs(shore-5.1-.92*sin(t*1.77)));
  c=mix(c,vec3(.16,.69,.68)*mix(vec3(1.),vec3(1.,.591,.405),mood),.31*(1.-smoothstep(2.,10.,shore)));
  foam+=surf*(.77+lace*.71)+breaker*(.22+.59*web);
  #ifndef LIP
    // Twin bow waves taper into a turbulent wake on the actual water.
    if(world.x < -32.)for(int i=0;i<2;i++){
      vec4 boat=yachtWake[i];
      if(boat.x==0.)continue;
      vec2 delta=vec2(world.x,along)-boat.xy;
      float halfLength=i==0?4.5:9.635;
      float aft=halfLength-dot(delta,boat.zw);
      float crossTrack=abs(dot(delta,vec2(-boat.w,boat.z)));
      float hull=gaussian(vec2((aft-halfLength)/halfLength,crossTrack*.37));
      c*=1.-.58*hull;
      float beam=i==0?1.52:2.52;
      float spread=.12+beam*smoothstep(-.6,halfLength,aft)+.19*max(0.,aft-halfLength);
      float stern=smoothstep(1.8,2.1,aft/halfLength);
      c*=1.-.25*gaussian(vec2((aft-halfLength)/halfLength,(crossTrack+.6*chop)/beam));
      float edge=abs(crossTrack-spread+.66*chop);
      float keel=stern*(1.-smoothstep(.3,beam+.6,crossTrack));
      foam+=smoothstep(0.,3.,aft)*(1.-smoothstep(2.*halfLength,4.5*halfLength,aft))*
        (.25+.68*lace+.39*web)*(.78*keel+1.-smoothstep(.21,1.14,edge));
    }
    // Let the foam outlive the airborne spray at each water crossing.
    if(abs(world.x)<55.&&abs(world.x)>3.)for(int i=0;i<8;i++){
      vec4 splash=breachFoam[i];
      if(splash.w<=0.)continue;
      vec2 offset=(vec2(world.x,along)-splash.xy)/splash.w;
      if(dot(offset,offset)>12.)continue;
      float age=splash.z;
      float r=length(offset+ripples*.5)+.16*chop;
      float ring=exp(-pow2((r-.46-1.4*age)/.17));
      float frothPatch=exp(-pow2(r/(.55+.77*age)));
      foam+=(.61*ring+1.21*frothPatch)*(.29+.82*web+.71*torn+.36*thread)
        *smoothstep(0.,.12,age)*(1.-smoothstep(.27,1.54,age));
    }
    float plunge=smoothstep(.1,1.,wake.w*(.69+.61*fleck+.44*chop+.48*thread));
    foam+=plunge*(.24+.86*web+.65*lace+.22*chop+.44*torn);
    // Delayed, world-locked whitewater from actual returning spray.
    vec2 washUV=(vec2(world.x,along)-washGrid.xy+.39*slow.xy+.13*wind.xy)*washGrid.zw;
    float impactFoam=texture2D(bubbles,clamp(washUV,0.,1.)).r*smoothstep(-.02,.03,depth);
    float boil=smoothstep(.014,.82,impactFoam*(.85+.78*fleck+.37*chop+.39*torn));
    foam+=boil*(.16+.44*lace+.67*web+.64*torn+.42*fleck);
    c+=boil*(1.-sat(foam))*vec3(.043,.185,.176)*(1.-.48*mood);
  // Wake samples the board's actual path. A jump leaves a gap.
  vec2 d=world.xz-rider.xz;
  vec2 q=vec2(cos(yaw)*d.x+sin(yaw)*d.y,-sin(yaw)*d.x+cos(yaw)*d.y);
  float back=max(0.,d.y);
  float spread=.15+.16*back;
  float dw=abs(world.x-wake.x+chop*spread*.41);
  float wash=exp(-pow2(dw/(spread+.01))*.66)*smoothstep(-.58,.95,d.y)*wake.y;
  float wing=exp(-pow2((dw-spread)/(.082+.084*back)))*wake.y*smoothstep(-.19,.8,d.y);
  foam+=sat(wash*(web*1.04+fleck*.77+.12)+wing*(.25+lace+.18*web));
  foam+=gaussian(q/vec2(.54,1.27))*foamLift*(.6+web+lace);
  // The rail that actually bites the water sheds a tight sheet of foam.
  float contact=mix(rails.x,rails.y,smoothstep(-.05,.05,q.x));
  float bevel=abs(q.x)-(.242-.068*pow2(q.y));
  float spray=exp(-pow2((bevel-.046)/(.044+.122*sat(q.y))));
  foam+=spray*contact*(.46+lace+web)*smoothstep(-.53,.12,q.y)*(1.-smoothstep(.79,1.45,q.y));
  foam+=gaussian((q-vec2(0.,.57))/vec2(.32,.57))*(.35+lace)*wetness;
  // Aerated splash expands away from the swimmer, then disperses.
  float impact=smoothstep(.11,.4,tumble)*(1.-smoothstep(.75,1.63,tumble));
  vec2 splashCenter=q-vec2(.71,-.71);
  float radius=length(splashCenter)+.117*chop;
  float ripple=exp(-pow2((radius-.25-.749*tumble)/.17));
  float churn=gaussian(splashCenter/vec2(.72,.93));
  foam+=impact*((.84*churn+.34*ripple)*(.37+web+1.48*torn+.42*lace));
  #endif
  foam*=1.-.71*hollow;
  vec3 white=mix(vec3(.59,.78,.83),vec3(1.,1.,.988),sat(.37*lit+.19*crest+.52*web+.14*chop+.22+.23*thread));
  white*=mix(vec3(1.),vec3(1.,.831,.712),mood);
  c=mix(c,white,sat(foam));
  #ifndef LIP
  // Contact and displaced reflection follow the moving rail and the athlete.
  float trail=fever*sat(.35*wash+wing*.87)*(.32+.8*thread+.64*web);
  c=mix(c,vec3(1.,.64,.18),.63*sat(trail));
  c+=vec3(.57,.27,.069)*trail;
  float shadow=gaussian((q+vec2(.038,-.045))/vec2(.23+.085*air,.785))*(.69-.31*sat(air));
  shadow+=gaussian((q+vec2(.33,-.27))/vec2(.36,.53))*.32;
  shadow*=(1.-smoothstep(.0,2.9,abs(world.y-rider.y)))*(1.-.83*impact);
  c*=1.-shadow*(.52+.33*wetness);
  float bounce=gaussian((q-vec2(.12+ripples.x*.93,.72))/vec2(.193,.64));
  c=mix(c,vec3(.86,.263,.118),bounce*sat(fresnel+.067)*.75*(1.-sat(air)));
  #endif
  vec3 mist=mix(vec3(.695,.874,.949),vec3(1.,.69,.51),mood);
  c=mix(c,mist,smoothstep(22.,340.,dist)*.64);
  #ifdef LIP
    // Both sides share a moving tear field. Its first coordinate follows
    // the crosswind, the second travels *around* the roll, including the
    // part already turning back towards the face.
    float curl=run*wake.x;
    float airMix=sat(wake.y);
    vec2 lanes=vec2(.29*(along-.97*t),run*.67-.82*t);
    vec3 stretch=texture2D(spectrum,lanes*vec2(.53,.34)+.058*swirl.rg).rgb-.5;
    lanes+=stretch.rg*.117+.045*fizz.gb;
    float membrane=texture2D(froth,lanes*vec2(1.51,.84)).r;
    float specks=texture2D(froth,spinUV(local*.86+drift*1.46)+.079*stretch.gr).r;
    float side=1.-smoothstep(.02,.47,abs(dot(normalize(surfaceInfo.xyz+vec3(0.,.00001,0.)),view)));
    float shearOff=smoothstep(.77,1.92,curl)*(.12+.19*airMix)+.09*side;
    float loss=run+shearOff+.234*airMix-.13+.32*stretch.b+.23*swirl.b+.16*fizz.g;
    float shred=exposed*smoothstep(.32,.87,loss);
    float gaps=smoothstep(.48,.84,loss+.082-.27*membrane+.17*eddy.g);
    float strands=smoothstep(.22,.84,.76*membrane+.61*specks+.37*lather+.44*swirl.g);
    // There is no opaque end cap. Perforate the narrowing sheet down to
    // free streaks and let individual droplets carry the last of its mass.
    float opacity=mix(1.,mix(.89-.52*shred,.033+.46*strands,gaps)
        *(1.-smoothstep(.64,1.,run))*(1.-.82*side*shred),exposed);
    if(opacity<.006)discard;
    float sunward=pow(max(0.,dot(sun,-view)),5.);
    float backlit=sat(.25+.76*sunward+.28*lit+.24*stretch.b);
    vec3 filmColor=mix(vec3(.015,.316,.456),vec3(.14,.768,.736),sat(.84*backlit+.48*swirl.b+.35*chop));
    float bubblesInSheet=sat(.08+.48*shred+.55*strands+.45*patchFoam+.29*fizz.b+.27*specks);
    vec3 foamLight=mix(vec3(.53,.773,.847),vec3(1.,.995,.94),sat(backlit+.38*specks));
    vec3 aerated=mix(filmColor,foamLight,bubblesInSheet);
    c=mix(c,aerated,exposed*sat(.11+.81*shred+.29*side+.24*airMix));
    c+=vec3(1.,.937,.73)*exposed*(.12+.51*sunward)*strands*strands;
    gl_FragColor=vec4(c,opacity);
  #else
    if(dot(d,d)<10.24&&abs(world.y-rider.y)<2.4)
      c=transmit(c,N,view,foam,web,ripples);
    gl_FragColor=vec4(c,1.);
  #endif
}
