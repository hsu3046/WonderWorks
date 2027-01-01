// SPDX-License-Identifier: GPL-3.0-only
uniform sampler2D art, albedo, relief, surface, noiseMap, profile;
uniform sampler2D mirror, cracks, lichen;
uniform bool inMotion;
uniform vec2 viewport;
uniform vec4 footUV;
uniform vec4 exitGate, exitLight, lantern;
uniform vec3 lanternOrigin;
uniform sampler2D footing, floorLamps;
uniform float gems, clock, inverseRows, brightness;
varying vec3 vPoint, vNormal;
varying vec2 vUv;
varying vec4 vPigment, vLights[4];

const float PI = 3.141592654;
const float range = 7.4;
const vec3 fire = vec3(1., .382, .085);
const vec3 sky = vec3(.36, .722, 1.);
// world.ts clears the picture to this colour too.
const vec3 haze = vec3(.012, .023, .033);

mat3 tangentSpace(vec3 N, vec3 p, vec2 uv) {
  vec3 a = dFdx(p), b = dFdy(p);
  vec2 x = dFdx(uv), y = dFdy(uv);
  vec3 u = cross(b,N), v = cross(N,a);
  vec3 T = u*x.x + v*y.x;
  vec3 B = u*x.y + v*y.y;
  float s = inversesqrt(max(1.e-20,max(dot(T,T),dot(B,B))));
  return mat3(T*s,B*s,N);
}

// Two height probes keep a chipped edge in relief as the observer walks by.
vec2 parallax(vec2 uv, vec3 eye, float depth) {
  vec2 stepUV = depth * eye.xy / max(.29,eye.z);
  float a = texture2D(surface,uv).b - .71;
  float b = texture2D(surface,uv + stepUV * a).b - .71;
  return uv + stepUV * (.34*a+.66*b);
}

float visibility(float row, vec3 d, float h) {
  float a = atan(-d.z,-d.x) / (2.*PI);
  vec4 data = texture2D(profile,vec2(a,(row+.5)*inverseRows));
  float dist = length(d.xz);
  float wall = data.r*range;
  float block = data.g*range;
  float height = h - d.y * block / max(.01,dist);
  float penumbra = .024 + dist*.035;
  float high = 1. - smoothstep(wall+.045,wall+.045+penumbra,dist);
  float low = smoothstep(block+.01,block+penumbra+.12,dist)
    * smoothstep(-.18,.18,data.b*2.55 - height);
  return high * (1. - .87*low*data.a);
}

float specular(vec3 N, vec3 L, vec3 V, float roughness) {
  vec3 H = normalize(L+V);
  float nh = max(.0,dot(N,H));
  float a = roughness*roughness;
  float denominator = nh*nh*(a-1.)+1.;
  return a / max(.0001,denominator*denominator);
}

vec3 tone(vec3 x) {
  // ACES fitted curve, before the single output colour transform.
  return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);
}

