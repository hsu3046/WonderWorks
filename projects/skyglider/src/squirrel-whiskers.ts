// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. https://www.aib.vote
import * as T from 'three';
import {random} from './landscape.ts';

/** Irregular follicles and tapered, curved shafts rooted in the sculpted muzzle move with the head. */
export function addSquirrelWhiskers(parent:T.Group,surface:T.BufferGeometry):void {
  const positions:number[]=[],normals:number[]=[],colors:number[]=[],radii:number[]=[],indices:number[]=[];
  const point=new T.Vector3(),normal=new T.Vector3(),color=new T.Color(),target=new T.Vector3();
  const dark=new T.Color('#a98a6a'),light=new T.Color('#f1e4cc'),segments=18,sides=5,surfacePoints=surface.getAttribute('position');
  const root=(x:number,y:number,z:number):T.Vector3=>{
    let best=Infinity,index=0;target.set(x,y,z);
    for(let i=0;i<surfacePoints.count;i++){const distance=point.fromBufferAttribute(surfacePoints,i).distanceToSquared(target);if(distance<best){best=distance;index=i;}}
    return new T.Vector3().fromBufferAttribute(surfacePoints,index);
  };
  for(const sign of [-1,1]){
    // Independent seeds avoid a mirrored comb, while keeping the groom stable between loads.
    const rng=random(sign<0?4217:8611),count=7;
    for(let strand=0;strand<count;strand++){
      const row=strand%3,start=root(sign*(.125+rng()*.03),.690-row*.026+rng()*.010,-1.160+Math.floor(strand/3)*.036+rng()*.012),reach=.26+rng()*.20;
      const rise=.050-row*.060+(rng()-.5)*.05,sweep=.02+rng()*.13,droop=.030+rng()*.035;
      const end=start.clone().add(new T.Vector3(sign*reach,rise-droop,sweep));
      const first=start.clone().add(new T.Vector3(sign*reach*.30,rise*.45+.012,-.020));
      const second=start.clone().add(new T.Vector3(sign*reach*.70,rise*.95+.010,sweep*.40));
      const curve=new T.CubicBezierCurve3(start,first,second,end),frames=curve.computeFrenetFrames(segments,false);
      const thickness=.0017+rng()*.0007,offset=positions.length/3;
      for(let i=0;i<=segments;i++){
        const t=i/segments,radius=thickness*Math.pow(1-t,.72)+.00012;curve.getPoint(t,point);color.copy(dark).lerp(light,Math.min(1,.15+t*2.2));
        for(let j=0;j<sides;j++){
          const angle=j/sides*Math.PI*2;normal.copy(frames.normals[i]!).multiplyScalar(Math.cos(angle)).addScaledVector(frames.binormals[i]!,Math.sin(angle));
          positions.push(point.x+normal.x*radius,point.y+normal.y*radius,point.z+normal.z*radius);normal.toArray(normals,normals.length);color.toArray(colors,colors.length);radii.push(radius);
          if(i<segments){const a=offset+i*sides+j,b=offset+i*sides+(j+1)%sides;indices.push(a,b,a+sides,b,b+sides,a+sides);}
        }
      }
    }
  }
  const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));geometry.setAttribute('normal',new T.Float32BufferAttribute(normals,3));geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));geometry.setAttribute('whiskerRadius',new T.Float32BufferAttribute(radii,1));geometry.setIndex(indices);geometry.computeBoundingSphere();
  // Below a pixel a shaft stays one pixel wide and turns translucent instead of breaking into dots.
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.6,transparent:true,depthWrite:false}),viewportHeight={value:720},viewport=new T.Vector4();
  material.onBeforeCompile=shader=>{
    shader.uniforms.whiskerViewport=viewportHeight;
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute float whiskerRadius;\nuniform float whiskerViewport;\nvarying float vWhisker;').replace('#include <begin_vertex>',`#include <begin_vertex>
float whiskerScale=length(modelViewMatrix[0].xyz)*projectionMatrix[1][1]*whiskerViewport*.5/max(.01,-(modelViewMatrix*vec4(position,1.0)).z);
float whiskerWidth=max(whiskerRadius,.62/whiskerScale);vWhisker=clamp(whiskerRadius/whiskerWidth*1.25,0.0,1.0);
transformed+=objectNormal*(whiskerWidth-whiskerRadius);
`);
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying float vWhisker;').replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.a*=vWhisker*vWhisker;');
  };
  material.onBeforeRender=renderer=>{renderer.getCurrentViewport(viewport);viewportHeight.value=viewport.w;};material.customProgramCacheKey=()=> 'squirrel-whiskers-v4';
  const whiskers=new T.Mesh(geometry,material);whiskers.name='Curved muzzle whiskers';parent.add(whiskers);
}
