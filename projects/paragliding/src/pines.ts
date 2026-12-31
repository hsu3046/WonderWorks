// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import {models} from '../../../projects/watershed/src/forest';
import {leaves} from '../../../projects/watershed/src/textures';
import {random, noise} from '../../../projects/fog-mountain/src/land';
import {windGLSL} from '../runtime/wind';
import {air,type Environment} from './air';
import type {Assets} from './assets';
import type {Sun} from './sun';
import {meadowCentre} from './flight';
import {clamp} from './relief';
import {geography} from './alps';

const light=/* glsl */`
varying vec3 vPlace;
varying vec2 vUv;
varying vec3 vTone;
uniform sampler2D tLeaves,tFoliage;
uniform float uNear,uFar;
`;

// A distant tree occupies only a few pixels. Use Mountain Fog's two
// photographed firs, tilting the crown into the view as the eye passes over.
const vertex=windGLSL+light+/* glsl */`
attribute vec4 root;
attribute float seed;
uniform float uTime;
uniform vec3 uPilot;
void main(){
  vec3 v=cameraPosition-root.xyz;
  vec2 tangent=normalize(vec2(v.z,-v.x)+vec2(.0001));
  vec3 side=vec3(tangent.x,0.,tangent.y);
  vec3 along=vec3(-tangent.y,0.,tangent.x);
  float t=position.y+.5;
  float cosEye=max(normalize(v).y,0.);
  // The last trees fade out individually inside the resident tiles.
  // Both the shadow pass and the lake see the same tree as the pilot.
  float range=distance(uPilot,root.xyz)/uFar;
  float h=root.w*(1.-smoothstep(.62+.16*seed,1.,range));
  if(h<.07){gl_Position=vec4(2.,2.,2.,1.);return;}
  vec3 p=root.xyz;
  p+=h*(vec3(0.,1.,0.)*(t-.086)+side*position.x*(.41+.238*seed));
  p-=along*(h*(t-.49)*cosEye*cosEye*.59);
  p.xz+=uWind.xy*uWind.z*t*t*h*.0044*(1.+.45*sin(1.37*uTime+seed*26.));
  vPlace=p;
  vUv=vec2(.25*step(.5,seed),.5)+vec2(.25,.5)*(.003+.994*uv);
  vTone=vec3(t,seed,position.x);
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}
`;
const test=/* glsl */`
  vec4 fir=texture(tLeaves,vUv,-.46);
  float cutoff=mix(.38,.151,smoothstep(1.5,18.,length(fwidth(vUv))*2048.));
  if(fir.a<cutoff)discard;
`;
const needles=air+light+/* glsl */`
void main(){
  ${test}
  float dist=length(cameraPosition-vPlace);
  if(uNear>0. && uMirror==0. && smoothstep(uNear-21.,uNear+17.,dist)<grain(gl_FragCoord.xy))discard;
  float t=vTone.x,seed=vTone.y;
  vec3 col=mix(vec3(.012,.035,.021),vec3(.084,.145,.037),seed);
  col*=.47+1.62*t+.67*fir.g;
  vec3 normal=normalize(cameraPosition-vPlace);
  vec3 side=normalize(cross(vec3(0.,1.,0.),normal));
  vec3 n=normalize(side*vTone.z*2.2+vec3(normal.x,.5+.71*t,normal.z));
  float sun=shadow(vPlace)*openSky(vPlace);
  if(dist<1470.&&uMirror==0.)sun*=mix(.33,1.,contact(vPlace+uSun*2.5));
  // Mountain Fog encodes two components of the leaf normal and the
  // light reaching it. Keep this relief when the tree fills a few pixels.
  vec3 detail=texture(tFoliage,vUv,-.54).rgb;
  vec2 bump=detail.xy*2.-1.;
  vec3 leaf=normalize(side*bump.x+vec3(0.,bump.y,0.)+normal*sqrt(max(.05,1.-dot(bump,bump))));
  n=normalize(n+.74*leaf);
  float open=.54+.58*detail.b;
  float key=.19+.85*max(0.,dot(n,uSun))+.41*max(-dot(leaf,uSun),.0);
  float edge=.027*pow(sat(dot(leaf,normalize(normal+uSun))),15.);
  col*=clamp(.46+fir.g*6.6, .51,1.55);
  vec3 lux=(uFill*(.86+.44*t)+uBeam*sun*key)*open;
  col+=edge*sun*vec3(.89,1.04,.66);
  gl_FragColor=vec4(grade(haze(col*lux,vPlace)),1.);
  #include <colorspace_fragment>
}
`;

