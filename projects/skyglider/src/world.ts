// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. https://www.aib.vote
import * as T from 'three';
import type {Assets} from './assets';
import {OAK_ROOTS,createHeroTree} from './hero-tree';
import {batchStaticMeshes} from './world-batches';
import {createGrass,createMeadows,createTufts,meadowCoverage,SHEET,type Tuft} from './meadows';
import {CLEARINGS,random,terrainHeight,naturalHeight,inClearing,mesas,noise} from './landscape';
import {renderedTerrainHeight} from './terrain-surface';
import {boulderGeometry,createCliffStones,createGround,createStoneMaterial,createStreamStones} from './ground';
import {createStand,crownGeometry,firGeometry,foliageMaterial,trunkGeometry,type Tree} from './forest';
import {grainTexture,leafTexture,needleTexture,slabTexture} from './storybook-textures';
import {createLocalScenery} from './local-scenery';
import {seeThrough,thinBefore} from './underfoot';
import {BLOSSOMS,FLOWER_BEDS,occupiedByScenery,SCENERY_SITES} from './local-scenery-layout';
import {STREAMS,STREAM_STONES,inStream,streamCentre,streamHalf} from './streams';
import {bakeGlow,inAir} from './mood';
import {eye} from './prop-lod';
import {cliffPoint,cord,createCliffStrings,createHalos,createLanterns,createRopeBridge,lampsInTrees,mergeCords,type Lamp} from './lanterns';
import {createButterflies,createDrifters,createFireflies,createSmoke} from './life';
import type {WalkObstacle} from './walking';

const dummy=new T.Object3D();
/** Outline of the trees before scaling: the tips of the lowest skirt and the top of a fir, and the same of a round crown. */
const FIR_REACH=2.17,FIR_HEIGHT=5.8,CROWN_REACH=2.35,CROWN_HEIGHT=5.0;
/** A walker keeps 1.8 from the edge of anything solid; beside a soft skirt a body's half width and a little air are enough. */
const SKIRT_GAP=.75;
const tint=(r:number,g:number,b:number)=>new T.Color().setRGB(r,g,b,T.LinearSRGBColorSpace);
const BLOSSOM=[tint(1.62,.74,.80),tint(1.72,.92,.90),tint(1.52,.60,.66)],APRICOT=[tint(1.62,.66,.24),tint(1.55,.52,.20),tint(1.70,.84,.30)],OLIVE=[tint(.66,.66,.13),tint(.52,.60,.13),tint(.86,.72,.15)];

