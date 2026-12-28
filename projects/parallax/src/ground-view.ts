// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import {warm} from '../runtime/quality';
import {terrainGrid,gridOrigins,cells,pitch,placeGrid} from './terrain-grid.ts';
import {billows} from './clouds.ts';
import {blockStep,landscape} from './landscape.ts';
import {scatter} from './scatter.ts';
import {seeded,type Traffic} from './objects.ts';
import {rad} from './solar.ts';
import {closestSurface,mixIn,type Grid,type Surface} from './terrain.ts';
import {groundVertex,groundFragment,domeVertex,domeFragment,skyPass} from './ground-shaders.ts';

type Sheet={cols:number,rows:number,x:number,y:number,start:number,lengths:number[]};
function sheets(source:ArrayBuffer){
  const n=new DataView(source).getUint32(0,true);
  const meta=JSON.parse(new TextDecoder().decode(new Uint8Array(source,4,n))) as Record<string,Sheet>;
  // Keep just the currently visited Landsat mosaic decoded. Each WELD tile
  // retains its native sample grid and orientation inside the GPU atlas.
  async function load(s:Sheet,sizePx=512){
    const canvas=document.createElement('canvas');
    canvas.width=s.cols*sizePx;canvas.height=s.rows*sizePx;
    const ctx=canvas.getContext('2d',{alpha:false})!;
    let offset=4+n+s.start;
    await Promise.all(s.lengths.map(async(size,i)=>{
      const tile=new Blob([new Uint8Array(source,offset,size)],{type:'image/jpeg'});
      offset+=size;
      const img=await createImageBitmap(tile);
      ctx.drawImage(img,i%s.cols*sizePx,Math.floor(i/s.cols)*sizePx,sizePx,sizePx);
      img.close();
    }));
    const map=new T.CanvasTexture(canvas);
    map.flipY=false;map.anisotropy=4;
    return map;
  }
  return {meta,load};
}

