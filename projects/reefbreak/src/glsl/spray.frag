uniform sampler2D froth;
uniform float mood;
uniform float fever;
varying vec4 ink;
varying vec4 glisten;

void main(){
  vec2 p=gl_PointCoord*2.-1.;
  float d=dot(p,p);
  if(d>=1.)discard;
  float alpha;
  vec3 c=mix(vec3(.928,.995,1.),vec3(1.,.883,.736),mood);
  if(glisten.z>0.){
    vec2 q=p*glisten.z;
    vec2 trail=q-glisten.xy*clamp(dot(q,glisten.xy),-ink.y,ink.y);
    float radius=dot(trail,trail);
    float halo=glisten.w*exp(-5.7*d);
    alpha=(1.-smoothstep(.025,1.12,radius))/(1.+.26*ink.y)+.56*halo;
    c=mix(vec3(.979,1.,1.),vec3(1.,.986,.915),min(1.,glisten.w*2.4));
    c+=vec3(.73,.56,.32)*halo;
  }else if(ink.y>.5){
    vec2 uv=p*(.134+.072*ink.y)+vec2(ink.z*.321,ink.y+ink.w*.12);
    float pattern=texture2D(froth,uv).r;
    alpha=(.238+pattern*.98)*(1.-smoothstep(.0,.98,d))*(1.+.49*glisten.w);
    c=mix(c,vec3(1.,.974,.895),glisten.w);
  } else {
    alpha=1.-smoothstep(.12,.97,d);
    c=mix(c,vec3(1.,.76,.32),fever*.77);
  }
  gl_FragColor=vec4(c,ink.x*alpha);
}
