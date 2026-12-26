// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three'
import light from './light.glsl?raw'
import skyFragment from './sky.glsl?raw'
import terrain from './terrain.glsl?raw'
import interior from './interior.glsl?raw'
import optics from './optics.glsl?raw'
import flood from './flood.glsl?raw'
import surface from './masonry.glsl?raw'
import {family,glazed,schedule,type Surfaces} from './finishes'
import {Captures} from './captures'
import {Distances} from './distance'
import {Terrain,nx,nz} from './terrain'
import {Halation} from './halation'
import {Heavens,type skyAssets} from './heavens'
import type {Landmark} from './atlas'

const vertex = `
  varying vec3 pos,norm,localPos;
  #ifdef KHUFU
  attribute vec4 color;
  varying vec3 rockColor;
  #endif
  #ifdef SAND_PLANE
  uniform float ortho,viewHeight,street;
  #endif
  varying vec2 originalUV;
  void main(){
    originalUV=uv;localPos=position;
    #ifdef KHUFU
    rockColor=color.rgb;
    #endif
    pos=(modelMatrix*vec4(position,1.)).xyz;
    // Direct inverse scale + rotation. Avoid camera-dependent rounding on
    // equal normal components selecting a different projection of a facade.
    mat3 world=mat3(modelMatrix);
    vec3 scale2=vec3(dot(world[0],world[0]),dot(world[1],world[1]),dot(world[2],world[2]));
    norm=normalize(world*(normal/scale2));
    vec3 projected=pos;
    #ifdef SAND_PLANE
    // Pitch the sand backdrop alone. The buildings remain true front elevations.
    if(ortho>.5){
      projected.y=(pos.y-.26*pos.z)/(1.+max(-pos.z,0.)*2.38/viewHeight);
    }else if(street<.5&&pos.z*cameraPosition.z>0.){
      // The ground under the comparison line stays at y = 0 even at a grazing angle.
      float slope=clamp((cameraPosition.y-1.)/(.143*abs(cameraPosition.z)+.001),0.,1.);
      projected.y*=slope;
      norm=normalize(vec3(norm.x*slope,norm.y,norm.z*slope));
    }
    gl_Position=projectionMatrix*viewMatrix*vec4(projected,1.);
    #else
    // modelViewMatrix was combined in double precision. Project only after
    // subtracting the camera so distant site offsets do not erode depth.
    gl_Position=projectionMatrix*(modelViewMatrix*vec4(position,1.));
    #endif
  }`
