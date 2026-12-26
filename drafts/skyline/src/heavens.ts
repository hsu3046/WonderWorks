// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// A fixed celestial sphere, independent of translation and orbit speed.
import * as T from 'three'
import {asset,binary as readBinary} from './files'
import {projectors} from './flood'

export async function skyAssets(){
  const loader=new T.TextureLoader()
  const [sky,moon,spots,binary]=await Promise.all([
    
    loader.loadAsync(asset('night/sky.webp')),loader.loadAsync(asset('night/moon.webp')),projectors(),
    readBinary('night/catalogue.bin',data=>data)
  ])
  sky.flipY=moon.flipY=false
  sky.wrapS=moon.wrapS=T.RepeatWrapping
  return {sky,moon,binary,spots,dispose:()=>{sky.dispose();moon.dispose();Object.values(spots).forEach(m=>m.dispose())}}
}
type Maps=Awaited<ReturnType<typeof skyAssets>>
const rad=Math.PI/180
// The exhibit faces slightly north of west from a notional desert at 25.2°N.
// Sidereal time 10 h 42 min places Orion above the low end of the skyline.
export function equatorialToWorld(){
  const h=160.5*rad,l=25.2*rad,az=274.5*rad,{sin,cos}=Math
  const east=new T.Vector3(-sin(h),cos(h),0)
  const north=new T.Vector3(-sin(l)*cos(h),-sin(l)*sin(h),cos(l))
  const up=new T.Vector3(cos(l)*cos(h),cos(l)*sin(h),sin(l))
  const x=east.clone().multiplyScalar(cos(az)).addScaledVector(north,-sin(az))
  const z=east.clone().multiplyScalar(-sin(az)).addScaledVector(north,-cos(az))
  return new T.Matrix3().set(x.x,x.y,x.z,up.x,up.y,up.z,z.x,z.y,z.z)
}

const project=`
uniform mat3 toWorld;
uniform vec2 pixels;
uniform vec3 sun;
uniform float angle,aspect,shiftX,ortho,baseline;
vec3 viewRay(vec3 direction){
  if(ortho>.5)return vec3(direction.x/(.325*aspect),direction.y/.36+(2.*baseline-1.)*(-direction.z),-direction.z);
  vec3 d=direction*toWorld;
  return vec3(d.x/(angle*aspect)+shiftX*d.z,d.y/angle,-d.z);
}
float fade(vec3 d){
  float lunar=1.-smoothstep(.008,.018,length(d-sun));
  return smoothstep(.002,.106,d.y)*(1.-lunar);
}
`
const starVertex=project+`
attribute vec3 direction;
attribute vec2 flux;
varying vec3 energy;
varying vec2 delta;
varying float radius;
void main(){
  vec3 ray=viewRay(direction);
  if(ray.z<.035||direction.y<=.01){gl_Position=vec4(-3.,-3.,0.,1.);return;}
  vec2 centre=ray.xy/ray.z;
  float mag=flux.x;
  float bright=1.-smoothstep(-.6,4.63,mag);
  float core=clamp(.193*exp2((5.98-mag)*.563),.133,1.66);
  float scale=clamp(pixels.y/1024.,.83,2.34);
  float width=max(.717,scale*(.705+.331*bright));
  radius=width;
  delta=position.xy*width*(4.+6.5*bright);
  vec3 tint=mix(vec3(.716,.843,1.),vec3(1.,.945,.845),smoothstep(-.25,.65,flux.y));
  tint=mix(tint,vec3(1.,.662,.396),smoothstep(.68,1.95,flux.y));
  energy=tint*core*fade(direction)*mix(vec3(1.,.78,.624),vec3(1.),smoothstep(.013,.22,direction.y));
  gl_Position=vec4(centre+2.*delta/pixels,1.,1.);
}`
const starFragment=`
varying vec3 energy;
varying vec2 delta;
varying float radius;
void main(){
  float rr=dot(delta,delta)/(radius*radius);
  float disk=exp(-.5*rr);
  float bright=smoothstep(.32,1.14,max(energy.x,energy.z));
  float haze=bright*(.151*exp(-.072*rr)+.031*exp(-.026*rr));
  gl_FragColor=vec4(energy*(disk+haze),0.);
}`
const nodeVertex=project+`
attribute vec3 direction;
varying vec2 point;
varying float luminosity;
void main(){
  vec3 ray=viewRay(direction);
  if(ray.z<.035||direction.y<=.01){gl_Position=vec4(-3.,-3.,0.,1.);return;}
  point=position.xy*3.6;
  luminosity=fade(direction);
  gl_Position=vec4(ray.xy/ray.z+point*2.*clamp(pixels.y/950.,1.,2.25)/pixels,1.,1.);
}`
const nodeFragment=`
varying vec2 point;
varying float luminosity;
void main(){
  float r2=dot(point,point);
  gl_FragColor=vec4(luminosity*vec3(.411,.521,.649)*(.74*exp(-r2*.66)+.26*exp(-r2*.19)),0.);
}`
const traceVertex=project+`
attribute vec3 first,last;
varying vec2 edge;
varying float weight;
void main(){
  vec3 a=viewRay(first),b=viewRay(last);
  if(max(a.z,b.z)<.035||max(first.y,last.y)<.015){gl_Position=vec4(-3.,-3.,0.,1.);return;}
  if(a.z<.035)a=mix(a,b,(.035-a.z)/(b.z-a.z));
  if(b.z<.035)b=mix(b,a,(.035-b.z)/(a.z-b.z));
  vec2 x=a.xy/a.z,y=b.xy/b.z;
  vec2 diff=(y-x)*pixels*.5;
  float size=max(1.,length(diff));
  vec2 n=vec2(-diff.y,diff.x)/size;
  float t=.5+.5*position.x;
  float thickness=clamp(pixels.y/1200.,1.,2.25);
  float ends=position.x*min(3.4*thickness,.27*size);
  vec2 point=mix(x,y,t)+(n*position.y*1.45*thickness-diff/size*ends)*2./pixels;
  edge=vec2(position.y,t);
  weight=mix(fade(first),fade(last),t);
  gl_Position=vec4(point,1.,1.);
}`
const traceFragment=`
varying vec2 edge;
varying float weight;
void main(){
  float ink=exp(-4.15*edge.x*edge.x)*(.73+.27*smoothstep(.0,.19,min(edge.y,1.-edge.y)));
  gl_FragColor=vec4(vec3(.213,.31,.418)*ink*weight,0.);
}`

