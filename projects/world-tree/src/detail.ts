// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Visibility belongs to a view, not to an object. The stream and the eye share
// meshes and buffers but see different boxes and very different projected sizes.
import {Box3,BufferAttribute,Frustum,Matrix4,Mesh,Sphere,Vector3,
  type Camera,type Scene,type Object3D} from 'three';

interface Tile {
  mesh:Mesh;
  bounds:Box3;
  limit:number;
  choose?:(pixels:number,mirror:boolean)=>void;
}
type Select=(frustum:Frustum,camera:Camera,scale:number,mirror:boolean)=>void;
const batches=new WeakMap<Object3D,Select[]>();
const tiles=new WeakMap<Object3D,Tile[]>();
export function onView(parent:Object3D,run:Select){
  let list=batches.get(parent);
  if(!list){list=[];batches.set(parent,list)}
  list.push(run);
}
export function region(mesh:Mesh,bounds:Box3,limit=0,choose?:Tile['choose']){
  const parent=mesh.parent!;
  let list=tiles.get(parent);
  if(!list){list=[];tiles.set(parent,list)}
  list.push({mesh,bounds,limit,choose});
  mesh.geometry.boundingBox=bounds;
  mesh.geometry.boundingSphere=bounds.getBoundingSphere(new Sphere());
  mesh.frustumCulled=false;
}
export function visibility(scene:Scene,eye:Camera){
  const list=tiles.get(scene)??[],runs=batches.get(scene)??[],clip=new Matrix4(),frustum=new Frustum();
  // Cache immutable transforms once. The vertex shaders still receive wind,
  // moonlight and the clock, even when a mesh itself is fixed in the snow.
  for(const {mesh} of list){mesh.updateMatrix();mesh.matrixAutoUpdate=false}
  scene.onBeforeRender=(renderer,_scene,camera)=>{
    const mirror=camera!==eye;
    const height=renderer.getRenderTarget()?.height??renderer.domElement.height;
    const scale=height*.5*camera.projectionMatrix.elements[5];
    frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    for(const select of runs)select(frustum,camera,scale,mirror);
    for(const {mesh,bounds,limit,choose} of list){
      if(!mesh.layers.test(camera.layers)||!frustum.intersectsBox(bounds)){mesh.visible=false;continue}
      const distance=Math.max(1,bounds.distanceToPoint(camera.position));
      const pixels=scale/distance;
      mesh.visible=pixels>=limit;
      if(mesh.visible&&choose)choose(pixels,mirror);
    }
  };
}

// A complete stem, a cluster of berries, or an entire stone stays together
// when its triangle budget changes. Vertex positions, normals and UVs are shared.
export interface Piece { start:number; first:number; cols:number; rows:number }
interface Cell {bounds:Box3;full:number[];far:number[]}
const make=():Cell=>({bounds:new Box3(),full:[],far:[]});
export function cellKey(x:number,y:number,z:number,w:number){
  return Math.floor(x/w+.5)+256*Math.floor(y/w+.5)+65536*Math.floor(z/w+.5);
}
// Sort once and keep both resolutions in one immutable element buffer.
// A view submits just the visible runs. Adjacent cells at equal detail
// cost one draw in total and no vertex/index upload as the walker turns.
function parts(source:Mesh,cells:Iterable<Cell>,minPixels:number,coarse:number,reflect:boolean,sort=true){
  const {geometry:g,parent}=source;
  const ordered=Array.from(cells);
  if(sort)ordered.sort((a,b)=>{
    const u=a.bounds,v=b.bounds;
    const group=(x:number,y:number)=>Math.round((x+y)/48);
    return group(u.min.y,u.max.y)-group(v.min.y,v.max.y)||
      group(u.min.z,u.max.z)-group(v.min.z,v.max.z)||u.min.x-v.min.x;
  });
  const count=ordered.reduce((n,c)=>n+c.full.length,0);
  const total=ordered.reduce((n,c)=>n+c.far.length,count);
  const array=g.attributes.position.count>=65535?new Uint32Array(total):new Uint16Array(total);
  let hi=0,lo=count;
  const table=ordered.map(({bounds,full,far})=>{
    const part={bounds,hi,lo,count:full.length,low:far.length,level:0};
    array.set(full,hi);hi+=full.length;
    array.set(far,lo);lo+=far.length;
    return part;
  });
  g.setIndex(new BufferAttribute(array,1));
  g.clearGroups();g.addGroup(0,count,0); // also used for the one-time shadow plate
  if(!Array.isArray(source.material))source.material=[source.material];
  if(!reflect)source.layers.set(1);
  source.updateMatrix();source.matrixAutoUpdate=false;source.frustumCulled=false;
  const pool=table.map(()=>({start:0,count:0,materialIndex:0}));
  onView(parent!,(frustum,camera,scale,mirror)=>{
    if(!camera.layers.test(source.layers)){source.visible=false;return}
    const eye=camera.position;
    for(const cell of table){
      cell.level=0;
      if(!frustum.intersectsBox(cell.bounds))continue;
      const pixels=scale/Math.max(1,cell.bounds.distanceToPoint(eye));
      if(pixels<minPixels)continue;
      cell.level=cell.low&&(mirror||pixels<coarse)?2:1;
    }
    let n=0;
    for(let level=1;level<=(lo===count?1:2);level++){
      for(const cell of table){
        if(cell.level!==level)continue;
        const start=level===1?cell.hi:cell.lo;
        const length=level===1?cell.count:cell.low;
        if(n&&pool[n-1].start+pool[n-1].count===start)pool[n-1].count+=length;
        else{
          const range=pool[n];
          range.start=start;range.count=length;g.groups[n++]=range;
        }
      }
    }
    g.groups.length=n;
    source.visible=n>0;
  });
}

