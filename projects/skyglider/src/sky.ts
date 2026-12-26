// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. https://www.aib.vote
import * as T from 'three';
import {mood,shoreGLSL} from './mood.ts';
import {SEA} from './water-layout.ts';

/** Each painting covers half the horizon and is mirrored for the other half, so it needs no seam. */
export const HORIZON={radius:1500,day:{height:800,waterline:.093,turn:.655},night:{height:740,waterline:.128,turn:.605}};
export const horizonGLSL=`
uniform sampler2D uDayView;uniform sampler2D uNightView;
/** Raise a painted colour so that tone mapping returns it unchanged. */
vec3 painted(vec3 c){
  float low=min(c.r,min(c.g,c.b));
  c+=low<.04?sqrt(low*.16)-low:.04;
  float peak=max(c.r,max(c.g,c.b));
  return peak>.76?c*((.0576/(1.-min(peak,.955))+.52)/peak):c;
}
vec2 horizonUv(float turn,float azimuth,float rise,float height,float waterline){return vec2(turn+azimuth*.31831,waterline+rise/height);}
vec3 horizon(float azimuth,float rise,float blur){
  vec2 day=horizonUv(${HORIZON.day.turn},azimuth,rise,${HORIZON.day.height.toFixed(1)},${HORIZON.day.waterline});
  vec2 night=horizonUv(${HORIZON.night.turn},azimuth,rise,${HORIZON.night.height.toFixed(1)},${HORIZON.night.waterline});
  vec3 a=uNight<.999?textureLod(uDayView,vec2(day.x,clamp(day.y,.004,.985)),blur).rgb:vec3(0.);
  vec3 b=uNight>.001?textureLod(uNightView,vec2(night.x,clamp(night.y,.004,.985)),blur).rgb:vec3(0.);
  return mix(a,b,uNight);
}`;
export interface HorizonViews {uDayView:{value:T.Texture};uNightView:{value:T.Texture};}
export function prepareView(map:T.Texture){
  map.colorSpace=T.SRGBColorSpace;map.wrapS=T.MirroredRepeatWrapping;map.wrapT=T.ClampToEdgeWrapping;map.minFilter=T.LinearMipmapLinearFilter;map.anisotropy=4;return map;
}

