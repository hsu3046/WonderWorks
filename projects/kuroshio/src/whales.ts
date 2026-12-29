// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { type Lamps, surface } from './light.ts';
import { tau } from './dimensions.ts';
import { whaleLength, whaleGeometry } from './whale-model.ts';
import { whaleCourses, sizes, whaleSpeed } from './tracks.ts';

const segments=28;
const vert=/* glsl */`
uniform mat4 uSpine[29];
uniform float uBeat;
attribute vec3 pattern;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec3 vSkin;
varying vec3 vMark;
void main(){
  vSkin=position; vMark=pattern;
  float x=clamp(position.x*(28./8.8),.0,27.999);
  int i=int(x);
  mat4 frame=uSpine[i]*(1.-fract(x))+uSpine[i+1]*fract(x);
  vec3 n=normal;
  vec3 p=vec3(0.,position.yz);
  // Vary incidence at the pectorals, preserving the embedded roots.
  if(pattern.x==5.) {
    float a=.106*sin(uBeat*.493+position.x*.31+sign(position.z)*.81)*pattern.y;
    p.y+=a*max(0.,abs(position.z)-.51);
    n.z-=sign(position.z)*a*n.y;
  }
  if(pattern.x>10.5) {
    float beat=3.25*uBeat+4.5*position.x-pattern.y*8.;
    p.z+=.048*pattern.y*pattern.y*sin(beat);
  }
  vWorld=(frame*vec4(p,1.)).xyz;
  vNormal=normalize(mat3(frame)*n);
  gl_Position=throughPane(vWorld);
}`;