// Closer trees are the Amazon's individual branch meshes. The radial
// sprays use the same fir cutouts as the forest beyond them.
const twig=windGLSL+light+/* glsl */`
attribute vec4 root;
attribute float seed;
attribute vec4 twigInfo;
attribute float brightness;
uniform float uTime;
void main(){
  float spin=seed*57.1;
  mat2 turn=mat2(cos(spin),sin(spin),-sin(spin),cos(spin));
  vec3 p=root.xyz;
  p.xz+=turn*position.xy*root.w;
  p.y+=position.z*root.w;
  p.xz+=uWind.xy*uWind.z*position.z*position.z*root.w*.0044*(1.+.45*sin(1.37*uTime+seed*26.));
  vPlace=p;
  #ifdef BROAD
    vUv=twigInfo.xy*.5+.5;
  #else
    vUv=vec2(.5+.494*twigInfo.y,.625+twigInfo.x*.12);
  #endif
  vTone=vec3(brightness,seed,position.z);
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}
`;
const branch=air+light+/* glsl */`
uniform sampler2D tSpray;
void main(){
  if(uMirror>0.)discard;
  float dist=distance(vPlace,cameraPosition);
  if(dist>uNear+17.||smoothstep(uNear-21.,uNear+17.,dist)>=grain(gl_FragCoord.xy))discard;
  vec3 col=vec3(.093,.061,.035);
  vec3 stretch=vec3(.61);
  float a=vTone.x;
  if(a>0.){
    #ifdef BROAD
      vec4 sprig=texture(tSpray,vUv,-.57);
      if(sprig.a<.268)discard;
      col=mix(vec3(.059,.143,.029),vec3(.116,.257,.052),vTone.y)*sprig.r;
    #else
      vec4 sprig=texture(tLeaves,vUv);
      if(sprig.a<.29)discard;
      col=mix(vec3(.048,.107,.038),sprig.rgb*vec3(.97,1.13,1.08),.6);
    #endif
    stretch=vec3(a*(.63+.94*vTone.z));
  }
  float sun=shadow(vPlace)*openSky(vPlace)*contact(vPlace+uSun*.86);
  vec3 lux=uFill+uBeam*sun*(.38+.54*vTone.z);
  gl_FragColor=vec4(grade(haze(col*stretch*lux,vPlace)),1.);
  #include <colorspace_fragment>
}
`;
function crown(shape:ReturnType<typeof models>[number]){
  const g=new T.BufferGeometry();
  const interleaved=new T.InterleavedBuffer(shape.vertices,8);
  g.setAttribute('position',new T.InterleavedBufferAttribute(interleaved,3,0));
  g.setAttribute('brightness',new T.InterleavedBufferAttribute(interleaved,1,3));
  g.setAttribute('twigInfo',new T.InterleavedBufferAttribute(interleaved,4,4));
  g.setIndex(new T.BufferAttribute(shape.indices,1));
  return g;
}

const block=384;
const sides=34;
const step=block/sides;
type Grove={rows:number[],seeds:number[],trees?:T.Mesh,cast?:T.Mesh};
function replicate(base:T.BufferGeometry,rows:number[],seeds:number[]){
  const g=new T.InstancedBufferGeometry();
  // Grove cards retire independently. Disposing one must never release
  // the vertex buffers that stay live in its neighbouring squares.
  const card=base instanceof T.PlaneGeometry;
  for(const [name,attribute] of Object.entries(base.attributes))g.setAttribute(name,card?attribute.clone():attribute);
  g.setIndex(card?base.index!.clone():base.index);
  g.setAttribute('root',new T.InstancedBufferAttribute(new Float32Array(rows),4));
  g.setAttribute('seed',new T.InstancedBufferAttribute(new Float32Array(seeds),1));
  g.instanceCount=seeds.length;
  const box=new T.Box3(),v=new T.Vector3();
  for(let i=0;i<rows.length;i+=4)box.expandByPoint(v.fromArray(rows,i));
  g.boundingSphere=box.expandByScalar(28).getBoundingSphere(new T.Sphere());
  return g;
}

