attribute vec3 trace;
uniform vec3 shoulder;
varying vec3 vTrace;
varying float vRange;
void main() {
  vTrace=trace;
  vRange=distance(cameraPosition,position);
  // A translucent filament crossing the chase boom should not hide the surfer.
  vec3 axis=shoulder-cameraPosition;
  float along=clamp(dot(axis,position-cameraPosition)/max(.01,dot(axis,axis)),0.,1.);
  float away=length(position-cameraPosition-axis*along);
  vTrace.z*=mix(.079,1.,smoothstep(.52,2.15,away));
  gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
}