// Reuse the pigmentation pass without baking the exhibit lighting into portable models.
export const pigment = /* glsl */`
varying vec3 vSkin;
varying vec3 vMark;
uniform float uSeed;
vec2 randomPair(vec2 x) {
  vec3 a=fract(vec3(x.xyx)*vec3(.1031,.1030,.0973));
  a+=dot(a,a.yzx+33.33);
  return fract((a.xx+a.yz)*a.zy);
}
float spot(vec2 coord,float jitter,float radius) {
  vec2 id=floor(coord);
  vec2 f=fract(coord);
  float r=10.;
  for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){
    vec2 off=vec2(float(i),float(j));
    vec2 rnd=randomPair(id+off+uSeed);
    vec2 d=f-.50-off-(rnd-.5)*jitter;
    float rad=radius*(.76+.49*fract(39.*rnd.x+7.*rnd.y));
    r=min(r,length(d)-rad);
  }
  float edge=clamp(length(fwidth(coord))*.28,.029,.34);
  return 1.-smoothstep(-edge,.042+edge,r);
}
void main() {
  vec3 n=normalize(vNormal);
  vec3 p=vSkin;
  float s=p.x;
  float group=floor(vMark.x+.5);
  float v=vMark.y;
  vec3 colour=vec3(.095,.149,.196);
  float hue=texture2D(uRipple,p.xy*.94+p.z*.71).a;
  float extra=0.;
  float flank=0.;
  if(group<.5) {
    // Each side has a different constellation. Tight, irregular points on the snout
    // give way to larger rows interrupted by pale transverse stripes on the trunk.
    float angle=atan(p.z,p.y-.045);
    float head=1.-smoothstep(1.55,2.65,s);
    float taper=1.-smoothstep(4.3,7.7,s);
    float lift=sin(s*2.7+uSeed)*.016;
    float veil=smoothstep(-.49,-.252,v+.109*(hue-.5)+lift-.132*head);
    float jaw=(1.-smoothstep(.26,2.4,s))*(1.-smoothstep(.075,.48,abs(v+.09)));
    vec2 warp=texture2D(uRipple,vec2(.18*s,.13*angle)+uSeed).gb-.5;
    vec2 grid=vec2(6.09*s+.24*sin(2.3*s)+.27*sin(angle*4.),
                    angle*4.87+.20*sin(s*1.4))+.41*warp;
    float band=1.-smoothstep(.023,.19,abs(fract(grid.x*.5+.025)-.5));
    float stripe=1.-smoothstep(.0,.11,abs(fract(grid.y)-.5));
    vec2 headUv=vec2(s*1.12,angle*.91)+.037*warp;
    float points=spot(grid,.46,.135+.060*taper);
    float freckles=spot(headUv*10.7,.65,.277);
    float orbit=length((p.xy-vec2(.51,-.006))*vec2(1.,1.26));
    float dots=mix(points,freckles,head)*smoothstep(.064,.106,orbit);
    // The gill openings are narrow and dark even at glancing angles.
    float keel=max(0.,-vMark.z);
    float slits=max(0.,vMark.z);
    colour=mix(colour,vec3(.218,.265,.30),hue*.69+keel+.22*head);
    colour+=vec3(.172,.141,.119)*(band*.88+stripe*.31)*(1.-head)*taper;
    colour+=vec3(.078,.088,.091)*keel;
    colour=mix(colour,vec3(.95,.938,.831),dots*(.91-.18*head));
    colour+=vec3(.07,.047,.035)*jaw;
    colour*=1.-.91*slits;
    // Light returning from the gravel is broken by the gills and the
    // bases of both fins. Keep some pigment visible under the animal.
    float belly=texture2D(uRipple,p.xz*.38+vec2(.15,p.y*.22)).a;
    float shade=exp(-sq((s-2.67)*1.14)-sq((abs(p.z)-.651)*5.4));
    shade+=.86*exp(-sq((s-4.94)*2.1)-sq((abs(p.z)-.39)*8.1));
    float chin=.82+.24*sat((s-.48)*.5)+.16*jaw;
    float mottling=.94+.11*(hue-.45)+.15*(belly-.51)+.058*cos(s*3.24+v*3.);
    vec3 pale=vec3(.94,.887,.78)*mottling*chin*(1.-.44*shade-.21*slits);
    colour=mix(pale,colour,veil);
    colour*=1.-.43*jaw*exp(-sq((s-.664)*11.));
    colour*=1.-.78*exp(-sq((s-.215)*24.)-sq((abs(p.z)-.57)*26.)-sq((p.y-.097)*27.));
    float snout=s-.17*pow(abs(p.z)*1.65,3.);
    colour=mix(colour,vec3(.68,.57,.476),1.-smoothstep(.0,.066,snout));
    // The corner of the mouth sweeps back beneath the eye.
    float line=.014-.15*s+.11*sq(s-.18);
    float cheek=1.-smoothstep(.314,.492,s);
    float split=(1.-smoothstep(.008,.039,abs(p.y-line)))*cheek;
    colour=mix(colour,vec3(.058,.046,.061),split*smoothstep(.48,.572,abs(p.z)));
    float lip=(1.-smoothstep(.0,.037,abs(p.y-line+.055)))*cheek;
    colour+=lip*vec3(.226,.156,.111);
    flank=dots*veil*.08;
  } else if(group<1.5) colour=vec3(.021,.029,.041);
  else if(group<6.5) {
    vec2 coord=group>4.5?p.xz:p.xy;
    float dots=spot(coord*7.8+.12*texture2D(uRipple,coord*.35).gb,.78,.154);
    colour+=vec3(.068,.084,.11)*hue;
    colour=mix(colour,vec3(.79,.811,.758),dots*(.61-.17*v));
    colour+=vec3(.13,.13,.107)*smoothstep(.88,1.,vMark.z);
    if(group==3.||group==6.)colour=mix(colour,vec3(.63,.676,.648),.8);
    if(group==5.)colour=mix(colour,vec3(.806,.839,.767),smoothstep(.16,.67,-n.y));
  } else if(group<7.5) {
    colour=mix(vec3(.069,.079,.089),vec3(.235,.254,.257),smoothstep(1.,1.43,v));
    colour*=.91-.13*vMark.z;
  } else if(group<8.5) {
    colour=mix(vec3(.218,.165,.111),vec3(.48,.399,.31),smoothstep(.56,.92,v));
    colour*=.83-.24*vMark.z+.11*hue;
  } else if(group<9.5) colour=vec3(.124,.088,.066);
  else if(group<10.5) colour=vec3(.023,.019,.021);
  else {
    float rim=smoothstep(.0,.078,-vMark.z);
    colour=mix(vec3(.32,.375,.401),vec3(.865,.863,.826),.42+.57*rim);
    if(abs(v-.18)<.021&&abs(vMark.z)<.016)colour*=.14;
    if(v>.835)colour*=.66;
  }
`;
const skin = pigment + /* glsl */`
  colour*=.977+.036*grain(gl_FragCoord.xy);
  vec3 lit=lightAnimal(colour,vWorld,n,.039);
  if(group>6.5&&group<10.5){
    vec3 eyeView=normalize(cameraPosition-vWorld);
    float gleam=pow(sat(dot(n,normalize(eyeView+vec3(.13,.78,.11)))),27.);
    lit=haze(colour*vec3(.56,.82,.91)+gleam*vec3(.104,.145,.163),vWorld);
  }
  float glint=ripple(vWorld.xz+vec2(.91,-.23)-.091*vWorld.y);
  vec3 sun=vec3(.28,.225,.129)*(.12+.88*sat(n.y+.11))*(.41+glint);
  if(group<6.5&&group!=1.) {
    vec2 area=vWorld.xz-vec2(-1.9,-2.6);
    float shaft=exp(-sq(area.x*.41)-sq(area.y*.55));
    shaft+=.64*pool(vWorld.xz+vec2(.38,-.95));
    float rim=pow(sat(dot(n,normalize(vec3(.26,.99,.17)))),1.5)*shaft;
    vec3 direct=vec3(.81,.516,.224)*rim*(.157+.775*glint);
    lit+=(sun*colour+direct*(.38+.8*colour))*exp(.23*vWorld.z);
  }
  if(group<.5) {
    float side=sat(-n.y)*sat(-v*1.9);
    lit+=vec3(.154,.063,.012)*side*(.6+.43*glint)*exp(.17*vWorld.z)*colour;
  }
  gl_FragColor=vec4(lit+vec3(extra+flank*.7,extra+flank,extra+flank)*exp(.145*vWorld.z),1.);
}`;

