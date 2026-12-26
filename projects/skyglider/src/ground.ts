// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. https://www.aib.vote
// The valley's surface. Heights stay in landscape.ts; this file only decides how the ground looks.
import * as T from 'three';
import {mesas,noise,random,terrainHeight} from './landscape.ts';
import {seeThrough} from './underfoot.ts';
import {meadowGLSL} from './meadows.ts';
import {DAY_LIGHT,inAir} from './mood.ts';
import {TERRAIN_GRID,renderedTerrainHeight} from './terrain-surface.ts';
import {STREAM_STONES,dryness} from './streams.ts';
import {FALL_SITES,SEA} from './water-layout.ts';

/** Metres covered by one repeat of the slab picture. */
const SLAB={wide:74,tall:88};
/** Distance along the cliff around the nearest mesa, and that mesa's level. */
function cliffFrame(x:number,z:number){
  let best=Infinity,arc=0,top=0;
  for(const m of mesas){const dx=x-m.x,dz=(z-m.z)*1.03,edge=Math.hypot(dx,dz)/m.r;if(edge<best){best=edge;const turns=Math.max(1,Math.round(Math.PI*2*m.r/SLAB.wide));arc=Math.atan2(dx,dz)/(Math.PI*2)*turns;top=m.h;}}
  return {arc,top};
}
export const rockGLSL=`
uniform sampler2D uSlabs;uniform sampler2D uGrain;
const vec3 SAND_LIGHT=vec3(.535,.345,.228);const vec3 SAND_DEEP=vec3(.262,.158,.106);const vec3 SAND_ROSE=vec3(.420,.232,.172);
const vec3 MOSS_LIGHT=vec3(.330,.325,.062);const vec3 MOSS_DEEP=vec3(.100,.135,.030);`;

/** Sunlight blocked by neighbouring cliffs, and how much open sky each point sees. Uses only the grid's own heights. */
function bakeLight(p:T.BufferAttribute|T.InterleavedBufferAttribute):Float32Array{
  const {columns,rows,width,depth}=TERRAIN_GRID,line=columns+1,dx=width/columns,dz=depth/rows,sun=DAY_LIGHT.keyDirection,flat=Math.hypot(sun.x,sun.z),climb=sun.y/flat,ux=sun.x/flat/dx,uz=sun.z/flat/dz,out=new Float32Array(p.count*2);
  const height=new Float32Array(p.count);for(let i=0;i<p.count;i++)height[i]=p.getY(i);
  const at=(x:number,z:number)=>{if(x<0||z<0||x>=columns||z>=rows)return -99;const i=Math.floor(x),j=Math.floor(z),u=x-i,v=z-j,k=j*line+i;return (height[k]!*(1-u)+height[k+1]!*u)*(1-v)+(height[k+line]!*(1-u)+height[k+line+1]!*u)*v;};
  const around=Array.from({length:8},(_,i)=>[Math.cos(i*Math.PI/4)/dx,Math.sin(i*Math.PI/4)/dz] as const);
  for(let j=0;j<=rows;j++)for(let i=0;i<=columns;i++){
    const k=j*line+i,h=height[k]!;let lit=1,open=0;
    for(let d=5;d<150&&lit>0;d*=1.22)lit=Math.min(lit,1-T.MathUtils.smoothstep((at(i+ux*d,j+uz*d)-h-climb*d)/(1.5+d*.09),-.35,1));
    for(const [ax,az] of around){const near=at(i+ax*9,j+az*9)-h,far=at(i+ax*26,j+az*26)-h,rise=Math.max(near/9,far/26,0);open+=1/(1+rise*.9);}
    out[k*2]=lit;out[k*2+1]=Math.min(1,.18+.82*open/8*1.12);
  }
  return out;
}

