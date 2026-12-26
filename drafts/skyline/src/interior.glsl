// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// A pane is a viewing aperture into a short room in facade coordinates. The
// intersection with its sides, ceiling and far wall varies with the viewing ray.
uniform int lampCount;
uniform vec4 lamps[24];
vec3 poolOfLight(vec3 p,vec3 n) {
  if(p.y>34.)return vec3(0.);
  float glow=0.;
  for(int i=0;i<24;i++){
    if(i>=lampCount)break;
    vec4 b=lamps[i];
    vec3 delta=b.xyz-p;
    float r2=dot(delta,delta);
    float inv=inversesqrt(max(.06,r2));
    float falloff=sat(1.-r2/(b.w*b.w));
    float nl=sat(dot(delta,n)*inv);
    float cone=smoothstep(-.062,.87,delta.y*inv);
    glow+=falloff*falloff*nl*(.32+cone*.83);
  }
  return vec3(1.,.735,.452)*min(1.22,glow);
}
vec3 rooms(vec2 grid,vec2 footprint,vec2 incidence,float close,float unit,float level,float column,
           float apron,float frame,float nightMix,float floorH,float pitch){
  vec2 bay=vec2(grid.x/3.+level,grid.y);
  vec2 aperture=fract(bay);
  vec2 originUV=vec2(aperture.x,sat((aperture.y-.065)/.816));
  vec2 slope=-incidence*vec2(5.1/(pitch*3.),5.1/floorH);
  vec2 t=abs(step(vec2(0.),slope)-originUV)/max(vec2(.001),abs(slope));
  float depth=min(1.,min(t.x,t.y));
  vec2 q=originUV+depth*slope;
  float side=step(t.x,min(1.,t.y));
  float ceiling=step(t.y,min(1.,t.x))*step(0.,slope.y);
  float floorLevel=step(t.y,min(1.,t.x))*step(slope.y,0.);
  vec2 group=bay+31.;
  float distant=smoothstep(.10,.72,max(footprint.x*.333,footprint.y));
  // Blend adjacent rooms only over the projected width of one pixel.
  // A tiny turn should not toggle a whole row of bright window samples.
  vec2 roomWidth=clamp(footprint*vec2(1./3.,1.),vec2(.002),vec2(1.));
  vec2 cell=floor(group+.5);
  vec2 coverage=clamp((group-cell)/roomWidth+.5,0.,1.);
  float indoors=mix(noise(cell-1.+coverage),noise(group-.5),distant);
  float panelling=.5+.5*sin((q.x+indoors*.54)*31.);
  float panel=step(.53,panelling);
  float transom=smoothstep(.68,.91,q.y);
  float ceilingStrip=grout(3.4*q.x+.78*indoors-.745,.255)*smoothstep(.83,.956,q.y);
  float lamp=ceilingStrip*(1.-side)*(.71+.65*ceiling);
  float stripe=grout(2.*depth-.841,.066);
  lamp+=ceiling*stripe*1.42*(1.-side);
  float shadeHeight=.072+.91*noise(floor(grid)+23.);
  float blind=step(.64,unit)*smoothstep(shadeHeight-.042,shadeHeight+.041,aperture.y);
  float slats=sin(aperture.y*124.)*(1.-smoothstep(.012,.052,footprint.y));
  float reveal=smoothstep(.985,1.,abs(aperture.x-.5)*2.);
  float silhouette=step(q.y,.14+.12*indoors)*smoothstep(.47,.52,panelling);
  float wall=(.23+.35*transom+.47*lamp+.092*panel)*(1.-.5*silhouette);
  wall*=1.-side*.411-floorLevel*.594;
  wall=mix(wall,.37+.078*slats,blind);
  wall*=1.-.64*reveal;
  // Across the skyline a window may be smaller than a pixel. Fold its area
  // into a floor strip instead of losing every other floor while orbiting.
  float power=smoothstep(.32,.68,indoors+.24*level+.13*column);
  float strength=mix(.33+.17*unit,wall,close)*(.763+.43*column);
  vec3 lampColour=mix(vec3(1.,.669,.353),vec3(.761,.879,1.),smoothstep(.32,.44,unit+level*.73));
  float rolloff=1.-smoothstep(.38,1.31,max(footprint.x*.333,footprint.y));
  lampColour=mix(lampColour,vec3(1.,.812,.571),distant*.47);
  // Replace high-contrast unresolved blinds with a much broader office band.
  float offices=noise(vec2(bay.x*.353,bay.y*.476)+vec2(7.,38.));
  float strips=1.-.98*apron-.016*frame;
  strength=mix(.086+.127*offices+.096*level,strength*power,rolloff);
  strength=mix(strength,.54*strength+.132*offices+.035,distant);
  return lampColour*strength*strips*(1.-.97*frame)*nightMix;
}
