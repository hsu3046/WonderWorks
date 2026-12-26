// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. https://www.aib.vote
import * as T from 'three';
import {noise,random,smooth} from './landscape.ts';
import {LOCOMOTION_BONES} from './squirrel-rig.ts';

/** Where a hair grows, how long it is there, its colour (linear) and the way it lies. */
export interface Follicle {point:T.Vector3;normal:T.Vector3;limb:number;color:T.Color;length:number;flow:T.Vector3;}
export interface GroomStyle {
  count:number;seed:number;length:readonly [number,number];width:readonly [number,number];lift:number;
  /** Adjusts the follicle in place; a zero length leaves the skin bare. */
  shape:(hair:Follicle,rng:()=>number)=>void;
  /** Relative follicle density by position. */
  density?:(point:T.Vector3)=>number;
}

/** The sculpt carries its own colour and relief; only the nose leather is glossy. */
export function createCoatMaterial(source:T.Material|T.Material[]):T.MeshPhysicalMaterial {
  const baked=(Array.isArray(source)?source[0]:source) as T.MeshStandardMaterial;
  const material=new T.MeshPhysicalMaterial({map:baked.map??null,normalMap:baked.normalMap??null,normalScale:new T.Vector2(.75,.75),roughness:.88,sheen:.30,sheenRoughness:.55,sheenColor:0xb06f3c});
  if(material.map)material.map.anisotropy=8;
  material.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vCoatRest;').replace('#include <begin_vertex>','#include <begin_vertex>\nvCoatRest=position;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vCoatRest;').replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
float noseLeather=1.0-smoothstep(.060,.095,length((vCoatRest-vec3(0.0,.735,-1.235))*vec3(.85,1.0,1.0)));
roughnessFactor=mix(roughnessFactor,.34,noseLeather);
`);
  };
  material.customProgramCacheKey=()=> 'squirrel-coat-v4';return material;
}

/** Share of the strands worth drawing when one body unit covers `pixels` on screen. */
export function furShare(pixels:number):number {return T.MathUtils.lerp(.42,1,smooth(110,300,pixels));}

/** Facial guard hairs settle onto the skin once they are thinner than a pixel, without dithering or LOD swaps. */
export function createFurMaterial():T.MeshPhysicalMaterial {
  const material=new T.MeshPhysicalMaterial({vertexColors:true,roughness:.86,side:T.DoubleSide,sheen:.34,sheenRoughness:.6,sheenColor:0xc98d58});
  const viewportHeight={value:720},viewport=new T.Vector4();
  material.onBeforeCompile=shader=>{
    shader.uniforms.furViewportHeight=viewportHeight;
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 furOffset;\nattribute vec4 furAcross;\nuniform float furViewportHeight;');
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
vec3 furRoot=position-furOffset.xyz;
float furDepth=max(.01,-(modelViewMatrix*vec4(furRoot,1.0)).z);
float furScale=length(modelViewMatrix[0].xyz)*projectionMatrix[1][1]*furViewportHeight*.5/furDepth,furPixels=.010*furScale;
// Far strands keep about half a pixel of body, so the coat never breaks up into glitter.
transformed+=furAcross.xyz*clamp(.46/furScale-furAcross.w*.01,0.0,.012);
transformed-=furOffset.xyz*furOffset.w*(1.0-smoothstep(.65,2.0,furPixels));
`);
    // Ribbon backs approximate the same outward-facing volume, not inward-facing sheets.
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',T.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;',''));
  };
  material.onBeforeRender=(renderer,_scene,camera,geometry,object)=>{
    renderer.getCurrentViewport(viewport);viewportHeight.value=viewport.w;
    // Strands are stored in random order, so any leading share covers the body evenly: draw fewer of them from afar.
    const view=object.modelViewMatrix.elements,scale=Math.hypot(view[0]!,view[1]!,view[2]!)*camera.projectionMatrix.elements[5]!*viewport.w*.5/Math.max(.01,-view[14]!);
    geometry.setDrawRange(0,Math.round(geometry.index!.count/9*furShare(scale))*9);
  };
  material.customProgramCacheKey=()=> 'squirrel-fur-v5';return material;
}

/**
 * Area-weighted curved strands. Colour and relative length come from the follicle map baked with the
 * sculpt (`_coat`), and skin weights are blended from the surface so the coat follows every joint.
 */
