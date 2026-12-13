// Bounded-error index LOD and spatial foliage batches. © 2026 AIB Inc. GPL-3.0-only.
import { MeshoptSimplifier } from 'three/addons/libs/meshopt_simplifier.module.js';
import * as THREE from 'three';
import { readDerived, writeDerived } from './atlas-cache.js';
import { L } from '../layout.js';
const sourceGeometries=new WeakMap();

// Retain original vertex attributes (UV/normal/procedural data). Only the index changes.
// Quantized normals and UVs protect creases and texture islands; no triangle subsampling.
export function clusterIndex(g, cell) {
  const {position: p, normal, uv} = g.attributes;
  const tags = ['aTag', 'aPart', 'aRel'].map(name => g.attributes[name])
    .filter(a => a && !a.isInstancedBufferAttribute);
  const stride = 3 + (normal ? 3 : 0) + (uv ? 2 : 0) + tags.reduce((n,a) => n + a.itemSize, 0);
  const key = new Float64Array(stride), candidate = new Float64Array(stride);
  // Keep the original quantization. Store only representative indices instead
  // of allocating a string and a Map entry for every vertex on a cold load.
  function quantize(i, row) {
    row[0] = Math.floor(p.getX(i)/cell);
    row[1] = Math.floor(p.getY(i)/cell);
    row[2] = Math.floor(p.getZ(i)/cell);
    let j = 3;
    if (normal) {
      row[j++] = Math.round(normal.getX(i)*4);
      row[j++] = Math.round(normal.getY(i)*4);
      row[j++] = Math.round(normal.getZ(i)*4);
    }
    if (uv) {
      row[j++] = Math.floor(uv.getX(i)*16);
      row[j++] = Math.floor(uv.getY(i)*16);
    }
    for (const a of tags) {
      for (let k=0; k<a.itemSize; k++) row[j++] = Math.round(a.array[i*a.itemSize+k]*8);
    }
  }
  const bins = new Uint32Array(2 ** Math.ceil(Math.log2(Math.max(2, p.count * 1.5))));
  const mask = bins.length - 1, remap = new Uint32Array(p.count);
  for (let i=0; i<p.count; i++) {
    quantize(i, key);
    let hash = 2166136261;
    for (let j=0; j<stride; j++) hash = Math.imul(hash ^ key[j], 16777619);
    let slot = (hash ^ (hash >>> 16)) & mask;
    // Open addressing with a full key comparison. Hash collisions must never
    // weld separate UV islands, creases or categorical shader attributes.
    while (bins[slot]) {
      quantize(bins[slot]-1, candidate);
      let j = 0;
      while (j<stride && key[j] === candidate[j]) j++;
      if (j === stride) break;
      slot = (slot + 1) & mask;
    }
    if (!bins[slot]) bins[slot] = i+1;
    remap[i] = bins[slot]-1;
  }
  const source = g.index?.array, count = source?.length ?? p.count;
  const out = p.count > 65535 ? new Uint32Array(count) : new Uint16Array(count);
  let used = 0;
  for (let i=0; i<count; i+=3) {
    const a=remap[source?source[i]:i], b=remap[source?source[i+1]:i+1], c=remap[source?source[i+2]:i+2];
    if (a===b || b===c || a===c) continue;
    out[used++] = a; out[used++] = b; out[used++] = c;
  }
  return new THREE.BufferAttribute(used === count ? out : out.slice(0, used), 1);
}

function sliceInstances(attr, ids) {
  const result=new attr.array.constructor(ids.length*attr.itemSize);
  ids.forEach((id,j)=>result.set(attr.array.subarray(id*attr.itemSize,(id+1)*attr.itemSize),j*attr.itemSize));
  return new THREE.InstancedBufferAttribute(result,attr.itemSize,attr.normalized,attr.meshPerAttribute);
}

