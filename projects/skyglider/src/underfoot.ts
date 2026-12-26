// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. https://www.aib.vote
import * as T from 'three';

/** The squirrel's body on the ground plan: its middle, the height of its soles, and half its length as a direction. */
const uBody={value:new T.Vector3(0,1e4,0)},uAlong={value:new T.Vector2(0,1)},uClear={value:0},forward=new T.Vector3();
/** From the origin of the squirrel down to its soles, and how far its middle lies ahead of that origin. */
const SOLES=.72,AHEAD=.2,HALF_LENGTH=1.05;

/** Call once a frame, after the squirrel has been placed. */
export function pressPlants(body:T.Object3D):void{
  forward.set(0,0,-1).applyQuaternion(body.quaternion);
  const level=Math.max(.2,Math.hypot(forward.x,forward.z)),x=forward.x/level,z=forward.z/level;
  uBody.value.set(body.position.x+x*AHEAD,body.position.y-SOLES,body.position.z+z*AHEAD);uAlong.value.set(x*HALF_LENGTH,z*HALF_LENGTH);
}
/**
 * Plants bend outward and lie down where the squirrel stands or passes low over them, and rise again behind it, so no
 * leaf cuts through its body. Between the squirrel and the viewer they duck below the line of sight to its paws.
 * `half` and `height` are the size of one plant before its instance is scaled.
 */
export function partUnder(shader:{uniforms:Record<string,T.IUniform>;vertexShader:string},half:number,height:number):void{
  Object.assign(shader.uniforms,{uBody,uAlong});
  shader.vertexShader='uniform vec3 uBody;uniform vec2 uAlong;\n'+shader.vertexShader.replace('#include <project_vertex>',`{
      vec3 root=(modelMatrix*vec4(instanceMatrix[3].xyz,1.)).xyz;vec2 off=root.xz-uBody.xz,view=cameraPosition.xz-uBody.xz;
      float wide=length(instanceMatrix[0].xyz),tall=length(instanceMatrix[1].xyz),spread=wide*${half.toFixed(3)},size=tall*${height.toFixed(3)};
      vec2 beside=off-uAlong*clamp(dot(off,uAlong)/dot(uAlong,uAlong),-1.,1.);
      float toward=clamp(dot(off,view)/max(dot(view,view),.01),0.,1.);vec2 across=off-view*toward;
      across-=uAlong*clamp(dot(across,uAlong)/dot(uAlong,uAlong),-1.,1.)*(1.-toward);
      float under=mix(1.,clamp((uBody.y-root.y)/size,.07,1.),1.-smoothstep(.55+spread*.6,.85+spread*1.1,length(beside)));
      float before=mix(1.,clamp((mix(uBody.y+.30,cameraPosition.y,toward)-root.y)/size,.14,1.),1.-smoothstep(.55+spread*.6,.95+spread*1.2,length(across)));
      float low=min(under,before);
      if(low<1.){
        float own=fract(sin(dot(root.xz,vec2(12.9898,78.233)))*43758.5453)*6.2832;
        vec2 away=normalize(beside*(1.-under)+across*(1.-before)+vec2(cos(own),sin(own))*.06)*transformed.y*tall*sqrt(1.-low*low)*.8;
        transformed.y*=low;transformed.xz+=vec2(dot(instanceMatrix[0].xz,away),dot(instanceMatrix[2].xz,away))/(wide*wide);
      }
    }
    #include <project_vertex>`);
}

/**
 * Leaves that hang between the viewer and the squirrel, or right at its body, thin out pixel by pixel, so a crown never hides
 * it or cuts through it. The shadow of the tree stays whole.
 */
export function thinBefore(shader:{uniforms:Record<string,T.IUniform>;vertexShader:string;fragmentShader:string},solid=false):void{
  shader.uniforms.uBody=uBody;if(solid)shader.uniforms.uClear=uClear;
  shader.vertexShader='varying vec3 vLeafAt;\n'+shader.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
    vec4 leafAt=vec4(transformed,1.);
    #ifdef USE_INSTANCING
      leafAt=instanceMatrix*leafAt;
    #endif
    vLeafAt=(modelMatrix*leafAt).xyz;`);
  shader.fragmentShader=`uniform vec3 uBody;varying vec3 vLeafAt;${solid?'uniform float uClear;':''}\n`+shader.fragmentShader.replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
    {
      vec3 line=uBody+vec3(0.,.85,0.)-cameraPosition,leaf=vLeafAt-cameraPosition;float along=clamp(dot(leaf,line)/dot(line,line),0.,1.);
      // What stands on the ground goes down to its foot: a stump left over would puzzle more than the whole tree.
      vec3 away=leaf-line*along;away.y*=away.y<0.?.4:1.;
      float wide=mix(.8,2.3,along)*(1.-${solid?'smoothstep(.80,.95,along)':'.62*smoothstep(.84,1.,along)'})+.001,kept=min(smoothstep(wide*.62,wide*1.2,length(away)),smoothstep(1.1,2.8,length(leaf)));${solid?'kept=max(kept,1.-uClear);':''}
      if(kept<.999&&kept<=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715)))))discard;
    }`);
}
/** Stones, trunks, houses and lanterns do the same while the squirrel is on or near the ground. On its bough they stay whole. */
export function seeThrough<M extends T.Material>(material:M):M{
  const before=material.onBeforeCompile,key=material.customProgramCacheKey();
  material.onBeforeCompile=(shader,renderer)=>{before.call(material,shader,renderer);thinBefore(shader,true);};
  material.customProgramCacheKey=()=>`${key}|clear`;return material;
}
export function clearView(amount:number):void{uClear.value=amount;}