// The trunk is transported along the actual route. Adjacent frames are one fixed
// segment apart. This keeps the length constant through a bend or a tail beat.
export function createWhales(scene:T.Scene,lamps:Lamps) {
  const worldUp=new T.Vector3(0,1,0);
  return whaleCourses.map((course,k)=>{
    const size=sizes[k], speed=whaleSpeed[k], step=whaleLength*size/segments;
    const spine=Array.from({length:segments+1},()=>new T.Matrix4());
    const beat={value:0};
    const material=surface(lamps,skin,{
      vertexShader:vert, side:T.DoubleSide,
      uniforms:{uSeed:{value:k*8.12+4.7},uSpine:{value:spine},uBeat:beat}
    });
    const fish=new T.Mesh(whaleGeometry(k>0),material);
    fish.frustumCulled=false;
    scene.add(fish);
    const here=new T.Vector3(),aft=new T.Vector3(),p=new T.Vector3(),z=new T.Vector3(),y=new T.Vector3();
    const last=new T.Vector3(),centre=new T.Vector3();
    return {
      fish,spine,
      update(t:number) {
        const travel=t*speed;
        const phase=t*tau*(.246+.019*k)+k*.95+.13*Math.sin(t*.83);
        beat.value=phase;
        course.at(travel,here);
        for(let j=0;j<=segments;j++) {
          const u=j/segments;
          course.at(travel-step*j+.25,p);
          course.at(travel-step*j-.25,aft).sub(p).normalize();
          const angle=(.029+.642*Math.pow(u,1.92))*Math.sin(phase-u*5.02);
          aft.applyAxisAngle(worldUp,angle);
          if(j) here.addScaledVector(last,step*.5).addScaledVector(aft,step*.5);
          last.copy(aft);
          z.crossVectors(aft,worldUp).normalize();
          y.crossVectors(z,aft);
          // Bank the shoulder as the two long pectorals steer. A slower
          // torsional wave travels aft and exaggerates the caudal sweep.
          const roll=.119+.066*Math.cos(phase*.416)+.064*Math.sin(phase-4*u)+.217*u**3*Math.sin(phase-5.34);
          y.applyAxisAngle(aft,-roll);
          z.crossVectors(aft,y).normalize();
          spine[j].makeBasis(aft,y,z).scale(p.setScalar(size)).setPosition(here);
        }
        centre.setFromMatrixPosition(spine[12]);
        p.setFromMatrixColumn(spine[12],0);
        lamps.uShadow.value[k].set(centre.x,centre.z,centre.y,4.1*size);
        lamps.uDirection.value[k].set(p.x,p.z).normalize();
      }
    };
  });
}