const rgb=(n:number)=>new T.Vector3((n>>16)/255,((n>>8)&255)/255,(n&255)/255)
export const palette:Record<string,[number,number?]>={
  spandrel:[0x50585d,22], paving:[0xb9ad98,14], kerb:[0xe5d5ba,15], bedrock:[0x534e48,15],lobby:[0x26465b,16],
  sconce:[0xffdea3,17], leaf:[0x415235,18], leafSun:[0x768349,18], soil:[0x534637,19],bark:[0x75563c,19],
  pool:[0x538886,20],crystal:[0x81abc4,21],
  blown:[0xeaba7d,24],recess:[0x221916,23],khufu:[0xfffffa,23],core:[0x87705a,23],outcrop:[0xdabc93,23],
  enamel:[0xfff3d2,13],deep:[0x163c67,1],patina:[0x36576a,1],slate:[0x3a6272,1],pale:[0xc4d7de],dial:[0xfff6dd,9],gilt:[0xffca56,10],clockHand:[0x21180e,11],hotel:[0x509893,1],umber:[0x9e5f41,7],
  travertine:[0xdec095,7],emerald:[0x226359,2],tyre:[0x24272b], denim:[0x35445a],ashlar:[0xceaf94,12],stone:[0xd4c8b7], ivory:[0xf0e8d7], porcelain:[0xecf2f6], silver:[0xe6e9e9], steel:[0x52616d],trim:[0xb8c2c8],
  orange:[0xef4a18], red:[0xd43c23],pewter:[0x859194], gold:[0xffbe39], basalt:[0x79605a], marble:[0xe8e2d3],
  iron:[0x89573c],ironDark:[0x583827], blue:[0x29638d,1], sapphire:[0x225a91,1], jade:[0x357a77,1], teal:[0x30757c,1],
  darkglass:[0x18384c,2], pearl:[0x6e94b6,1], azure:[0x487f9e,1], glass:[0x4a788e,1],crown:[0x829db4,1],
  antenna:[0,4], sandstone:[0xd8b387,5], limestone:[0xd2ba9d,7],bronze:[0x8a7253,7],granite:[0xb19477,7],
  copper:[0x54b3a8,8], base:[0x7394a7,6], photo:[0xffffff,3]
}
export const floors:Record<string,number>={
  makkah:4.36,lotte:4.06,shanghai:4.5,taipei:4.18,burj:3.85,empire:3.5,petronas:4.13,santiago:4.5,merdeka:4.35,one:4.03
}
const types:Record<string,number>={lotte:1,shanghai:2,skytree:3,merdeka:4,empire:5,eiffel:6,tokyo:10,petronas:7,ben:8,one:9}
const climates=[
  [0x367dbb,0xf1eddb,0xfff5d8,-.72,.68,-.28,0,0],
  [0x23597d,0xffc385,0xffe6b6,-.32,.123,-.942,.88,0],
  [0x061335,0x615875,0xadcfff,.219,.239,-.946,0,1]
]
const mix=(x:number,a:number,b:number)=>{const t=T.MathUtils.clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)}
const sin=Math.sin, cos=Math.cos
export function relief(x:number,z:number){
  // Barchan-like slip faces follow the prevailing wind. The central strip stays level.
  const r=Math.abs(z),f=mix(r,92,340), g=mix(r,320,1850)
  const rx=x+sin(z*.0041)*102, rz=z+sin(x*.0042)*86+sin(x*.0024+z*.0011)*133
  const phase=rz*.0094+sin(rx*.006+rz*.003)*.86+.32*cos(rz*.005-rx*.012)+.24*sin(x*.0024-z*.012)
  const ridge=1.-Math.pow(Math.abs(Math.sin(phase+Math.sin(phase*2.+.9)*.18)),.87)
  const lip=1.-Math.pow(Math.abs(sin(.0062*z+.7*cos(x*.007)+.66*sin(x*.0021+z*.003))),.87)
  const distant=1.-Math.abs(cos(.0025*z+1.53*sin(x*.002)+.38*sin(x*.0054+z*.003)))
  const fold=1.-Math.abs(sin(z*.03+x*.005+sin(x*.014)+sin(phase*.5)))
  const far=1.-mix(r,1320,4550)
  const hummock=sin(rx*.0031+rz*.00063)*32+cos(z*.00167+x*.00155)*37+30
  return -.05+f*(ridge*(9+17*g)+lip*(8+45*g)+1.58*fold+sin(.005*z)*4+4*cos(rx*.003+rz*.004))*(.14+.86*far)+
    mix(r,1100,4900)*(86*distant+26*sin(x*.0023+rz*.002)+22*cos(x*.003+rz*.0025)+hummock+63)+
    mix(r,5500,9300)*(128*distant+109+70*cos(x*.0013+.3))
}
function desertMesh(){
  const g=new T.PlaneGeometry(2,2,nx,nz)
  g.rotateX(-Math.PI*.5)
  const pos=g.attributes.position
  for(let i=0;i<pos.count;i++){
    const u=pos.getX(i),w=pos.getZ(i)
    const x=u*(2440+10300*u**4),z=w*(1550+11550*w**4)
    pos.setXYZ(i,x,relief(x,z),z)
  }
  g.computeVertexNormals()
  return g
}
function randomMap(){
  let state=94711
  const data=new Uint8Array(65536)
  for(let i=0;i<data.length;i++){state=Math.imul(1664525,state)+1013904223|0;data[i]=state>>>24}
  const t=new T.DataTexture(data,256,256,T.RedFormat)
  t.wrapS=t.wrapT=T.RepeatWrapping;t.minFilter=t.magFilter=T.LinearFilter;t.needsUpdate=true
  return t
}

