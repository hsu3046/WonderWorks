// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. https://www.aib.vote
// One set of light and air for the whole valley. Every surface reads the same uniforms,
// so day and night cross-fade together without touching materials one by one.
import * as T from 'three';
import {valleyShade} from './shade.ts';

export const GLOW_GRID={x:-400,z:-645,width:800,depth:850,columns:256,rows:272,height:128};
const noGlow=new T.DataTexture(new Uint8Array([0,0,0,255]),1,1);noGlow.needsUpdate=true;

/** `uNight` runs from 0 in the golden afternoon to 1 at dusk. */
export const mood={
  uNight:{value:0},
  uHaze:{value:new T.Color()},
  uHazeGlow:{value:new T.Color()},
  uGlowDir:{value:new T.Vector3(.80,.10,-.59).normalize()},
  uMist:{value:0},
  uLamp:{value:new T.Color(1.55,.72,.22)},
  uGlow:{value:noGlow as T.Texture},
};

/** Pixels for one metre at one metre's distance, for every soft point sprite. */
export const pointScale={value:900};

interface Palette {
  key:T.Color;keyPower:number;keyDirection:T.Vector3;sky:T.Color;ground:T.Color;fill:number;
  haze:T.Color;hazeGlow:T.Color;density:number;mist:number;environment:number;
}
const DAY:Palette={
  key:new T.Color(0xffdbae),keyPower:4.3,keyDirection:new T.Vector3(.70,.56,.36).normalize(),
  sky:new T.Color(0xe9e0ee),ground:new T.Color(0xb99a78),fill:1.5,
  haze:new T.Color(0xe9cdb2),hazeGlow:new T.Color(0xffdf9f),density:.00162,mist:.46,environment:.45,
};
const NIGHT:Palette={
  key:new T.Color(0xe2cdf6),keyPower:1.7,keyDirection:new T.Vector3(.42,.66,.46).normalize(),
  sky:new T.Color(0xaba3ca),ground:new T.Color(0x7a6272),fill:1.7,
  haze:new T.Color(0x86749f),hazeGlow:new T.Color(0xd392b4),density:.00173,mist:.62,environment:.30,
};

/** Shared with baked shade on land and water. */
export const DAY_LIGHT=DAY;

export interface MoodLights {key:T.DirectionalLight;fill:T.HemisphereLight;fog:T.FogExp2;scene:T.Scene;keyDirection:T.Vector3;}
export function setMood(night:number,lights:MoodLights):void{
  const t=T.MathUtils.clamp(night,0,1);mood.uNight.value=t;
  lights.key.color.lerpColors(DAY.key,NIGHT.key,t);lights.key.intensity=T.MathUtils.lerp(DAY.keyPower,NIGHT.keyPower,t);
  lights.keyDirection.lerpVectors(DAY.keyDirection,NIGHT.keyDirection,t).normalize();
  lights.fill.color.lerpColors(DAY.sky,NIGHT.sky,t);lights.fill.groundColor.lerpColors(DAY.ground,NIGHT.ground,t);lights.fill.intensity=T.MathUtils.lerp(DAY.fill,NIGHT.fill,t);
  lights.fog.color.lerpColors(DAY.haze,NIGHT.haze,t);lights.fog.density=T.MathUtils.lerp(DAY.density,NIGHT.density,t);
  mood.uHaze.value.copy(lights.fog.color);mood.uHazeGlow.value.lerpColors(DAY.hazeGlow,NIGHT.hazeGlow,t);mood.uMist.value=T.MathUtils.lerp(DAY.mist,NIGHT.mist,t);
  lights.scene.environmentIntensity=T.MathUtils.lerp(DAY.environment,NIGHT.environment,t);
}