export function createSky(day:T.Texture){
  const blank=new T.DataTexture(new Uint8Array([124,102,160,255]),1,1);blank.colorSpace=T.SRGBColorSpace;blank.needsUpdate=true;
  const views:HorizonViews={uDayView:{value:prepareView(day)},uNightView:{value:blank}};
  const moon=new T.Vector3(Math.sin(.30),Math.tan(.300),-Math.cos(.30)).normalize();
  const material=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,fog:false,uniforms:{...mood,...views,uMoon:{value:moon}},
    vertexShader:`varying vec3 vRay;void main(){vRay=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=p.xyww;gl_Position.z=p.w*.999999;}`,
    fragmentShader:`uniform float uNight;uniform vec3 uGlowDir;uniform vec3 uHaze;uniform vec3 uHazeGlow;uniform vec3 uMoon;varying vec3 vRay;
      ${horizonGLSL}${shoreGLSL}
      float hash(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
      float cloudy(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(vec3(i,1.)),hash(vec3(i+vec2(1.,0.),1.)),f.x),mix(hash(vec3(i+vec2(0.,1.),1.)),hash(vec3(i+1.,1.)),f.x),f.y);}
      void main(){
        vec3 ray=normalize(vRay);
        // Meet the painted cylinder from wherever the camera is, so near cliffs slide against it.
        vec2 from=cameraPosition.xz-vec2(${SEA.x.toFixed(1)},${SEA.z.toFixed(1)}),along=ray.xz/max(length(ray.xz),1e-4);
        float b=dot(from,along),reach=-b+sqrt(max(b*b-dot(from,from)+${(HORIZON.radius**2).toFixed(1)},0.));
        vec2 at=from+along*reach;float slope=ray.y/max(length(ray.xz),1e-4),rise=cameraPosition.y+slope*reach-${SEA.level};
        float azimuth=atan(at.x,-at.y);
        // One mip level from the real footprint: the wrap behind the viewer must not pick the smallest one.
        float texels=length(vec2(dFdx(slope),dFdy(slope)))*reach/${HORIZON.day.height.toFixed(1)}*1024.;
        float top=smoothstep(.80,.975,rise/${HORIZON.day.height.toFixed(1)}+.10);
        vec3 colour=horizon(azimuth,rise,max(log2(max(texels,1e-4)),top*7.));
        vec3 zenith=mix(vec3(.196,.402,.610),vec3(.058,.052,.190),uNight);
        colour=mix(colour,zenith,smoothstep(.42,1.5,slope));
        colour=painted(colour);
        float lift=(rise-4.)/(rise>4.?38.:24.);colour=shoreMist(colour,uHaze,uHazeGlow,uGlowDir,ray,exp(-lift*lift));
        float glow=max(dot(ray,uGlowDir),0.);
        colour+=(1.-uNight)*vec3(1.,.70,.34)*(pow(glow,14.)*.16+pow(glow,90.)*.20);
        if(uNight>.001){
          float toMoon=acos(clamp(dot(ray,uMoon),-1.,1.));
          float disc=1.-smoothstep(.0675,.0695,toMoon);
          vec3 right=normalize(cross(uMoon,vec3(0.,1.,0.))),up=cross(right,uMoon);vec2 face=vec2(dot(ray,right),dot(ray,up))*37.;
          float seas=cloudy(face*1.25+3.)*.6+cloudy(face*2.9+9.)*.4;
          vec3 lit=vec3(1.28,1.08,.92)*(1.-.17*smoothstep(.42,.72,seas))*(1.-.16*smoothstep(.025,.069,toMoon));
          colour+=uNight*vec3(1.,.66,.62)*(exp(-toMoon*7.5)*.34+exp(-toMoon*24.)*.42)*(1.-disc);
          colour=mix(colour,lit,disc*uNight);
          vec3 field=ray*88.,cell=floor(field);float pick=hash(cell);
          if(pick>.93){
            vec3 centre=cell+.5+(vec3(hash(cell+7.),hash(cell+13.),hash(cell+29.))-.5)*.6;
            float size=mix(.10,.25,pow(hash(cell+41.),4.)),d=length(field-centre);
            colour+=uNight*vec3(1.,.95,.92)*(1.-smoothstep(size*.25,size,d))*smoothstep(.15,.34,slope)*(1.-disc)*1.25;
          }
        }
        gl_FragColor=vec4(colour,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`});
  const dome=new T.Mesh(new T.SphereGeometry(1,48,24),material);dome.frustumCulled=false;dome.renderOrder=20;dome.name='Painted horizon and sky';
  return {dome,views,moon};
}

/** Soft surroundings for the few glossy or furry materials: a warm side, a cool side and a mossy floor. */
export function createSurroundings(renderer:T.WebGLRenderer){
  const generator=new T.PMREMGenerator(renderer);
  function make(top:number,side:number,sun:number,floor:number){
    const scene=new T.Scene(),geometry=new T.SphereGeometry(10,24,16),material=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,
      uniforms:{top:{value:new T.Color(top)},side:{value:new T.Color(side)},sun:{value:new T.Color(sun)},ground:{value:new T.Color(floor)},glow:mood.uGlowDir},
      vertexShader:'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:'uniform vec3 top;uniform vec3 side;uniform vec3 sun;uniform vec3 ground;uniform vec3 glow;varying vec3 v;void main(){vec3 d=normalize(v);vec3 c=mix(side,top,smoothstep(0.,.8,d.y));c=mix(c,ground,smoothstep(.02,-.25,d.y));c+=sun*pow(max(dot(d,glow),0.),5.);gl_FragColor=vec4(c,1.);}'});
    scene.add(new T.Mesh(geometry,material));const target=generator.fromScene(scene,.04);geometry.dispose();material.dispose();return target;
  }
  const day=make(0x9fc0d6,0xf0d4bd,0xffd28a,0x8d7f55),night=make(0x57508f,0xb489b8,0xd58fae,0x3c3850);generator.dispose();
  return {day:day.texture,night:night.texture,dispose(){day.dispose();night.dispose();}};
}
