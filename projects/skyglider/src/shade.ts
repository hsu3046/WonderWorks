// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. https://www.aib.vote
// How cast shadows look. One shadow map follows the animal; these rules keep its edge from showing
// and let the animal's own shadow widen and fade with the air beneath it, as real shadows do.
import * as T from 'three';

/** Half the width of the lit square, its pixels, and the sun's stand-off along the light, all in metres. */
export const SHADOW={half:38,pixels:2048,near:1,far:460,away:250};
/** Anything within this distance of the animal along the light can only be the animal when it is airborne. */
const BODY=3;
const depthAt=(metres:number)=>((metres-SHADOW.near)/(SHADOW.far-SHADOW.near)).toFixed(6);

/** 0 while the paws touch something, 1 in open air. */
const aloft={value:0};
/** How much of the animal's shadow is drawn at all: 1 near the ground, 0 once it is too far away to matter. */
const shown={value:1},parting={value:0};

/** The animal's shadow after falling some metres along the light: it loses strength over `fade` and widens by `spread` per metre. */
const CAST={fade:20,edge:.11,spread:.045};
export const castShadow=(metres:number)=>{const fallen=Math.max(metres-BODY,0);return {strength:Math.exp(-fallen/CAST.fade),blur:CAST.edge+fallen*CAST.spread};};

const valley=`
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0 && defined( SHADOWMAP_TYPE_PCF )
uniform float uParting;uniform float uShown;
float valleyShadow(sampler2DShadow map,vec2 size,float strength,float bias,float radius,vec4 coord){
  vec3 at=coord.xyz/coord.w;vec2 off=(at.xy-.5)*${(SHADOW.half*2).toFixed(1)};float reach=max(abs(off.x),abs(off.y)),lit=1.;
  if(reach<${(SHADOW.half*.97).toFixed(2)}){
    float phi=interleavedGradientNoise(gl_FragCoord.xy)*PI2,wide=radius/size.x,fallen=(at.z-${depthAt(SHADOW.away)})*${(SHADOW.far-SHADOW.near).toFixed(1)};
    lit=0.;for(int i=0;i<5;i++)lit+=textureLod(map,vec3(at.xy+vogelDiskSample(i,5,phi)*wide,at.z+bias),0.);lit*=.2;
    // The uniform comes first: it is zero on the ground and high up, and then the rest costs nothing.
    if(uParting>0.&&fallen>${BODY.toFixed(1)}&&dot(off,off)<56.){
      // Two comparisons bracket the animal's own depth, so their difference is the light that it alone takes away.
      float own=0.,soft=0.,spread=(${CAST.edge}+(fallen-${BODY.toFixed(1)})*${CAST.spread})/${(SHADOW.half*2).toFixed(1)};
      for(int i=0;i<5;i++){vec2 q=at.xy+vogelDiskSample(i,5,phi)*wide;own+=textureLod(map,vec3(q,${depthAt(SHADOW.away-BODY)}),0.)-textureLod(map,vec3(q,${depthAt(SHADOW.away+BODY)}),0.);}
      for(int i=0;i<12;i++){vec2 q=at.xy+vogelDiskSample(i,12,phi)*spread;soft+=textureLod(map,vec3(q,${depthAt(SHADOW.away-BODY)}),0.)-textureLod(map,vec3(q,${depthAt(SHADOW.away+BODY)}),0.);}
      lit=mix(lit,min(1.,lit+own*.2)*(1.-soft/12.*uShown*exp((${BODY.toFixed(1)}-fallen)/${CAST.fade.toFixed(1)})),uParting);
    }
    // Shade ends in a soft ring well inside the map, where the shade painted under every tree takes over.
    lit=mix(1.,lit,strength*(1.-smoothstep(${(SHADOW.half*.80).toFixed(2)},${(SHADOW.half*.97).toFixed(2)},reach)));
  }
  return lit;
}
#endif
`;
interface Shader {uniforms:Record<string,T.IUniform>;fragmentShader:string;}
const callShadow=(name:string)=>T.ShaderChunk.lights_fragment_begin.replace('getShadow( directionalShadowMap[ i ]',`${name}( directionalShadowMap[ i ]`);