/** Morning mist lying on the far shore. The sea and the painting both end in it, so neither shows where it stops. */
export const shoreGLSL=`
vec3 shoreMist(vec3 colour,vec3 haze,vec3 glow,vec3 toGlow,vec3 ray,float thickness){
  float sunward=max(dot(ray,toGlow),0.);return mix(colour,mix(haze,glow,sunward*sunward*sunward),thickness*.62);
}`;
export const hazeVaryings='varying vec3 vHaze;\n';
/** The offset from the eye to this point, turned back into world axes. */
export const hazeVertex='vHaze=(vec4(mvPosition.xyz,0.)*viewMatrix).xyz;';
export const hazeUniforms=`uniform float uNight;uniform vec3 uHazeGlow;uniform vec3 uGlowDir;uniform float uMist;uniform vec3 uLamp;uniform sampler2D uGlow;
vec3 lampAt(vec3 point){
  if(uNight<.004)return vec3(0.);
  vec2 lamp=texture2D(uGlow,(point.xz-vec2(${GLOW_GRID.x.toFixed(1)},${GLOW_GRID.z.toFixed(1)}))/vec2(${GLOW_GRID.width.toFixed(1)},${GLOW_GRID.depth.toFixed(1)})).rg;
  return uLamp*(uNight*lamp.r*exp(-abs(point.y-lamp.g*${GLOW_GRID.height.toFixed(1)})*.16));
}
`;
export const hazeFragment=`
#ifdef USE_FOG
  float hazeLength=length(vHaze);
  float hazeAmount=exp(-fogDensity*fogDensity*hazeLength*hazeLength);
  hazeAmount=1.-hazeAmount*(1.-uMist*exp(-max(cameraPosition.y+vHaze.y,0.)*.055)*smoothstep(70.,430.,hazeLength));
  float hazeSun=max(dot(vHaze,uGlowDir)/hazeLength,0.);
  gl_FragColor.rgb=mix(gl_FragColor.rgb,mix(fogColor,uHazeGlow,hazeSun*hazeSun*hazeSun),hazeAmount);
#endif
`;

/** Add shared haze and lamplight to a built-in lit material, after whatever it already customises. */
export function inAir<M extends T.Material>(material:M,{lamp=true}:{lamp?:boolean}={}):M{
  const before=material.onBeforeCompile,key=material.customProgramCacheKey();
  material.onBeforeCompile=(shader,renderer)=>{
    before.call(material,shader,renderer);Object.assign(shader.uniforms,mood);valleyShade(shader);
    shader.vertexShader=hazeVaryings+shader.vertexShader.replace('#include <fog_vertex>',`#include <fog_vertex>\n${hazeVertex}`);
    shader.fragmentShader=hazeVaryings+hazeUniforms+shader.fragmentShader.replace('#include <fog_fragment>',hazeFragment);
    if(lamp)shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>','outgoingLight+=diffuseColor.rgb*lampAt(cameraPosition+vHaze);\n#include <opaque_fragment>');
  };
  material.customProgramCacheKey=()=>`${key}|air${Number(lamp)}`;
  return material;
}

/** Spread every lantern and window over a small map of the ground: strength in red, height in green. */
export function bakeGlow(lamps:ReadonlyArray<{x:number;y:number;z:number;power?:number;reach?:number}>):T.DataTexture{
  const {x:x0,z:z0,width,depth,columns,rows,height}=GLOW_GRID,sum=new Float32Array(columns*rows),level=new Float32Array(columns*rows);
  for(const lamp of lamps){
    const reach=lamp.reach??9,cx=(lamp.x-x0)/width*columns-.5,cz=(lamp.z-z0)/depth*rows-.5,r=reach/width*columns*2;
    for(let j=Math.max(0,Math.ceil(cz-r));j<=Math.min(rows-1,cz+r);j++)for(let i=Math.max(0,Math.ceil(cx-r));i<=Math.min(columns-1,cx+r);i++){
      const w=(lamp.power??1)*Math.exp(-(((i-cx)*width/columns)**2+((j-cz)*depth/rows)**2)/(reach*reach));
      const k=j*columns+i;sum[k]!+=w;level[k]!+=w*lamp.y;
    }
  }
  const data=new Uint8Array(columns*rows*4);
  for(let k=0;k<sum.length;k++){data[k*4]=Math.round(255*(1-Math.exp(-sum[k]!*.9)));data[k*4+1]=Math.round(255*T.MathUtils.clamp(sum[k]!>1e-4?level[k]!/sum[k]!/height:0,0,1));data[k*4+3]=255;}
  const map=new T.DataTexture(data,columns,rows);map.minFilter=map.magFilter=T.LinearFilter;map.needsUpdate=true;mood.uGlow.value=map;return map;
}