// Radial terrain can be cut into sectors without touching normals or the
// ridge line. Pack the three overlapping cirques in the same angular order.
export function cirques(mesh:Mesh,columns:number,arcs:number){
  const g=mesh.geometry,indices=g.index!.array,point=new Vector3();
  const cells=Array.from({length:arcs},make);
  for(let i=0;i<indices.length;i+=6){
    const cell=cells[Math.floor(indices[i]%(columns+1)*arcs/columns)];
    for(let j=0;j<6;j++){
      const index=indices[i+j];
      cell.full.push(index);
      cell.bounds.expandByPoint(point.fromBufferAttribute(g.attributes.position,index));
    }
  }
  parts(mesh,cells,0,0,true,false);
}
export function pieces(mesh:Mesh,shapes:Piece[],width:number,minPixels:number,coarse:number,mirror=true){
  const geo=mesh.geometry,p=geo.attributes.position,indices=geo.index!.array;
  const cells=new Map<number,Cell>(),v=new Vector3();
  let end=0;
  // Hand modelled leaves and the gills of a fungus are not sweeps.
  // Keep their authored topology at both resolutions.
  const handDrawn=(stop:number)=>{
    for(;end<stop;end+=3){
      const i=indices[end],j=indices[end+1],k=indices[end+2];
      const key=cellKey(p.getX(i),p.getY(i),p.getZ(i),width);
      let cell=cells.get(key);
      if(!cell){cell=make();cells.set(key,cell)}
      cell.full.push(i,j,k);cell.far.push(i,j,k);
      cell.bounds.expandByPoint(v.fromBufferAttribute(p,i));
      cell.bounds.expandByPoint(v.fromBufferAttribute(p,j));
      cell.bounds.expandByPoint(v.fromBufferAttribute(p,k));
    }
  };
  for(const {start,first,cols,rows} of shapes){
    handDrawn(start);
    const row=cols+1;
    const mid=first+Math.floor(rows/2)*row;
    const key=cellKey(p.getX(mid),p.getY(mid),p.getZ(mid),width);
    let cell=cells.get(key);
    if(!cell){cell=make();cells.set(key,cell)}
    const {bounds,full,far}=cell;
    for(let i=first;i<first+(rows+1)*row;i++)bounds.expandByPoint(v.fromBufferAttribute(p,i));
    end=start+cols*rows*6;
    for(let i=start;i<end;i++)full.push(indices[i]);
    // Retain end rings and the UV seam. Even the lowest tessellation still
    // has a closed silhouette, including when a limb crosses two tiles.
    const nx=Math.min(cols,Math.max(3,Math.ceil(cols*.51)));
    const ny=rows<3?1:Math.ceil(rows*.52);
    for(let y=0;y<ny;y++){
      const a=first+row*Math.round(y*rows/ny),b=first+row*Math.round((y+1)*rows/ny);
      for(let x=0;x<nx;x++){
        const i=Math.round(x*cols/nx),j=Math.round((x+1)*cols/nx);
        far.push(a+i,a+j,b+j,b+j,b+i,a+i);
      }
    }
  }
  handDrawn(indices.length);
  parts(mesh,cells.values(),minPixels,coarse,mirror);
}

// Coarse cells on the snowfield keep *all* fine edge vertices. Adjacent
// patches can therefore choose different resolutions without opening cracks.
export function terrain(mesh:Mesh,cols:number,rows:number){
  const pos=mesh.geometry.attributes.position,v=new Vector3(),out:Cell[]=[];
  const width=56;
  for(let a=0;a<rows-1;a+=width)for(let b=0;b<cols-1;b+=width){
    const cell=make(),{full,far,bounds}=cell;
    const top=Math.min(rows-1,a+width),right=Math.min(cols-1,b+width);
    for(let z=a;z<=top;z++)for(let x=b;x<=right;x++){
      const i=z*cols+x;
      bounds.expandByPoint(v.fromBufferAttribute(pos,i));
      if(x<right&&z<top)full.push(i,i+cols,i+cols+1,i,i+cols+1,i+1);
    }
    for(let z=a;z<top;z+=4)for(let x=b;x<right;x+=4){
      const i=z*cols+x,w=Math.min(4,right-x),h=Math.min(4,top-z);
      const c=i+cols*h,edge=x===b||z===a||x+w===right||z+h===top;
      if(!edge){far.push(i,c,c+w,i,c+w,i+w);continue}
      if(w===1||h===1){
        for(let p=0;p<w;p++)for(let q=0;q<h;q++){
          const j=i+p+q*cols;far.push(j,j+cols,j+cols+1,j,j+cols+1,j+1);
        }
        continue;
      }
      const m=i+Math.floor(w/2)+cols*Math.floor(h/2);
      for(const [start,step,count,fine] of [[i,cols,h,x===b],[c,1,w,z+h===top],
        [c+w,-cols,h,x+w===right],[i+w,-1,w,z===a]] as const){
        const d=fine?1:count;
        for(let n=0;n<count;n+=d)far.push(m,start+n*step,start+(n+d)*step);
      }
    }
    out.push(cell);
  }
  parts(mesh,out,0,12,false);
}
