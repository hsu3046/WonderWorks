uniform sampler2D froth;
uniform sampler2D spectrum;
uniform float mood;
uniform sampler2D crestMask;
uniform vec2 screenSize;
varying vec2 local;
varying vec2 st;
varying vec3 state;
varying float sunward;
void main(){
  float r=dot(local,local);
  if(r>=1.||state.y<.004)discard;
  vec3 mask=texture2D(crestMask,gl_FragCoord.xy/screenSize).rgb;
  float waterZ=48.*(mask.x+mask.y/255.)/max(mask.z,.001);
  float behind=1./gl_FragCoord.w-waterZ;
  float transmission=1.-mask.z*smoothstep(-.12,.25,behind);
  if(transmission<.008)discard;
  vec2 q=vec2(state.x,state.x*1.91)+st*.233;
  vec3 swell=texture2D(spectrum,q).rgb-.5;
  float caps=texture2D(froth,q*.91+swell.rg*.092).r;
  float fizz=texture2D(froth,q*2.67+swell.gb*.117).r;
  float edge=r+.69*swell.b+.42*(.37-caps);
  float opacity=(1.-smoothstep(.02,.83,edge))*(.27+.86*caps+.71*fizz);
  float light=clamp(.07+.41*state.z+.32*local.y+.57*swell.g+.53*caps+.58*fizz,0.,1.);
  vec3 color=mix(vec3(.12,.569,.615),vec3(.806,.962,.978),smoothstep(.04,.73,light));
  color=mix(color,vec3(1.),smoothstep(.61,1.,light));
  if(state.x>=2.){
    // Bright scattering through the spray turns blue in the lee of the roll.
    float glow=clamp(.24*sunward+.6*state.z+.38*light+.28*local.y+.49*swell.b,0.,1.);
    vec3 bubbles=mix(vec3(.34,.664,.79),vec3(1.,.99,.949),glow);
    color=mix(color,bubbles,.78)+vec3(.14,.149,.15)*caps;
    float shred=1.-smoothstep(.15,.94,r+.46*swell.b+.36*(.39-caps));
    opacity=shred*(.395+.98*caps+.81*fizz+.2*light);
  }
  gl_FragColor=vec4(color*mix(vec3(1.),vec3(1.,.835,.72),mood),clamp(state.y*opacity*transmission,0.,.91));
}
