// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import {noise,random} from '../../../projects/fog-mountain/src/land';
import type {Assets} from './assets';
import {air,type Environment} from './air';
import {geography} from './alps';
import type {Sun} from './sun';
import {runs} from './flight';

// Mountain Fog's scanned cliff has one exposed face. The fall line of
// the 2 m survey determines the face and the angle it makes with the turf.
const vertexShader=/* glsl */`
  uniform vec3 uPilot;
  uniform float uRockRange;
  uniform float uDetailed;
  varying float vCoarse;
  varying vec3 vPlace,vN;
  varying vec2 vUv;
  void main(){
    vec4 p=instanceMatrix*vec4(position,1.);
    vec3 centre=instanceMatrix[3].xyz;
    float dist=distance(uPilot,centre);
    vCoarse=mix(1.,smoothstep(26.,55.,dist),uDetailed);
    #ifdef FINE
      if(vCoarse>=1.){gl_Position=vec4(2.,2.,2.,1.);return;}
    #endif
    float fade=smoothstep(.64,1.,dist/uRockRange);
    p.xyz=mix(p.xyz,centre,fade);
    vPlace=p.xyz;
    vN=normalize(transpose(inverse(mat3(instanceMatrix)))*normal);
    vUv=uv;
    gl_Position=projectionMatrix*viewMatrix*p;
  }`;
const fragmentShader=air+geography+/* glsl */`
  varying float vCoarse;
  varying vec3 vPlace,vN;
  varying vec2 vUv;
  uniform sampler2D tCrag,tRockN,tPattern;
  void main(){
    #ifdef FINE
      if(vCoarse>=grain(gl_FragCoord.xy))discard;
    #else
      if(vCoarse<grain(gl_FragCoord.xy))discard;
    #endif
    vec3 n=normalize(vN),p=vPlace;
    vec3 dx=dFdx(p),dy=dFdy(p);
    vec2 ux=dFdx(vUv),uy=dFdy(vUv);
    vec3 a=cross(dy,n),b=cross(n,dx);
    vec3 t=a*ux.x+b*uy.x,s=a*ux.y+b*uy.y;
    float r=inversesqrt(max(1e-10,max(dot(t,t),dot(s,s))));
    vec3 bump=texture(tRockN,vUv).rgb*2.-1.;
    vec3 m=normalize(mat3(t*r,s*r,n)*bump);
    vec3 cut=texture(tCrag,vUv).rgb;
    vec3 detail=texture(tPattern,p.xz*.031+p.y*.027).rgb;
    float grey=dot(cut,vec3(.28,.51,.21));
    vec3 limestone=mix(cut,vec3(grey),.68)*vec3(.939,.957,1.);
    float lichens=smoothstep(.62,.989,m.y+.61*(detail.r-.5));
    vec3 base=mix(limestone,vec3(.116,.17,.048)*(.43+detail.r),lichens*.89);
    // Match the sun and the mineral colour to the adjoining cliff. The
    // survey supplies the broad value, the scan supplies local contrast.
    vec3 atlas=siteUV(p.xz);
    vec3 c=texture(tLake,closeUV(p.xz)).rgb;
    if(atlas.z>0.)c=mix(c,texture(tSite,atlas.xy).rgb,atlas.z);
    float visibility=shadow(p);
    float sun=visibility*openSky(p)*contact(p+m*.49);
    float facing=dot(texture(tSun,gridUV(p.xz)).rgb,uLight);
    float key=mix(facing*visibility,max(0.,dot(m,uSun))*sun,.58);
    vec3 wash=mix(vec3(dot(c,vec3(.293,.541,.166))),c,.67);
    base=mix(wash*clamp(.64+2.12*grey,.68,1.51),base*1.26,.42);
    vec3 rgb=base*(uFill*(.903+.121*m.y)+uBeam*key);
    gl_FragColor=vec4(grade(haze(rgb,p)),1.);
    #include <colorspace_fragment>
  }`;