type Camera=T.PerspectiveCamera|T.OrthographicCamera
function newShadow(res:number){
  const depth=new T.DepthTexture(res,res,T.UnsignedIntType)
  depth.minFilter=depth.magFilter=T.LinearFilter
  depth.compareFunction=T.LessEqualCompare
  return new T.WebGLRenderTarget(res,res,{depthTexture:depth,format:T.RedFormat})
}
interface LightingPass{
  depth:T.WebGLRenderTarget
  near:T.WebGLRenderTarget
  facades:T.WebGLRenderTarget
  transform:T.Matrix4
  detail:T.Matrix4
  parameters:T.Vector3
  size:number
  centre:T.Vector3
}
export class Desert {
  readonly distances=new Distances()
  scene=new T.Scene()
  private depth=new T.MeshDepthMaterial({side:T.DoubleSide})
  private eye=new T.OrthographicCamera(-1,1,1,-1,1,9000)
  private rt:T.WebGLRenderTarget
  private nearRT:T.WebGLRenderTarget
  private at=new T.Vector3()
  private detailSize=0
  private index=-1
  private phases=new Map<number,LightingPass>()
  private captures:Captures
  private halation=new Halation()
  readonly heavens:Heavens
  private sky:T.Mesh
  private ground:T.Mesh<T.PlaneGeometry,T.ShaderMaterial[]>
  private terrain:Terrain
  private spots:Record<string,T.Texture>
  private noise=randomMap()
  private fields={
    sun:{value:new T.Vector3()},horizon:{value:new T.Vector3()},zenith:{value:new T.Vector3()},sunColor:{value:new T.Vector3()},
    night:{value:0},street:{value:0},amber:{value:0},ortho:{value:0},clockTime:{value:0},
    toWorld:{value:new T.Matrix3()},pixels:{value:new T.Vector2()},aspect:{value:1},shiftX:{value:0},angle:{value:1},viewHeight:{value:1},baseline:{value:.21},
    grain:{value:this.noise},shade:{value:null as T.Texture|null},shadowMatrix:{value:new T.Matrix4()},shadowStep:{value:0},
    shadowScale:{value:1},shadowRange:{value:0},
    detailWindow:{value:new T.Vector4()},
    detailShade:{value:null as T.Texture|null},detailMatrix:{value:new T.Matrix4()},detailParams:{value:new T.Vector3()},
  }
  private dirty=true
  private span=1
  private high=1
  private center=0
  constructor(private renderer:T.WebGLRenderer,private sand:T.Texture,private tiles:Surfaces,astral:Awaited<ReturnType<typeof skyAssets>>){
    const touch=matchMedia('(pointer:coarse)').matches
    const res=Math.min(renderer.capabilities.maxTextureSize,touch?2048:3584)
    this.captures=new Captures(renderer,touch)
    const target=newShadow(res)
    this.nearRT=newShadow(Math.min(renderer.capabilities.maxTextureSize,touch?1280:2304))
    this.fields.detailShade.value=target.depthTexture
    for(const t of Object.values(tiles))t.anisotropy=Math.min(touch?4:8,renderer.capabilities.getMaxAnisotropy())
    this.rt=target
    this.fields.shade.value=target.depthTexture
    this.fields.shadowStep.value=1/res
    this.spots=astral.spots
    this.heavens=new Heavens(astral,this.fields,light+skyFragment)
    this.sky=this.heavens.sky
    this.climate(1)
    sand.wrapS=sand.wrapT=T.RepeatWrapping;sand.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy())
    this.ground=new T.Mesh(desertMesh(),[new T.ShaderMaterial({defines:{SAND_PLANE:1},uniforms:{...this.fields,...this.captures.uniforms,sand:{value:sand},duneNormal:{value:tiles['dunes-normal.jpg']}},vertexShader:vertex,fragmentShader:light+terrain})])
    this.terrain=new Terrain(this.ground.geometry)
    this.ground.renderOrder=10
    this.scene.add(this.sky,this.ground)
  }
  // Sample the same two rendered triangles as PlaneGeometry. Evaluating the
  // continuous dunes directly would put the camera above or below sharp ridges.
  surfaceAt(x:number,z:number){
    const g=this.ground.geometry.attributes.position
    const stride=nx+1
    let left=0,right=nx
    while(right-left>1){
      const i=(left+right)>>>1
      if(g.getX(i)>x)right=i;else left=i
    }
    let top=0,bottom=nz
    while(bottom-top>1){
      const j=(top+bottom)>>>1
      if(g.getZ(j*stride)>z)bottom=j;else top=j
    }
    const a=top*stride+left,b=a+stride,c=b+1,d=a+1
    const u=(x-g.getX(a))/(g.getX(d)-g.getX(a)),v=(z-g.getZ(a))/(g.getZ(b)-g.getZ(a))
    return u+v<=1?g.getY(a)*(1-u-v)+g.getY(d)*u+g.getY(b)*v:
      g.getY(c)*(u+v-1)+g.getY(d)*(1-v)+g.getY(b)*(1-u)
  }
  material(key:string,meta:Landmark,origin:{value:number},map:T.Texture|null=null){
    const [color,finish=0]=palette[key]??palette.stone
    const spec=schedule(key,finish)
    const rows=this.spots[meta.id+'-lights']
    const projected=!!rows&&!glazed(finish)&&!['sconce','soil','leaf','leafSun','bark','paving','kerb','bedrock','denim','tyre'].includes(key)
    const tile=(pass:string)=>{
      const extra=glazed(finish)?pass==='color'?'glass-dust.jpg':pass==='normal'?'glass-streak.jpg':'':''
      return {value:spec.map?this.tiles[spec.map+'-'+pass+'.jpg']:this.tiles[extra]??null}
    }
    if(map){map.colorSpace=T.NoColorSpace;map.needsUpdate=true}
    return new T.ShaderMaterial({
      name:key,side:T.DoubleSide,defines:key==='khufu'?{KHUFU:1}:projected?{PROJECTORS:1}:{},
      vertexShader:vertex,fragmentShader:light+optics+interior+flood+surface,
      uniforms:{...this.fields,...this.captures.uniforms,origin,
        lampRows:{value:rows??null},obstructions:{value:this.spots[meta.id+'-cones']??null},
        lampCount:{value:0},lamps:{value:new Float32Array(96)},
        slot:{value:-1},bearing:{value:new T.Vector2(Math.cos(meta.bearing),Math.sin(meta.bearing))},
        scan:{value:family(spec)},pbr:{value:new T.Vector4(spec.metal,spec.rough,spec.metres,spec.bump)},
        pigment:tile('color'),normalTile:tile('normal'),response:tile('response'),paint:{value:rgb(color)},finish:{value:finish},atlasMap:{value:map},
        floorSize:{value:floors[meta.id]??3.8},paneWidth:{value:meta.id==='empire'?2.5:1.55},tower:{value:types[meta.id]??0},top:{value:meta.height}}
    })
  }
  releasePhases(){
    for(const pass of this.phases.values()){
      pass.depth.dispose();pass.near.dispose();pass.facades.dispose()
    }
    this.phases.clear()
  }
  climate(index:number,retain=false){
    if(this.index===index)return
    const [top,sky,sun,x,y,z,w,n]=climates[index]
    const u=this.fields
    const next=this.phases.get(index)
    if(retain&&!this.dirty){
      // Only allocate another shadow set when the camera actually moves.
      const facades=this.captures.exchangeFaces(next?.facades)
      this.phases.set(this.index,{
        depth:this.rt,near:this.nearRT,facades,
        transform:u.shadowMatrix.value.clone(),detail:u.detailMatrix.value.clone(),
        parameters:u.detailParams.value.clone(),size:this.detailSize,centre:this.at.clone()
      })
      if(!next){
        this.rt=newShadow(this.rt.width)
        this.nearRT=newShadow(this.nearRT.width)
      }
    }else if(next){
      this.captures.exchangeFaces(next.facades).dispose()
      this.rt.dispose();this.nearRT.dispose()
    }
    if(next){
      this.phases.delete(index)
      this.rt=next.depth;this.nearRT=next.near
      this.at.copy(next.centre);this.detailSize=next.size
      u.shadowMatrix.value.copy(next.transform);u.detailMatrix.value.copy(next.detail)
      u.detailParams.value.copy(next.parameters)
    }else this.captures.relight()
    u.shade.value=this.rt.depthTexture
    u.detailShade.value=this.detailSize&&next?this.nearRT.depthTexture:this.rt.depthTexture
    this.index=index
    this.heavens.light(n===1)
    u.zenith.value.copy(rgb(top));u.horizon.value.copy(rgb(sky));u.sunColor.value.copy(rgb(sun))
    u.sun.value.set(x,y,z).normalize();u.amber.value=w;u.night.value=n;this.dirty=!next
  }
  layout(feet:[number,number,number][],center:number,span:number,height:number){
    // Changing the camera alone does not invalidate the light or reflection maps.
    const changed=this.captures.place(this.scene,feet,center,span)
    if(!changed&&this.span===span&&this.high===height&&this.center===center)return
    this.releasePhases()
    this.dirty=true
    this.span=span;this.center=center;this.high=height
  }
  // Keep a small second cascade around the viewer for railings, individual
  // palm leaves and shadow gaps below canopies. Reuse it on every orbit.
  private updateDetail(camera:Camera){
    const centre=camera.userData.pivot as T.Vector3|undefined
    const span=Number(camera.userData.span)
    const u=this.fields
    if(!centre||!span||span>=619||u.night.value>.5){
      u.detailParams.value.x=0
      return
    }
    const walking=!!camera.userData.street
    const size=walking?2*span:span<57?119:span<128?259:span<244?473:866
    if(size>=u.shadowScale.value*this.nearRT.width*.895){
      u.detailParams.value.x=0
      return
    }
    const {eye,scene,renderer:r,at,nearRT}=this
    // Move the blend region continuously with the viewer. Its outer edge
    // plus the 9% cache margin stays inside the fully filtered part of the map.
    if(this.detailSize===size&&centre.distanceToSquared(at)<(walking?.0081:.012)*size*size){
      u.detailParams.value.x=size/nearRT.width
      return
    }
    this.detailSize=size
    at.copy(centre)
    const radius=Math.max(1370,size*1.8)
    eye.left=-size*.5;eye.right=size*.5;eye.top=size*.5;eye.bottom=-size*.5
    eye.near=1;eye.far=radius*2
    eye.position.copy(at).addScaledVector(u.sun.value,radius)
    eye.lookAt(at);eye.updateProjectionMatrix();eye.updateMatrixWorld(true)
    // Snap the light's projected world origin to whole texels. A refresh
    // then moves the same shadow samples across the map instead of resampling
    // every narrow column and rail at a different subpixel phase.
    const units=size/nearRT.width,view=eye.matrixWorldInverse.elements
    const projection=eye.projectionMatrix
    for(const i of [12,13]){
      const pixel=view[i]/units
      projection.elements[i]=(Math.round(pixel)-pixel)*2/nearRT.width
    }
    eye.projectionMatrixInverse.copy(projection).invert()
    u.detailMatrix.value.multiplyMatrices(projection,eye.matrixWorldInverse)
    u.detailParams.value.set(size/nearRT.width,1/nearRT.width,size/(eye.far-eye.near))
    const old=r.getRenderTarget()
    scene.overrideMaterial=this.depth;this.sky.visible=false;this.ground.visible=false
    this.distances.project(eye,nearRT.height,true)
    try{
      r.setRenderTarget(nearRT);r.render(scene,eye)
      u.detailShade.value=nearRT.depthTexture
    }finally{
      this.distances.restore()
      r.setRenderTarget(old);scene.overrideMaterial=null
      this.sky.visible=true;this.ground.visible=true
    }
  }
  private updateDepth(){
    this.detailSize=0;this.fields.detailParams.value.x=0
    this.fields.detailShade.value=this.rt.depthTexture
    const {eye,scene,renderer:r}=this,u=this.fields
    const size=Math.max(this.span*1.12,this.high*1.54,130)
    u.shadowScale.value=size*u.shadowStep.value
    eye.left=-size/2;eye.right=size/2;eye.top=size/2;eye.bottom=-size/2
    const target=new T.Vector3(this.center,this.high*.38,0)
    const depth=Math.max(780,size*1.7)
    eye.near=1;eye.far=depth*2;u.shadowRange.value=size/(eye.far-eye.near)
    eye.position.copy(target).addScaledVector(u.sun.value,depth)
    eye.lookAt(target);eye.updateProjectionMatrix();eye.updateMatrixWorld(true)
    u.shadowMatrix.value.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse)
    const old=r.getRenderTarget()
    scene.overrideMaterial=this.depth;this.sky.visible=false;this.ground.visible=false
    this.distances.shadow(u.shadowScale.value)
    try{
      r.setRenderTarget(this.rt);r.render(scene,eye)
      r.setRenderTarget(old);scene.overrideMaterial=null
      this.captures.update(scene)
    }
    finally{this.distances.restore();r.setRenderTarget(old);scene.overrideMaterial=null;this.sky.visible=true;this.ground.visible=true}
    this.dirty=false
  }
  draw(camera:Camera,time:number){
    const u=this.fields
    if(this.dirty)this.updateDepth()
    this.updateDetail(camera)
    const pivot=camera.userData.pivot as T.Vector3|undefined
    if(camera.userData.street&&pivot&&u.detailParams.value.x>0){
      u.detailWindow.value.set(pivot.x,pivot.y,pivot.z,1).applyMatrix4(u.detailMatrix.value).setZ(.54).setW(.73)
    }else u.detailWindow.value.set(0,0,.714,.916)
    camera.updateMatrixWorld()
    u.street.value=camera.userData.street?1:0
    u.clockTime.value=time;u.toWorld.value.setFromMatrix4(camera.matrixWorld)
    this.renderer.getDrawingBufferSize(u.pixels.value)
    u.aspect.value=u.pixels.value.x/u.pixels.value.y
    if(camera instanceof T.PerspectiveCamera){
      u.ortho.value=0;u.shiftX.value=camera.projectionMatrix.elements[8];u.angle.value=Math.tan(camera.fov*Math.PI/360)
    }else{
      u.ortho.value=1;u.viewHeight.value=camera.top-camera.bottom
      u.baseline.value=(-camera.position.y-camera.bottom)/(camera.top-camera.bottom)
    }
    const frustum=this.distances.project(camera,u.pixels.value.y)
    this.terrain.project(camera,frustum)
    try{this.renderer.render(this.scene,camera)}
    finally{this.distances.restore();this.terrain.restore()}
    if(u.night.value>.5){
      const info=this.renderer.info,reset=info.autoReset
      try{
        info.autoReset=false
        this.halation.draw(this.renderer,u.pixels.value)
      }finally{info.autoReset=reset}
    }
  }
  dispose(){
    Object.values(this.tiles).forEach(t=>t.dispose());this.captures.dispose()
    this.noise.dispose();this.sand.dispose();this.rt.dispose();this.nearRT.dispose();this.depth.dispose()
    this.releasePhases();this.heavens.dispose();this.halation.dispose()
    this.ground.geometry.dispose()
    this.ground.material.forEach(m=>m.dispose())
  }
}

