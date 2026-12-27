attribute vec4 flow;
attribute vec4 slope;
attribute vec4 trail;
varying vec3 world;
varying vec4 surfaceInfo;
varying vec4 wave;
varying vec4 wake;
void main(){
  world=position;
  surfaceInfo=slope;
  wave=flow;
  wake=trail;
  gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
}
