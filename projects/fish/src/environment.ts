import { nativeShader } from './native-shader';
// SPDX-License-Identifier: GPL-3.0-only — Copyright 2026 AIB Inc.
import { type Node, InstancedBufferAttribute, TextureLoader, RepeatWrapping, BackSide, DataTexture, LinearFilter, RedFormat, DoubleSide, IcosahedronGeometry, InstancedMesh, Mesh, MeshBasicNodeMaterial, Object3D, PlaneGeometry, Scene, SphereGeometry } from 'three/webgpu';
import { Fn, attribute, float, mix, vec2, instanceIndex, normalWorld, positionLocal, positionWorld, sin, smoothstep, texture, triplanarTexture, uv, vec3 } from 'three/tsl';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { plantCorals } from './corals';
import { grassGeometry, seabedHeight } from './geometry';
import { WHALE_SCALE, randomGenerator, type OceanUniforms } from './shared';
import { causticField, waterNoise, oceanShade, rockShade, terrainShade, waterFog } from './shaders';

const grassShade=nativeShader<'vec3'>(`
fn grassShade(p: vec3<f32>, eye: vec3<f32>, leaf: vec2<f32>, n: vec3<f32>, seed: f32, fog: f32, t:f32, strength:f32) -> vec3<f32> {
  let h=leaf.y;
  let x=abs(leaf.x*2.-1.);
  let grain=waterNoise(leaf*vec2<f32>(27.,8.)+seed*25.);
  let fleck=waterNoise(leaf*vec2<f32>(9.,46.)+seed*9.);
  let fade=1.-smoothstep(.025,.18,fwidth(leaf.x));
  let vein=1.-smoothstep(.02,.14,x);
  let edge=smoothstep(.79,1.,x);
  let pigment=mix(vec3<f32>(.021,.138,.087),vec3<f32>(.095,.225,.073),seed);
  let blade=mix(vec3<f32>(.079,.083,.034),pigment,smoothstep(.015,.19,h));
  let sun=abs(dot(n,normalize(vec3<f32>(-.38,.9,-.18))));
  let folds=causticField(p.xz*.72+p.y*.22,t);
  let light=(.55+.68*sun+.28*h+.3*folds*strength)*(.32+.68*smoothstep(.0,.16,h));
  let striae=(grain-.5)*.47+(fleck-.5)*.32+.26*vein+.21*edge;
  let tips=vec3<f32>(.12,.092,.009)*smoothstep(.78,1.,h)*seed;
  return waterFog((blade*(1.+fade*striae)+tips)*light,p,eye,fog);
}`, [waterFog,waterNoise,causticField]);

