uniform float clock;
uniform vec3 shoulder;
uniform vec3 sun;
uniform float region;
uniform sampler2D crestMask;
uniform float pixels;
attribute vec4 launch;
attribute vec4 droplet;
varying vec4 ink;
varying vec4 glisten;

void main(){
  glisten=vec4(0.);
  float t=clock-launch.w;
  if(droplet.x<=0.||t<0.||t>=droplet.x){
    gl_Position=vec4(4.,4.,4.,1.);
    gl_PointSize=1.;
    ink=vec4(0.);
    return;
  }
  float u=t/droplet.x;
  bool mist=droplet.z>.5;
  vec3 p=position+launch.xyz*t;
  p.y-=(mist?2.21:4.91)*t*t;
  vec4 eye=viewMatrix*vec4(p,1.);
  gl_Position=projectionMatrix*eye;
  float w=droplet.y*(mist?.67+u*1.46:1.-.28*u);
  float size=w*pixels*projectionMatrix[1][1]/max(.1,-eye.z);
  float strength=smoothstep(.0,.058,u)*(1.-smoothstep(.27,1.,u))*smoothstep(.35,1.55,-eye.z);
  if(mist||droplet.y>.019){
    vec3 axis=shoulder-cameraPosition;
    float along=clamp(dot(axis,p-cameraPosition)/max(.01,dot(axis,axis)),0.,1.);
    float away=length(p-cameraPosition-axis*along);
    strength*=mix(.068,1.,smoothstep(.39,1.57,away-.42*w));
  }
  if(eye.z>=-.15) {
    gl_Position=vec4(4.,4.,4.,1.);size=0.;strength=0.;
  }
  gl_PointSize=clamp(size,1.,mist?248.:21.);
  ink=vec4(strength*droplet.w*min(1.,size),droplet.z,launch.x,t);
  // Only airborne crest water catches full sun. A moving, stretched
  // drop has a bright core for a fraction of its flight. Project its
  // instantaneous velocity to orient the short shutter streak.
  if(droplet.z<0.||droplet.z>=3.){
    float direct=max(0.,dot(normalize(p-cameraPosition),sun));
    float halo=pow(direct,5.);
    if(region>.5){
      vec3 mask=texture2D(crestMask,.5+.5*gl_Position.xy/gl_Position.w).rgb;
      float depth=48.*(mask.x+mask.y/255.)/max(mask.z,.001);
      ink.x*=1.-mask.z*smoothstep(-.19,.16,-eye.z-depth);
    }
    if(mist){
      ink.y-=2.;
      ink.x*=.55;
      glisten.w=halo;
    }else{
      vec3 speed=mat3(viewMatrix)*(launch.xyz-vec3(0.,9.82*t,0.));
      vec2 axis=(speed.xy-speed.z*eye.xy/min(eye.z,-.1))*vec2(1.,-1.);
      float phase=dot(launch.xyz,vec3(9.317,1.17,-5.31))+t*(27.+4.*length(speed));
      float flash=pow(.5+.5*cos(phase),11.)*(.23+.77*halo);
      float core=clamp(size,1.16,7.4);
      float streak=clamp(.00255*length(axis)*pixels*projectionMatrix[1][1]/max(.1,-eye.z),0.,4.2);
      gl_PointSize=core*(1.+5.4*flash)+streak;
      glisten=vec4(axis/(length(axis)+.0001),gl_PointSize/core,flash);
      ink.y=streak/core;
      ink.x*=.72+.41*halo+1.28*flash;
    }
  }
}
