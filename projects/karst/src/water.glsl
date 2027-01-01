// SPDX-License-Identifier: GPL-3.0-only
// The original colour and depth are kept intact for refraction. Only rays
// crossing one of the two real water tables receive a second, reflected view.
uniform sampler2D tFalls, tPicture, tDepth, tMirror, tHaze;
uniform mat4 uUnproject;
uniform vec2 uSize;
uniform float uLevel, uReflection;
uniform vec4 uDrops[8];
in vec2 vUv;
out vec4 frag;
const vec3 extinction = vec3(.57,.144,.106);

vec3 worldAt(vec2 uv, float depth) {
  vec4 w = uUnproject * vec4(vec3(uv,depth)*2.-1.,1.);
  return w.xyz/w.w;
}

float spray(vec2 p) {
  vec2 d = p-vec2(8.86,-31.48);
  vec2 q=vec2(.73*d.x+.68*d.y,.68*d.x-.73*d.y)*vec2(.58,.79);
  vec2 e=p-vec2(12.,-30.05);
  float first=max(exp(-dot(q,q)),exp(-dot(e,e)*1.12));
  d=p-vec2(-6.4,-127.7);
  q=vec2(.8*d.x-.6*d.y,.6*d.x+.8*d.y)*vec2(.292,.55);
  e=p-vec2(-10.2,-126.8);
  return max(first,max(exp(-dot(q,q)),exp(-dot(e,e)*.47)));
}

// Four independently advected slopes, then expanding damped rings.
vec2 slopes(vec2 p, float range, float churn, out float crests) {
  crests=0.;
  vec2 f = p * vec2(.88,1.32);
  vec2 offset = uTime*vec2(.19,.28);
  vec2 ripple = texture(tNoise,(f*1.5-offset)/256.).rg-.5;
  ripple += (texture(tNoise,(p*3.1+offset.yx*1.83+ripple*.45)/256.).br-.5)*.68;
  ripple += (texture(tNoise,(f*8.8-offset.yx*3.1)/256.).gb-.5)*.55;
  ripple += (texture(tNoise,(p*22.+offset*7.)/256.).rg-.5)*.36;
  vec2 wave = ripple*(.023+churn*.14)/(1.+range*.016);
  // Disturbances bend in the same slow eddies, even as the camera moves.
  vec3 flow=texture(tNoise,(p*1.32+offset.yx*.57+ripple*.12)/256.).rgb-.5;
  for (int i=0;i<8;i++){
    vec4 d = uDrops[i];
    vec2 v = p-d.xy;
    float t = (uTime-d.z);
    if(t<0. || t>3.) continue;
    float radius = length(v);
    if(d.w<0.){
      // The contact timestamp seeds a persistent direction and speed.
      // Nearby currents stretch the front and break it into faint arcs.
      vec2 seed=fract(vec2(.7549,.5698)*d.z+d.xy*vec2(.49,.83))-.5;
      vec2 radial=v/max(.05,radius);
      float bend=dot(radial,flow.xy*.23+seed*.126);
      float front=radius-.067-(2.65+.55*seed.y)*t+bend*smoothstep(.0,.64,radius)+.034*ripple.r;
      float wake=front+.11+(.24+.17*seed.x)*t+.098*flow.z;
      float broken=smoothstep(-.34,.33,flow.z+.26*ripple.y+dot(seed,radial)*.56);
      float energy=-d.w*exp(-1.59*t)*smoothstep(.0,.063,t)*(.21+.79*broken);
      float band=front/(.104+.069*t);
      float echo=wake/(.12+.055*t);
      float leading=exp(-sq(band)), trailing=exp(-sq(echo))*(.23+.41*flow.x);
      crests+=energy*(leading+.48*trailing)*(.28+.18*ripple.g);
      wave+=energy*radial*.118*(band*leading+echo*trailing);
      continue;
    }
    float at = radius-t*(1.26+d.w*.34)+(.095*flow.x+.033*ripple.y)*smoothstep(0.,.55,t);
    float amount = exp(-sq(at*3.45)-max(0.,t)*1.43)*smoothstep(0.,.11,t)*d.w;
    wave += amount*(.102+.052*flow.z)*cos(30.*at)*(v/max(.04,radius));
  }
  return wave;
}