export function createGround(slabs:T.Texture,grain:T.Texture){
  const terrain=new T.PlaneGeometry(TERRAIN_GRID.width,TERRAIN_GRID.depth,TERRAIN_GRID.columns,TERRAIN_GRID.rows);terrain.rotateX(-Math.PI/2);terrain.translate(0,0,TERRAIN_GRID.centerZ);
  const p=terrain.attributes.position!;
  for(let i=0;i<p.count;i++)p.setY(i,terrainHeight(p.getX(i),p.getZ(i)));
  terrain.computeVertexNormals();
  const shade=new Float32Array(p.count).fill(1),cliff=new Float32Array(p.count*2);
  for(let i=0;i<p.count;i++){const {arc,top}=cliffFrame(p.getX(i),p.getZ(i));
    cliff[i*2]=arc;cliff[i*2+1]=top;shade[i]=.60+.40*dryness(p.getX(i),p.getZ(i));}
  terrain.setAttribute('baked',new T.BufferAttribute(bakeLight(p),2));
  terrain.setAttribute('shade',new T.BufferAttribute(shade,1));terrain.setAttribute('cliff',new T.BufferAttribute(cliff,2));
  function underTree(x:number,z:number,size:number,depth=.62){
    const {columns,rows,width,depth:length,centerZ}=TERRAIN_GRID;
    // The key light comes from the right and slightly behind the camera, so shade falls to the far left.
    const cx=((x-size*.75)/width+.5)*columns,cz=((z-size*.38-centerZ)/length+.5)*rows,radius=size*.98;
    for(let j=Math.max(0,Math.floor(cz-radius*2));j<=Math.min(rows,cz+radius*2);j++)for(let i=Math.max(0,Math.floor(cx-radius*2));i<=Math.min(columns,cx+radius*2);i++){
      const k=j*(columns+1)+i;shade[k]=Math.min(shade[k]!,1-depth*Math.exp(-((i-cx)**2+(j-cz)**2)/(radius*radius)));
    }
  }
  const material=new T.MeshLambertMaterial();
  material.onBeforeCompile=s=>{
    s.uniforms.uSlabs={value:slabs};s.uniforms.uGrain={value:grain};
    s.vertexShader='attribute vec2 baked;varying vec2 vBaked;attribute float shade;attribute vec2 cliff;varying float vShade;varying vec2 vCliff;varying vec3 vWorld;varying vec3 vUp;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvWorld=position;vUp=normal;vShade=shade;vCliff=cliff;vBaked=baked;');
    s.fragmentShader=`varying vec2 vBaked;varying float vShade;varying vec2 vCliff;varying vec3 vWorld;varying vec3 vUp;\n${meadowGLSL}${rockGLSL}\n`+s.fragmentShader;
    s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`
      vec3 up=normalize(vUp);
      vec4 broad=texture2D(uGrain,vWorld.xz*.0105+vWorld.y*.004);
      // Steep faces take their grain along the cliff instead of from above, so that nothing smears down the wall.
      float metres=max(length(dFdx(vWorld)),length(dFdy(vWorld))),steep=1.-smoothstep(.45,.75,up.y),along=vCliff.x*${SLAB.wide.toFixed(1)};
      vec4 near=mix(texture2D(uGrain,vWorld.xz*.094),textureGrad(uGrain,mat2(.90,-.44,.44,.90)*vec2(along,vWorld.y)*.094,vec2(metres*.094,0.),vec2(0.,metres*.094)),steep);
      vec4 fine=mix(texture2D(uGrain,vWorld.xz*.41),textureGrad(uGrain,mat2(.81,.59,-.59,.81)*vec2(along,vWorld.y)*.33,vec2(metres*.33,0.),vec2(0.,metres*.33)),steep);
      vec4 flute=textureGrad(uGrain,vec2(along*.040,vWorld.y*.0075),vec2(metres*.040,0.),vec2(0.,metres*.0075));
      vec2 slabUv=vec2(vCliff.x,vWorld.y/${SLAB.tall.toFixed(1)}+vCliff.x*.13)+(broad.rb-.5)*.06;
      // One round footprint in metres: the arc coordinate jumps at the back of each mesa and cannot choose a mip level.
      float footprint=metres/${SLAB.tall.toFixed(1)}*.7;
      vec4 slab=textureGrad(uSlabs,slabUv,vec2(footprint,0.),vec2(0.,footprint));
      vec2 bulge=(slab.rg*2.-1.)+vec2((flute.r-.5)*.95,(near.b-.5)*.22);
      float drop=vCliff.y+(broad.b-.5)*19.-vWorld.y;
      // Grass on level ground, moss hanging over the rim in rounded tongues, and pads on the shoulders of the slabs.
      float level=smoothstep(.56,.80,up.y+(near.r-.5)*.16+(broad.r-.5)*.22);
      float drape=1.-smoothstep(0.,3.4,drop-2.5-15.*smoothstep(.38,.76,broad.r)*smoothstep(.25,.7,near.b));
      float pads=smoothstep(.30,.62,bulge.y+(near.r-.5)*.7+(broad.g-.5)*.4)*smoothstep(.40,.66,broad.r+(slab.a-.5)*.30);
      float wetline=1.-smoothstep(.3,4.2,vWorld.y+near.r*2.2);
      float moss=clamp(max(level,max(drape*(1.-wetline),pads*.92*(1.-wetline))),0.,1.);
      vec3 stone=mix(SAND_DEEP,SAND_LIGHT,clamp(.40+slab.a*.38+(broad.b-.5)*.8+(near.r-.5)*.34,0.,1.));
      stone=mix(stone,SAND_ROSE,smoothstep(.45,.75,broad.g)*.45);
      stone*=(.74+.50*flute.b)*(.86+.28*fine.r);
      stone*=mix(.46,1.,slab.b)*(.90+.20*near.g);
      stone*=1.-wetline*.42;
      vec3 turf=mix(MOSS_DEEP,MOSS_LIGHT,clamp(near.r*.72+broad.b*.62-.14,0.,1.));
      turf*=.62+.76*fine.g;
      // Rolled edge where the turf ends: a dark lip under it and a lighter crown above.
      float lip=smoothstep(.02,.45,moss)*(1.-smoothstep(.45,.95,moss));
      stone*=1.-.45*smoothstep(0.,.35,moss);
      float meadow=meadowCoverage(vWorld.xz)*smoothstep(.62,.86,up.y);
      turf=mix(turf,turf*1.16+vec3(.020,.016,.004),meadow);
      diffuseColor.rgb=mix(stone,turf*(1.-.35*lip),smoothstep(.15,.62,moss));
      // Flowers too small and too far for their own geometry become dabs of the same colours.
      vec2 bed=vWorld.xz*.92,cell=floor(bed);float pick=fract(sin(dot(cell,vec2(127.1,311.7)))*43758.5453);
      vec2 petal=fract(bed)-.5-(vec2(fract(pick*17.),fract(pick*53.))-.5)*.62;
      float dab=smoothstep(24.,44.,length(vHaze))*(1.-smoothstep(.11,.19,length(petal)))*step(1.-meadow*.34-level*(.03+.26*smoothstep(.48,.68,broad.g)),fract(pick*91.));
      vec3 bloom=pick<.44?vec3(.86,.83,.72):pick<.66?vec3(.80,.10,.035):pick<.88?vec3(.33,.20,.62):vec3(.92,.50,.12);
      diffuseColor.rgb=mix(diffuseColor.rgb,bloom,dab*level*(1.-smoothstep(.25,.9,length(fwidth(bed)))));
      diffuseColor.rgb*=mix(1.,vShade,.35+.65*moss);
      diffuseColor.rgb*=mix(vec3(1.),vec3(.70,.82,1.06),uNight*moss);
    `);
    s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_maps>',`
      vec3 across=normalize(vec3(up.z,0.,-up.x)+vec3(1e-5,0.,0.));
      vec3 bent=normalize(up+(across*bulge.x+vec3(0.,1.,0.)*bulge.y)*1.05*(1.-level));
      vec2 tuft=(vec2(near.r,near.b)-.5)*1.1+(fine.rg-.5)*.75;
      bent=normalize(mix(bent,normalize(up+vec3(tuft.x,.35,tuft.y)),smoothstep(.2,.7,moss)*.75));
      normal=normalize((viewMatrix*vec4(bent,0.)).xyz);
    `);
    s.fragmentShader=s.fragmentShader.replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
      reflectedLight.directDiffuse*=mix(vBaked.x,1.,uNight*.85);reflectedLight.indirectDiffuse*=vBaked.y;
    `);
  };
  const land=new T.Mesh(terrain,inAir(material));land.receiveShadow=true;land.name='Sandstone valley';
  /** Brightness for things standing on the ground: 1 in the open sun, lower behind a cliff. */
  const sunAt=(x:number,z:number)=>{const {columns,rows,width,depth,centerZ}=TERRAIN_GRID,i=T.MathUtils.clamp(Math.round((x/width+.5)*columns),0,columns),j=T.MathUtils.clamp(Math.round(((z-centerZ)/depth+.5)*rows),0,rows);return terrain.attributes.baked!.getX(j*(columns+1)+i);};
  return {land,underTree,sunAt};
}