export async function createEnvironment(scene:Scene,u:OceanUniforms) {
  const random=randomGenerator(2671), dummy=new Object3D();
  const skyMaterial=new MeshBasicNodeMaterial({side:BackSide,depthWrite:false});
  const sky=new Mesh(new SphereGeometry(160,32,16),skyMaterial);sky.renderOrder=-10;scene.add(sky);

  const floorGeometry=new PlaneGeometry(600,600,160,160);floorGeometry.rotateX(-Math.PI/2);
  const p=floorGeometry.getAttribute('position');
  // Concentrate samples around the meadow so the surface follows the root heights.
  const groundAxis=(x:number)=>Math.abs(x)<240?x*.25:Math.sign(x)*(60+(Math.abs(x)-240)*4);
  for(let i=0;i<p.count;i++){
    const x=groundAxis(p.getX(i)),z=groundAxis(p.getZ(i));
    p.setXYZ(i,x,seabedHeight(x,z),z);
  }
  floorGeometry.computeVertexNormals();
  // Bake footprints once in world space. Rock axes follow their instanced scale and yaw.
  const side=1024, texelsPerUnit=side/80, occlusion=new Uint8Array(side*side);
  function shadeBed(x:number,z:number,rx:number,rz:number,yaw:number,weight:number){
    const cx=(x+40)*texelsPerUnit-.5,cz=(z+40)*texelsPerUnit-.5;
    const radius=Math.ceil(Math.max(rx,rz)*texelsPerUnit*1.9),c=Math.cos(yaw),s=Math.sin(yaw);
    for(let j=Math.max(0,Math.floor(cz-radius));j<=Math.min(side-1,cz+radius);j++){
      for(let i=Math.max(0,Math.floor(cx-radius));i<=Math.min(side-1,cx+radius);i++){
        const dx=(i-cx)/texelsPerUnit,dz=(j-cz)/texelsPerUnit;
        const distance=((dx*c-dz*s)/rx)**2+((dx*s+dz*c)/rz)**2;
        const idx=j*side+i;
        occlusion[idx]=Math.max(occlusion[idx],Math.round(255*weight*Math.exp(-distance*1.05)));
      }
    }
  }
  const shadowMap=new DataTexture(occlusion,side,side,RedFormat);
  shadowMap.minFilter=shadowMap.magFilter=LinearFilter;
  const [gravel,relief,stoneMap,stoneNormal,reef]=await Promise.all(['gravel','gravel-normal','stone','stone-normal','distant-reef'].map(async name=>{
    const map=await new TextureLoader().loadAsync('./marine/'+name+'.webp');
    if(name!=='distant-reef'){map.wrapS=map.wrapT=RepeatWrapping;map.anisotropy=4;}
    return map;
  }));
  // Project the same far reef along sky and sand rays to avoid a horizontal cut at the horizon.
  const dir=positionWorld.sub(u.eye).normalize().mul(160).add(u.eye).sub(vec3(0,9,0)).normalize();
  const longitude=dir.x.atan(dir.z.negate()).mul(1/(2*Math.PI)).add(.5);
  const v=dir.y.mul(.93).add(.38);
  const sample=(x:Node<'float'>)=>texture(reef,vec2(x,v)).level(float(0)).rgb;
  const panoramaColor=mix(sample(longitude.mul(.96).add(.04)),sample(longitude.mul(.96).sub(.92)),smoothstep(.96,1,longitude));
  skyMaterial.colorNode=oceanShade({p:positionWorld,eye:u.eye,t:u.time,strength:u.rays,reef:panoramaColor,fog:u.fog});
  const bedUV=positionWorld.xz.mul(.22);
  const floorMaterial=new MeshBasicNodeMaterial();
  floorMaterial.colorNode=terrainShade({reef:panoramaColor,size:float(WHALE_SCALE),whale:u.whale,heading:u.heading,gravel:texture(gravel,bedUV).rgb,relief:texture(relief,bedUV).rgb,p:positionWorld,normal:normalWorld,eye:u.eye,t:u.time,strength:u.caustics,fog:u.fog,shadow:texture(shadowMap,positionWorld.xz.div(80).add(.5)).r});
  scene.add(new Mesh(floorGeometry,floorMaterial));

  const stoneMaterial=new MeshBasicNodeMaterial();
  const texel=triplanarTexture(texture(stoneMap),null,null,float(.46),positionWorld,normalWorld);
  // Blend the three tangent planes in world space so steep faces retain their grain.
  const weights=normalWorld.abs().pow(4);
  const w=weights.div(weights.dot(vec3(1)));
  const slope=(coord:Node<'vec2'>)=>texture(stoneNormal,coord.mul(.46)).xy.mul(2).sub(1);
  const xMap=slope(positionWorld.yz),yMap=slope(positionWorld.zx),zMap=slope(positionWorld.xy);
  const bump=vec3(0,xMap.x,xMap.y).mul(w.x).add(vec3(yMap.y,0,yMap.x).mul(w.y)).add(vec3(zMap,0).mul(w.z));
  stoneMaterial.colorNode=rockShade({rock:texel.rgb,bump,p:positionWorld,normal:normalWorld,eye:u.eye,t:u.time,strength:u.caustics,fog:u.fog});
  const outcropMaterial=stoneMaterial.clone();
  outcropMaterial.colorNode=rockShade({rock:texel.rgb.mul(attribute('contact','float')),bump,p:positionWorld,normal:normalWorld,eye:u.eye,t:u.time,strength:u.caustics,fog:u.fog});
  const outcrops:Mesh[]=[];
  const rocks:Array<{x:number;z:number;size:number}>=[];
  for(let i=0;i<32;i++){
    const x=i===0?6:i===1?10:(random()-.5)*65;
    const z=i===0?10:i===1?3:(random()-.5)*55;
    const size=i===0?3.1:.65+random()*2.5;
    const source=new IcosahedronGeometry(1,3);
    // Weld before recomputing normals, avoiding a separate flat normal on every triangle.
    source.deleteAttribute('normal');source.deleteAttribute('uv');
    const geometry=mergeVertices(source);source.dispose();
    const vertices=geometry.getAttribute('position');
    for(let j=0;j<vertices.count;j++){
      const x=vertices.getX(j),y=vertices.getY(j),z=vertices.getZ(j);
      const phase=i*2.399;
      const rough=1+.15*Math.sin(x*3.7+y*2.3+phase)*Math.cos(z*3.1-phase)
        +.065*Math.sin(x*7.3-y*5.1+z*4.7+phase);
      vertices.setXYZ(j,x*rough+.09*y*y*Math.sin(phase),y*rough,z*rough);
    }
    geometry.computeVertexNormals();
    const stone=new Mesh(geometry,outcropMaterial);
    stone.position.set(x,seabedHeight(x,z)+size*.12,z);
    stone.scale.set(size,size*(.45+random()*.25),size*(.6+random()*.5));
    stone.rotation.y=random()*Math.PI;scene.add(stone);outcrops.push(stone);rocks.push({x,z,size});
    shadeBed(x+size*.13,z+size*.065,size*1.34,stone.scale.z*1.34,stone.rotation.y,1);
  }

  const corals=plantCorals(scene,u,outcrops);

  // Broken volcanic ledges frame the open channel, with a second ridge in the haze.
  const cliff=stoneMaterial.clone();
  // Move each outcrop as a whole so its near edge cannot stretch into spikes.
  const centers=new InstancedBufferAttribute(new Float32Array(168*2),2);
  const separation=attribute('shelfCenter','vec2').sub(u.eye.xz).length();
  cliff.positionNode=positionLocal.sub(vec3(0,float(1).sub(smoothstep(7,18,separation)).mul(21),0));
  const ledges=new InstancedMesh(rocksGeometry(),cliff,centers.count);
  ledges.geometry.setAttribute('shelfCenter',centers);
  function rocksGeometry(){
    const raw=new IcosahedronGeometry(1,3);
    raw.deleteAttribute('normal');raw.deleteAttribute('uv');
    const g=mergeVertices(raw);raw.dispose();
    const v=g.getAttribute('position');
    for(let j=0;j<v.count;j++){
      const x=v.getX(j),y=v.getY(j),z=v.getZ(j);
      const r=1+.14*Math.sin(x*4+y*2)*Math.cos(z*5)+.042*Math.sin(9*y+z*6+x*7);
      v.setXYZ(j,x*r+.17*y,Math.sign(y)*Math.pow(Math.abs(y),.59)*(.58+.42*r),z*r);
    }
    g.computeVertexNormals();return g;
  }
  const ridge=randomGenerator(781);
  for(let i=0;i<ledges.count;i++){
    const a=i*2.39996, dist=36+ridge()*16;
    const x=dist*Math.cos(a),z=dist*Math.sin(a);
    const crest=(.5+.5*Math.sin(a*4+.7))**2;
    centers.setXY(i,x,z);
    const h=1.2+(2.8+crest*5)*(.32+.68*ridge())*(dist/40);
    dummy.position.set(x,-1,z);
    dummy.rotation.set(ridge()*.36,a,ridge()*.33);
    dummy.scale.set(3+ridge()*4,h,2+ridge()*4);
    dummy.updateMatrix();ledges.setMatrixAt(i,dummy.matrix);
    shadeBed(x,z,5,5,a,.88);
  }
  scene.add(ledges);
  // Scatter broken stones at the foot of each outcrop, sharing their contact map.
  const rubble=new InstancedMesh(rocksGeometry(),stoneMaterial,rocks.length*28);
  for(let i=0;i<rubble.count;i++){
    const rock=rocks[Math.floor(i/28)],angle=ridge()*Math.PI*2;
    const radius=rock.size*(.86+ridge()**2*1.6);
    const x=rock.x+Math.cos(angle)*radius,z=rock.z+Math.sin(angle)*radius;
    const r=.065+ridge()**3*.56*rock.size/radius;
    dummy.position.set(x,seabedHeight(x,z),z);
    dummy.rotation.set(.2,angle,.13);
    dummy.scale.set(r,r*(.37+.58*ridge()),r*.72);
    dummy.updateMatrix();rubble.setMatrixAt(i,dummy.matrix);
    shadeBed(x,z,r*1.5,r*1.3,angle,.85);
  }
  scene.add(rubble);
  const grassMaterial=new MeshBasicNodeMaterial({side:DoubleSide});
  grassMaterial.positionNode=Fn(()=>{
    const p=positionLocal.toVar();
    const phase=float(instanceIndex).mul(2.399);
    // positionLocal already includes the instance scale here; UV keeps roots anchored.
    const bend=uv().y.pow(2).mul(p.y.max(0)).mul(.145);
    const current=sin(u.time.mul(.67).add(p.z.mul(.32)).add(p.x.mul(.21)).sub(p.y.mul(.29)));
    p.x.addAssign(current.add(.66).add(sin(phase).mul(.32)).mul(bend));
    p.z.addAssign(sin(u.time.mul(.5).add(phase)).mul(bend).mul(.6));
    // Limit the lateral wave by height above the bed so short shoots stay upright.
    const aboveBed=p.y.add(.45).sub(sin(p.x.mul(.11)).mul(.2)).sub(sin(p.z.mul(.08).add(p.x.mul(.07))).mul(.22));
    p.x.addAssign(sin(uv().y.mul(7).add(phase).add(u.time.mul(.53))).mul(uv().y).mul(.17).mul(aboveBed.clamp(0,1)));
    return p;
  })();
  grassMaterial.colorNode=grassShade({p:positionWorld,eye:u.eye,leaf:uv(),n:normalWorld,seed:sin(float(instanceIndex).mul(2.399)).mul(.5).add(.5),fog:u.fog,t:u.time,strength:u.caustics});
  const capacity=1880;
  const grass=new InstancedMesh(grassGeometry(),grassMaterial,capacity*2);grass.frustumCulled=false;
  // Low sand hummocks share the floor's world-space sediment, lighting and shadows.
  const skirt=new PlaneGeometry(2,2,6,6).rotateX(-Math.PI/2);
  const base=skirt.getAttribute('position');
  for(let i=0;i<base.count;i++){
    const x=base.getX(i),z=base.getZ(i);
    base.setY(i,Math.exp(-4*(x*x+z*z))*(1+.18*Math.sin(x*8+z*5))-.18);
  }
  skirt.computeVertexNormals();
  const roots=new InstancedMesh(skirt,floorMaterial,capacity);
  const shoots=randomGenerator(106);
  let blades=0;
  let planted=0;
  function plant(x:number,z:number,width:number,height:number){
    // Bury the sheath and bake a tight occlusion lobe under each rooted blade.
    dummy.position.set(x,seabedHeight(x,z)-.052,z);
    dummy.scale.set(width,height,1);dummy.updateMatrix();grass.setMatrixAt(blades++,dummy.matrix);
    shadeBed(x+.012,z+.008,.12*width,.098,dummy.rotation.y,.84);
    dummy.position.y+=.052;
    dummy.rotation.z=0;
    dummy.scale.set(.21*width,.028+.009*Math.sin(planted*3.4),.16);
    dummy.updateMatrix();roots.setMatrixAt(planted++,dummy.matrix);
    // Short, splayed new growth breaks up the silhouette at the base of mature leaves.
    if(shoots()<.67){
      dummy.position.y-=.035;
      dummy.rotation.y+=1.3;
      dummy.rotation.z=(shoots()-.5)*1.92;
      dummy.scale.set(width*.56,.17+shoots()*.51,1);
      dummy.updateMatrix();grass.setMatrixAt(blades++,dummy.matrix);
    }
  }
  for(let clump=0;clump<160 && planted<1800;clump++){
    const cx=(random()-.5)*65,cz=(random()-.5)*65;
    if(rocks.some(r=>Math.hypot(cx-r.x,cz-r.z)<r.size))continue;
    shadeBed(cx,cz,1.13,1.1,0,.54);
    const tall=random()<.13;
    for(let leaf=0;leaf<12 && planted<1800;leaf++){
      const x=cx+(random()-.5)*1.7,z=cz+(random()-.5)*1.7;
      dummy.rotation.set(0,random()*6.28,(random()-.5)*.2);
      plant(x,z,.68+random()*.92,(tall?3.5:.4)+random()*2.1);
    }
  }
  // A few near-camera blades establish the same strong foreground depth as the recording.
  for(let i=0;i<65;i++){
    const clump=i%5,cx=[-5,-1,3,-8,8][clump],cz=[16,13,15,10,14][clump];
    if(i<5)shadeBed(cx,cz,1.21,1.18,0,.65);
    const x=cx+(random()-.5)*1.4,z=cz+(random()-.5)*1.5;
    dummy.rotation.set(0,random()*6.28,(random()-.5)*.16);
    plant(x,z,.92+random()*.6,1.7+random()**3*5.1);
  }
  roots.count=planted;scene.add(roots);
  grass.count=blades;grass.instanceMatrix.needsUpdate=true;scene.add(grass);

  // Fine suspended particles, with a soft circular opacity instead of square sprites.
  const dustMaterial=new MeshBasicNodeMaterial({transparent:true,depthWrite:false,side:DoubleSide});
  dustMaterial.colorNode=vec3(.28,.63,.65);
  dustMaterial.opacityNode=smoothstep(.5,.05,uv().sub(.5).length()).mul(.27);
  dustMaterial.positionNode=Fn(()=>{
    const p=positionLocal.toVar();
    const phase=float(instanceIndex).mul(1.731);
    p.x.addAssign(sin(u.time.mul(.13).add(phase)).mul(.5));
    p.y.addAssign(sin(u.time.mul(.19).add(phase)).mul(.7));return p;
  })();
  const dust=new InstancedMesh(new PlaneGeometry(1,1),dustMaterial,360);dust.frustumCulled=false;
  for(let i=0;i<360;i++){
    dummy.position.set((random()-.5)*70,random()*24,(random()-.5)*60);
    dummy.rotation.set(0,0,0);dummy.scale.setScalar(.022+random()**3*.12);dummy.updateMatrix();dust.setMatrixAt(i,dummy.matrix);
  }
  dust.instanceMatrix.needsUpdate=true;scene.add(dust);

  const releaseCorals=await corals;
  shadowMap.needsUpdate=true;
  return {grassCount:blades,dispose:()=>{releaseCorals();reef.dispose();shadowMap.dispose();gravel.dispose();relief.dispose();stoneMap.dispose();stoneNormal.dispose();}};
}
