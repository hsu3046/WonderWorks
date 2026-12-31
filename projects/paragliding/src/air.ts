// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import {Sun,shadows} from './sun';
import type {Assets} from './assets';
import {SEAT_ENTRY,type Flight} from './flight';
import {smooth} from './relief';

// Each channel has its own skyline sweep in scripts/light.py. The direction
// is shared by the wing, lake, clouds, rocks, grass and the flight equipment.
export const daylight=[
  {name:'맑은 한낮',sun:new T.Vector3(-1,2.24,3),beam:new T.Vector3(1.41,1.32,1.18),fill:new T.Vector3(.252,.352,.493)},
  {name:'이른 아침',sun:new T.Vector3(2,.83,1),beam:new T.Vector3(1.82,1.32,.86),fill:new T.Vector3(.184,.279,.442)},
  {name:'해 질 녘',sun:new T.Vector3(-2,.5,1),beam:new T.Vector3(2.21,1.10,.46),fill:new T.Vector3(.164,.179,.324)},
];
export const SUN=daylight[0].sun.clone().normalize();
export const light={
  uSun:{value:SUN},uLight:{value:new T.Vector3(1,0,0)},
  uBeam:{value:daylight[0].beam.clone()},uFill:{value:daylight[0].fill.clone()},
};
export function setSun(index:number) {
  const preset=daylight[index];
  light.uLight.value.set(Number(index===0),Number(index===1),Number(index===2));
  SUN.copy(preset.sun).normalize();
  light.uBeam.value.copy(preset.beam);
  light.uFill.value.copy(preset.fill);
}

export function environment(a: Assets, near: Sun) {
  const travel=new T.Vector2();
  return {
    ...light, ...near.uniforms, uTime:{value:0}, uTravel:{value:travel}, uWind:{value:new T.Vector4()}, uWindTravel:{value:travel},
    uPilot:{value:new T.Vector3()}, uHeading:{value:0}, uBank:{value:0}, uHull:{value:new T.Vector4()}, uMirror:{value:0},
    uBoots:{value:[new T.Vector3(),new T.Vector3()]},uImpact:{value:new T.Vector3()},
    uSeatEntry:{value:new T.Vector3()},
    uWaterline:{value:-100},
    uWingOffset:{value:new T.Vector4()},
    tSky:{value:a.panorama},tPattern:{value:a.pattern},tCloud:{value:a.cloud},tTexture:{value:a.texture},tLogo:{value:a.logo},
    tSun:{value:a.sunlight},tCeiling:{value:a.ceiling},
    tLocal:{value:a.local},tRegional:{value:a.regional},tPatch:{value:a.patches},tSite:{value:a.sites},
    tBern:{value:a.bern},tLake:{value:a.lake},tGrass:{value:a.grass},
    tCrag:{value:a.crag},tRockN:{value:a.rockN},tLeaves:{value:a.leaves},
    tFoliage:{value:a.foliage},tTurfN:{value:a.turfN},
    tRipple:{value:a.ripple},tFroth:{value:a.froth},tBed:{value:a.bed},tChart:{value:a.basins},
  };
}
export type Environment = ReturnType<typeof environment>;

export function weather(env: Environment, f: Flight) {
  env.uTime.value = f.time;
  env.uTravel.value.copy(f.wind.uniforms.uWindTravel.value);
  env.uWind.value.copy(f.wind.uniforms.uWind.value);
  env.uPilot.value.set(f.x,f.y,f.z);
  env.uImpact.value.set(f.contact?.x??0,f.contact?.z??0,f.waterTime);
  if(f.contact&&f.end==='lake')env.uSeatEntry.value.set(f.contact.vx*f.seatTravel,f.contact.vz*f.seatTravel,SEAT_ENTRY);
  env.uWaterline.value=f.end==='lake'?.33-f.clearance:-100;
  env.uHeading.value=f.heading;
  env.uBank.value=f.roll;
  // Move the projected shadow with the cloth as it spills forward on
  // water or drops behind the runner. The last component is deflation.
  const lake=f.end==='lake';
  const tip=lake?smooth(.04,2.5,f.waterTime):smooth(.38,3.85,f.wingTime);
  const flat=lake?smooth(1.44,3.5,f.waterTime):smooth(2.35,4.65,f.wingTime);
  const a=1.32*tip-(lake?0:.7*flat);
  env.uWingOffset.value.set(lake?0:2.15*tip,(.76+6.24*Math.cos(a))*(1-flat)-flat*f.clearance,
    lake?6.24*Math.sin(a):-6.24*Math.sin(a)-2.45*flat,flat);
}