// Shader-animated foliage has immutable instance matrices; fish/drifting leaves are excluded.
export function splitFoliage(root, cellSize=16) {
  const candidates=[];
  root.traverse(o=>{if(o.isInstancedMesh && /^(leaves_maple_far|needles_pine|blossom_cherry|leaves_shrub|forest_.*)$/.test(o.name) && o.count>8)candidates.push(o);});
  const cells=[];
  for(const source of candidates) {
    const bins=new Map(), a=source.instanceMatrix.array;
    for(let i=0;i<source.count;i++) {
      // Bucket the distant tree cards by azimuth. A single forest-wide
      // sphere would submit even the mountainside behind the camera.
      const key=source.name.startsWith('forest_')
        ? Math.floor(Math.atan2(a[i*16+12],a[i*16+14])*8/Math.PI)
        : `${Math.floor(a[i*16+12]/cellSize)},${Math.floor(a[i*16+14]/cellSize)}`;
      if(!bins.has(key)) bins.set(key,[]); bins.get(key).push(i);
    }
    const group=new THREE.Group(); group.name=source.name+'-cells'; group.copy(source,false); group.name=source.name+'-cells';
    for(const ids of bins.values()) {
      // Stable permutation keeps reduced density distributed throughout each cell.
      ids.sort((a,b)=>((Math.imul(a+1,1664525)>>>0)-(Math.imul(b+1,1664525)>>>0)));
      const geo=new THREE.BufferGeometry();
      for(const [name,attr] of Object.entries(source.geometry.attributes)) geo.setAttribute(name,attr.isInstancedBufferAttribute?sliceInstances(attr,ids):attr);
      geo.setIndex(source.geometry.index);
      sourceGeometries.set(geo,source.geometry);
      const im=new THREE.InstancedMesh(geo,source.material,ids.length);
      im.instanceMatrix=sliceInstances(source.instanceMatrix,ids);
      if(source.instanceColor)im.instanceColor=sliceInstances(source.instanceColor,ids);
      im.name=source.name; im.castShadow=source.castShadow; im.receiveShadow=source.receiveShadow;
      im.customDepthMaterial=source.customDepthMaterial;im.onBeforeRender=source.onBeforeRender;
      im.computeBoundingSphere(); im.boundingSphere.radius+=2; // wind deformation envelope
      im.frustumCulled=true; group.add(im); if(/^(leaves_|needles_|blossom_)/.test(source.name))cells.push({mesh:im,total:ids.length,level:0});
    }
    source.parent.add(group); source.removeFromParent(); source.dispose(); source.geometry.dispose();
  }
  return cells;
}

// Meshoptimizer uses only positions, triangle indices and the error policy.
// Hash those inputs on the worker, without copying unrelated UV and color data.
export async function simplifyIndex({positions,indices,cell,repeated,tagged,slot}) {
  await MeshoptSimplifier.ready;
  const count=indices?.length ?? positions.length/3;
  const fingerprint=await geometryFingerprint(positions,indices,cell,repeated,tagged);
  if(fingerprint){
    const saved=await readDerived(slot);
    if(saved?.fingerprint===fingerprint && saved.indices?.length && saved.indices.length%3===0 &&
       !saved.indices.some(i=>i>=positions.length/3))return {indices:saved.indices,hit:true};
  }
  const source=indices ?? new Uint32Array(count);
  if(!indices)for(let i=0;i<count;i++)source[i]=i;
  const target=Math.max(12,Math.floor(count*(repeated && !tagged ? .09 : .16)/3)*3);
  const [result]=MeshoptSimplifier.simplify(source,positions,3,target,cell,
    tagged ? ['ErrorAbsolute'] : ['ErrorAbsolute','Permissive']);
  if(fingerprint)await writeDerived(slot,{fingerprint,indices:result});
  return {indices:result,hit:false};
}

function candidates(root){
  const objects=[];
  root.traverse(o=>{if(o.isMesh && !o.isSkinnedMesh && !Array.isArray(o.material) && o.geometry.attributes.position && !o.geometry.morphAttributes.position && !/sky|water|landscape|forest_|leaves_|needles_|blossom_|smoke|shaft|dust/.test(o.name))objects.push(o);});
  return objects;
}