void main() {
  vec3 delta = cameraPosition - vPoint;
  float dist = length(delta);
  vec3 V = delta / max(.0001,dist);
  vec3 geomN = normalize(vNormal);
  mat3 TBN = tangentSpace(geomN,vPoint,vUv);
  vec2 uv = vUv;
  #ifdef WALL
    uv = parallax(uv,V*TBN,.013);
  #endif
  #ifdef FLOOR
    uv = parallax(uv,V*TBN,.005);
  #endif
  vec3 n = texture2D(relief,uv).xyz*2. - 1.;
  vec3 arm = texture2D(surface,uv).rgb;
  vec3 base = texture2D(albedo,uv).rgb;
  vec3 speck = texture2D(noiseMap, (vPoint.xz + vec2(.69,.51) * vPoint.y)*.123).rgb;
  float y = vPoint.y;
  float damp = 1. - smoothstep(0.,.81,y+speck.y*.47-.25);
  float ao = pow(max(.031,arm.r),1.75);
  float cavity = smoothstep(.09,.72,arm.b);
  float grit = .55 + .75*speck.y;
  float roughness = .58;
  float metal = 0., wet = .0;
  float strength = .85;
  vec2 ripple = vec2(0.);
  float fx = vPigment.a;
  // Gold is a metal that never tarnishes. Wood is a dull body with a grain.
  bool gold = fx>9.5 && fx<10.5, wood = fx>10.5, kept = fx>11.5;
  if(gold) fx = 1.;
  if(wood) fx = 3.;

  if(fx>6.5) {
    vec3 q = texture2D(noiseMap,uv*3.).rgb;
    float stratum = texture2D(noiseMap,vPoint.xy*1.75+vPoint.z).g;
    float fresnel = pow(1.-abs(dot(geomN,V)),2.);
    float vein = 1. - smoothstep(.012,.21,abs(stratum-.51));
    float light = .23+q.g*.38 + max(.0,dot(geomN,V))*.54 + vein*.4;
    vec3 mineral = fx < 7.5 ? vec3(.029,.72,.644) : vec3(1.,.463,.074);
    vec3 energy = mineral*(.92+.09*sin(clock*1.34+vPoint.z))*light;
    energy += vec3(.33,.49,.44)*smoothstep(.46,.82,stratum)*light;
    energy += vec3(.34)*fresnel + .33*pow(max(.0,dot(geomN,normalize(V+vec3(-.4,.7,.3)))),32.);
    energy *= (.24+.92*vPigment.r)*mix(.71,1.,smoothstep(.18,.61,arm.b));
    energy = mix(energy,haze,smoothstep(7.,23.,dist));
    gl_FragColor = vec4(energy,1.);
    return;
  }
  #ifdef WALL
    vec2 along = vec2(vPoint.x + vPoint.z,y);
    vec3 drips = texture2D(noiseMap,along * vec2(.235,.035)).rgb;
    float stream = smoothstep(.48,.88,drips.g*.55+drips.b*.32+speck.g*.23);
    float grime = smoothstep(.26,.71,speck.r*.64 + .46*drips.g);
    wet = max(damp*.6,stream);
    base *= vec3(.496,.65,.735)*mix(1.07,.4,grime) * mix(.54,1.,cavity);
    float biofilm = smoothstep(.64,1.03,stream*.58 + damp*.56 + .5*speck.b + .25*(1.-cavity));
    base *= mix(vec3(1.),vec3(.245,.38,.12),biofilm);
    roughness = mix(.28 + .31*arm.g,.23,wet);
    ao *= (.28+.72*smoothstep(-.06,.61,y)) * (.42 + .58*smoothstep(.0,.86,4.65-y));
    strength = 1.23;
  #elif defined(FLOOR)
    float film = .46*speck.r + .29*speck.g + .17*speck.b + .08*(1.-arm.g);
    wet = smoothstep(.297,.543,film + .31 * (.55-arm.b));
    if (vLights[1].w>1.) {
      vec2 d = vPoint.xz - vLights[1].xy;
      float r = length(d);
      wet = max(wet,1.-smoothstep(.32,.79,r+speck.r*.24-arm.b*.149));
      float t = mod(clock+vLights[1].z,vLights[1].w)-.96;
      if(clock>.0 && t>.0 && t<1.46 && r<.85){
        float phase = r - .584*t;
        float wave = sin(phase*83.)*exp(-114.*phase*phase);
        wave *= smoothstep(.0,.065,t)*(1.-smoothstep(.14,1.37,t));
        ripple = .089*wave*wet*d/max(.023,r);
      }
    }
    base *= vec3(.86,.903,.9)*grit*mix(1.,.61,wet)*(.66+.34*cavity);
    roughness = mix(.19+.32*arm.g,.094 + .084*speck.b,wet);
    strength = mix(.95,.182,wet);
    ao = mix(ao,1.,wet*.6);
  #else
    metal = float(fx>.5 && fx<1.5);
    strength = mix(.64,.19,metal);
    vec3 patina = mix(vec3(.93,.54,.21),vec3(.09,.31,.29),smoothstep(.35,.78,speck.b+.28*(1.-arm.b)));
    base = mix(base*vec3(.83,.96,1.06)*grit, mix(vec3(.76),patina,.38)*(.5+base), metal);
    roughness = mix(.35+.2*arm.g,.12+.22*arm.g,metal);
    ao *= .48+.52*smoothstep(-.05,.52,y);
    if (fx>5.5) {
      float vein = 1. - smoothstep(.005,.031,abs(vUv.x-.5));
      base = (vec3(.77) + vec3(.69)*base) * (.7+vein*.6+.23*arm.b);
      roughness = .36;
      strength = .122;
    } else if (fx>3.5) {
      vec3 dye = texture2D(art,vUv).rgb;
      vec3 grain = texture2D(noiseMap,vUv * vec2(4.,3.)).rgb;
      float worn = smoothstep(.58,.84,grain.b*.47+speck.g*.43+arm.b*.32);
      if (fx>4.5) {
        base = mix(dye,vec3(.15,.057,.019),.64*worn)*(.38+.68*grain.r+.27*arm.b);
        roughness = .85;
        strength = .197;
        ao *= .61+.39*grain.g;
      } else {
        base = mix(dye,vec3(.36,.151,.048),worn*.7)*(.6+.68*grain.r);
        roughness = .32+.23*grain.z;
        strength = .203;
      }
    } else if (fx>2.5) {
      base = vec3(.51 + .72*base.r)*(.85+.24*speck.b);
      strength = .17;
      roughness = .285;
      if(wood) {
        vec3 fibre = texture2D(noiseMap,vUv*vec2(.55,8.5)).rgb;
        float ring = .5+.5*sin(vUv.y*210.+fibre.g*19.+vUv.x*3.);
        // Weathered to silver where the air reaches it, black in the splits.
        vec3 fresh = mix(vec3(.19,.098,.045),vec3(.39,.235,.125),fibre.r*.8+ring*.2);
        vec3 worn = mix(vec3(.15,.13,.108),vec3(.4,.365,.315),fibre.r*.75+ring*.25);
        float age = smoothstep(.3,.66,speck.g*.6+fibre.b*.45+.1*geomN.y);
        base = mix(fresh,worn,kept?.15+.3*age:.3+.65*age)*(.5+.55*fibre.b);
        if(kept) base *= .5;
        float split = smoothstep(.57,.72,texture2D(noiseMap,vUv*vec2(.31,13.)+.37).r);
        base *= 1.-.72*split;
        // Damp rises from the floor and leaves a tide line, then moss.
        float soak = 1.-smoothstep(.03,.34,y+speck.r*.3-.13);
        base *= mix(vec3(1.),vec3(.4,.38,.34),soak);
        roughness = .8;
        strength = .5;
      }
    }
  #endif
  base *= vPigment.rgb;
  // Deposits follow the vertical runoff. Capillary moisture feeds moss in
  // recessed joints and beneath cornices, while the walkway stays worn.
  vec2 stone = vec2(vPoint.x+.713*vPoint.z, vPoint.y-.692*vPoint.z+.31*vPoint.x);
  vec3 crust = texture2D(lichen,stone*.862).rgb;
  vec4 mottling = texture2D(noiseMap,stone*.278).rgba;
  vec2 streakUV = vec2(vPoint.x+vPoint.z,y*.12);
  float runs = texture2D(noiseMap,streakUV*.44+speck.xy*.019).g;
  float exposure = speck.r*.41+speck.g*.24+.19*mottling.b + .23*crust.g + .073*mottling.a;
  float moss = exposure + .248*damp + .146*smoothstep(2.7,4.2,y) + .132*(1.-cavity);
  vec2 fracture = texture2D(cracks,stone*.219 + .016*(mottling.gb-.5)).rg;
  #ifdef FLOOR
    vec2 contact = texture2D(footing,(vPoint.xz + footUV.xy)*footUV.zw).rg;
    float verge = smoothstep(.014,.728,contact.x);
    ao *= 1.-contact.y*.62;
    moss = exposure + .346*verge + .21*(1.-cavity) - .06;
    fracture *= .46;
    base *= 1. - verge*.21;
  #else
    moss += .292*(runs-.43)+.1*geomN.y;
  #endif
  if (fx<.5) {
    float cover = smoothstep(.616,.771,moss);
    float spot = smoothstep(.136,.31,crust.g)*smoothstep(.0,.047,crust.g-crust.b);
    vec3 growth = (.008+crust.g*.57)*vec3(.441,1.,.146);
    growth += spot*vec3(.097,.115,.053);
    base *= .56+.49*mottling.r+.22*runs;
    base = mix(base,growth,cover*.93);
    base = mix(base,crust*vec3(.66,.77,.46),spot*.42);
    base *= 1.-.938*fracture.r;
    base += vec3(.14,.12,.079)*fracture.g*(1.-cover);
    roughness = mix(roughness,.92,cover);
    wet *= 1.-cover;
    strength += .33*cover;
    ao *= 1.-.56*fracture.r;
  } else if (gold) {
    base = vec3(1.3,.8,.235)*(.78+.3*speck.r);
    roughness = .2+.16*arm.g;
    metal = .8;
    strength = .12;
    ao = .55+.45*ao;
  } else if (fx<1.5) {
    float oxide = smoothstep(.419,.826,exposure*.66+crust.r*.48+.27*(1.-arm.b)+.135*mottling.a);
    base = mix(base*.88,vec3(.055,.172,.144)*(.64+crust.g),oxide*.94);
    metal *= 1.-.83*oxide;
    roughness += oxide*.293;
    strength += .36*oxide;
  } else if (fx>2.5 && fx<5.5) {
    #ifdef VEIL
    if(fx>4.5) {
      float age = .82-uv.y*.84+mottling.b*.62+crust.r*.38;
      if(age>1.258 || (age>.87 && fracture.x>.65)) discard;
    }
    #endif
    base = mix(base,vec3(.118,.093,.06),.213+.47*crust.r);
    if(wood) fracture *= .55;
    base *= (1.-.71*fracture.r)*(.52+.65*speck.r);
    if(wood && !kept) {
      float cover = smoothstep(.69,.83,moss+.04*geomN.y+.1*(1.-smoothstep(0.,.22,y))+.12*(crust.r-.3));
      base = mix(base,(.012+crust.g*.5)*vec3(.44,.9,.16),cover*.72);
    }
  }
  vec3 local = TBN * vec3(n.xy * strength,max(.37,n.z));
  #ifdef FLOOR
    local.xz+=ripple;
  #endif
  vec3 N = dot(local,local)>.001 ? normalize(local) : geomN;
  float edge = 1. - max(.0,dot(V,N));
  float fresnel = edge*edge*edge*edge;
  vec3 ambient = vec3(.026,.044,.064) * (.77+.23*N.y) * (.7+.49*speck.x);
  vec3 irradiance = ambient;
  vec3 reflection = vec3(.017,.035,.056) * max(.0,reflect(-V,N).y*.46+.54) * (.115+fresnel) * (.18+wet+metal);
  vec3 glow = vec3(0.);
  #ifdef FLOOR
  for(int i=0;i<int(vLights[0].y+.5);i++){
    vec4 info = texelFetch(floorLamps,ivec2(i,int(vLights[0].x+.5)),0);
  #else
  for (int i=0;i<4;i++) {
    vec4 info = vLights[i];
  #endif
    vec3 d = info.xyz - vPoint;
    float d2 = dot(d,d);
    if (info.w == 0. || d2 > range*range) continue;
    float cold = float(info.w < .0);
    float row = floor(abs(info.w));
    float stoneLight = step(.5,fract(abs(info.w)));
    float power = (fract(abs(info.w))-.5*stoneLight)*64.;
    float shadow = visibility(row,d,info.y);
    #ifdef FLOOR
      if(shadow<.001) continue;
    #endif
    float t = clock + row*17.14;
    float flicker = .976+.047*sin(t*6.5)+.029*sin(t*13.47)+.02*sin(t*22.4);
    float falloff = .74 * (1. - smoothstep(.045,.85,d2/(range*range)));
    vec3 gemstone = mix(vec3(1.,.456,.107),vec3(.102,.91,.858),cold);
    float pulse = .969+.048*sin(clock*1.31+info.z);
    vec3 color = mix(mix(fire*mix(flicker,1.,gems),sky,cold),gemstone*pulse,stoneLight) * power * falloff / (d2+.395);
    vec3 L = d * inversesqrt(max(.001,d2));
    float nl = max(.0,dot(N,L));
    float lambert = nl * smoothstep(-.18,.15,dot(geomN,L));
    #ifdef FLOOR
      irradiance += shadow * (lambert+.052) * color;
    #else
      irradiance += (shadow*(lambert+.037) + .021) * color;
    #endif
    vec3 spec = mix(vec3(.024+wet*.021+.07*fresnel),base*.48,metal);
    float response = specular(N,L,V,roughness);
    reflection += color * shadow * response * spec * min(1.,nl*2.2);
    #ifdef FLOOR
      // A finite flame gives an elongated glint across the water film.
      vec3 R = reflect(-V,N);
      float glint = max(dot(R,L),0.);
      reflection += color * shadow * (.1 + wet*.9) *
        (pow(glint,88.)*.57 + pow(glint,570.)*2.12);
    #endif
    vec3 alongRay = -V;
    vec3 toLight = info.xyz-cameraPosition;
    float projection = clamp(dot(alongRay,toLight),0.,dist);
    float sep = length(toLight - alongRay*projection);
    glow += mix(mix(vec3(.035,.009,.002),vec3(.009,.037,.055),cold),gemstone*.035,stoneLight) *
      (1.-smoothstep(.68,2.78,sep))*shadow*falloff;
  }
  // Broad amber spill with a brighter heart. Use the real eye as the
  // source even when rendering the mirrored view beneath the paving.
  if(lantern.w>.0) {
    vec3 toLamp=lanternOrigin-vPoint;
    float reach=length(toLamp);
    vec3 L=toLamp/max(.001,reach);
    float alignment=max(0.,dot(-L,lantern.xyz));
    float cone=.52*smoothstep(.806,1.,alignment)+.48*smoothstep(.953,1.,alignment);
    // Let the amber reach the next arch without bleaching nearby masonry.
    float strength=2.05*cone*(1.-smoothstep(7.,12.,reach))/(1.+.083*reach*reach);
    vec3 amber=vec3(1.,.63,.259)*strength*(.978+.022*sin(2.3*clock));
    float facing=max(0.,dot(N,L));
    irradiance+=amber*(.48+1.92*facing);
    reflection+=amber*(.012+wet*.024+metal*.081)*min(3.,specular(N,L,V,roughness))*facing;
    glow+=amber*.026;
  }
  // A restrained pool of reflected light moves with the visitor. Shadows
  // remain legible at a dead end even if the nearest sconce is round a corner.
  irradiance += vec3(.178,.142,.107)*(.23+.77*max(.0,dot(N,V))) / (1.18+.32*dist*dist);
  #ifdef FLOOR
    vec2 screen = gl_FragCoord.xy/viewport;
    vec2 bend = (n.xy*vec2(.035,.091) + (speck.gb-.5)*.015)*(.86-wet*.45)+ripple*vec2(.25,-.47);
    vec2 where = vec2(screen.x,1.-screen.y) + bend;
    vec3 reflected = inMotion ? sky*.124 : texture2D(mirror,where).rgb;
    float filmMask = smoothstep(.39,.98,wet);
    reflection += reflected * (.013 + filmMask * (.115 + .82*fresnel));
    reflection += max(.0,wet-.55) * sky * .027;
  #endif
  if(fx>5.5) irradiance+=vec3(.086,.137,.058);
  #ifdef ROCK
    vec2 gate=exitGate.zw, perpendicular=vec2(-gate.y,gate.x);
    vec2 across=vPoint.xz-exitGate.xy;
    float stairs=dot(across,gate);
    if(stairs>.0 && abs(dot(across,perpendicular))<1.925) {
      float light=smoothstep(1.8,6.2,stairs)*(.16+.18*exitLight.x+.66*exitLight.y);
      vec2 axis=gate+perpendicular*.12;
      vec3 sun=normalize(vec3(axis.x,.124,axis.y));
      float nDotL=max(.0,dot(sun,N));
      vec3 bounce=vec3(.54,.54,.6)*(.41+.59*max(.0,N.y));
      float stripe=abs(dot(across,perpendicular)+.12*(5.6-stairs));
      float projection=1.-smoothstep(1.09,1.25,stripe);
      float access=mix(projection,1.,smoothstep(5.4,5.9,stairs));
      irradiance+=light*(bounce+vec3(2.84,1.85,.73)*(.146+nDotL*access));
      if(fx>5.5) irradiance*=vec3(.68,.69,.74);
      reflection+=light*access*vec3(.053,.029,.012)*specular(N,sun,V,roughness);
    }
  #endif
  vec3 lit = (base * irradiance * (1. - .55*metal) + reflection) * ao;
  if (fx > 1.5 && fx < 2.5) lit = vPigment.rgb * 3.3;
  // Polished faces pick up light from all around, even in a dim corner.
  if (gold) lit += vec3(1.,.6,.15)*(.055+.2*pow(max(0.,.5+.5*reflect(-V,N).y),3.)+.1*fresnel);
  float fog = 1. - exp(-dist*dist*.0036);
  vec3 result = mix(lit,haze,fog) + glow;
  result = mix(result,haze,smoothstep(9.,23.5,dist));
  gl_FragColor = vec4(tone(result*brightness),1.);
  #include <colorspace_fragment>
}