function quad(count:number){
  const g=new T.InstancedBufferGeometry()
  g.setIndex([0,1,2,0,2,3])
  g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3))
  g.instanceCount=count
  return g
}
function batch(g:T.InstancedBufferGeometry,uniforms:Record<string,T.IUniform>,vertexShader:string,fragmentShader:string,order:number){
  const mesh=new T.Mesh(g,new T.ShaderMaterial({
    uniforms,vertexShader,fragmentShader,depthTest:true,depthFunc:T.EqualDepth,depthWrite:false,
    blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneFactor
  }))
  mesh.frustumCulled=false;mesh.renderOrder=order
  return mesh
}
export class Heavens{
  readonly sky
  private stars
  private lines
  private nodes
  private night=false
  private guides=false
  constructor(private maps:Maps,fields:Record<string,T.IUniform>,fragmentShader:string){
    const buf=new DataView(maps.binary),n=buf.getUint32(4,true),m=buf.getUint32(8,true)
    if(buf.getUint32(0)!==0x534b5933||n!==5044||m!==743||buf.byteLength!==16+n*12+m*16)
      throw Error('별 목록을 읽을 수 없습니다.')
    let k=16
    const rotation=equatorialToWorld()
    const dir=new T.Vector3()
    const direction=(a:Float32Array,index:number)=>{
      const ra=buf.getInt32(k,true)*rad*.0001,dec=buf.getInt32(k+4,true)*rad*.0001
      k+=8
      dir.set(Math.cos(ra)*Math.cos(dec),Math.sin(ra)*Math.cos(dec),Math.sin(dec))
        .applyMatrix3(rotation).toArray(a,3*index)
    }
    const coords=new Float32Array(n*3),mags=new Float32Array(n*2)
    for(let i=0;i<n;i++){
      direction(coords,i)
      mags[i*2]=buf.getInt16(k,true)*.01;mags[i*2+1]=buf.getInt16(k+2,true)*.001;k+=4
    }
    const from=new Float32Array(m*3),to=new Float32Array(m*3)
    for(let i=0;i<m;i++){direction(from,i);direction(to,i)}
    // The line catalogue has three anchors fainter than the star selection.
    // One dot per unique position avoids double light where lines meet.
    const anchors=new Map<string,number[]>()
    for(const a of [from,to])for(let j=0;j<m;j++){
      const p=[a[j*3],a[j*3+1],a[j*3+2]]
      anchors.set(p.join(','),p)
    }
    const guides=quad(anchors.size)
    guides.setAttribute('direction',new T.InstancedBufferAttribute(new Float32Array([...anchors.values()].flat()),3))
    const points=quad(n),paths=quad(m)
    points.setAttribute('direction',new T.InstancedBufferAttribute(coords,3))
    points.setAttribute('flux',new T.InstancedBufferAttribute(mags,2))
    paths.setAttribute('first',new T.InstancedBufferAttribute(from,3))
    paths.setAttribute('last',new T.InstancedBufferAttribute(to,3))
    const uniforms={...fields,milky:{value:maps.sky},lunarSurface:{value:maps.moon},equator:{value:rotation.clone().transpose()}}
    this.sky=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
      uniforms,fragmentShader,depthTest:true,depthFunc:T.EqualDepth,depthWrite:false,
      vertexShader:'varying vec2 canvasUv; void main(){canvasUv=uv;gl_Position=vec4(position.xy,1.,1.);}'
    }))
    this.sky.frustumCulled=false;this.sky.renderOrder=20
    this.stars=batch(points,fields,starVertex,starFragment,23)
    this.nodes=batch(guides,fields,nodeVertex,nodeFragment,22)
    this.lines=batch(paths,fields,traceVertex,traceFragment,21)
    // After the structures and sand, only untouched depth samples are 1.
    // Skip sky, moon and star shading behind the opaque city, even at MSAA edges.
    // Hiding the parent for shadow captures also hides the three star layers.
    this.sky.add(this.stars,this.lines,this.nodes)
    this.light(false)
  }
  light(night:boolean){
    this.night=night
    this.stars.visible=night
    this.lines.visible=this.nodes.visible=night&&this.guides
  }
  show(on:boolean){
    this.guides=on
    this.lines.visible=this.nodes.visible=on&&this.night
  }
  dispose(){
    for(const m of [this.lines,this.nodes,this.stars,this.sky]){
      m.geometry.dispose();m.material.dispose()
    }
    this.maps.dispose()
  }
}