/** A soft-cornered block: a cube pushed towards a sphere, then dented. */
export function boulderGeometry(seed:number,detail=3,round=.62):T.BufferGeometry{
  const g=new T.BoxGeometry(2,2,2,detail,detail,detail);g.deleteAttribute('uv');g.deleteAttribute('normal');
  const p=g.attributes.position!,v=new T.Vector3(),ball=new T.Vector3();
  for(let i=0;i<p.count;i++){
    v.fromBufferAttribute(p,i);ball.copy(v).normalize().multiplyScalar(1.18);v.lerp(ball,round);
    const dent=.86+.28*noise(v.x*1.3+seed*7.1+v.y*.8,v.z*1.3-v.y*1.1+seed*3.7);v.multiplyScalar(dent);p.setXYZ(i,v.x,v.y,v.z);
  }
  // Rebuild shared corners so that shading stays smooth across the cube's edges.
  const key=new Map<string,number>(),points:number[]=[],remap:number[]=[];
  for(let i=0;i<p.count;i++){const k=`${p.getX(i).toFixed(4)},${p.getY(i).toFixed(4)},${p.getZ(i).toFixed(4)}`;let n=key.get(k);if(n===undefined){n=points.length/3;key.set(k,n);points.push(p.getX(i),p.getY(i),p.getZ(i));}remap.push(n);}
  const out=new T.BufferGeometry();out.setAttribute('position',new T.Float32BufferAttribute(points,3));out.setIndex(Array.from(g.index!.array,i=>remap[i]!));out.computeVertexNormals();g.dispose();return out;
}
/** The same sandstone and moss as the cliffs, for anything placed on or against them. */
export function createStoneMaterial(slabs:T.Texture,grain:T.Texture){
  const material=new T.MeshLambertMaterial();
  material.onBeforeCompile=s=>{
    s.uniforms.uSlabs={value:slabs};s.uniforms.uGrain={value:grain};
    s.vertexShader='varying vec3 vWorld;varying vec3 vUp;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      vec4 stonePoint=vec4(position,1.);vec3 stoneUp=normal;
      #ifdef USE_INSTANCING
        stonePoint=instanceMatrix*stonePoint;mat3 turn=mat3(instanceMatrix);stoneUp/=vec3(dot(turn[0],turn[0]),dot(turn[1],turn[1]),dot(turn[2],turn[2]));stoneUp=turn*stoneUp;
      #endif
      vWorld=(modelMatrix*stonePoint).xyz;vUp=mat3(modelMatrix)*stoneUp;`);
    s.fragmentShader=`varying vec3 vWorld;varying vec3 vUp;\n${rockGLSL}\n`+s.fragmentShader.replace('#include <color_fragment>',`
      vec3 up=normalize(vUp);vec4 broad=texture2D(uGrain,vWorld.xz*.0105+vWorld.y*.004);vec3 side=abs(up);vec2 face=side.y>.62?vWorld.xz:side.x>side.z?vWorld.zy:vWorld.xy;vec4 near=texture2D(uGrain,face*.094);
      float wetline=1.-smoothstep(.2,2.4,vWorld.y+near.r*1.6);
      float moss=smoothstep(.42,.74,up.y+(near.r-.5)*.75+(broad.r-.5)*.55)*(1.-wetline);
      vec3 stone=mix(SAND_DEEP,SAND_LIGHT,clamp(.52+(broad.b-.5)*.9+(near.r-.5)*.62,0.,1.));
      stone*=(.82+.30*near.g)*(1.-wetline*.45)*(1.-.4*smoothstep(0.,.4,moss));
      vec3 turf=mix(MOSS_DEEP,MOSS_LIGHT,clamp(near.r*.8+broad.b*.5-.10,0.,1.))*(.62+.76*texture2D(uGrain,face*.41).g);
      diffuseColor.rgb=mix(stone,turf,smoothstep(.2,.65,moss))*mix(.62,1.,smoothstep(-.9,.35,up.y));
    `);
  };
  return inAir(seeThrough(material));
}

/** Boulders where the cliffs meet the water, and mossy shoulders on faces too steep to walk. */
export function createCliffStones(material:T.Material){
  const group=new T.Group();group.name='Rounded cliff stones';const rng=random(3471),dummy=new T.Object3D(),shapes=[1,2,3].map(s=>boulderGeometry(s,2));
  const place:T.Matrix4[][]=mesas.map(()=>[]);
  const clear=(x:number)=>FALL_SITES.every(site=>Math.abs(x-site.x)>site.width*.75+5);
  mesas.forEach((m,index)=>{
    const steps=Math.round(Math.PI*2*m.r/4.6);
    for(let i=0;i<steps;i++){
      const a=(i+rng()*.8)/steps*Math.PI*2,sin=Math.sin(a),cos=Math.cos(a);
      let r=m.r*.6;while(r<m.r*1.5&&renderedTerrainHeight(m.x+sin*r,m.z+cos*r)>SEA.level-.6)r+=.8;
      const cluster=1+Math.floor(rng()*3);
      for(let c=0;c<cluster;c++){
        const out=r+(rng()-.45)*3.2,turn=a+(rng()-.5)*.05,x=m.x+Math.sin(turn)*out,z=m.z+Math.cos(turn)*out,h=renderedTerrainHeight(x,z);
        const size=.8+rng()*rng()*3.1;if(h>4||h< -9||!clear(x)||mesas.some((o,k)=>k!==index&&Math.hypot(x-o.x,z-o.z)<o.r*.8))continue;
        dummy.position.set(x,Math.max(h+size*.10,SEA.level-size*.42),z);dummy.rotation.set((rng()-.5)*.5,rng()*6.28,(rng()-.5)*.5);dummy.scale.set(size*(.9+rng()*.5),size*(.62+rng()*.35),size*(.9+rng()*.4));dummy.updateMatrix();place[index]!.push(dummy.matrix.clone());
      }
    }
  });
  // Mossy shoulders halfway up, on faces far too steep to stand on.
  mesas.forEach((m,index)=>{for(let i=0;i<m.r*.42;i++){
    const angle=rng()*Math.PI*2,sin=Math.sin(angle),cos=Math.cos(angle),level=m.h*(.16+rng()*.74),size=1.3+rng()*rng()*3.2,squash=.8+rng()*.5;let r=m.r*.55;
    while(r<m.r*1.4&&renderedTerrainHeight(m.x+sin*r,m.z+cos*r)>level)r+=.3;
    const x=m.x+sin*r,z=m.z+cos*r,slope=(renderedTerrainHeight(x-sin*2,z-cos*2)-renderedTerrainHeight(x+sin*2,z+cos*2))/4;
    if(slope<1.6||level<9||!clear(x)||mesas.some((o,k)=>k!==index&&Math.hypot(x-o.x,z-o.z)<o.r*1.05))continue;
    dummy.position.set(x-sin*size*.28,level,z-cos*size*.28);dummy.rotation.set(0,angle,(rng()-.5)*.35);dummy.scale.set(size*squash,size*(.8+rng()*.5),size*.62);dummy.updateMatrix();place[index]!.push(dummy.matrix.clone());
  }});
  place.forEach((matrices,index)=>{for(let s=0;s<shapes.length;s++){
    const mine=matrices.filter((_,i)=>i%shapes.length===s);if(!mine.length)continue;
    const mesh=new T.InstancedMesh(shapes[s]!,material,mine.length);mine.forEach((m,i)=>mesh.setMatrixAt(i,m));mesh.receiveShadow=true;mesh.name=`Shore stones ${index}-${s}`;mesh.computeBoundingSphere();group.add(mesh);
  }});
  return group;
}

/** Stones that hold the lips of the falls, frame their springs and lie along the streams. */
export function createStreamStones(material:T.Material){
  const group=new T.Group(),dummy=new T.Object3D(),shapes=[5,6,7].map(s=>boulderGeometry(s,3,.66));group.name='Stream stones';
  shapes.forEach((shape,k)=>{
    const mine=STREAM_STONES.filter((_,i)=>i%shapes.length===k),mesh=new T.InstancedMesh(shape,material,mine.length);
    mine.forEach((stone,i)=>{
      // The steeper the ground, the deeper a stone sits in it, so that its rounded foot never shows from below.
      const here=renderedTerrainHeight(stone.x,stone.z),foot=Math.min(...[0,1,2,3,4,5].map(a=>renderedTerrainHeight(stone.x+Math.cos(a*Math.PI/3)*stone.size*.8,stone.z+Math.sin(a*Math.PI/3)*stone.size*.8)));
      dummy.position.set(stone.x,Math.max(foot,here-stone.size*.85)+stone.size*stone.flat*(.36-.75*Math.min(1,(here-foot)/stone.size)),stone.z);dummy.rotation.set(Math.sin(stone.turn*3)*.16,stone.turn,Math.cos(stone.turn*5)*.16);
      dummy.scale.set(stone.size*(1.05-.12*Math.sin(stone.turn)),stone.size*stone.flat,stone.size*(.98+.12*Math.cos(stone.turn*2)));dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);
    });
    mesh.castShadow=true;mesh.receiveShadow=true;mesh.name=`Stream stones ${k}`;mesh.computeBoundingSphere();group.add(mesh);
  });
  return group;
}
