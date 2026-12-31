// SPDX-License-Identifier: GPL-3.0-only
in vec2 vParam, vBand;
in vec3 vPoint;
out vec4 frag;
uniform sampler2D tOpaque;
uniform float uSeparate;
void main() {
  if(uSeparate>.5 && gl_FragCoord.z>texelFetch(tOpaque,ivec2(gl_FragCoord.xy),0).x) discard;
  float t = max(0.,vParam.y);
  vec2 a = texture(tNoise,vBand*vec2(3.,6.)/256.).xy;
  vec2 b = texture(tNoise,(vBand*vec2(14.,13.)+.79*a)/256.).xz;
  vec2 c = texture(tNoise,(vBand*vec2(51.,41.)+a+b)/256.).zy;
  float lobe = texture(tNoise,vec2(vBand.x*3.1+.2*a.x,.29*uTime)/256.).b;
  // Flow time produces stretched fibres. Shorter, offset pockets of air
  // cut across the fibres as the stream accelerates and starts to separate.
  float split=smoothstep(.05,.91,t);
  vec2 flow=vBand+vec2((a.y-.5)*.067+(b.x-.5)*.019,(b.y-.5)*.011);
  vec3 clumps=texture(tNoise,(flow*vec2(6.8,17.)+a*.84)/256.).rgb;
  vec3 fleck=texture(tNoise,(flow*vec2(38.,84.)+clumps.rg*2.1)/256.).rgb;
  float bubbles=texture(tNoise,(flow*vec2(83.,137.)+fleck.xy)/256.).r;
  float rim=min(vParam.x,1.-vParam.x);
  float edge=smoothstep(.012,.16,rim+.16*(a.y-.5)+.088*(b.x-.5)+.14*split*(clumps.x-.5));
  float comb=.22*a.x+.18*b.y+.21*c.y+.19*lobe+.12*clumps.y+.08*fleck.x;
  float holes=.51*clumps.r+.27*fleck.y+.22*bubbles;
  float mist=smoothstep(.67,1.,t);
  float brine=smoothstep(.32,.705,comb+.154*(holes-.5));
  float mask=smoothstep(.25,.73,comb+.13*edge-.055*t);
  float alpha=edge*mask;
  #ifdef VEIL
    float packet=smoothstep(.25+.135*split,.7,holes+.13*(b.y-.5));
    alpha*=mix(.49,.08+.61*packet, .48+.52*split);
  #else
    alpha=max(.84*alpha,.17*smoothstep(.5,.88,edge));
    alpha*=mix(1.,.31+.76*smoothstep(.15,.62,holes),split);
  #endif
  // Fade in physical metres so the long waterfall also reaches its pool.
  vec3 p = vPoint;
  float lift=p.y-levelAt(p);
  float churn=1.-smoothstep(0.,1.7,lift);
  float froth=noise2(p.xz*9.+p.y*4.+vec2(2.1,-4.)*uTime);
  alpha*=smoothstep(-.07,.21,lift+.14*(froth-.5));
  alpha*=mix(1.,.64+.39*froth,churn);
  if(alpha<.002) discard;
  float sky = lamp(opening(p)-p,17.);
  float sun = sunAt(p);
  float torch = cone(p,normalize(uEye-p));
  vec3 scatter = vec3(.094,.17,.19)+sky*vec3(.51,.78,.84)+vec3(1.,.91,.63)*sun*.75;
  scatter += vec3(.19,.29,.28)*mist+torch*vec3(.95,.76,.58);
  float frosted=smoothstep(.52,.78,.4*fleck.z+.32*bubbles+.28*clumps.y);
  vec3 foam=vec3(.91,.974,1.)*scatter*(.084+brine*(.36+.41*t)+b.x*.16+mist*.12);
  foam+=vec3(.29,.42,.46)*smoothstep(.54,.72,comb);
  foam*=.65+.39*clumps.y+.32*fleck.r;
  foam+=vec3(.46,.54,.56)*frosted*(.25+.84*split);
  frag=vec4(foam*(1.-.16*churn),alpha);
}
