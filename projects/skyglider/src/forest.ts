// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. https://www.aib.vote
// Soft, solid trees. Every tree stands where the scanned forest stood; only its shape and colour are new.
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {random} from './landscape.ts';
import {inAir} from './mood.ts';
import {eye} from './prop-lod.ts';
import {thinBefore} from './underfoot.ts';

interface Builder {position:number[];normal:number[];colour:number[];uv:number[];index:number[];}
const start=():Builder=>({position:[],normal:[],colour:[],uv:[],index:[]});
function finish(b:Builder){
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(b.position,3));g.setAttribute('normal',new T.Float32BufferAttribute(b.normal,3));g.setAttribute('color',new T.Float32BufferAttribute(b.colour,3));g.setAttribute('uv',new T.Float32BufferAttribute(b.uv,2));g.setIndex(b.index);return g;
}
/** A fir built from drooping skirts with scalloped hems. Height is about 5.8 before scaling, as before.
 *  The simple version keeps every hem point and lets one straight cone stand for each skirt, so both share an outline. */
export function firGeometry(tiers:number,sides:number,simple=false,seed=5):T.BufferGeometry{
  const b=start(),rng=random(seed),wood=[.30,.155,.080];
  const add=(x:number,y:number,z:number,nx:number,ny:number,nz:number,r:number,g:number,bl:number,u:number,v:number)=>{const l=Math.hypot(nx,ny,nz)||1;b.position.push(x,y,z);b.normal.push(nx/l,ny/l,nz/l);b.colour.push(r,g,bl);b.uv.push(u,v);return b.position.length/3-1;};
  const trunkSides=Math.max(4,Math.floor(sides*.5));
  for(let i=0;i<trunkSides;i++){const a=i/trunkSides*Math.PI*2,c=Math.cos(a),s=Math.sin(a),k=add(c*.26,-.2,s*.26,c,0,s,wood[0]!,wood[1]!,wood[2]!,i/trunkSides,0);add(c*.15,1.5,s*.15,c,0,s,wood[0]!*.45,wood[1]!*.45,wood[2]!*.45,i/trunkSides,.3);const n=(i+1)%trunkSides*2;b.index.push(k,k+1,n,n,k+1,n+1);}
  for(let tier=0;tier<tiers;tier++){
    const t=tier/(tiers-1),y=T.MathUtils.lerp(.95,4.65,t**.94),radius=T.MathUtils.lerp(1.86,.50,t**.90),rise=T.MathUtils.lerp(1.75,1.15,t),phase=rng()*6.28;
    const rings:number[][]=[[],[],[]];
    for(let i=0;i<sides;i++){
      const a=phase+i/sides*Math.PI*2,c=Math.cos(a),s=Math.sin(a),tip=i%2===0,wide=radius*(tip?1.07+rng()*.10:.80+rng()*.06),u=i/sides*5;
      const drop=tip?-.20-radius*.10:.13;
      if(simple){
        // Colours that average to those of the full skirt.
        rings[0]!.push(add(0,y+rise,0,c*.9,.8,s*.9,.045,.075,.03,u,(y+rise)*.42));
        const glow=tip?1.10:.54;rings[1]!.push(add(c*wide,y+drop,s*wide,c,.44,s,glow,glow*1.04,glow*.66,u,(y+drop)*.42));continue;
      }
      rings[0]!.push(add(c*radius*.10,y+rise,s*radius*.10,c*.8,.8,s*.8,.17,.24,.15,u,(y+rise)*.42));
      rings[1]!.push(add(c*wide*.64,y+rise*.34,s*wide*.64,c,.72,s,.50,.60,.40,u,(y+rise*.34)*.42));
      const glow=tip?1.12:.52;rings[2]!.push(add(c*wide,y+drop,s*wide,c,.30,s,glow,glow*1.04,glow*.66,u,(y+drop)*.42));
    }
    if(simple){for(let i=0;i<sides;i++)b.index.push(rings[0]![i]!,rings[1]![(i+1)%sides]!,rings[1]![i]!);continue;}
    const under=add(0,y+.34,0,0,-1,0,.05,.075,.055,0,0);
    for(let i=0;i<sides;i++){const n=(i+1)%sides;for(let r=0;r<2;r++){const p=rings[r]!,q=rings[r+1]!;b.index.push(p[i]!,p[n]!,q[i]!,q[i]!,p[n]!,q[n]!);}
      if(sides>7)b.index.push(rings[2]![i]!,rings[2]![n]!,under);}
  }
  return finish(b);
}
/** A round crown: shaded cores wrapped in leaf sprays whose light follows the whole crown, not each card. */
export function crownGeometry(puffs:ReadonlyArray<readonly [number,number,number,number]>,sprays:number,seed:number,core:0|1=1,leaf=1){
  const rng=random(seed),leaves=start(),solid:T.BufferGeometry[]=[],centre=new T.Vector3(),up=new T.Vector3(),right=new T.Vector3(),n=new T.Vector3(),at=new T.Vector3(),v=new T.Vector3(),bend=new T.Vector3();
  let low=Infinity,high=-Infinity;for(const [,y,,r] of puffs){low=Math.min(low,y-r);high=Math.max(high,y+r);}
  puffs.forEach(([x,y,z,r])=>{
    const ball=new T.IcosahedronGeometry(r*.80,core);const p=ball.attributes.position!,colour=new Float32Array(p.count*3);
    for(let i=0;i<p.count;i++){const h=T.MathUtils.clamp((y+p.getY(i)-low)/(high-low),0,1),k=.26+.42*h;colour.set([k,k,k],i*3);}
    ball.setAttribute('color',new T.BufferAttribute(colour,3));ball.translate(x,y,z);const uv=ball.attributes.uv!;for(let i=0;i<uv.count;i++)uv.setXY(i,.25,.75);solid.push(ball);
    for(let i=0;i<sprays;i++){
      const h=1-2*(i+.5)/sprays,a=i*2.399963+rng()*.5;n.set(Math.sqrt(1-h*h)*Math.cos(a),h,Math.sqrt(1-h*h)*Math.sin(a));
      at.copy(n).multiplyScalar(r*(.86+rng()*.16)).add(centre.set(x,y,z));bend.copy(n).add(v.set(rng()-.5,rng()-.5,rng()-.5).multiplyScalar(.95)).normalize();
      right.set(0,1,0).cross(bend).normalize();up.copy(bend).cross(right);const spin=rng()*6.28,c=Math.cos(spin),s=Math.sin(spin),size=r*(.62+rng()*.24)*leaf,tile=Math.floor(rng()*4),u0=tile%2*.5,v0=Math.floor(tile/2)*.5,k=leaves.position.length/3;
      for(const [i2,j2] of [[-1,-1],[1,-1],[1,1],[-1,1]] as const){
        const px=i2*c-j2*s,py=i2*s+j2*c;v.copy(at).addScaledVector(right,px*size).addScaledVector(up,py*size);leaves.position.push(v.x,v.y,v.z);
        // Light the card as if it lay on a smooth crown.
        bend.set(v.x*.45,(v.y-(low+high)*.42)*.75,v.z*.45).addScaledVector(n,r*.9).normalize();leaves.normal.push(bend.x,bend.y,bend.z);
        const lift=T.MathUtils.clamp((v.y-low)/(high-low),0,1),tone=.56+.52*lift;leaves.colour.push(tone,tone,tone);leaves.uv.push(u0+(i2+1)*.25,v0+(j2+1)*.25);
      }
      leaves.index.push(k,k+1,k+2,k,k+2,k+3);
    }
  });
  const cards=finish(leaves),merged=mergeGeometries([...solid.map(g=>{g.setIndex(Array.from({length:g.attributes.position!.count},(_,i)=>i));return g;}),cards])!;cards.dispose();solid.forEach(g=>g.dispose());return merged;
}
export function foliageMaterial(leaves:T.Texture,time:{value:number},{sway=.035,light=.16}:{sway?:number;light?:number}={}){
  const material=new T.MeshLambertMaterial({map:leaves,alphaTest:.42,side:T.DoubleSide,vertexColors:true});
  material.onBeforeCompile=s=>{
    s.uniforms.uTime=time;thinBefore(s);
    s.vertexShader='uniform float uTime;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      #ifdef USE_INSTANCING
        float gust=uTime*.9+instanceMatrix[3].x*.19+instanceMatrix[3].z*.13;
      #else
        float gust=uTime*.9;
      #endif
      transformed.x+=(sin(gust)+.5*sin(gust*2.3+position.y*2.))*${sway.toFixed(3)}*max(position.y,0.);`);
    // Both sides of a leaf take the crown's light; a little of it passes through.
    s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>','vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;').replace('#include <opaque_fragment>',`outgoingLight+=diffuseColor.rgb*${light.toFixed(3)}*(1.-uNight*.72);\n#include <opaque_fragment>`);
  };
  return inAir(material);
}