// Start preparing indices as each module finishes. Original vertex buffers
// remain owned by the renderer. Foliage batches share their source's result.
export function queueGeometry(jobs){
  const pending=new WeakMap();
  let serial=0;
  function enqueue(mesh){
    const g=sourceGeometries.get(mesh.geometry) || mesh.geometry;
    if(pending.has(g))return pending.get(g);
    const count=g.index?.count ?? g.attributes.position.count;
    const repeated=mesh.isInstancedMesh && mesh.count*count>=30000;
    if(g.groups.length || (!repeated && g.attributes.position.count<600) || count<36 ||
        g.attributes.position.count>4000000 || g.drawRange.count!==Infinity)return;
    if(!g.boundingBox)g.computeBoundingBox();
    if(!g.boundingSphere)g.computeBoundingSphere();
    const span=g.boundingBox.getSize(new THREE.Vector3()).length();
    const tagged=!!(g.attributes.aTag || g.attributes.aPart || g.attributes.aRel);
    const simplify=MeshoptSimplifier.supported && count%3===0 &&
      (!g.index || g.index.array instanceof Uint16Array || g.index.array instanceof Uint32Array) &&
      g.attributes.position.array instanceof Float32Array &&
      g.attributes.position.itemSize===3 && !g.attributes.position.isInterleavedBufferAttribute;
    const cell=simplify ? Math.min(.045,span/(repeated && !tagged ? 17 : 48)) : Math.min(.10,span/96);
    if(cell<=0)return;
    const input={positions:g.attributes.position.array,indices:g.index?.array,cell,repeated,tagged,slot:'lod-'+(++serial)};
    const result=simplify && jobs ? jobs.simplify(input) : null;
    const task={cell,simplify,result,input};
    pending.set(g,task);
    return task;
  }
  return {start(root){for(const mesh of candidates(root))enqueue(mesh);},enqueue};
}

