// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
uniform float fever;
uniform float clock;
uniform float lean;
varying vec2 screen;

float hash(float x){
  x=fract(.1031*x);
  x*=x+31.32;
  return fract(x*(x+x));
}

// Each streak travels out from the horizon. Fade before the phase wraps
// and filter sub-pixel widths. Leave the surfer and the sight line clear.
float trails(float angle,float r,float count,float seed,float speed){
  float bin=angle*count;
  float cell=floor(bin)+seed;
  float a=hash(cell),b=hash(cell+795.);
  float phase=fract(b+clock*speed*(.63+.72*a));
  float width=.018+.069*b*b;
  float x=abs(fract(bin)-(.15+.7*hash(cell+433.)));
  float aa=max(.004,min(.13,.6*fwidth(bin)));
  float band=1.-smoothstep(width-aa,width+aa,x);
  float head=.4+phase*phase*1.53;
  float dist=(r-head)/(.06+.28*a);
  float y=smoothstep(-1.,0.,dist)*(1.-smoothstep(0.,.32,dist));
  return (.21+.79*a)*min(1.,width/aa)*band*y;
}

void main(){
  vec2 ray=screen-vec2(.07*lean,.075);
  float radius=length(ray);
  float edge=max(abs(screen.x),abs(screen.y));
  float angle=atan(ray.y,ray.x+.00001)*.15915494+.5;
  float spray=trails(angle,radius,154.,32.,1.38);
  float glint=trails(angle,radius,226.,686.,2.25);
  float rim=smoothstep(.54,1.12,edge);
  vec3 sun=vec3(1.,.58,.17);
  vec3 ice=vec3(.56,.97,1.);
  vec3 light=mix(ice,sun,smoothstep(-.68,.18,screen.y))*.185*rim*rim;
  light+=smoothstep(.36,.95,edge)*(vec3(1.,.836,.51)*spray*.82+ice*glint*.61);
  gl_FragColor=vec4(light,fever);
}