export interface Tree {x:number;y:number;z:number;s:number;rot:number;stretch:number;colour:T.Color;}
/** Trees between the two ranges are drawn twice, and every pixel belongs to exactly one of the two. */
function crossing(source:T.Material,role:-1|1,band:T.Vector2):T.Material{
  const material=source.clone();
  material.onBeforeCompile=(shader,renderer)=>{source.onBeforeCompile.call(material,shader,renderer);dissolve(shader,role,band);};
  material.customProgramCacheKey=()=>`${source.customProgramCacheKey()}|crossing`;return material;
}
function dissolve(shader:{uniforms:Record<string,T.IUniform>;vertexShader:string;fragmentShader:string},role:-1|1,band:T.Vector2){
  shader.uniforms.uEye=eye;shader.uniforms.uBand={value:band};shader.uniforms.uRole={value:role};
  shader.vertexShader='uniform vec3 uEye;uniform vec2 uBand;varying float vPassed;\n'+shader.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
    vPassed=smoothstep(uBand.x,uBand.y,distance(uEye,instanceMatrix[3].xyz));`);
  shader.fragmentShader='uniform float uRole;varying float vPassed;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
    if((fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))-vPassed)*uRole<0.)discard;`);
}
/** Metres of camera travel between two rounds of sorting, and the slack that hides them. */
const STEP=3,SLACK=3.5;
/** Detailed trees near the camera and simple ones beyond, dissolving into each other between `enter` and `exit`. */
export function createStand(trees:readonly Tree[],near:T.BufferGeometry,far:T.BufferGeometry,material:T.Material,enter:number,exit:number,name:string,trunk?:{near:T.BufferGeometry;far:T.BufferGeometry;material:T.Material}){
  const group=new T.Group();group.name=name;const dummy=new T.Object3D(),matrices=trees.map(t=>{dummy.position.set(t.x,t.y,t.z);dummy.rotation.set(0,t.rot,0);dummy.scale.set(t.s,t.s*t.stretch,t.s);dummy.updateMatrix();return dummy.matrix.clone();});
  const white=new T.Color(1,1,1),band=new T.Vector2(enter,exit);
  // Whole trees stay on plain materials: only the few in between pay for the dissolve.
  // The shadow map ends before the first exchange, so only the close set needs to look into it.
  const make=(g:T.BufferGeometry,m:T.Material,casts:boolean,shaded=false)=>{const mesh=new T.InstancedMesh(g,m,trees.length);mesh.receiveShadow=shaded;mesh.castShadow=casts;mesh.count=0;for(let i=0;i<trees.length;i++)mesh.setColorAt(i,white);group.add(mesh);return mesh;};
  const parts=[{near,far,material},...(trunk?[trunk]:[])].map(p=>{
    const leaving=make(p.near,crossing(p.material,1,band),true),depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking});
    // Its shadow thins out together with the tree.
    depth.onBeforeCompile=shader=>dissolve(shader,1,band);leaving.customDepthMaterial=depth;(leaving.material as T.Material).addEventListener('dispose',()=>depth.dispose());
    return {close:make(p.near,p.material,true,true),leaving,arriving:make(p.far,crossing(p.material,-1,band),false),distant:make(p.far,p.material,false)};
  });
  const sets=[parts.map(p=>[p.close]),parts.map(p=>[p.leaving,p.arriving]),parts.map(p=>[p.distant])];
  const member=trees.map(()=>-1),last=new T.Vector3(Infinity,Infinity,Infinity),counts=[0,0,0];
  return {group,counts:()=>({near:counts[0]!,crossing:counts[1]!,far:counts[2]!}),updateView(camera:T.Vector3){
    if(last.distanceToSquared(camera)<STEP*STEP)return;last.copy(camera);const changed=[false,false,false];
    trees.forEach((t,i)=>{const d=Math.hypot(t.x-camera.x,t.y-camera.y,t.z-camera.z),next=d<enter-SLACK?0:d>exit+SLACK?2:1,old=member[i]!;if(next!==old){if(old>=0)changed[old]=true;changed[next]=true;member[i]=next;}});
    changed.forEach((dirty,k)=>{
      if(!dirty)return;let slot=0;const meshes=sets[k]!;
      trees.forEach((t,i)=>{if(member[i]!==k)return;meshes.forEach((pair,part)=>pair.forEach(mesh=>{mesh.setMatrixAt(slot,matrices[i]!);if(part===0)mesh.setColorAt(slot,t.colour);}));slot++;});
      counts[k]=slot;for(const mesh of meshes.flat()){mesh.count=slot;mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor!.needsUpdate=true;mesh.computeBoundingSphere();}
    });
  }};
}
/** Trunk with a few boughs for a round crown whose centre is near `height`. */
export function trunkGeometry(height:number,radius:number,sides:number,boughs:ReadonlyArray<readonly [number,number,number]>=[]):T.BufferGeometry{
  const parts:T.BufferGeometry[]=[new T.CylinderGeometry(radius*.50,radius,height+.25,sides,1,true).translate(0,height/2-.125,0)],y=new T.Vector3(0,1,0);
  for(const [x,h,z] of boughs){const a=new T.Vector3(0,height*.62,0),b=new T.Vector3(x,h,z),d=b.clone().sub(a),g=new T.CylinderGeometry(radius*.18,radius*.44,d.length(),Math.max(3,sides-2),1,true);g.applyQuaternion(new T.Quaternion().setFromUnitVectors(y,d.clone().normalize()));g.translate((a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2);parts.push(g);}
  const merged=mergeGeometries(parts)!;parts.forEach(g=>g.dispose());return merged;
}