export function createWorld(scene:T.Scene,assets:Assets,time:{value:number}) {
  const rng=random(80621),root=new T.Group();scene.add(root);
  const walkObstacles:WalkObstacle[]=[],{local}=assets;
  const slabs=slabTexture(),grain=grainTexture(),leaves=leafTexture(),needles=needleTexture();
  const barkMat=inAir(seeThrough(new T.MeshStandardMaterial({map:assets.bark,normalMap:assets.barkNormal,roughness:.94,color:0xc3bfc4})));
  const trunkMat=inAir(seeThrough(new T.MeshLambertMaterial({color:tint(.30,.165,.095)})));
  const stoneMat=createStoneMaterial(slabs,grain);
  const {land,underTree,sunAt}=createGround(slabs,grain);root.add(land,createCliffStones(stoneMat),createStreamStones(stoneMat));

  // The forest's random stream also fixes where obstacles stand, so draws once used by removed scenery stay.
  for(let i=0;i<60;i++)rng();
  const locations:Array<{x:number;y:number;z:number;s:number;rot:number}>=[];
  for(let i=0;i<4700;i++){
    const x=rng()*710-355,z=rng()*660-535,h=naturalHeight(x,z);
    if(h<12||Math.abs(naturalHeight(x+2,z)-h)>4||Math.abs(naturalHeight(x,z+2)-h)>4)continue;
    if(Math.hypot(x-91,z+393)<31||Math.hypot(x+4,z-64)<13)continue;
    locations.push({x,y:h-.2,z,s:1.2+rng()*2.0,rot:rng()*Math.PI*2});
  }
  const stands=(l:{x:number;z:number;s:number},clear:number)=>!inClearing(l.x,l.z,clear)&&meadowCoverage(l.x,l.z)<=.6&&!occupiedByScenery(l.x,l.z,2)&&!inStream(l.x,l.z,1+l.s*1.7);
  const broadleaf=locations.filter((l,i)=>i%11===0&&l.z>-340&&l.z<50&&Math.abs(l.x)<210).slice(0,42);
  broadleaf.push({x:-29,y:terrainHeight(-29,44),z:44,s:2,rot:.4},{x:27,y:terrainHeight(27,37),z:37,s:1.5,rot:2.1});
  const crowned=new Set(broadleaf),firs:Tree[]=[],crowns:Tree[]=[];
  function crown(l:{x:number;z:number;s:number;rot:number},size:number,palette:readonly T.Color[],stretch=1){
    crowns.push({x:l.x,y:renderedTerrainHeight(l.x,l.z)-.12,z:l.z,s:size,rot:l.rot,stretch,colour:palette[Math.floor(l.rot*17)%palette.length]!.clone().multiplyScalar(.62+.38*sunAt(l.x,l.z))});underTree(l.x,l.z,size*1.7,.5);
  }
  locations.forEach((l,i)=>{
    const stretch=.85+rng()*.3,a=rng(),b=rng(),c=rng();
    if(!stands(l,17)||crowned.has(l))return;
    // Blossom and apricot trees gather in drifts between the firs.
    const drift=noise(l.x*.021+9,l.z*.021);
    if(i%6===2||drift>.70&&i%3===0){crown(l,.95+l.s*.42,drift>.60?BLOSSOM:drift>.38?APRICOT:drift>.24?BLOSSOM:OLIVE,.94+a*.16);return;}
    firs.push({x:l.x,y:renderedTerrainHeight(l.x,l.z)-.2,z:l.z,s:l.s*1.06,rot:l.rot,stretch:stretch*.98,colour:tint(.120+a*.075,.205+b*.060,.080+c*.034).multiplyScalar(.60+.40*sunAt(l.x,l.z))});underTree(l.x,l.z,l.s);
  });
  for(const l of broadleaf)if(stands(l,20))crown(l,1.35+l.s*.55,l.rot%1>.62?APRICOT:OLIVE,1);
  for(const site of BLOSSOMS)crown({x:site.x,z:site.z,s:1,rot:site.yaw},site.size/4.75,BLOSSOM,1);

  const fir=inAir(new T.MeshLambertMaterial({map:needles,vertexColors:true}));sway(fir,time);
  const forest=createStand(firs,firGeometry(6,12),firGeometry(6,12,true),fir,66,92,'Storybook firs');
  const puffs=[[0,3.62,0,1.22],[1.08,3.02,.28,.98],[-.98,3.10,-.36,1.0],[.18,2.86,-1.06,.94],[-.22,2.82,1.04,.96]] as const;
  const boughs=[[.8,2.8,.2],[-.75,2.9,-.3],[.1,2.6,-.8],[-.2,2.6,.8]] as const;
  const orchard=createStand(crowns,crownGeometry(puffs,24,31),crownGeometry(puffs,24,31,0),foliageMaterial(leaves,time),64,90,'Blossom, apricot and olive trees',{near:trunkGeometry(2.9,.23,8,boughs),far:trunkGeometry(2.9,.23,4),material:trunkMat});
  root.add(forest.group,orchard.group,createHeroTree(barkMat,foliageMaterial(leaves,time,{sway:0,light:.22})));
  for(let i=0;i<45524;i++)rng();

  // Ferns and mossy stones around the departure tree keep their first positions.
  const ferns:Tuft[]=[];
  for(let i=0;i<4*65;i++){const x=-20+rng()*43,z=46+rng()*47,angle=rng()*6.28,size=1.3+rng()*2.7;if(inClearing(x,z,7))ferns.push({x,y:renderedTerrainHeight(x,z)-.08,z,s:.30+size*.27,angle,kind:SHEET.fern});}
  const updates:Array<(camera:T.Vector3)=>void>=[forest.updateView,orchard.updateView],resting:Lamp[]=[];
  for(let j=0;j<4;j++){
    const g=boulderGeometry(11+j,3,.7);g.computeBoundingBox();const b=g.boundingBox!,c=b.getCenter(new T.Vector3()),s=2/Math.max(b.max.x-b.min.x,b.max.y-b.min.y,b.max.z-b.min.z);g.translate(-c.x,-b.min.y,-c.z);g.scale(s,s*.86,s);
    const matrices:T.Matrix4[]=[];
    for(let i=0;i<18;i++){const x=-29+rng()*54,z=35+rng()*52;dummy.rotation.set(rng()*.2,rng()*6.28,0);dummy.scale.setScalar((.4+rng()*2)*(inClearing(x,z,8)?0:1));
      // Its narrow foot goes into the turf, also on the lower side of a slope.
      const wide=dummy.scale.x,foot=Math.min(...[0,1,2,3,4,5].map(k=>terrainHeight(x+Math.cos(k*Math.PI/3)*wide,z+Math.sin(k*Math.PI/3)*wide)));dummy.position.set(x,foot-.15-dummy.scale.x*.5,z);dummy.updateMatrix();if(dummy.scale.x>0){matrices.push(dummy.matrix.clone());walkObstacles.push({x,z,radius:dummy.scale.x,reach:dummy.scale.x+.4,height:dummy.scale.x*2.2});
      // A lantern stands on some of the larger stones round the oak clearing.
      if(dummy.scale.x>.95&&resting.every(l=>Math.hypot(l.x-x,l.z-z)>6)){const top=crest(g).applyMatrix4(dummy.matrix);resting.push({x:top.x,y:top.y+.92,z:top.z,size:.9,reach:7});}}}
    const batch=new T.InstancedMesh(g,stoneMat,matrices.length);matrices.forEach((m,i)=>batch.setMatrixAt(i,m));batch.name=`Mossy stones ${j}`;batch.castShadow=true;batch.receiveShadow=true;batch.computeBoundingSphere();root.add(batch);
  }
  const shade=CLEARINGS.flatMap(c=>firs.map(t=>({t,d:Math.hypot(t.x-c.x,t.z-c.z)})).sort((a,b)=>a.d-b.d).slice(0,6).map(({t,d})=>{const reach=t.s*.22+.75;return [t.x+(c.x-t.x)/d*reach,t.z+(c.z-t.z)/d*reach] as const;}));
  const localScenery=createLocalScenery(local,stoneMat,time,shade);root.add(localScenery.group);updates.push(localScenery.updateView);
  // Static collision proxies share the visible forest's placement filters; LOD never changes solidity.
  walkObstacles.push(...SCENERY_SITES.map(s=>s.kind==='blossom'?{x:s.x,z:s.z,radius:.6,reach:s.size/4.75*CROWN_REACH,height:s.size}:{x:s.x,z:s.z,radius:s.radius,reach:s.radius+1,height:s.axis==='y'?s.size:s.size*.5}),{x:-11.3,z:68,radius:3.4,reach:4.4,height:50},...OAK_ROOTS.flatMap(root=>[root[1]!,root[2]!].map(([x,,z],i)=>({x,z,radius:i?.05:.5,reach:.6,height:.8}))));
  for(const stone of STREAM_STONES)if(stone.size>.6)walkObstacles.push({x:stone.x,z:stone.z,radius:Math.max(.05,stone.size-.85),reach:stone.size+.3,height:stone.size*1.5});
  // The lowest skirt of a fir hangs at the height of a squirrel, so the whole skirt is solid; a round crown is walked under.
  for(const t of firs)walkObstacles.push({x:t.x,z:t.z,radius:t.s*FIR_REACH-SKIRT_GAP,reach:t.s*FIR_REACH,height:t.s*t.stretch*FIR_HEIGHT});
  for(const t of crowns)if(!inClearing(t.x,t.z,17)&&!BLOSSOMS.some(b=>b.x===t.x&&b.z===t.z))walkObstacles.push({x:t.x,z:t.z,radius:t.s*.24,reach:t.s*CROWN_REACH,height:t.s*t.stretch*CROWN_HEIGHT});

  // Flowers and ferns spill over the rims in small gardens, on faces too steep to stand on.
  // They root in the face but grow upward: a plant that points at the camera shows its crossed cards.
  const spill=random(2207),KINDS=[SHEET.fern,SHEET.daisy,SHEET.lavender,SHEET.poppy];
  mesas.forEach((m,index)=>{for(let i=0;i<m.r*.80;i++){
    const middle=spill()*Math.PI*2,level=m.h-.5-spill()*spill()*13,kind=KINDS[Math.floor(spill()*4)]!;
    for(let j=0;j<11;j++){
      const angle=middle+(spill()-.5)*(spill()+.2)*13/m.r,point=cliffPoint(index,angle,level+(spill()-.5)*4.6),y=renderedTerrainHeight(point.x,point.z),e=1.2,other=spill(),size=.95+spill()*1.05;
      const dx=renderedTerrainHeight(point.x+e,point.z)-renderedTerrainHeight(point.x-e,point.z),dz=renderedTerrainHeight(point.x,point.z+e)-renderedTerrainHeight(point.x,point.z-e),slope=Math.hypot(dx,dz)/(2*e);
      if(slope<.8||y<7||Math.abs(y-point.y)>1.4||inStream(point.x,point.z,.3))continue;
      const out=.26*size/Math.hypot(dx,dz);
      ferns.push({x:point.x-dx*out,y:y-.15-Math.min(.5,slope*.10)*size,z:point.z-dz*out,s:size,angle:angle+Math.PI/2,kind:other<.24?SHEET.fern:other<.36?SHEET.daisy:kind,lean:new T.Vector3(-dx,Math.hypot(dx,dz)*4,-dz).normalize()});
    }
  }});
  // Ferns and flowers drink along the streams and hide the feet of the stones.
  STREAMS.forEach(stream=>{for(let up=1.2;up<stream.reach+1;up+=.62){
    const side=spill()<.5?-1:1,away=streamHalf(stream,Math.min(up,stream.reach-stream.pool))+.35+spill()*spill()*2.6,x=streamCentre(stream,up)+side*away,z=stream.crestZ-up+(spill()-.5)*.8,pick=spill(),s=.62+spill()*.72;
    if(!inStream(x,z,.2))ferns.push({x,y:renderedTerrainHeight(x,z)-.08,z,s,angle:spill()*Math.PI,kind:pick<.52?SHEET.fern:pick<.76?SHEET.daisy:pick<.9?SHEET.lavender:SHEET.poppy});
  }});
  const wild=createTufts(ferns,assets.local.flowers,time,120,150,'Ferns and trailing flowers'),meadows=createMeadows(assets.local.flowers,time),grass=createGrass(time);root.add(wild.mesh,meadows.mesh,grass.mesh);updates.push(grass.updateView);updates.push(wild.updateView,meadows.updateView);

  // Lanterns: along the rope bridge, zigzagging down the cliffs, and in the trees around clearings and homes.
  const bridge=createRopeBridge(trunkMat,time),strings=createCliffStrings(trunkMat);batchStaticMeshes(strings.posts);
  const homes=SCENERY_SITES.filter(s=>s.kind==='home'),treehouse=homes.find(s=>s.model==='treehouse')!;
  const hung=lampsInTrees(firs,[...CLEARINGS.map(c=>({x:c.x,z:c.z,reach:46,count:9})),...homes.map(h=>({x:h.x,z:h.z,reach:34,count:6}))]);
  const nest=new T.Vector3(treehouse.x,renderedTerrainHeight(treehouse.x,treehouse.z)+treehouse.size*.50,treehouse.z),high:Lamp[]=[];
  for(const t of firs.map(t=>({t,d:Math.hypot(t.x-nest.x,t.z-nest.z)})).filter(({d})=>d>13&&d<36).sort((a,b)=>a.d-b.d).slice(0,7)){
    const end=new T.Vector3(t.t.x,t.t.y+t.t.s*4.2,t.t.z),from=nest.clone().add(new T.Vector3(end.x-nest.x,0,end.z-nest.z).setLength(5.6)),sag=1.5;strings.parts.push(cord(from,end,sag,.05,9));
    for(let i=1;i<=4;i++){const k=i/5,p=from.clone().lerp(end,k);high.push({x:p.x,y:p.y-4*sag*k*(1-k)-.02,z:p.z,size:1.05,reach:7});}
  }
  const lamps:Lamp[]=[...bridge.lamps,...strings.lamps,...hung,...high,...resting];
  const doors:Lamp[]=homes.flatMap(h=>{const y=renderedTerrainHeight(h.x,h.z),s=Math.sin(h.yaw),c=Math.cos(h.yaw);return [1,-1].map(side=>({x:h.x+s*h.size*.42*side,y:y+h.size*.34,z:h.z+c*h.size*.42*side,size:2.2,power:.8,reach:10}));});
  const keep=SCENERY_SITES.find(s=>s.kind==='castle')!,castleBase=renderedTerrainHeight(keep.x,keep.z);
  doors.push(...localScenery.ledges.map(p=>({x:p.x,y:p.y,z:p.z,size:1.6,power:.8,reach:6})));
  const castleGlow:Lamp[]=[[-9,12,16],[8,14,17],[0,26,12],[-13,20,5],[13,22,3],[2,38,7]].map(([x,y,z])=>({x:keep.x+x!,y:castleBase+y!,z:keep.z+z!,size:3.2,power:.8,reach:13}));
  root.add(bridge.group,bridge.bunting,strings.posts,mergeCords([...strings.parts,...bridge.cords],trunkMat),createLanterns(lamps,time),createHalos(lamps));
  bakeGlow([...lamps,...doors,...castleGlow,...localScenery.mushrooms.map(p=>({x:p.x,y:p.y+.5,z:p.z,power:.5,reach:3.4}))]);

  const drifters=createDrifters(localScenery.shape('balloon',20,'y'),localScenery.shape('boat',8,'y'));
  root.add(drifters.group,createSmoke(localScenery.chimneys,time),createButterflies(FLOWER_BEDS,time),createFireflies([
    ...CLEARINGS.map(c=>({x:c.x,z:c.z,reach:22,count:46})),...homes.map(h=>({x:h.x,z:h.z,reach:20,count:14})),{x:4,z:20,reach:46,count:36},{x:-20,z:-120,reach:60,count:44},{x:20,z:-210,reach:60,count:40},
  ],time));
  return {root,walkObstacles,grain,update:drifters.update,updateView:(camera:T.Vector3)=>{eye.value.copy(camera);updates.forEach(update=>update(camera));},localCounts:localScenery.diagnostics,groveCounts:()=>({firs:forest.counts(),crowns:orchard.counts()}),flowerCounts:()=>({near:meadows.mesh.count+wild.mesh.count,total:meadows.count+wild.count}),trees:firs.length+crowns.length,lanterns:lamps.length,dispose:()=>{for(const map of [slabs,grain,leaves,needles])map.dispose();}};
}
/** The highest point of a stone. */
function crest(g:T.BufferGeometry):T.Vector3{const p=g.attributes.position!,top=new T.Vector3(0,-Infinity,0);for(let i=0;i<p.count;i++)if(p.getY(i)>top.y)top.fromBufferAttribute(p,i);return top;}
/** Firs lean from the root; needles keep a faint glow against the light. */
function sway(material:T.MeshLambertMaterial,time:{value:number}){
  const before=material.onBeforeCompile;material.onBeforeCompile=(s,r)=>{before.call(material,s,r);s.uniforms.uTime=time;thinBefore(s);
    s.vertexShader='uniform float uTime;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      transformed.x+=sin(uTime*.8+instanceMatrix[3].x*.21+position.y*.9)*.012*position.y*position.y;`);
    s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb*=mix(vec3(1.45),vec3(1.12,1.22,1.42),uNight);');};
  const key=material.customProgramCacheKey();material.customProgramCacheKey=()=>`${key}|sway`;
}
