uniform vec3 shoulder;
uniform vec3 sun;
attribute vec4 centre;
attribute vec4 packet;
attribute vec3 sweepAxis;
varying vec2 local;
varying vec2 st;
varying vec3 state;
varying float sunward;
void main(){
  vec3 axis=shoulder-cameraPosition;
  float hit=clamp(dot(axis,centre.xyz-cameraPosition)/max(.01,dot(axis,axis)),0.,1.);
  float gap=length(centre.xyz-cameraPosition-axis*hit);
  vec4 view=viewMatrix*vec4(centre.xyz,1.);
  float cover=mix(.027,1.,smoothstep(.41,1.56,gap-.49*centre.w))*smoothstep(.67,2.25,-view.z);
  local=position.xy;
  vec2 offset=local*vec2(1.26,.98);
  if(packet.x>=2.){
    vec3 drift=mat3(viewMatrix)*sweepAxis;
    vec2 projected=drift.xy-drift.z*view.xy/min(-.1,view.z);
    float stretch=smoothstep(.13,.92,length(projected));
    vec2 axis=length(projected)>.0001?normalize(projected):vec2(1.,0.);
    // Parcels elongate along the local flow and round up when seen end on.
    vec2 q=local*mix(vec2(1.03),vec2(1.61,.69),stretch);
    offset=mat2(axis,vec2(-axis.y,axis.x))*q;
  }
  float sn=sin(packet.y), cs=cos(packet.y);
  st=mat2(cs,sn,-sn,cs)*local;
  state=vec3(packet.x,packet.z*cover,packet.w);
  sunward=pow(max(0.,dot(sun,normalize(centre.xyz-cameraPosition))),6.);
  view.xy+=offset*centre.w;
  gl_Position=projectionMatrix*view;
}