// The flight rig is drawn in harness coordinates. Transfer it back into
// the same skyline and cloud fields used by distant and mirrored terrain.
export const flightSun=/* glsl */`
  uniform highp sampler3D tCloud;
  uniform sampler2D tCeiling;
  uniform vec3 uLight,uSun,uPilot;
  uniform vec2 uTravel;
  varying float vSunlit;
  float visibleSun(vec3 relative){
    vec3 p=uPilot+relative;
    float ceiling=490.+4080.*dot(textureLod(tCeiling,p.xz*.00002+.5,0.).rgb,uLight);
    vec2 q=p.xz+uSun.xz*max(0.,3910.-p.y)/uSun.y;
    vec2 uv=(q-uTravel*1.8)*.000058+vec2(.18,.61);
    float cloud=textureLod(tCloud,vec3(uv,.23),0.).r;
    return smoothstep(-24.,-3.,p.y-ceiling)*(1.-.57*smoothstep(.06,.68,cloud));
  }
`;

export const air = shadows + /* glsl */`
uniform float uTime, uHeading, uMirror, uBank;
uniform vec4 uWingOffset;
uniform vec3 uSun, uPilot, uLight, uBeam, uFill;
uniform vec2 uTravel;
uniform highp sampler3D tCloud;
uniform sampler2D tCeiling,tSun;
float sq(float a){return a*a;}
float sat(float a){return clamp(a,0.,1.);}
float grain(vec2 p){
  return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));
}
vec2 gridUV(vec2 p){return p*.00002+.5;}
float skyline(vec2 p){
  return 490.+4080.*dot(textureLod(tCeiling,gridUV(p),0.).rgb,uLight);
}
float openSky(vec3 p){
  return smoothstep(-24.,-3.,p.y-skyline(p.xz));
}
vec3 horizon(vec3 d) {
  float scatter = pow(max(dot(uSun,d),0.),5.);
  vec3 wide=vec3(.575,.773,.932)*uLight.x+vec3(.846,.782,.75)*uLight.y+vec3(1.,.555,.318)*uLight.z;
  return wide+mix(vec3(.36,.205,.088),vec3(1.,.519,.129),uLight.z)*scatter;
}
vec3 clearSky(vec3 d) {
  float sun = max(0.,dot(d,uSun));
  vec3 blue = mix(vec3(.022,.208,.546),vec3(.008,.065,.238),smoothstep(.17,1.,d.y));
  blue=mix(blue,vec3(.077,.178,.392),uLight.y*.58+uLight.z);
  vec3 colour = mix(horizon(d),blue,1.-exp(-5.1*max(0.,d.y)));
  colour += vec3(.29,.24,.17)*pow(sun,8.) + vec3(.6,.52,.34)*pow(sun,64.);
  return colour;
}
// Height-dependent extinction. At low sun we integrate just the shafts
// where peaks interrupt the beam, as in Mountain Fog's view through mist.
vec3 haze(vec3 c,vec3 p){
  vec3 delta = p-cameraPosition;
  float dist = length(delta);
  vec3 d = delta/max(dist,.01);
  float low = exp(-max(0.,.43*p.y+.57*cameraPosition.y-630.)*.00064);
  float ahead = pow(max(dot(uSun,d),0.),5.);
  float optical = dist*(.000016+low*.000049)*(1.+.57*ahead+.32*uLight.y+.23*uLight.z);
  vec3 veil = horizon(d);
  vec3 skyTint=vec3(.099,.248,.451)*uLight.x+vec3(.197,.305,.464)*uLight.y+vec3(.228,.18,.301)*uLight.z;
  vec3 mist = mix(skyTint,veil,smoothstep(6200.,38500.,dist));
  mist += vec3(.32,.195,.098)*ahead;
  if(uLight.x<.5 && dist>240.){
    float seen=0.;
    for(int i=0;i<6;i++){
      vec3 q=mix(cameraPosition,p,(float(i)+.5)/6.);
      seen+=smoothstep(-58.,42.,q.y-skyline(q.xz));
    }
    mist+=vec3(.762,.365,.137)*(seen/6.)*(.25+ahead*1.25)*smoothstep(240.,1750.,dist);
  }
  vec3 transmission=exp(-optical*vec3(.87,1.,1.18));
  return mix(veil,mix(mist,c,transmission),1.-smoothstep(27000.,54000.,dist));
}
vec2 cloudAt(vec2 q){return (q-uTravel*1.8)*.000058+vec2(.18,.61);}
float shadow(vec3 p) {
  vec2 q=p.xz + uSun.xz*max(0.,3910.-p.y)/uSun.y;
  float shade=texture(tCloud,vec3(cloudAt(q),.23)).r;
  return 1.-smoothstep(.06,.68,shade)*.57;
}
float wingShadow(vec3 p){
  // Project the moving canopy onto the slope. Its penumbra widens with height.
  vec2 axis=vec2(cos(uHeading),sin(uHeading));
  vec2 ahead=vec2(axis.y,-axis.x);
  vec3 wing=uPilot+vec3(axis.x*sin(uBank),cos(uBank),axis.y*sin(uBank))*uWingOffset.y;
  wing.xz+=uWingOffset.x*axis+uWingOffset.z*ahead;
  vec2 toWing=(p-wing).xz+uSun.xz*(wing.y-p.y)/uSun.y;
  vec2 across=axis*cos(uBank)+uSun.xz*sin(uBank)/uSun.y;
  float span=dot(across,axis);
  float x=dot(toWing,axis)/max(.24,abs(span))*sign(span);
  vec2 rel=vec2(x,dot(toWing-across*x,ahead));
  float spread=.11+abs(wing.y-p.y)*.008;
  float shade=length(vec2(rel.x/(5.25+spread),(rel.y+.04*rel.x*rel.x)/(1.39+spread)));
  float canopy=(1.-smoothstep(.62,1.18,shade))*(1.-smoothstep(45.,227.,abs(wing.y-p.y)));
  canopy*=1.-.69*uWingOffset.w;
  if(abs(uPilot.y-p.y)>38.)return canopy;
  // The harness and head start near the ground. Cast a soft shadow
  // along the beam, plus a tight contact patch where the boots plant.
  vec3 d=uPilot+vec3(0.,.15,0.)-p;
  float dist=length(d);
  float radius=.15+.025*dist;
  float along=dot(d,uSun);
  vec3 v=d-along*uSun;
  float torso=length(vec3(v.x,v.y*.47,v.z));
  float man=1.-smoothstep(radius*.66,.21+radius,torso);
  vec3 head=d+vec3(0.,.487,0.);
  man=max(man,1.-smoothstep(.068,radius+.05,length(cross(head,uSun))));
  float leg=length(cross(d-vec3(0.,.52,0.),uSun));
  man=max(man,1.-smoothstep(.066,radius+.111,leg));
  man*=(1.-smoothstep(6.,28.,dist))*smoothstep(-.3,.0,along);
  float foot=1.-smoothstep(.064,.49,length(d.xz));
  return max(canopy,max(man,foot*(1.-smoothstep(1.1,1.9,d.y))));

}
vec3 grade(vec3 c) {
  vec3 excess=max(c-.74,vec3(0.));
  vec3 film=min(c,vec3(.74))+.26*(1.-exp(-excess/.26));
  return max(vec3(.001),film+(grain(gl_FragCoord.xy)-.5)*.0031);
}
`;

