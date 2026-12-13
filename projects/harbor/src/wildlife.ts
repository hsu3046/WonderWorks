// SPDX-License-Identifier: GPL-3.0-only
// © 2026 AIB Inc. https://www.aib.vote
import * as T from 'three';
import {createGulls} from './gulls.ts';
import {fishGeometry} from '../../fish/src/geometry.ts';
import type {BoatPose} from './navigation';
import {fishJump,schoolMotion,whaleMotion,WHALE_SCALE,WHALE_PERIOD} from './wildlife-motion.ts';

import {createWhaleWater} from './whale-water.ts';

import {whaleGeometry,whaleFin,whaleFlukes,rings,sides} from './humpback.ts';

// Restore the water colour as the line of sight through the water gets longer.
function submerge(material:T.MeshStandardMaterial,water:T.ShaderMaterial,absorption:number){
 const compile=material.onBeforeCompile;
 material.onBeforeCompile=(s,renderer)=>{
  compile.call(material,s,renderer);
  s.uniforms.seaColor=water.uniforms.waterColor;
  const varying='varying float opticalDepth;\n';
  s.vertexShader=varying+s.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
    vec4 point=vec4(transformed,1.);
    #ifdef USE_INSTANCING
     point=instanceMatrix*point;
    #endif
    vec3 world=(modelMatrix*point).xyz;
    opticalDepth=max(.0,.05-world.y)/max(.45,normalize(cameraPosition-world).y);`);
  s.fragmentShader=varying+'uniform vec3 seaColor;\n'+s.fragmentShader.replace('#include <fog_fragment>',`
    #include <fog_fragment>
    gl_FragColor.rgb=mix(seaColor,gl_FragColor.rgb,exp(-opticalDepth*${absorption.toFixed(2)}));`);
 };
 material.customProgramCacheKey=()=>'harbor-depth-'+absorption;
}

export function createWildlife(scene:T.Scene,waterMesh:T.Mesh<T.BufferGeometry,T.ShaderMaterial>){
 const water=waterMesh.material;
 // Transparent water must precede mist/foam or it paints over particles with no depth writes.
 waterMesh.renderOrder=-10;
 const deepMat=new T.MeshBasicMaterial({fog:false});deepMat.color=water.uniforms.waterColor.value as T.Color;
 const deep=new T.Mesh(new T.PlaneGeometry(1500,1500),deepMat);deep.rotation.x=-Math.PI/2;deep.position.y=-18;deep.name='UnderwaterTint';scene.add(deep);
 const clock={value:0},dummy=new T.Object3D();dummy.rotation.order='YXZ';
 const gulls=createGulls(scene,clock);
 // Silver Current is authored nose-first along +X. Harbor steering uses +Z.
 const fishGeo=fishGeometry().rotateY(-Math.PI/2),fishCount=60;
 fishGeo.setAttribute('seed',new T.InstancedBufferAttribute(Float32Array.from({length:fishCount},(_,i)=>i*2.399),1));
 const fishMat=new T.MeshStandardMaterial({vertexColors:true,roughness:.29,metalness:.12,side:T.DoubleSide});
 fishMat.onBeforeCompile=s=>{
  s.uniforms.lifeTime=clock;
  // Port the travelling body wave and its normal correction to WebGL.
  const varyings='varying vec2 scalesUV; varying float surfacePart;\n';
  s.vertexShader=varyings+'uniform float lifeTime;attribute float seed;attribute vec2 skinUV;attribute float fishPart;\n'+s.vertexShader;
  s.vertexShader=s.vertexShader.replace('#include <beginnormal_vertex>',`#include <beginnormal_vertex>
   scalesUV=skinUV;surfacePart=fishPart;
   float tail=max(0.,.42-position.z);
   float effort=.46+.10*sin(lifeTime*.9+seed);
   float amplitude=(tail*tail*.22+tail*.08+.012)*effort;
   float phase=lifeTime*(9.+1.5*sin(seed))+seed+position.z*7.8;
   float dx=cos(phase)*amplitude*7.8-sin(phase)*(.44*tail+.08)*effort;
   float dy=cos(phase*.65)*.012*7.8*.65;
   objectNormal.z-=dot(objectNormal.xy,vec2(dx,dy));`);
  s.vertexShader=s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   transformed.xy+=vec2(sin(phase)*amplitude,sin(phase*.65)*.012);`);
  s.fragmentShader=varyings+s.fragmentShader.replace('#include <opaque_fragment>',`
   vec2 grid=scalesUV*vec2(30.,16.);
   float detail=1.-smoothstep(.35,1.4,max(length(dFdx(grid)),length(dFdy(grid))));
   grid.x+=fract(floor(grid.y)*.5);
   vec2 cell=fract(grid)-.5;
   float body=(1.-step(.5,surfacePart))*(1.-smoothstep(.72,.86,scalesUV.x));
   float rim=1.-abs(dot(normal,normalize(vViewPosition)));
   float sheen=pow(max(0.,dot(normal,normalize(normalize(vViewPosition)+vec3(-.46,.62,.66)))),16.);
   float sparkle=fract(sin(dot(floor(grid),vec2(127.1,311.7)))*43758.5453);
   float scales=detail*(sparkle*.36-.21*smoothstep(.3,.5,length(cell)));
   outgoingLight+=body*vec3(.68,.92,1.)*(.09+.24*rim*rim+sheen*(.55+scales)+.12*scales);
   #include <opaque_fragment>`);
 };
 submerge(fishMat,water,3.3);
 const fish=new T.InstancedMesh(fishGeo,fishMat,fishCount);fish.name='HarborShoals';fish.frustumCulled=false;fish.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(fish);
 // Only small moving patches reveal fish; the rest of the existing water stays opaque.
 const schools=Array.from({length:3},()=>new T.Vector3()),whaleWindow=new T.Vector4();water.uniforms.wildlifeSchools={value:schools};water.uniforms.wildlifeWhale={value:whaleWindow};
 const anchor='gl_FragColor = vec4( outgoingLight, alpha );';if(!water.fragmentShader.includes(anchor))throw new Error('Water shader fish-window anchor changed');
 water.fragmentShader='uniform vec3 wildlifeSchools[3];uniform vec4 wildlifeWhale;\n'+water.fragmentShader;
 water.fragmentShader=water.fragmentShader.replace(anchor,`${anchor}
  float shoalWindow=0.;for(int i=0;i<3;i++){shoalWindow=max(shoalWindow,1.-smoothstep(2.8,4.6,length(worldPosition.xz-wildlifeSchools[i].xy)));}
  float whaleWindow=(1.-smoothstep(11.,19.,length(worldPosition.xz-wildlifeWhale.xy)))*wildlifeWhale.z;
  gl_FragColor.a*=1.-max(shoalWindow*.26*mix(.45,1.,theta),whaleWindow*.27);`);water.transparent=true;water.needsUpdate=true;
 const whale=new T.Group();whale.name='Humpback';whale.rotation.order='YXZ';whale.scale.setScalar(WHALE_SCALE);scene.add(whale);
 const skin=new T.MeshStandardMaterial({vertexColors:true,roughness:.43,metalness:.015,side:T.DoubleSide});
 submerge(skin,water,.3);
 const body=whaleGeometry();
 whale.add(new T.Mesh(body,skin));
 const vertices=body.getAttribute('position'),rest=vertices.array.slice();
 if(vertices instanceof T.BufferAttribute)vertices.setUsage(T.DynamicDrawUsage);
 // Integrate along the spine at fixed arc length. Each section rotates around its own centre.
 const spine=Array.from({length:rings+1},(_,j)=>({z:rest[j*sides*3+2],x:0,y:0,depth:0,angle:0}));
 function bend(time:number,phase:number){
  spine[0].depth=spine[0].y=0;
  const rise=1-T.MathUtils.smoothstep(phase,3,7);
  for(let j=0;j<spine.length;j++){
   const section=spine[j],z=section.z;
   // Let the peduncle trail the movement of the trunk rather than pivot as one rigid piece.
   section.x=.44*Math.max(0,-z/4)**2*Math.sin(time*.54+z*.56);
   const sweep=T.MathUtils.smoothstep(phase+z*.77,17,24);
   const rigid=T.MathUtils.smoothstep(phase,18,25);
   const beat=Math.sin(time*1.34+z*1.21)*(.018+.14*Math.pow(Math.max(0,-z/4),2));
   section.angle=(sweep-rigid)*.94+beat-rise*(.18+.07*z)
    -.32*(1-rigid)*(1-T.MathUtils.smoothstep(z,-4,-.85));
   if(j){
    const prev=spine[j-1],ds=z-prev.z,a=(section.angle+prev.angle)*.5;
    section.y=prev.y-Math.sin(a)*ds;
    section.depth=prev.depth+Math.cos(a)*ds;
   }
  }
  const root=spine[Math.round(rings*.46)],dy=root.y,dz=root.depth-root.z;
  for(const section of spine){section.y-=dy;section.depth-=dz;}
 }
 function attach(part:T.Object3D,j:number,height:number){
  const section=spine[j];
  part.position.x=section.x;
  part.position.y=section.y+height*Math.cos(section.angle);
  part.position.z=section.depth+height*Math.sin(section.angle);
  part.rotation.x=section.angle;
 }
 const tail=new T.Group();tail.name='WhaleFlukes';whale.add(tail);
 tail.add(new T.Mesh(whaleFlukes(),skin));
 const fins=[-1,1].map(side=>{const fin=new T.Mesh(whaleFin(side),skin);whale.add(fin);return fin;});
 const eyeMaterial=new T.MeshStandardMaterial({color:0x081518,roughness:.12});
 submerge(eyeMaterial,water,.3);
 const eyes:T.Mesh[]=[];
 for(let i=0;i<2;i++){const eye=new T.Mesh(new T.SphereGeometry(.028,10,8),eyeMaterial);whale.add(eye);eyes.push(eye);}
 function pose(time:number,w:ReturnType<typeof whaleMotion>){
  whale.position.set(w.x,w.y+.09*Math.sin(time*1.1),w.z);
  whale.rotation.set(w.pitch,w.heading,Math.sin(time*.31)*.055);
  bend(time,w.phase);
  attach(tail,1,-.045);
  tail.rotation.x+=Math.sin(time*1.34-4.9)*.09+w.tailLift;
  tail.updateWorldMatrix(true,false);
  return tail.matrixWorld;
 }
 function flex(time:number){
  spine.forEach(({x,y,depth,angle},j)=>{
   const c=Math.cos(angle),s=Math.sin(angle);
   for(let k=j*sides;k<(j+1)*sides;k++){
    const h=rest[k*3+1];
    vertices.setX(k,rest[k*3]+x);vertices.setY(k,y+h*c);vertices.setZ(k,depth+h*s);
   }
  });
  vertices.needsUpdate=true;
  body.computeVertexNormals();
  body.computeBoundingSphere();
  fins.forEach((fin,i)=>{
   attach(fin,Math.round(rings*.55),-.17);
   fin.rotation.z=(i?1:-1)*(-.19+Math.sin(time*.7+i*.65)*.12);
  });
  eyes.forEach((eye,i)=>{
   attach(eye,Math.round(rings*.695),-.13);
   eye.position.x=i ? .85 : -.85;
  });
 }
 const whaleWater=createWhaleWater(scene,water);
 const rippleGeo=new T.RingGeometry(.82,1,48);const rippleAlpha=new Float32Array(6);rippleGeo.setAttribute('strength',new T.InstancedBufferAttribute(rippleAlpha,1));
 const rippleMat=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,vertexShader:'attribute float strength;varying float a;varying vec2 p;void main(){a=strength;p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',fragmentShader:'varying float a;varying vec2 p;void main(){float r=length(p);float soft=smoothstep(.82,.89,r)*(1.-smoothstep(.92,1.,r));float broken=.25+.75*smoothstep(-.5,.8,sin(atan(p.y,p.x)*13.+r*41.));gl_FragColor=vec4(.58,.73,.69,a*soft*broken);}' });
 const ripples=new T.InstancedMesh(rippleGeo,rippleMat,6);ripples.name='WildlifeRipples';ripples.frustumCulled=false;scene.add(ripples);
 const schoolStates=[schoolMotion(0,0),schoolMotion(0,1),schoolMotion(0,2)];
 const whalePoint=new T.Vector3(),blowPoint=new T.Vector3();let lastWhale=whaleMotion(0),jumping=0;
 function ripple(index:number,x:number,z:number,size:number,opacity:number){dummy.position.set(x,.075,z);dummy.rotation.set(-Math.PI/2,0,0);dummy.scale.set(size,size*.75,1);dummy.updateMatrix();ripples.setMatrixAt(index,dummy.matrix);rippleAlpha[index]=opacity;}
 function update(time:number,boat:BoatPose){
  clock.value=time;
  gulls.update(time);
  jumping=0;
  for(let g=0;g<3;g++){const p=schoolMotion(time,g);schoolStates[g]=p;schools[g].set(p.x,p.z,3);}
  for(let i=0;i<fishCount;i++){
   const group=Math.floor(i/20),p=schoolStates[group],phase=i*2.399,spread=.65+(i%7)*.32;
   let x=p.x+Math.cos(phase+time*.34)*spread,z=p.z+Math.sin(phase+time*.34)*spread*.6;
   const dx=x-boat.x,dz=z-boat.z,d=Math.hypot(dx,dz),avoid=(1-T.MathUtils.smoothstep(d,1,4))*1.7;
   if(d>.001){x+=dx/d*avoid;z+=dz/d*avoid;}
   const jump=fishJump(time,i);if(jump.height>.3)jumping++;
   dummy.position.set(x,-.22-(i%5)*.055+jump.height,z);dummy.rotation.set(-Math.atan2(jump.slope,2)*.7,p.heading+Math.sin(phase+time*.34)*.25,Math.sin(time*1.25+phase)*.25);dummy.scale.setScalar(.55+(i%4)*.09);dummy.updateMatrix();fish.setMatrixAt(i,dummy.matrix);
   if(i%20<2){const slot=group*2+i%20;ripple(slot,x,z,jump.splash>=0?.25+jump.splash*1.7:0,jump.splash>=0?Math.sin(jump.splash*Math.PI)*.18:0);}
  }
  fish.instanceMatrix.needsUpdate=true;
  const w=whaleMotion(time);lastWhale=w;whaleWindow.set(w.x,w.z,w.visible?1:0,0);whalePoint.set(w.x,1.6,w.z);whale.visible=w.visible;
  whaleWater.prepareDive(time,w,pose);
  if(w.visible){
   pose(time,w);flex(time);
   whale.updateMatrixWorld(true);
   blowPoint.fromBufferAttribute(vertices,Math.round(rings*.61)*sides).applyMatrix4(whale.matrixWorld);
  }
  whaleWater.update(time,w,blowPoint,tail.matrixWorld);
  ripples.instanceMatrix.needsUpdate=true;rippleGeo.attributes.strength.needsUpdate=true;
 }
 return {update,whalePoint,status:()=>lastWhale.phase<5?'A HUMPBACK RISES FROM THE DEEP':lastWhale.spout>=0?'A HUMPBACK TAKES A BREATH':lastWhale.phase>=18&&lastWhale.phase<32?'FLUKES UP · DIVING BELOW THE SURFACE':lastWhale.visible?'A QUIET PASSAGE THROUGH THE BAY':`BELOW THE SURFACE · RETURNS IN ${Math.ceil(WHALE_PERIOD-lastWhale.phase)}s`,diagnostics:()=>({gulls:gulls.count,fish:fishCount,jumping,whale:{...lastWhale}})};
}
