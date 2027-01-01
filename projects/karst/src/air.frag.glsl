// SPDX-License-Identifier: GPL-3.0-only
in vec2 vUv;
in float vAlpha,vTone;
flat in float vKind;
in vec3 vColour;
out vec4 frag;
void main(){
  float d=dot(vUv,vUv);
  float shape=sq(sat(1.-d));
  if (vKind==1.) {
    // The light comes from one end of a short, curved, translucent larva.
    vec2 axis=vec2(cos(vTone),sin(vTone));
    vec2 body=vec2(dot(axis,vUv),dot(vec2(-axis.y,axis.x),vUv));
    body.y-=.085*sin(body.x*5.1);
    float spine=exp(-sq((body.x-.132)*6.)-sq(body.y*32.));
    shape=exp(-d*171.)*2.41+exp(-d*8.)*.117+exp(-d*2.)*.016+spine*.46;
  } else if(vKind==2.) {
    float beads = pow(.5+.5*sin(vTone+vUv.y*61.),12.);
    shape = (.28+1.94*beads)*sq(sat(1.-.92*abs(vUv.x)));
  }
  frag=vec4(vColour*shape,vAlpha);
}