vec3 bodyLight(vec3 p) {
  float daylight = lamp(p-vec3(2.,0.,-24.),12.);
  float bay = lamp(p-vec3(-6.,-16.,-129.),15.);
  float dark = lamp(p-vec3(-7.,-16.,-210.),13.);
  vec2 beam = p.xz-vec2(2.,-26.);
  float shafts = exp(-dot(beam,beam)*.034)*(1.+sunAt(p)*.38);
  return vec3(.008,.21,.194)*daylight + vec3(.008,.102,.117)*bay + vec3(.003,.049,.077)*dark
        + vec3(.002,.012,.018) + vec3(.033,.28,.18)*shafts;
}

// Move the projected light with the ripples even when the dry rock, shadow
// map and mirror have been reused from the previous camera pose.
vec3 caustics(vec3 p, vec3 col) {
  float focus = flecks(p.xz+p.y*.45);
  float light = sunAt(p) + .34*lamp(opening(p)-p,12.) + cone(p,normalize(uEye-p));
  return col*(.92+focus*1.64) + vec3(.031,.15,.13)*focus*light;
}
vec3 lake(vec3 rd, vec3 p, vec3 hit, float t, bool diving) {
  float thickness = distance(p,hit);
  float white = spray(p.xz);
  float crests;
  vec2 wave = slopes(p.xz,t,white,crests);
  vec3 n = normalize(vec3(wave.x,1.,wave.y));
  float f = clamp(abs(dot(rd,n)),.001,1.);
  float fresnel = .022+.978*pow(1.-f,5.);
  if (diving) fresnel = mix(1.,fresnel,smoothstep(.645,.68,f));
  vec2 distort = vec2(wave.x, wave.y+wave.x*.35);
  vec2 edge = smoothstep(vec2(0.),vec2(.066),min(vUv,1.-vUv));
  vec2 uv = vUv + distort*edge*min(.42,thickness*.27);
  vec3 bent = worldAt(uv,texture(tDepth,uv).r);
  // Don't smear foreground over the bank or colour an island through its reflection.
  if((bent.y-uLevel)*(diving?-1.:1.)>0.) {uv=vUv; bent=hit;}
  vec3 transmitted = texture(tPicture,uv).rgb;
  if(diving){
    vec4 veil=texture(tFalls,uv);
    transmitted=transmitted*(1.-veil.a)+veil.rgb;
  }
  vec2 mirrorUv = vec2(vUv.x,1.-vUv.y) + distort*vec2(.82,1.42)*edge;
  vec3 reflected = texture(tMirror,clamp(mirrorUv,.001,.999)).rgb;
  vec3 groundLight = bodyLight(p+vec3(wave.x,0.,wave.y)*6.);
  if (!diving) {
    transmitted = caustics(bent,transmitted);
    vec3 trans = exp(-extinction*thickness*.89);
    float scatter = flecks(p.xz+wave*3.)*exp(-t*.054);
    transmitted = mix(groundLight*(1.+scatter*.35),transmitted,trans);
    // A small contribution from light in the intervening humid air.
    reflected += vec3(.006,.015,.019)*smoothstep(2.,28.,t);
    vec3 ref = reflect(rd,n);
    float fire = sat(dot(ref,normalize(opening(p)-p)));
    reflected += vec3(1.,.92,.68)*pow(fire,27.)*lamp(opening(p)-p,17.)*.31;
  }
  // At a grazing angle the reflected bottom is still seen through water.
  // Blend its longer light path into the water colour at the horizon.
  float eyeDepth=abs(uEye.y-uLevel);
  if(diving && eyeDepth<.58){
    float near=(1.-smoothstep(.24,.58,eyeDepth))*(1.-smoothstep(.06,.44,f));
    reflected=mix(reflected,groundLight*.84,near*(1.-exp(-thickness*.16)));
    if(uReflection<.5)transmitted=mix(transmitted,groundLight*.84,near*.9);
  }
  vec3 col = mix(transmitted, reflected, fresnel*uReflection);
  col+=crests*(vec3(.064,.116,.121)+.62*groundLight)*smoothstep(.0,.16,thickness);
  float glint = pow(sat(dot(sunRay,reflect(rd,n))),480.)*sunAt(p);
  col += vec3(1.,.89,.68)*glint*6.;
  if(white>.002){
    vec2 eddy=p.xz+wave*.72;
    float a=noise2(2.8*eddy+uTime*vec2(1.22,-2.6));
    float b=noise2(10.7*eddy+a*1.23-uTime*2.84);
    float c=noise2(37.*eddy+b*2.+uTime*4.2);
    float marbling=.39*a+.36*b+.25*c;
    float cells=noise2(eddy*18.+marbling*2.+vec2(1.76,-2.63)*uTime);
    float froth=smoothstep(.64,1.29,white*.91+marbling+.18*(cells-.5));
    vec3 foam=vec3(.44,.66,.68)*(.5+.76*marbling+.54*white);
    float bead=noise2(eddy*54.+vec2(3.,-4.)*uTime+2.2*c);
    float lace=smoothstep(.48,.69,.35*bead+.4*c+.25*cells);
    float streak=smoothstep(.25,.78,white+.32*(a-.5));
    float veil=max(froth*(.47+.53*lace),.23*sqrt(white));
    col=mix(col,foam*mix(.55,1.26,cells),veil);
    col+=vec3(.37,.49,.51)*lace*streak*(.33+.67*bead);
  }
  return col;
}