export function furGeometry(surface:T.BufferGeometry,style:GroomStyle):T.BufferGeometry {
  const {count}=style,rng=random(style.seed),points=surface.getAttribute('position'),surfaceNormals=surface.getAttribute('normal'),index=surface.getIndex(),coat=surface.getAttribute('_coat');
  const joints=surface.getAttribute('skinIndex'),weights=surface.getAttribute('skinWeight'),skinned=Boolean(joints&&weights);
  const faceCount=(index?index.count:points.count)/3,area=new Float64Array(faceCount);
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),ab=new T.Vector3(),ac=new T.Vector3();let total=0,boneCount=0;
  const vertex=(i:number):number=>index?index.getX(i):i;
  if(skinned)for(let i=0;i<joints.count;i++)for(let k=0;k<4;k++)boneCount=Math.max(boneCount,joints.getComponent(i,k)+1);
  for(let i=0;i<faceCount;i++){
    a.fromBufferAttribute(points,vertex(i*3));b.fromBufferAttribute(points,vertex(i*3+1));c.fromBufferAttribute(points,vertex(i*3+2));
    const size=ab.subVectors(b,a).cross(ac.subVectors(c,a)).length()*.5;
    total+=size*(style.density?.(a.add(b).add(c).divideScalar(3))??1);area[i]=total;
  }
  const positions=new Float32Array(count*15),normals=new Int8Array(count*20),colors=new Uint8Array(count*20),offsets=new Float32Array(count*20),sides=new Int8Array(count*20),indices=new Uint32Array(count*9);
  const skinIndices=skinned?new Uint8Array(count*20):null,skinWeights=skinned?new Uint16Array(count*20):null;
  const blend=new Float64Array(Math.max(boneCount,1)),selected=new Uint8Array(4),selectedWeights=new Uint16Array(4);
  const hair:Follicle={point:new T.Vector3(),normal:new T.Vector3(),limb:0,color:new T.Color(),length:1,flow:new T.Vector3()};
  const across=new T.Vector3(),mid=new T.Vector3(),tip=new T.Vector3(),at=new T.Vector3(),root=new T.Color(),shaft=new T.Color(),end=new T.Color();
  const {point:p,normal:n,flow}=hair;
  for(let strand=0;strand<count;strand++){
    const sample=rng()*total;let lo=0,hi=faceCount-1;
    while(lo<hi){const middle=(lo+hi)>>>1;if(area[middle]!<sample)lo=middle+1;else hi=middle;}
    const vertices=[vertex(lo*3),vertex(lo*3+1),vertex(lo*3+2)],edge=Math.sqrt(rng()),bary=[1-edge,edge*(1-rng()),0];bary[2]=1-bary[0]!-bary[1]!;
    p.set(0,0,0);n.set(0,0,0);blend.fill(0);hair.color.setRGB(0,0,0);hair.length=coat?0:1;
    for(let j=0;j<3;j++){
      const i=vertices[j]!,weight=bary[j]!;p.addScaledVector(a.fromBufferAttribute(points,i),weight);n.addScaledVector(a.fromBufferAttribute(surfaceNormals,i),weight);
      if(coat){hair.color.r+=coat.getX(i)*weight;hair.color.g+=coat.getY(i)*weight;hair.color.b+=coat.getZ(i)*weight;hair.length+=coat.getW(i)*2*weight;}
      if(skinned)for(let k=0;k<4;k++)blend[joints.getComponent(i,k)]!+=weights.getComponent(i,k)*weight;
    }
    n.normalize();hair.color.convertSRGBToLinear();
    hair.limb=0;for(let k=2;k<Math.min(LOCOMOTION_BONES,blend.length);k++)hair.limb+=blend[k]!;
    if(skinned){
      let sum=0;const raw=[0,0,0,0];for(let j=0;j<4;j++){let best=0;for(let k=1;k<blend.length;k++)if(blend[k]!>blend[best]!)best=k;selected[j]=best;raw[j]=blend[best]!;sum+=raw[j]!;blend[best]=0;}
      let rest=65535;for(let j=1;j<4;j++){selectedWeights[j]=Math.round(raw[j]!/sum*65535);rest-=selectedWeights[j]!;}selectedWeights[0]=rest;
    }
    flow.set(0,0,1);style.shape(hair,rng);
    flow.addScaledVector(n,-flow.dot(n));if(flow.lengthSq()<.0001)flow.set(1,0,0).cross(n);flow.normalize();across.crossVectors(n,flow).normalize();
    const full=Math.min(1,hair.length),length=T.MathUtils.lerp(style.length[0],style.length[1],rng())*hair.length,width=T.MathUtils.lerp(style.width[0],style.width[1],rng())*Math.min(1,.25+full)*(hair.length>.02?1:0);
    // Bow above the skin, then settle toward the coat instead of ending as a straight bristle.
    mid.copy(p).addScaledVector(n,length*style.lift*.98).addScaledVector(flow,length*.43);
    tip.copy(p).addScaledVector(n,length*style.lift*1.02).addScaledVector(flow,length*.9);
    // Shaded roots and sun-bleached tips give depth while the coat keeps one clean colour.
    const facial=smooth(-.62,-.80,p.z)*(surface.name==='tail'?0:1),tone=.90+rng()*.20;root.copy(hair.color).multiplyScalar(T.MathUtils.lerp(.84,.95,facial)*tone);shaft.copy(hair.color).multiplyScalar(tone);end.copy(hair.color).multiplyScalar(1.16*tone);end.r+=.012;end.g+=.006;
    for(let j=0;j<5;j++){
      if(j<2)at.copy(p).addScaledVector(across,(j===0?-1:1)*width);
      else if(j<4)at.copy(mid).addScaledVector(across,(j===2?-1:1)*width*.62);
      else at.copy(tip);
      const v=strand*5+j;at.toArray(positions,v*3);normals.set([n.x*127,n.y*127,n.z*127],v*4);
      const shade=j<2?root:j<4?shaft:end;colors.set([Math.min(1,shade.r)*255,Math.min(1,shade.g)*255,Math.min(1,shade.b)*255,255],v*4);
      // Signed direction across the ribbon, with its half width in hundredths.
      if(j<4){const sign=(j%2===0?-127:127);sides.set([across.x*sign,across.y*sign,across.z*sign,width*(j<2?1:.62)*100*127],v*4);}
      at.sub(p).toArray(offsets,v*4);offsets[v*4+3]=facial;
      if(skinIndices&&skinWeights){skinIndices.set(selected,v*4);skinWeights.set(selectedWeights,v*4);}
    }
    const v=strand*5;indices.set([v,v+2,v+1,v+1,v+2,v+3,v+2,v+4,v+3],strand*9);
  }
  const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.BufferAttribute(positions,3));geometry.setAttribute('normal',new T.BufferAttribute(normals,4,true));geometry.setAttribute('color',new T.BufferAttribute(colors,4,true));geometry.setAttribute('furOffset',new T.BufferAttribute(offsets,4));geometry.setAttribute('furAcross',new T.BufferAttribute(sides,4,true));geometry.setIndex(new T.BufferAttribute(indices,1));
  if(skinIndices&&skinWeights){geometry.setAttribute('skinIndex',new T.BufferAttribute(skinIndices,4));geometry.setAttribute('skinWeight',new T.BufferAttribute(skinWeights,4,true));}
  geometry.computeBoundingSphere();return geometry;
}