/** For everything that belongs to the valley. Materials without lights pass through unchanged. */
export function valleyShade(shader:Shader):void{
  shader.uniforms.uParting=parting;shader.uniforms.uShown=shown;
  shader.fragmentShader=shader.fragmentShader.replace('#include <shadowmap_pars_fragment>',`#include <shadowmap_pars_fragment>\n${valley}`).replace('#include <lights_fragment_begin>',callShadow('valleyShadow'));
}
/** Everything of the animal that throws a shadow. */
const casters:T.Object3D[]=[];
/** For the animal: in the air its body lets more light through to its own back and membranes. */
export function bodyShade(root:T.Object3D,open=.55):void{
  const seen=new Set<T.Material>();casters.length=0;
  root.traverse(o=>{if(o.castShadow)casters.push(o);if(o instanceof T.Mesh)for(const m of Array.isArray(o.material)?o.material:[o.material])seen.add(m as T.Material);});
  for(const material of seen){
    const before=material.onBeforeCompile,key=material.customProgramCacheKey();
    material.onBeforeCompile=(shader,renderer)=>{
      before.call(material,shader,renderer);shader.uniforms.uAloft=aloft;shader.uniforms.uShown=shown;
      shader.fragmentShader=shader.fragmentShader.replace('#include <shadowmap_pars_fragment>',`#include <shadowmap_pars_fragment>
        #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0 && defined( SHADOWMAP_TYPE_PCF )
        uniform float uAloft;uniform float uShown;
        float bodyShadow(sampler2DShadow map,vec2 size,float strength,float bias,float radius,vec4 coord){return getShadow(map,size,strength*(1.-uAloft*(1.-uShown*${(1-open).toFixed(2)})),bias,radius*(1.+uAloft*1.4),coord);}
        #endif`).replace('#include <lights_fragment_begin>',callShadow('bodyShadow'));
    };
    material.customProgramCacheKey=()=>`${key}|body`;
  }
}

/** Between these two falls the shadow goes from its natural faintness to nothing. */
const HIGH={fades:26,gone:48};
/** Metres along the light before the shadow of a point meets the ground, looked for as far as it matters. */
export function shadowFall(point:T.Vector3,direction:T.Vector3,ground:(x:number,z:number)=>number,reach=HIGH.gone):number{
  for(let d=0;d<reach;d+=2)if(point.y-direction.y*d<=ground(point.x-direction.x*d,point.z-direction.z*d))return d;
  return reach;
}
/** Once per frame. `rise` is 0 on the ground and 1 in open air; a shadow that is not seen is not computed either. */
export function liftShadow(rise:number,fall:number,dt:number):void{
  const wanted=rise>0?1-T.MathUtils.smoothstep(fall,HIGH.fades,HIGH.gone):1;
  // A cliff edge changes the fall at once; the eye should not notice.
  shown.value+=(wanted-shown.value)*(1-Math.exp(-dt*5));if(Math.abs(wanted-shown.value)<.004)shown.value=wanted;
  aloft.value=rise;const drawn=rise<1||shown.value>0;parting.value=drawn?rise:0;
  for(const part of casters)part.castShadow=drawn;
}

const right=new T.Vector3(),up=new T.Vector3();
/** Move the lit square in whole pixels, so that still shadows do not crawl while the animal flies. */
export function followShadow(sun:T.DirectionalLight,point:T.Vector3,direction:T.Vector3):void{
  const pixel=SHADOW.half*2/SHADOW.pixels;right.crossVectors(T.Object3D.DEFAULT_UP,direction).normalize();up.crossVectors(direction,right);
  sun.target.position.copy(point);
  for(const axis of [right,up]){const along=point.dot(axis);sun.target.position.addScaledVector(axis,Math.round(along/pixel)*pixel-along);}
  sun.position.copy(sun.target.position).addScaledVector(direction,SHADOW.away);
}
export function setShadow(sun:T.DirectionalLight):void{
  const {shadow}=sun,{half,pixels,near,far}=SHADOW,{camera}=shadow;sun.castShadow=true;shadow.mapSize.set(pixels,pixels);
  camera.left=camera.bottom=-half;camera.right=camera.top=half;camera.near=near;camera.far=far;shadow.bias=-.00012;shadow.normalBias=.08;shadow.radius=3;
}