const skyProgram = air + /* glsl */`
varying vec3 vRay;
uniform sampler2D tSky,tPattern;
void main(){
  vec3 d=normalize(vRay);
  float h=max(d.y,0.);
  vec3 clear=clearSky(d);
  // The bright point in the HDR survey is registered to the sun. At
  // grazing light it comes down to the far peaks with the upper clouds.
  vec2 wind=(cameraPosition.xz-uTravel*2.15)*h/16600.;
  float b=length(d-uSun);
  vec3 look=normalize(d+vec3(wind.x,0.,wind.y)*min(1.,b*1.6));
  float slant=1.113*length(uSun.xz)/uSun.y;
  vec2 uv=vec2((atan(look.x,-look.z)-atan(uSun.x,-uSun.z))*.15915494+.59472,
              .5+atan(slant*max(look.y,0.),length(look.xz))*.31830989);
  vec3 survey=textureLod(tSky,uv,0.).rgb;
  float white=smoothstep(.34,.94,survey.r/max(.0001,survey.b));
  vec3 tint=vec3(.83,1.09,1.18)*uLight.x+vec3(1.04,.96,.91)*uLight.y+vec3(1.22,.728,.557)*uLight.z;
  vec3 sky=mix(clear,min(survey*tint,vec3(1.83)),(.35+.63*white)*(.57+.43*uLight.x));
  // A lower layer with real parallax. Its density and in-scattered light
  // come from the same cloud volume as the cast shadows.
  if(h>.018){
    vec2 slant=d.xz/(h+.03);
    vec2 q=cloudAt(cameraPosition.xz+slant*(3910.-cameraPosition.y));
    float detail=texture2D(tPattern,q*10.).r-.5;
    vec3 scattered=vec3(0.);
    float through=1.;
    for(int i=0;i<7;i++){
      float z=(float(i)+.5)/7.;
      vec4 bank=textureLod(tCloud,vec3(q+slant*(z-.26)*.024,z),0.);
      float rho=max(0.,bank.x*(1.+detail*1.49)+.113*detail-.047);
      if(rho<=0.) continue;
      float alpha=1.-exp(-rho*1.36/(.27+h));
      float scatter=mix(bank.b,bank.g,uLight.x)/max(.01,bank.r);
      vec3 colour=uFill*1.36+vec3(.26,.234,.18)*bank.a/max(.01,bank.r)+.46*uBeam*scatter;
      scattered+=through*alpha*colour;
      through*=1.-alpha;
    }
    sky=mix(sky,sky*through+scattered,smoothstep(.028,.211,h)*.77);
  }
  sky=mix(horizon(d),sky,smoothstep(.0,.106,h));
  if(uMirror>0.)sky=mix(uFill*.19,sky,smoothstep(-.017,.002,d.y));
  sky+=uBeam*(.213*exp(-b*13.)+1.13*exp(-b*51.)+4.5*(1.-smoothstep(.005,.01,b)));
  gl_FragColor=vec4(grade(sky),1.);
  #include <colorspace_fragment>
}`;

export function sky(scene: T.Scene, env: Environment) {
  const dome = new T.Mesh(new T.SphereGeometry(1,32,16),new T.ShaderMaterial({
    side:T.BackSide, uniforms:env, depthWrite:false, fragmentShader:skyProgram,
    vertexShader: /* glsl */`
      varying vec3 vRay;
      void main(){
        vRay=position;
        gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*position,1.)).xyww;
      }`,
  }));
  dome.frustumCulled=false;
  dome.renderOrder=5;
  scene.add(dome);
}