export async function prepareGeometryLOD(scene,status,queue=queueGeometry()) {
  const cells=splitFoliage(scene), entries=[], variants=new Map();
  await MeshoptSimplifier.ready;
  scene.updateMatrixWorld(true);
  const objects=candidates(scene);
  let processed=0, hits=0;
  for(const mesh of objects) {
    const g=mesh.geometry;
    const task=queue.enqueue(mesh);
    if(!task)continue;
    const base=sourceGeometries.get(g)||g;
    if(!variants.has(base)) {
      const {simplify,cell,input,result}=task;
      status?.(`preparing detail ${++processed}...`);
      let index;
      if(simplify){
        const output=await result || await simplifyIndex(input);
        index=new THREE.BufferAttribute(output.indices,1);
        if(output.hit)hits++;
      }else index=clusterIndex(g,cell);
      const original=g.index?.count??g.attributes.position.count;
      if(index.count<original*.85 && index.count>0) {
        const low=new THREE.BufferGeometry();
        for(const [k,a] of Object.entries(g.attributes))low.setAttribute(k,a);
        low.setIndex(index);low.boundingBox=base.boundingBox.clone();low.boundingSphere=base.boundingSphere.clone();
        variants.set(base,{low,cell,simplify});
      } else variants.set(base,null);
      // Yield between meshes so input/loading status remains responsive.
      if(!result && processed%3===0) await new Promise(resolve=>setTimeout(resolve,0));
    }
    const v=variants.get(base);
    if(v) {
      let low=v.low;
      if(base!==g){low=new THREE.BufferGeometry();for(const [k,a] of Object.entries(g.attributes))low.setAttribute(k,a);low.setIndex(v.low.index);low.boundingBox=v.low.boundingBox.clone();low.boundingSphere=v.low.boundingSphere.clone();}
      entries.push({mesh,high:g,low,cell:v.cell,simplify:v.simplify});
    }
  }

  const sphere=new THREE.Sphere(), cam=new THREE.Vector3();
  // Do not hide the hall's lights. Changing the light count recompiles every
  // material. Only skip the small fittings behind the walls in distant views.
  const fittings=[], mirrorDetails=[];
  scene.getObjectByName('interior')?.traverse(o=>{
    if(o.isMesh && !/statue|figure/i.test(o.name+' '+o.parent?.name) && o.visible)fittings.push(o);
  });
  scene.traverse(o=>{
    if(o.isMesh && o.visible && /^(grassTufts|jointTufts|pebbles|mossClumps|pondPebbles|lotusStems|koi|lilyPad|lotusLeaf|lotusFlower|lotusBud|lotusHalf|lotusHero|ferns)/.test(o.name))mirrorDetails.push(o);
  });
  function update(camera, height, reflection=false, balanced=false, moving=false) {
    camera.getWorldPosition(cam);
    const showInterior=!balanced || Math.hypot(cam.x-L.hall.center[0],cam.z-L.hall.center[2])<32;
    for(const mesh of fittings)mesh.visible=showInterior;
    for(const mesh of mirrorDetails)mesh.visible=!balanced || !reflection;
    // Preserve the previous triangle budget when increasing raster density.
    const lodHeight=balanced && !reflection ? Math.min(height,moving ? 520 : 688) : height;
    const factor = lodHeight * camera.projectionMatrix.elements[5] * .5;
    // The reflection has its own pixel budget. Its LOD must not change the
    // main view's hysteresis when the water pass returns.
    const levelKey = reflection ? 'mirrorLevel' : 'level';
    for(const e of entries) {
      // Instanced bounds include all copies; using the nearest extent preserves nearby detail.
      if(e.mesh.isInstancedMesh) { if(!e.mesh.boundingSphere)e.mesh.computeBoundingSphere();sphere.copy(e.mesh.boundingSphere); }
      else sphere.copy(e.high.boundingSphere);
      // The same world scale bounds the sphere and the projected cell.
      // Avoid a second ancestor traversal and matrix decomposition per mesh.
      const world=e.mesh.matrixWorld;
      const scale=world.getMaxScaleOnAxis();
      sphere.center.applyMatrix4(world);
      const centerDistance=cam.distanceTo(sphere.center);
      const distance=Math.max(.1,centerDistance-sphere.radius*scale,
        balanced && e.simplify ? centerDistance*.65 : 0);
      const error=e.cell*Math.sqrt(3)*scale*factor/distance;
      const threshold=balanced ? (reflection ? 5 : moving ? 3.6 : 2.4) : reflection ? 2 : 1.2;
      e[levelKey] = error < threshold * (e[levelKey] ? 1.15 : .85);
      e.mesh.geometry = e[levelKey] ? e.low : e.high;
    }
    for(const c of cells) {
      sphere.copy(c.mesh.boundingSphere).applyMatrix4(c.mesh.matrixWorld);
      const d=Math.max(0,cam.distanceTo(sphere.center)-sphere.radius);
      // Conservative far-only density reduction; close leaves retain every original instance.
      const level=d>(c[levelKey]?65:75)?1:0;
      c[levelKey]=level;
      // A stable subset avoids random shimmer while orbiting the pond.
      const density=balanced ? (reflection ? .22 : d>28 ? .45 : .72) : level ? .8 : 1;
      c.mesh.count=Math.ceil(c.total*density);
    }
  }
  return {update,stats:{meshes:entries.length,foliageCells:cells.length,cacheHits:hits,cacheCandidates:processed},dispose(){const geometries=new Set();for(const e of entries){geometries.add(e.high);geometries.add(e.low);}for(const v of variants.values())if(v)geometries.add(v.low);for(const g of geometries)g.dispose();}};
}


async function geometryFingerprint(positions,indices,cell,repeated,tagged) {
  if(!globalThis.crypto?.subtle)return null;
  const parts=['meshopt-v3',cell,repeated,tagged,positions.length];
  for(const data of indices?[positions,indices]:[positions]) {
    const hash=await crypto.subtle.digest('SHA-256',data);
    parts.push(data.constructor.name,Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join(''));
  }
  return parts.join(':');
}