export function heightTexture(g?:Grid){
  const t=new T.DataTexture(g?.data??new Int16Array(1),g?.width??1,g?.height??1,T.RedIntegerFormat,T.ShortType);
  t.internalFormat='R16I';t.needsUpdate=true;return t;
}
// Chamfer distances from the SRTM water mask, in eighths of a
// sample. The shader only uses these as an approximate surf band.
export function coastDistances(g:Grid){
  const {width:w,height:h,data}=g;
  const field=Uint8Array.from(data,z=>z>0?0:255);
  for(let y=1;y<h;y++)for(let k=y*w+1;k<(y+1)*w-1;k++){
    field[k]=Math.min(field[k],field[k-1]+8,field[k-w]+8,field[k-w-1]+11,field[k-w+1]+11);
  }
  for(let y=h-2;y>=0;y--)for(let k=(y+1)*w-2;k>y*w;k--){
    field[k]=Math.min(field[k],field[k+1]+8,field[k+w]+8,field[k+w-1]+11,field[k+w+1]+11);
  }
  const mask=new T.DataTexture(field,w,h,T.RedFormat);
  mask.magFilter=mask.minFilter=T.LinearFilter;mask.needsUpdate=true;
  return mask;
}
function grain(){
  const n=512,rand=seeded(9188),bytes=new Uint8Array(n*n*4);
  for(let i=0;i<bytes.length;i++)bytes[i]=rand()*256;
  const tex=new T.DataTexture(bytes,n,n);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;
  tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;
  tex.generateMipmaps=true;tex.needsUpdate=true;
  return tex;
}
export function groundView(scene:T.Scene,traffic:Traffic,compact:boolean,landsat:ArrayBuffer,weather:ArrayBuffer,regions:ArrayBuffer|null){
  const photos=sheets(landsat),atlas=regions?sheets(regions):undefined,blank=heightTexture();
  const placeholder=new T.DataTexture(new Uint8Array([0,0,0,255]),1,1);placeholder.needsUpdate=true;
  const vec=()=>({value:new T.Vector3()});
  const buffer=new T.WebGLRenderTarget(1,1,{depthBuffer:false,stencilBuffer:false});
  const u={
    volume:{value:buffer.texture},reciprocalViewport:{value:new T.Vector2()},
    kind:{value:0},chart:{value:blank},inset:{value:blank},stone:{value:grain()},
    coast:{value:placeholder as T.Texture},plate:{value:placeholder as T.Texture},plateBounds:{value:new T.Vector4()},plateGain:{value:0},
    photo:{value:placeholder as T.Texture},albedo:{value:placeholder as T.Texture},
    billow:{value:billows(weather)},airDrift:{value:0},cloudSteps:{value:compact?20:42},
    clouds:{value:placeholder as T.Texture},lights:{value:placeholder as T.Texture},
    localBounds:{value:new T.Vector4()},photoBounds:{value:new T.Vector4()},
    light:vec(),up:vec(),east:vec(),north:vec(),
    blocks:{value:new T.Vector4()},home:{value:new T.Vector2()},phase:{value:new T.Vector2()},materialOrigin:{value:new T.Vector2()},gridSize:{value:new T.Vector2(pitch(compact),cells(compact))},
    axes:{value:new T.Vector2()},alt:{value:0},agl:{value:0},shifts:{value:gridOrigins()},photoBase:{value:new T.Vector2()},
    wind:{value:0},drift:{value:0},cover:{value:0},mixPhoto:{value:0},region:{value:0},reach:{value:0},
    numSamples:{value:compact?4:7},fine:{value:1},
  };
  const layer=new T.Scene(),flatCamera=new T.OrthographicCamera();
  const rays={value:new T.Matrix3()};
  const plane=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    depthTest:false,depthWrite:false,uniforms:{...u,rays},
    vertexShader:`
      varying vec3 direction;
      uniform mat3 rays;
      void main(){
        direction=rays*vec3(position.xy,-1.);
        gl_Position=vec4(position.xy,0.,1.);
      }`,fragmentShader:skyPass
  }));
  plane.frustumCulled=false;layer.add(plane);
  const size=new T.Vector2(),matrix=new T.Matrix4(),turn=new T.Quaternion(),stretch=new T.Vector3();
  function renderClouds(renderer:T.WebGLRenderer,camera:T.PerspectiveCamera){
    if(!surface.visible||u.kind.value!==399)return;
    renderer.getDrawingBufferSize(size);
    u.reciprocalViewport.value.set(1/size.x,1/size.y);
    const factor=Math.min(1,Math.sqrt((compact?340000:675000)/(size.x*size.y)));
    buffer.setSize(Math.ceil(size.x*factor),Math.ceil(size.y*factor));
    const half=Math.tan(.5*rad*camera.fov);
    turn.copy(surface.quaternion).invert().multiply(camera.quaternion);
    matrix.makeRotationFromQuaternion(turn);
    matrix.scale(stretch.set(half*camera.aspect,half,1));
    rays.value.setFromMatrix4(matrix);
    const previous=renderer.getRenderTarget();
    try{
      renderer.setRenderTarget(buffer);
      renderer.render(layer,flatCamera);
    }finally{renderer.setRenderTarget(previous)}
  }
  const scenery=landscape(scene,traffic.terrain,compact,u.light);
  const rocks=scatter(scene,traffic.terrain,compact,u.light,u.kind,u.region);
  const surface=new T.Mesh(terrainGrid(compact),new T.ShaderMaterial({uniforms:u,vertexShader:groundVertex,
    fragmentShader:groundFragment,transparent:true,depthWrite:true}));
  const dome=new T.Mesh(new T.SphereGeometry(165,40,24),new T.ShaderMaterial({uniforms:u,
    vertexShader:domeVertex,fragmentShader:domeFragment,transparent:true,depthWrite:false,side:T.BackSide}));
  surface.frustumCulled=dome.frustumCulled=false;
  surface.renderOrder=2;dome.renderOrder=3;surface.visible=dome.visible=false;
  scene.add(surface,dome);
  let grid:Grid|undefined,patch:Grid|undefined,version=0;
  function setMap(slot:typeof u.inset,g?:Grid){
    if(slot.value!==blank)slot.value.dispose();
    slot.value=g?heightTexture(g):blank;
  }
  function change(s?:Surface,preparing=false){
    const g=s&&traffic.terrain.grids.get(s.b.key);
    if(grid!==g){grid=g;setMap(u.chart,g)}
    const detail=s&&!preparing?traffic.terrain.detail(s.b,s.lon,s.lat,Math.min(8,35/s.b.r/rad)):undefined;
    if(patch===detail)return;
    patch=detail;setMap(u.inset,detail);
    if(u.coast.value!==placeholder)u.coast.value.dispose();
    u.coast.value=detail&&(detail.key==='jeju'||detail.key==='seorak')?coastDistances(detail):placeholder;
    const token=++version;
    if(u.photo.value!==placeholder)u.photo.value.dispose();
    u.photo.value=placeholder;u.mixPhoto.value=0;u.region.value=0;
    u.localBounds.value.set(0,0,0,0);
    if(!detail)return;
    const [x,y,w,h]=detail.bounds;
    u.localBounds.value.set(x,y,1/w,1/h);
    u.region.value=['','everest','seorak','jeju','canyon','copernicus','coprates','olympus','jezero'].indexOf(detail.key);
    if(detail.key==='jezero'){
      const field=traffic.terrain.grids.get('jezero-light')!;
      const t=new T.DataTexture(Uint8Array.from(field.data),field.width,field.height,T.RedFormat);
      t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;
      t.anisotropy=4;t.needsUpdate=true;
      u.photoBase.value.set(x,y);u.photoBounds.value.copy(u.localBounds.value);
      u.photo.value=t;u.mixPhoto.value=1;
      return;
    }
    const sheet=photos.meta[detail.key];if(!sheet)return;
    u.photoBase.value.set(sheet.x,sheet.y);
    u.photoBounds.value.set(sheet.x,sheet.y,2560/360/sheet.cols,2560/360/sheet.rows);
    photos.load(sheet).then(map=>{
      if(version!==token){map.dispose();return}
      u.photo.value=map;u.mixPhoto.value=1;
    }).catch(error=>{
      console.warn('Landsat tile unavailable, using global colour map',error);
      if(version===token)window.dispatchEvent(new Event('terrain-map-fallback'));
    });
  }
  // One regional plate bridges the 8k globe and a close-up Landsat patch.
  // Decode ahead of the coast, keep it for both Korean approaches, and
  // discard a late result when the pilot has already left the region.
  const plates=Object.values(atlas?.meta??{});
  let active:Sheet|undefined,plateVersion=0,readyAt=0;
  function region(s:Surface|undefined,ms:number){
    const span=2.25;
    const selected=s?.b.id===399&&s.clearance<1600?plates.find(p=>
      s.lon>p.x-8&&s.lon<p.x+p.cols*span+8&&s.lat<p.y+8&&s.lat>p.y-p.rows*span-8):undefined;
    if(active!==selected){
      const ticket=++plateVersion;
      active=selected;
      if(u.plate.value!==placeholder)u.plate.value.dispose();
      u.plate.value=placeholder;u.plateGain.value=0;
      if(selected&&atlas){
        atlas.load(selected,compact?256:512).then(map=>{
          if(ticket!==plateVersion){map.dispose();return}
          u.plate.value=map;readyAt=traffic.last;
        }).catch(error=>{
          console.warn('Regional map unavailable, using global colour map',error);
          if(ticket===plateVersion)window.dispatchEvent(new Event('terrain-map-fallback'));
        });
      }
    }
    if(!s||!active||u.plate.value===placeholder)return;
    u.plateBounds.value.set(active.x-s.lon,active.y-s.lat,1/(active.cols*span),1/(active.rows*span));
    if(u.plateGain.value<1)u.plateGain.value=mixIn(Math.abs(ms-readyAt)/540);
  }
  function update(eye:T.Vector3,ms:number,preparing=false){
    const s=closestSurface(traffic.terrain,traffic.planets,eye,ms);
    if(!preparing)region(s,ms);
    const transition=s?Math.min(260,s.c.r*.075):0;
    if(!s||!preparing&&s.clearance>transition){
      if(surface.visible){rocks();scenery()}
      // Keep the resident height texture when orbiting the same body.
      if(patch||grid&&(!s||traffic.terrain.grids.get(s.b.key)!==grid))change(s,true);
      surface.visible=dome.visible=false;
      return;
    }
    surface.visible=true;dome.visible=s.b.id===399||s.clearance<Math.min(160,transition);
    change(s,preparing);rocks(s);scenery(s);
    surface.quaternion.copy(s.q);dome.quaternion.copy(s.q);
    const b=s.b;
    u.kind.value=b.id;u.wind.value=(ms%32768000)/1000;
    u.airDrift.value=(-(ms-Date.UTC(2026,0,1))/86400000*.014*40064)%128;
    u.cover.value=1-mixIn((s.clearance/transition-.56)/.44);
    u.up.value.copy(s.normal);
    u.east.value.set(-Math.sin(s.lon*rad),0,-Math.cos(s.lon*rad));
    u.north.value.crossVectors(s.normal,u.east.value);
    u.home.value.set(s.lon,s.lat);
    u.blocks.value.set((s.lon-126.563)/blockStep,(s.lat-33.246)/blockStep,
      (126.563/blockStep)%5,(33.246/blockStep)%6);
    u.alt.value=s.height;u.agl.value=s.clearance;
    u.axes.value.set(b.r,1-(b.polar/b.r)**2);
    u.fine.value=Math.min(1,1-mixIn((s.clearance-12)/48));
    placeGrid(u.shifts.value,u.gridSize.value.x,s.lon,s.lat);
    if(patch){
      // The DEM, ortho and surface shaders all receive camera-relative degrees.
      const [x,y]=patch.bounds,base=u.photoBase.value;
      u.localBounds.value.x=x-s.lon;u.localBounds.value.y=y-s.lat;
      u.photoBounds.value.x=base.x-s.lon;u.photoBounds.value.y=base.y-s.lat;
    }
    // Keep material noise fixed to the planet, including across longitude 180°.
    const kmPerDegree=Math.round(b.r*Math.PI*2/128)*128/360;
    const x=s.lon*kmPerDegree,y=s.lat*kmPerDegree;
    u.reach.value=kmPerDegree;
    u.phase.value.set(x-Math.round(x/1024)*1024,y-Math.round(y/1024)*1024);
    u.materialOrigin.value.set(x-Math.round(x/128)*128,y-Math.round(y/128)*128);
    return {b};
  }
  async function prepare(renderer:T.WebGLRenderer,camera:T.PerspectiveCamera){
    // At the departure orbit cover is zero. Upload the terrain buffers and
    // draw each shader to its own target before the first interactive dive.
    update(traffic.origin,traffic.last,true);
    try{
      await warm(renderer,layer,flatCamera,buffer);
      await warm(renderer,scene,camera);
    }finally{surface.visible=dome.visible=false}
  }
  return {u,update,renderClouds,prepare};
}