export function forest(scene:T.Scene,env:Environment,sun:Sun,a:Assets){
  const nearby={value:141},far={value:2620};
  const uniforms={...env,uNear:nearby,uFar:far};
  const material=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:needles,uniforms,side:T.DoubleSide});
  const depth=new T.ShaderMaterial({
    vertexShader:vertex,fragmentShader:light+'void main(){'+test+'gl_FragColor=vec4(0.);}',
    uniforms,side:T.DoubleSide,colorWrite:false,
  });
  const card=new T.PlaneGeometry();
  const map=new Map<number,Grove>();
  function grow(i:number,j:number){
    const x0=i*block,z0=j*block;
    const rand=random((i*354287)^(j*719333));
    const rows:number[]=[],seeds:number[]=[];
    const patch:Grove={rows,seeds};
    for(let m=0;m<sides;m++)for(let n=0;n<sides;n++){
      const x=x0+(m+rand())*step, z=z0+(n+rand())*step;
      const cover=a.ground.woods(x,z);
      if(cover<.09||rand()>cover*1.21)continue;
      const y=a.ground.height(x,z);
      if(y<565.8||y>2070)continue;
      const size=clamp(2.74-y*.00118,.24,1);
      const seed=rand();
      const tall=size*(7+rand()*10+noise(x*.038,z*.038)*4.5);
      rows.push(x,y-.68,z,tall); seeds.push(seed);
    }
    if(rows.length){
      const g=replicate(card,rows,seeds);
      patch.trees=new T.Mesh(g,material);
      patch.cast=new T.Mesh(g,depth);
      scene.add(patch.trees);
      sun.casters.add(patch.cast);
    }
    return patch;
  }

  const [,fir,copse]=models();
  const bases=[crown(fir),crown(copse)];
  const spray=new T.DataTexture(leaves(),256,256);
  spray.magFilter=T.LinearFilter;spray.minFilter=T.LinearMipmapLinearFilter;
  spray.generateMipmaps=spray.needsUpdate=true;
  const detail=bases.map((_,i)=>new T.ShaderMaterial({
    defines:i?{BROAD:1}:{},side:T.DoubleSide,uniforms:{...uniforms,tSpray:{value:spray}},vertexShader:twig,fragmentShader:branch,
  }));
  const near:T.Mesh[]=[];
  const anchor=new T.Vector3(Infinity,0,0);
  let cellKey=Infinity;
  function update(eye:T.Vector3,low:boolean){
    nearby.value=low?82:141;
    far.value=low?1570:2620;
    const radius=low?6:8;
    const cx=Math.floor(eye.x/block),cz=Math.floor(eye.z/block);
    const key=cx+cz*512+radius*1e6;
    const changed=key!==cellKey;
    if(changed){
      cellKey=key;
      const live=new Set<number>();
      for(let i=-radius;i<=radius;i++)for(let j=-radius;j<=radius;j++){
        if(i*i+j*j>(radius+.35)**2)continue;
        const k=cx+i+(cz+j)*512;
        live.add(k);
        if(!map.has(k))map.set(k,grow(cx+i,cz+j));
      }
      for(const [k,patch] of map)if(!live.has(k)){
        patch.trees?.removeFromParent();
        patch.cast?.removeFromParent();
        patch.trees?.geometry.dispose();
        map.delete(k);
      }
    }
    if(!changed&&anchor.distanceToSquared(eye)<26*26)return false;
    anchor.copy(eye);
    for(const mesh of near){mesh.removeFromParent();mesh.geometry.dispose()}
    near.length=0;
    const rows:number[][]=[[],[]],seeds:number[][]=[[],[]];
    for(const patch of map.values()){
      if(!patch.trees||!patch.cast)continue;
      const d=patch.trees.geometry.boundingSphere!.distanceToPoint(eye);
      patch.cast.visible=d<2000;
      patch.trees.visible=d<far.value+72;
      const detailRange=nearby.value+76;
      if(d>detailRange)continue;
      for(let i=0;i<patch.seeds.length;i++){
        const k=i*4,p=patch.rows;
        const dx=p[k]-eye.x,dz=p[k+2]-eye.z;
        if(dx*dx+dz*dz+(p[k+1]-eye.y)**2>detailRange**2)continue;
        const seed=patch.seeds[i];
        const type=p[k+1]<1210 && seed>.39 ? 1 : 0;
        rows[type].push(p[k],p[k+1],p[k+2],p[k+3]*(type?.736:1));
        seeds[type].push(seed);
      }
    }
    for(let i=0;i<2;i++)if(rows[i].length){
      const mesh=new T.Mesh(replicate(bases[i],rows[i],seeds[i]),detail[i]);
      near.push(mesh);scene.add(mesh);
    }
    return changed;
  }
  return {update,resources:[card,material,depth,...bases,spray,...detail]};
}