export function outcrops(scene:T.Scene,env:Environment,sun:Sun,a:Assets) {
  const uniforms={...env,uRockRange:{value:450},uDetailed:{value:1}};
  const material=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,side:T.DoubleSide});
  const coarse=a.rocks.get('crag-far')!;
  // Group seven by seven samples so whole faces behind the pilot or
  // outside the lake mirror can be rejected in either camera.
  const cells=20,groupSide=7,across=Math.ceil((cells*2+1)/groupSide);
  const farLimit=(cells*2+1)**2,nearLimit=13**2;
  const rocks=Array.from({length:across**2},()=>new T.InstancedMesh(coarse,material,groupSide**2));
  const fine=new T.ShaderMaterial({uniforms,defines:{FINE:1},vertexShader,fragmentShader,side:T.DoubleSide});
  const close=new T.InstancedMesh(a.rocks.get('crag'),fine,nearLimit);
  const shade=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader:'void main(){gl_FragColor=vec4(0.);}',colorWrite:false,side:T.DoubleSide});
  const caster=new T.InstancedMesh(coarse,shade,farLimit);
  const scattered={...env,uRockRange:{value:115},uDetailed:{value:0}};
  const stone=new T.InstancedMesh(a.rocks.get('boulder-far'),new T.ShaderMaterial({
    uniforms:scattered,vertexShader,fragmentShader,side:T.DoubleSide}),3*17**2);
  const shadow=new T.InstancedMesh(stone.geometry,new T.ShaderMaterial({
    uniforms:scattered,vertexShader,fragmentShader:shade.fragmentShader,colorWrite:false,side:T.DoubleSide}),stone.count);
  scene.add(...rocks,close,stone);
  const groups=[...rocks,close,caster,stone,shadow];
  sun.casters.add(caster,shadow);
  const point=new T.Vector3(),size=new T.Vector3(),q=new T.Quaternion(),turn=new T.Quaternion();
  const matrix=new T.Matrix4(),normal=new T.Vector3(),up=new T.Vector3(0,1,0);
  const step=28;
  const anchor=new T.Vector3(Infinity,0,0);
  let lastLow=false;
  return (eye:T.Vector3,low:boolean)=>{
    if(lastLow===low&&anchor.distanceToSquared(eye)<48**2)return false;
    lastLow=low;
    anchor.copy(eye);
    for(const mesh of groups)mesh.count=0;
    const cx=Math.round(eye.x/step),cz=Math.round(eye.z/step);
    const radius=low?312:558;
    uniforms.uDetailed.value=low?0:1;
    scattered.uRockRange.value=low?88:115;
    // Reserve space for one 48 m cache step and the chase camera.
    uniforms.uRockRange.value=radius-100;
    for(let i=cx-cells;i<=cx+cells;i++)for(let j=cz-cells;j<=cz+cells;j++){
      const rand=random(Math.imul(i,122374387)^Math.imul(j,219713));
      const cluster=rand();
      if(cluster<.43&&(Math.abs(i-cx)>8||Math.abs(j-cz)>8))continue;
      const x=(i+rand())*step,z=(j+rand())*step;
      if((eye.x-x)**2+(eye.z-z)**2>radius**2)continue;
      const h=a.ground.height(x,z);
      if(h<624||h>2860)continue;
      const d=Math.hypot(eye.x-x,eye.y-h,eye.z-z);
      if(d>radius)continue;
      const slope=a.ground.slope(x,z,7);
      const steep=Math.hypot(slope.x,slope.z);
      if(cluster<.43){
        // Small pockets of scree give scale to bare ridges above the trees.
        // All stones in a pocket use the same immutable survey cell seed.
        if(h<1590||d>scattered.uRockRange.value+103||steep<.29||steep>.94)continue;
        if(runs.some(r=>(x-r.x)**2+(z-r.z)**2<42**2))continue;
        normal.set(-slope.x,1,-slope.z).normalize();
        const extent=.64+rand()*1.28;
        for(let k=0;k<3;k++){
          const dx=x+(rand()-.5)*6,dz=z+(rand()-.5)*6;
          const r=extent/(1+k*.88);
          point.set(dx,a.ground.height(dx,dz)-r*.145,dz);
          size.set(r,r*(.69+rand()*.46),r*.86);
          q.setFromUnitVectors(up,normal).multiply(turn.setFromAxisAngle(up,rand()*6.28));
          matrix.compose(point,q,size);
          stone.setMatrixAt(stone.count++,matrix);
          shadow.setMatrixAt(shadow.count++,matrix);
        }
        continue;
      }
      if(steep<.84+rand()*.47-.23*noise(x*.0097,z*.0097))continue;
      const extent=3.5+rand()*8.6;
      // Avoid a free-standing slab at a ridge crest. The cut face needs
      // a shoulder of solid rock behind it, away from the launch aprons.
      if(runs.some(r=>(x-r.x)**2+(z-r.z)**2<51**2))continue;
      if(a.ground.height(x+extent*slope.x/steep,z+extent*slope.z/steep)<h+.364*extent)continue;
      const tile=Math.floor((i-cx+cells)/groupSide)+across*Math.floor((j-cz+cells)/groupSide);
      const mesh=rocks[tile];
      normal.set(-slope.x,1,-slope.z).normalize().lerp(up,.41).normalize();
      q.setFromUnitVectors(up,normal);
      turn.setFromAxisAngle(up,Math.atan2(-slope.x,-slope.z)+.65*(rand()-.5));
      q.multiply(turn);
      point.set(x,h-extent*.391,z);
      size.set(extent*1.26,extent*(.89+rand()*.33),extent*.81);
      matrix.compose(point,q,size);
      mesh.setMatrixAt(mesh.count++,matrix);
      if(!low&&d<153)close.setMatrixAt(close.count++,matrix);
      caster.setMatrixAt(caster.count++,matrix);
    }
    for(const mesh of groups){
      mesh.visible=mesh.count>0;
      if(!mesh.visible)continue;
      mesh.instanceMatrix.needsUpdate=true;
      mesh.computeBoundingSphere();
    }
    return true;
  };
}