const caramel=new T.Color(.76,.445,.195).convertSRGBToLinear();
/** One broad caramel stripe a side, from the satchel to the rump. scripts/squirrel-model.py paints the same band on the skin. */
export function stripeAt(p:T.Vector3):number {
  const x=Math.abs(p.x);if(p.y<.12||p.z<-.16||p.z>.74)return 0;
  const along=Math.max(0,Math.min(1,(p.z+.16)/.90)),around=Math.atan2(x,Math.max(p.y-.12,1e-4));
  const centre=.60+.10*Math.sin(along*Math.PI*1.5)+.42*smooth(.62,1,along),half=.150*smooth(0,.16,along)*smooth(1,.70,along)+.004;
  return 1-smooth(.62,1.12,Math.abs(around-centre+.016*Math.sin(p.z*23+x*9))/half);
}
const muzzle=new T.Vector3(0,.70,-1.34);
/** Hair lies away from the nose, over the skull, along the back and down the limbs. */
export function bodyFlow(hair:Follicle,rng:()=>number):void {
  const {point:p,normal:n,flow}=hair,side=Math.sign(p.x)||1,ax=Math.abs(p.x);
  const skull=smooth(.42,.56,p.y)*smooth(-.34,-.44,p.z),ear=smooth(1.0,1.10,p.y)*smooth(.13,.19,ax),chest=smooth(-.40,-.62,p.z)*(1-skull);
  flow.set(0,-.18-.35*Math.max(0,-n.y),1);                                            // back and flanks
  flow.lerp(across.set(side*.12*smooth(.05,.2,ax),-1,.20),Math.max(chest*.95,smooth(.25,.75,hair.limb)*.9));
  flow.lerp(across.copy(p).sub(muzzle).normalize().add(lift.set(0,-.35*smooth(.25,.42,ax)*smooth(.95,.6,p.y),0)),skull);
  flow.lerp(across.set(side*.28,1,-.02),ear);
  hair.color.lerp(caramel,stripeAt(p)*.92);
  // Broad locks rather than independent bristles.
  flow.x+=(noise(p.x*7+p.y*5,p.z*7)-.5)*.75+(rng()-.5)*.30;flow.y+=(noise(p.z*6-p.y*4,p.x*9+3)-.5)*.55+(rng()-.5)*.22;
}
const across=new T.Vector3(),lift=new T.Vector3();
