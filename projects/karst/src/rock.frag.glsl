// SPDX-License-Identifier: GPL-3.0-only
uniform sampler2D tBase, tBump, tLayer, tLayerN;
uniform highp sampler2DShadow tLamp;
uniform vec3 uLamp;
uniform mat4 uBeam;
uniform float uCast;
in vec3 vPoint, vNormal;
in vec4 vLight;
out vec4 frag;
struct Surface { vec3 diffuse; vec3 gradient; float roughness; };
Surface stone(vec3 p, vec3 n) {
  vec3 w = pow(abs(n),vec3(4.));
  w /= max(.001,dot(w,vec3(1.)));
  vec3 q = p*.228;
  #ifdef FLOW
    q *= vec3(2.55,1.03,2.55);
  #endif
  #ifdef BED
    q = p*.5;
  #endif
  vec3 x = texture(tBump,q.zy).xyz;
  vec3 y = texture(tBump,q.xz).xyz;
  vec3 z = texture(tBump,q.xy).xyz;
  vec3 col = texture(tBase,q.zy).rgb*w.x + texture(tBase,q.xz).rgb*w.y + texture(tBase,q.xy).rgb*w.z;
  vec3 g = vec3(0.,x.yx-.5)*w.x + vec3(y.x-.5,0.,y.y-.5)*w.y + vec3(z.xy-.5,0.)*w.z;
  float rough = dot(w,vec3(x.z,y.z,z.z));
  #ifdef BED
    rough = .69;
  #else
    // Geological banding inclines across the whole passage. Runoff follows gravity.
    vec2 uv = vec2(.097*(p.x+p.z*.65), .124*p.y+.018*p.x);
    float cut = smoothstep(.14,.86,vLight.b);
    #ifdef FLOW
      uv = vec2(.31*(p.x+p.z*.75),.11*p.y+.07*vLight.b);
      cut = .36;
    #endif
    vec3 vein = texture(tLayer,uv).rgb;
    vec3 normal2 = texture(tLayerN,uv).xyz;
    col = mix(col,vein,cut);
    g += vec3(normal2.x-.5,normal2.y-.5,(normal2.x-.5)*.65)*cut;
    rough = mix(rough,normal2.b,cut);
  #endif
  // Centimetre-scale grain near the observer.
  vec2 grain = texture(tNoise,vec2(p.x+p.z*.52,p.y-p.z*.57)*.46).rg-.5;
  g += vec3(grain,grain.y)*.125;
  return Surface(col,g,rough);
}
// Soft projected beam. Keep a bias on the geometric normal and fade the
// shadow at arm's length, where the lamp can touch limestone before the eye.
float lit(vec3 point, vec3 normal) {
  if (uCast<.5) return 1.;
  float d=distance(point,uLamp);
  vec4 projected = uBeam*vec4(point+normal*(.005+.0046*d),1.);
  if(projected.w<.09 || projected.w>29.8) return 1.;
  vec3 at = projected.xyz / projected.w * .5 + .5;
  float edge=max(abs(at.x-.5),abs(at.y-.5));
  if(edge>.49)return 1.;
  at.z-=.000025+.00017/(.3+d);
  float radius=(1.6+2.2*smoothstep(1.,9.,d))/float(textureSize(tLamp,0).x);
  vec2 dir=vec2(.932,.362);
  float shadow=0.;
  for(int i=0;i<12;i++){
    vec2 disk=dir*(radius*sqrt((float(i)+.5)/12.));
    shadow+=texture(tLamp,at+vec3(disk,0.));
    dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
  }
  float fade=(1.-smoothstep(.33,.49,edge))*(1.-smoothstep(20.,29.,d))
            *smoothstep(.46,1.35,d)*smoothstep(.18,.68,uTorch);
  return mix(1.,.27+.73*shadow/12.,fade);
}
void main() {
  vec3 p = vPoint;
  vec3 gn = normalize(vNormal);
  vec3 v = normalize(uEye-p);
  Surface map = stone(p,gn);
  vec3 albedo = map.diffuse;
  vec3 n = normalize(gn+2.75*(map.gradient-gn*dot(gn,map.gradient)));
  float y = p.y-levelAt(p);
  float wet = max(1.-smoothstep(-.06,.36,y+.2*(vLight.a-.5)),smoothstep(.35,.85,vLight.a)*.65);
  float ao = mix(.065,1.,pow(vLight.r,1.9));
  float sky = vLight.g;
  float s = -p.z;
  float moss = (1.-smoothstep(28.,52.,s)) * smoothstep(.29,.75,vLight.b+.16*gn.y) * smoothstep(-.25,.37,y);
  #ifdef FLOW
    albedo *= mix(vec3(1.97,1.78,1.59),vec3(1.34,1.01,.72),vLight.b);
    wet = max(wet,.26+.38*vLight.a);
    moss *= .12;
  #else
    albedo *= vec3(.85,.88,.94);
  #endif
  #ifdef RIM
    float lip=smoothstep(.75,.92,vLight.a);
    albedo = mix(albedo*vec3(1.31,1.18,1.04),vec3(.51,.44,.33),.48);
    float age=p.y*113.+vLight.b*11.+2.6*sin(p.x*4.37+p.z*2.);
    albedo *= .96+.076*sin(age)+.026*sin(age*3.14);
    albedo=mix(albedo,vec3(.82,.77,.64),.57*lip);
    wet = .64+.22*lip;
  #endif
  #ifdef VEIL
    float edge=smoothstep(.72,1.,vLight.a);
    float trace=vLight.a*61.+p.y*1.66+vLight.b*4.1+.73*sin(p.x*3.-p.z*3.);
    float stain=smoothstep(.23,.74,sin(trace)+.41*sin(trace*2.52));
    albedo = mix(albedo,vec3(.77,.66,.5),.37+.34*vLight.a);
    albedo *= mix(vec3(1.),vec3(.91,.61,.39),stain*(.22+.63*edge));
    wet = .59-.23*edge;
  #endif
  albedo = mix(albedo, albedo*vec3(.25,.61,.15),moss*.94);
  albedo *= mix(1.,.51,wet);
  vec3 well = opening(p)-p;
  vec3 l = normalize(well);
  float top = lamp(well,12.)*(1.-smoothstep(49.,67.,s)*.59)*(1.-smoothstep(119.,154.,s));
  float sun = sunAt(p)*max(0.,dot(n,sunRay));
  vec3 light = vec3(.043,.067,.084) * (.55+.45*ao) * (1.-smoothstep(33.,153.,s)*.87);
  light += vec3(.74,.89,1.1)*top*(.19+sky*1.1)*(.15+1.6*max(0.,dot(n,l)));
  vec3 pool = vec3(2.,.24,-24.);
  if (s>65.) pool = s<96.?vec3(5.,6.,-76.):vec3(-6.,-14.,-128.);
  vec3 bounce = pool-p;
  float down = .18+.86*max(dot(n,normalize(bounce)),0.);
  light += vec3(.058,.51,.56)*lamp(bounce,13.)*down*(.32+.92*sky);
  light += vec3(.67,.40,.20)*(.15+.85*max(0.,dot(n,normalize(vec3(-.7,.45,.68)))))*
           (lamp(p-vec3(-5.,4.,-10.),7.)*.56+lamp(p-vec3(6.,8.,-72.),9.)*.57);
  light += vec3(.65,.46,.27)*lamp(p-vec3(-10.,0.,-118.),9.)*(.21+.79*sky);
  light += vec3(.043,.33,.69)*lamp(p-vec3(1.,-11.,-169.),11.)*.65;
  light += vec3(.16,.49,.68)*lamp(p-vec3(-9.,-17.,-211.),12.)*.40;
  // Colour reflected from the leaves, iron-stained gallery, pale calcite,
  // luminous silk and deep pool. Attenuate before the shared throats.
  vec3 habitat=vec3(0.);
  if(s<50.) habitat=vec3(.27,.58,.16)*lamp(p-vec3(-18.,4.,-27.),8.);
  else if(s<99.) habitat=vec3(1.42,.51,.095)*lamp(p-vec3(20.,11.,-74.),8.);
  else if(s<150.) habitat=vec3(.73,.87,1.04)*lamp(p-vec3(17.,-4.,-124.),11.);
  else if(s<190.) habitat=vec3(.035,.63,.48)*lamp(p-vec3(-12.,-12.,-170.),7.);
  else habitat=vec3(.09,.46,1.02)*lamp(p-vec3(-22.,-17.,-207.),7.);
  float gallery=smoothstep(6.,15.,p.x*(s>50. && s<150.?1.:-1.));
  gallery *= 1.-smoothstep(12.,18.,abs(s-(s<50.?27.:s<99.?74.:s<150.?124.:s<190.?170.:207.)));
  light += habitat*gallery*(.38+.62*max(0.,n.y));
  float lampPower = cone(p,v)*lit(p,gn);
  vec3 beam = normalize(uLamp-p);
  float direct = max(dot(n,beam),0.);
  vec3 torch = vec3(1.,.794,.577)*lampPower;
  vec3 diffuse = (ao*light + torch*(direct+.077)*1.82*sqrt(ao) + vec3(1.,.91,.68)*sun*5.9);
  float sharp = mix(20.,126.,sat(.48+wet*.62-map.roughness*.54));
  float gloss = (.09+.93*wet)*(1.-moss*.9);
  float shine = pow(max(0.,dot(n,normalize(v+l))),sharp);
  float rim = pow(1.-max(0.,dot(gn,v)),3.);
  vec3 spec = (vec3(.76,.91,1.)*top*shine*(.22+.92*sky)*1.7
            + torch*pow(sat(dot(n,normalize(beam+v))),sharp*1.26)*.82 + vec3(1.,.92,.72)*sun*pow(max(dot(n,normalize(v+sunRay)),0.),sharp)*3.8
            + .28*light*rim) * gloss*ao;
  vec3 poolSpec = normalize(v+normalize(bounce));
  spec += vec3(.16,.57,.54) * lamp(bounce,11.) * pow(max(0.,dot(n,poolSpec)),sharp*.67) * gloss * (.5+sky);
  vec3 col = albedo*diffuse+spec;
  #ifdef VEIL
    // Warm transmission through the thinnest, banded edges of a curtain.
    col += vec3(1.,.581,.263)*sqrt(ao)*(.06+rim*.39+edge*.51)*(lampPower+top*.35);
  #endif
  if(y<0.) col *= vec3(.58,1.14,1.18);
  frag = vec4(col,1.);
}
