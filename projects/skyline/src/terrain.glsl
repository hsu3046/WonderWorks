// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
varying vec3 pos, norm;
uniform sampler2D sand,duneNormal,lightFalloff;
uniform vec4 feet[20];
uniform int count;
uniform float street;
void main(){
  vec3 N=normalize(norm);
  vec2 p=pos.xz;
  float d=mix(length(cameraPosition-pos),abs(pos.z),ortho);
  float drift=fbm(p*.011);
  float rippleAngle=(p.y*.62+p.x*.38+drift*15.+noise(p*.11)*.94);
  float lines=sin(rippleAngle*7.5)*(1.-smoothstep(.18,.56,fwidth(rippleAngle)));
  vec2 dustUV=p*vec2(.5,-.5);
  mat2 dunes=mat2(.86,.51,-.51,.86);
  vec2 waves=dunes*dustUV*.182+vec2(.061*drift);
  float fine=texture2D(sand,waves).r;
  float grit=texture2D(sand,dustUV).r;
  float rough=texture2D(sand,p*.007+drift*.058).r;
  vec2 normalDetail=texture2D(duneNormal,dustUV).rg*2.-1.;
  normalDetail+=transpose(dunes)*(texture2D(duneNormal,waves).rg*2.-1.)*.68;
  float grains=0.;
  if(street>.5){
    // At 1.65 m the broad dune contour alone reads as ruler-straight stripes.
    // Break the crests with two wind scales. Filter by actual screen footprint
    // so distant grains and grazing angles cannot sparkle when walking.
    vec2 wind=dunes*p;
    float nearSand=1.-smoothstep(12.,58.,d);
    float windBand=noise(wind*vec2(.31,.53));
    vec2 driftUV=wind*.084+vec2(.09*windBand,.037*drift);
    float bend=texture2D(duneNormal,driftUV).r-.5;
    float phase=wind.y*17.+windBand*7.6+noise(wind*1.25)*1.95+drift*91.+bend*4.1;
    float ripple=sin(phase)+.33*sin(phase*2.+.45);
    float ridge=ripple*(1.-smoothstep(.42,2.65,fwidth(phase)))*(.24+.76*smoothstep(.15,.68,windBand));
    lines=mix(lines*.22,ridge,nearSand);
    float coarse=texture2D(sand,driftUV*.71).r;
    float specks=texture2D(sand,wind*.22).r;
    // Centre the samples on the sand scan's red-channel mean (109/255).
    grains=nearSand*((coarse-.428)*.61+(specks-.428)*.65+(grit-.428)*.32+.025*(windBand-.5)+.021*bend);
    normalDetail+=nearSand*vec2(.23,.35)*(ridge*.56+bend*.4);
  }
  N=normalize(N+vec3(normalDetail.x,0.,-normalDetail.y)*.55+vec3(.23,0.,.8)*(.047*lines+.064*(rough-.5)+.09*(fine-.5)));
  float light=dot(N,sun);
  float noonStep=smoothstep(-.235,.435,light);
  float direct=shadow(pos,normalize(norm),1.48);
  float seat=contact(pos,vec3(0.,1.,0.));
  float occ=0.;
  if(abs(p.y)<259.)for(int i=0;i<20;i++){
    if(i>=count)break;
    vec4 foot=feet[i];
    vec2 delta=abs(p-vec2(foot.x,0.));
    float proximity=length(max(vec2(0.),delta-foot.yz*.28));
    occ=max(occ,exp(-proximity/(max(foot.y,foot.z)*.19+1.5)));
  }
  vec3 shadowSand=mix(vec3(.523,.351,.28),vec3(.437,.228,.182),amber);
  vec3 sunSand=mix(vec3(.94,.749,.52),vec3(.992,.664,.36),amber);
  float lit=sat(noonStep*.86+light*.45);
  vec3 c=mix(shadowSand,sunSand,lit*(.12+.88*direct));
  c+=vec3(.062,.058,.068)*light*direct;
  float streak=.5+.5*sin(.42*rippleAngle+noise(p*.023))*(1.-smoothstep(1.9,6.,fwidth(rippleAngle)));
  c+=vec3(1.,.86,.65)*((drift-.5)*.132+(fine-.53)*.281+(rough-.49)*.19+.023*lines+streak*.02+(grit-.52)*.36);
  c*=(1.-occ*.185)*mix(.16+.84*seat,1.,.26*direct);
  if(night>.5){
    // A crescent provides only a weak directional component. In the night
    // exposure diffuse sky light, local lamps and contact shade dominate.
    // The daytime shadow must never be reused as a full-strength black mask.
    occ*=1.-smoothstep(187.,258.,abs(p.y));
    float dune=smoothstep(-.233,.725,dot(normalize(norm),sun));
    vec3 ambient=vec3(.068,.074,.116)+vec3(.127,.149,.208)*dune;
    ambient+=vec3(.034,.042,.067)*sat(.41+light*.65);
    float slope=sat(.5+.5*dot(N,normalize(vec3(-.4,.26,.92))));
    ambient+=vec3(.036,.027,.024)*slope;
    ambient+=vec3(.021,.022,.033)*(drift-.5)+.067*(fine-.52)+.088*(grit-.51)+.009*lines+.038*(rough-.49);
    float moon=smoothstep(.035,.81,occ)*direct;
    ambient+=vec3(.018,.022,.029)*moon*sat(light+.2);
    vec2 tuv=p*siteTransform.xy+siteTransform.zw;
    float spill=texture2D(lightFalloff,clamp(tuv,.0,1.)).r;
    spill*=1.-smoothstep(.47,.50,max(abs(tuv.x-.5),abs(tuv.y-.5)));
    vec3 reflected=vec3(.327,.133,.041)*pow(occ,1.25)+vec3(.497,.289,.113)*spill;
    c=ambient*(1.-.27*occ)*(.21+.79*seat)+reflected*(.17+.83*seat);
  }
  c+=grains*mix(vec3(1.,.88,.66),vec3(.29,.33,.45),night);
  // Wind-scoured streaks stay close to each dune's crest.
  float sandWind=noise(vec2(.009*p.x+clockTime*.035,.053*p.y+drift))*.6+.4*noise(p*.014);
  c+=smoothstep(.61,.97,sandWind)*vec3(.069,.067,.052)*(1.-night);
  c=mist(c,pos,.000187/max(1.,length(cameraPosition)*.000467));
  c=mix(c,horizon,smoothstep(5400.,12100.,d));
  gl_FragColor=vec4(c+dither()*.012,1.);
}
