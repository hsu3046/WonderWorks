// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { Group, Mesh, PlaneGeometry, ShaderMaterial } from 'three'
import { spacers } from './rim'
import { common, type Light } from './light'

const vertex = `
  varying vec3 face;
  void main(){
    face=(modelMatrix*vec4(position,1.)).xyz;
    gl_Position=projectionMatrix*viewMatrix*vec4(face,1.);
  }
`
const fragment =
  common +
  `
  uniform float front;
  varying vec3 face;
  const vec3 cold=vec3(.767,.93,.97);
  const vec3 white=vec3(1.,.998,.938);
  const vec3 blue=vec3(.123,.159,.154);
  vec4 layers;
  void over(vec3 colour,float alpha) {
    float a=clamp(alpha,0.,1.);
    layers=vec4(colour*a,a)+layers*(1.-a);
  }
  float rounded(vec2 p,vec2 halfSize,float r) {
    vec2 q=abs(p)-halfSize+r;
    return -(min(max(q.x,q.y),0.)+length(max(q,0.))-r);
  }
  float stroke(float d,float w,float aa) {
    return 1.-smoothstep(w-aa,w+aa,abs(d));
  }
  float line(float x, float width,float blur) {
    return 1.-smoothstep(width,width+blur,abs(x));
  }
  // Recessed socket head, machined steel rim and a second clear washer.
  void screw(vec2 uv,float aa,float seed) {
    float d=length(uv);
    if(d>4.5)return;
    float a=atan(uv.y,uv.x);
    float f=.5+.5*sin(5.*a+.02*seed);
    float brush=hash21(floor(uv*113.));
    over(vec3(.014,.018,.013),.84*line(length(uv-vec2(.22,-.45)),1.68,1.76));
    over(cold,(.36+.51*f)*stroke(d-2.61,.08,aa));
    over(blue,.87*stroke(d-2.35,.17,aa));
    over(white,(.63+.31*sin(2.*a))*stroke(d-2.22,.11,aa));
    over(vec3(.105,.125,.121),.93*line(d,1.94,aa));
    float spin=cos(a+.59);
    float sheen=.18+.62*smoothstep(-.72,.96,sin(2.*a+.47))+.12*f;
    vec3 metal=mix(vec3(.064,.072,.067),vec3(.86,.878,.839),sheen);
    metal+=.132*sin(3.*a+.72)+.13*brush+min(1.,.13/(.035+abs(spin-.46)));
    metal*=.92+.032*sin(d*110.);
    over(mix(metal*.86,metal*.36,smoothstep(1.46,1.86,d)),line(d,1.8,aa));
    over(white,(.48+.48*sin(3.*a+.3))*stroke(d-1.68,.093,aa));
    over(blue,.54*stroke(d-1.49,.041,aa));
    float h=d*cos(mod(a+seed,1.047198)-.523599);
    over(white,.64*line(h,.715,aa));
    over(vec3(.067,.083,.075)+.13*vec3(.5+.5*cos(floor((a+seed)/1.0472)*1.0472)),line(h,.617,aa));
    over(vec3(.025,.03,.027),line(h,.409,aa));
  }
  void droplets(vec2 p,float aa,float edge) {
    float area=smoothstep(8.,31.,p.y)*smoothstep(42.,96.,abs(p.x));
    if(area<.025)return;
    vec2 uv=p*1.14;
    vec2 cell=floor(uv);
    float r=hash21(cell+41.);
    vec2 u=fract(uv)-.5+(vec2(hash21(cell),hash21(cell*1.49))-.5)*.38;
    u.y*=.87;
    float radius=.02+.213*r*r*r;
    float d=length(u);
    float wet=area*smoothstep(.86,.99,hash21(cell*.53))*edge;
    over(blue,.62*wet*line(d,radius,aa));
    over(cold,.73*wet*stroke(d-radius,.031,aa));
    over(white,.93*wet*line(length(u-vec2(-.48,.45)*radius),radius*.21,aa));
  }
  void main(){
    vec2 p=face.xy;
    float aa=max(.002,.58*fwidth(p.x));
    vec2 box=vec2(99.2,51.85);
    float d=rounded(p,box,4.05);
    if(d<-aa)discard;
    vec3 ray=normalize(cameraPosition-face);
    vec2 q=abs(p);
    float glare=clamp(.53+.28*sin(p.x*.14+p.y*.064+ray.x*11.)+.22*sin(p.y*.143-ray.y*7.),0.,1.);
    layers=vec4(0.);
    if(front<.5){
      over(vec3(.042,.057,.047),.21);
      over(cold,.47*stroke(d-.21,.095,aa));
      over(blue,.84*stroke(d-.72,.38,aa));
      over(white,.82*glare*stroke(d-1.2,.074,aa));
    }else {
      // Two very faint reflections of the softbox, offset by refraction in
      // the wall. Their positions depend on the real eye-to-sheet vector.
      vec2 t=p+ray.xy*52.;
      float diag=t.x-.73*t.y;
      float windowLight=.19*line(diag+59.,7.4,8.)+.11*line(diag+43.,1.33,1.45)
        +.072*line(diag-49.,11.,5.)+.049*line(diag-62.,1.1,.9);
      float sky=smoothstep(14.,47.,t.y+8.);
      float border=1.-smoothstep(0.,6.,d);
      float grazing=.014*pow(1.-max(ray.z,0.),.3);
      float position=.042+.48*sky+.31*border+.32*(1.-smoothstep(0.,29.,d));
      over(vec3(.86,.95,1.),.014+grazing+position*windowLight+.043*sky);
      vec2 grit=p*13.;
      vec2 cell=floor(grit);
      float fineDust=hash21(cell);
      if(fineDust>.994){
        vec2 centre=.5+.29*(vec2(hash21(cell+57.),hash21(cell-14.))-.5);
        float radius=.078+.16*hash21(cell+19.);
        float blur=min(.187,.066+aa*11.);
        float particle=1.-smoothstep(radius-blur,radius+blur,length(fract(grit)-centre));
        over(white,.142*particle*smoothstep(.994,.999,fineDust));
      }
      droplets(p,aa,1.-smoothstep(17.,34.,d));
      if(d<4.9){
        float rim=1.-smoothstep(1.46,3.82,d);
        over(vec3(.046,.078,.077),rim*.88);
        over(cold,(.265+.36*glare)*stroke(d-1.22,.94,aa));
        over(vec3(.014,.026,.023),.82*stroke(d-1.42,.38,aa));
        over(blue,.74*stroke(d-.44,.182,aa));
        over(white,(.66+.34*glare)*stroke(d-.104,.13,aa));
        over(cold,(.36+.59*glare)*stroke(d-.75,.064,aa));
        over(white,(.31+.59*glare)*stroke(d-1.78,.085,aa));
        over(vec3(.029,.038,.034),.76*stroke(d-2.3,.41,aa));
        over(cold,(.29+.53*glare)*stroke(d-2.74,.061,aa));
        over(blue,.66*stroke(d-2.96,.14,aa));
        over(cold,.23*stroke(d-3.16,.04,aa));
      }
      if(q.x>87. && q.y>40.)screw((q-vec2(92.6,45.3))*sign(p),aa,sign(p.x*p.y)*.357);
    }
    gl_FragColor=vec4(layers.rgb/max(.0001,layers.a),layers.a*smoothstep(-aa,aa,d));
  }
`

export function casework(light: Light) {
  const group = new Group()
  group.add(spacers(light))
  for (let i = 0; i < 2; i++) {
    const face = new Mesh(
      new PlaneGeometry(199, 104),
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { ...light, front: { value: i } },
        vertexShader: vertex,
        fragmentShader: fragment,
      }),
    )
    face.renderOrder = i ? 13 : 1
    face.position.z = i ? 1.43 : -15.2
    group.add(face)
  }
  return group
}