// A moving circle of grass around the viewpoint. Its samples are pinned
// to the survey, so looking around or changing cameras never slides it.
export function meadow(scene:T.Scene,env:Environment,a:Assets){
  const reach={value:72};
  const mat=new T.ShaderMaterial({
    side:T.DoubleSide,uniforms:{...env,uReach:reach},
    vertexShader:windGLSL+light+geography+/* glsl */`
      attribute vec4 root;
      attribute float seed;
      uniform float uTime,uReach;
      void main(){
        float variety=fract(seed);
        float angle=variety*199.;
        vec3 p=root.xyz;
        float t=uv.y;
        float dist=length(p-cameraPosition);
        float high=smoothstep(1550.,2160.,p.y);
        float soil=meadowCover(p.xz);
        float fade=seed>=1.?smoothstep(14.,30.,dist):smoothstep(.52*uReach,uReach,dist);
        float h=root.w*(1.-fade)*(1.-.49*high)*soil;
        if(h<.012){gl_Position=vec4(2.,2.,2.,1.);return;}
        vec2 axis=vec2(cos(angle),sin(angle));
        p.xz+=axis*position.x*h*1.29;
        p.y+=h*(t-.18)-.02;
        p.xz+=h*t*t*uWind.xy*(.069+.037*sin(uTime*1.81+dot(root.xz,vec2(.23,.85))))*uWind.z;
        vPlace=p;
        vec2 offset=variety<.41?vec2(3.,1.):vec2(step(.73,variety),0.);
        vUv=(offset+.006+.988*uv)*.25;
        vTone=vec3(t,variety,h);
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:air+light+/* glsl */`
      void main(){
        vec4 herb=texture(tLeaves,vUv,-.64);
        if(herb.a<.36||uMirror>0.)discard;
        vec3 data=texture(tFoliage,vUv,-.45).rgb;
        vec2 b=data.rg*2.-1.;
        vec3 leaf=normalize(vec3(b.x,.49+.66*b.y,sqrt(max(.045,1.-dot(b,b)))));
        vec3 c=herb.rgb*vec3(.91,1.25,.6)*(.7+vTone.x*.68+vTone.y*.22);
        float sun=openSky(vPlace)*shadow(vPlace)*(1.-.9*wingShadow(vPlace))*contact(vPlace);
        float transmission=.23+.66*abs(dot(uSun,leaf));
        gl_FragColor=vec4(grade(c*(uFill*(.53+.74*data.b)+uBeam*sun*transmission)),1.);
        #include <colorspace_fragment>
      }`,
  });
  const base=new T.PlaneGeometry();
  const anchor=new T.Vector3(Infinity,0,0);
  let mesh:T.Mesh|undefined;
  let lastQuality=false;
  function update(eye:T.Vector3,clearance:number,low:boolean){
    reach.value=low?39:72;
    if(clearance>2.6*reach.value){
      if(mesh)mesh.visible=false;
      return;
    }
    if(mesh)mesh.visible=true;
    if(lastQuality===low&&anchor.distanceToSquared(eye)<13*13)return;
    lastQuality=low;
    anchor.copy(eye);
    mesh?.removeFromParent();mesh?.geometry.dispose();mesh=undefined;
    const x0=Math.floor(eye.x),z0=Math.floor(eye.z);
    const seeds:number[]=[],rows:number[]=[];
    const range=reach.value+16;
    for(let i=-range;i<range;i++)for(let j=-range;j<range;j++){
      if(i*i+j*j>range*range)continue;
      const rand=random(Math.imul(x0+i,198491317)^Math.imul(z0+j,6542989));
      const x=x0+i+rand(),z=z0+j+rand(),y=a.ground.height(x,z);
      if((x-meadowCentre.x)**2+(z-meadowCentre.z)**2<154)continue;
      if(y<565.65||y>2210||rand()<(low?.37:.14)||Math.abs(y-eye.y)>range)continue;
      const slope=a.ground.slope(x,z,2);
      if(Math.hypot(slope.x,slope.z)>.83)continue;
      const count=low?1:(i*i+j*j<46**2?9:2);
      for(let n=0;n<count;n++){
        const aX=x+rand()-.5,aZ=z+rand()-.5;
        rows.push(aX,a.ground.height(aX,aZ)+.003,aZ,.18+.311*rand());
        seeds.push(rand()+(n>=2?1:0));
      }
    }
    if(rows.length){mesh=new T.Mesh(replicate(base,rows,seeds),mat);scene.add(mesh)}
  }
  return {update,resources:[base,mat]};
}