// Depth-guided smoothing keeps the skylight's silhouette around the columns.
vec3 atmosphere(float len, vec3 col) {
  float s = -uEye.z;
  float day = 1.-smoothstep(36.,70.,s);
  float gorge = smoothstep(85.,121.,s)*(1.-smoothstep(125.,157.,s));
  vec3 haze = mix(vec3(.006,.013,.022),vec3(.048,.102,.118),day+gorge*.62);
  float scatter = 1.-exp(-len*(.011+gorge*.006))*(1.-smoothstep(43.,62.,len));
  vec3 air = mix(col,haze,scatter);
  vec3 sum=vec3(0.);
  float total=.0;
  for (int y=-1;y<=1;y++) for (int x=-1;x<=1;x++){
    vec2 off = vec2(float(x),float(y));
    vec4 sampleAt = texture(tHaze,vUv+off*3.55/uSize);
    float edge = min(1.,len/64.)-sampleAt.a;
    float w = (1./(1.+dot(off,off)*.57))/(1.+sq(edge*31.));
    sum += sampleAt.rgb*w;
    total += w;
  }
  return air + sum/(.005+total);
}

vec3 tone(vec3 col) {
  // Gentle toe for the darkest limestone, shoulder for sunlit mist.
  col = max(col*.817-.0036,vec3(0.));
  col = (col*(2.51*col+.03))/(col*(2.43*col+.59)+.14);
  col = pow(clamp(col,0.,1.), vec3(.481,.477,.469));
  return col;
}
void main() {
  vec2 uv = vUv;
  // When a curved camera port breaks the surface its top is still dry
  // while the lower rays are already underwater. Test the moving contact
  // point, not just the centre of the camera. Heights here are in metres.
  float height=uEye.y-uLevel;
  float contact=height;
  float rim=0.;
  float gloss=0.;
  if(abs(height)<.19){
    vec3 ray=normalize(worldAt(vUv,.92)-uEye);
    float reach=.125/max(.53,dot(ray,uView));
    vec2 port=uEye.xz+ray.xz*reach;
    float swell=.0042*sin(dot(port,vec2(11.8,-6.7))+2.38*uTime)
               +.0027*sin(dot(port,vec2(-21.4,-9.6))+3.93*uTime)
               +.0011*sin(dot(port,vec2(27.2,43.7))-5.18*uTime);
    float blend=1.-smoothstep(.12,.19,abs(height));
    contact=height+(ray.y*reach-swell)*blend;
    rim=exp(-sq(contact/.0033));
    gloss=exp(-sq((contact-.0016)/.00092));
    // The curved lip refracts a narrow strip. Displacement goes to zero
    // before the two ends of the vertical field of view.
    uv.y+=(.029*rim*clamp(contact/.0018,-1.,1.)-swell*blend*.96)*
          smoothstep(0.,.055,min(uv.y,1.-uv.y));
  }
  float depth = texture(tDepth,uv).r;
  vec3 colour = texture(tPicture,uv).rgb;
  vec3 hit = worldAt(uv,depth);
  vec3 rd = normalize(hit-uEye);
  float len = distance(hit,uEye);
  float seed = fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  bool submerged = contact < 0.;
  float t = (uLevel-uEye.y)/(abs(rd.y)>.00001?rd.y:.00001);
  vec3 p = uEye+rd*t;
  if(t >= 0. && t<len && (submerged?rd.y>0.:rd.y<0.) && (uLevel==0.?p.z > -96.:p.z < -96.)){
    vec3 surface = lake(rd,p,hit,t,submerged);
    if(submerged && abs(height)<.32){
      // Across the port itself, dissolve the far water plane into the
      // submerged ray to avoid a second straight edge through the meniscus.
      float farSurface=smoothstep(.08,.32,abs(height));
      colour=mix(caustics(hit,colour),surface,farSurface);
      len=mix(len,t,farSurface);
    } else {
      colour=surface;
      len=t;
    }
  } else if(submerged && depth<.999999){
    colour=caustics(hit,colour);
  } else if(depth>=.999999 && rd.y<.08){
    colour=vec3(.004,.012,.017);
  }
  if(!submerged) {
    vec3 endPoint=uEye+rd*len;
    float high=endPoint.y-uLevel;
    if(high<1.15) {
      float white=spray(endPoint.xz);
      if(white>.001){
        vec2 coord=endPoint.xy+vec2(.39,.73)*endPoint.z;
        float turb=noise2(coord*2.8+uTime*vec2(.42,1.34));
        float froth=noise2(coord*16.8+turb-.86*uTime);
        float jet=white*exp(-sq(high*(.91-.38*turb)));
        float blend=smoothstep(.034,.69,jet+.28*(turb-.5)+.11*(froth-.5));
        vec3 foam=vec3(.42,.63,.67)*(.66+.42*turb+.36*froth+.42*white);
        colour=mix(colour,foam,blend*.21);
        colour+=vec3(.05,.10,.13)*jet*(.62+.73*turb);
      }
    }
    vec4 falling=texture(tFalls,uv);
    colour=colour*(1.-falling.a)+falling.rgb;
    colour=atmosphere(len,colour);
    // Warm spill in the moist air stops at the first surface.
    colour+=vec3(.018,.014,.009)*uTorch*beamProfile(dot(rd,uAim))*smoothstep(1.,19.,len);
  }
  else {
    vec3 tint = bodyLight(uEye);
    colour = mix(tint*.82,colour,exp(-extinction*len*.73));
    colour += vec3(.01,.068,.091)*uTorch*beamProfile(dot(rd,uAim))*smoothstep(.4,10.,len);
  }
  colour=colour*(1.-.49*rim)+vec3(.005,.017,.02)*gloss;
  vec2 v = uv-.5;
  colour *= 1.-dot(v,v)*.93;
  colour = tone(colour);
  colour += (seed-.5)*.006;
  frag = vec4(colour,1.);
}
