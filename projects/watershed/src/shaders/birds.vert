// A pair of articulated wings, a tapered body and a tail. Six vertices
// per wing segment, with a delayed downstroke at the wrist.
void main() {
  float id=float(gl_InstanceID), t=clock-33.;
  float seed=fract(sin(23.34*id+13.1)*981.2);
  vec3 center=vec3(-726.+21.*id-5.1*t,-186.+seed*42.+9.*t-abs(id-3.)*7.,
                   16.+5.*seed+.47*sin(t+id));
  float phase=t*(11.3+seed*1.81)+id*2.7;
  float flap=(.41+.26*cos(t*3.+id))*sin(phase)+.25;
  float wrist=flap-.27+.33*cos(phase);
  int index=gl_VertexID;
  int i=index%6;
  float edge=(i==0||i==1||i==3)?0.:1.;
  float rear=(i==1||i==2||i==4)?1.:0.;
  vec3 vertex;
  if(index<36){
    float side=index<18?1.:-1.;
    float f=(float((index%18)/6)+edge)/3.;
    float span=min(.5,f)*cos(flap)+max(0.,f-.5)*cos(wrist);
    float z=min(.5,f)*sin(flap)+max(0.,f-.5)*sin(wrist);
    float chord=(.164+.156*sin(f*3.14))*(1.-pow(f,5.));
    vertex=vec3(side*span,chord*(.45-rear)-.19*f*f,z-.1*f*f);
  } else {
    float side=index<42?1.:-1.;
    vertex=vec3(.069*side*rear,.31-.57*edge-.16*rear,.031*(1.-rear));
  }
  vec2 dir=normalize(vec2(-.46+.35*seed,1.));
  vertex.xy=mat2(dir.y,-dir.x,dir.x,dir.y)*vertex.xy;
  gl_Position=project(center+vertex*1.47);
}
