// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import {air, type Environment} from './air';
import {meadowCentre} from './flight';
import {FIELDS,type Ground} from './relief';
import {bounds} from './bounds';

export const geography = /* glsl */`
uniform sampler2D tChart,tLocal,tRegional,tPatch,tLake,tBern,tSite;
float section(vec2 p){
  return 1.-smoothstep(9200.,10000.,max(abs(p.x),abs(p.y+5000.)));
}
vec2 closeUV(vec2 p){return (p+vec2(0.,5000.))*.00005+.5;}
vec2 farUV(vec2 p){return p*.00002+.5;}
vec3 siteUV(vec2 p){
  vec2 q=vec2(0.);
  vec2 delta=vec2(2000.);
  ${FIELDS.map(([x,z],i)=>`
  if(all(lessThan(abs(p-vec2(${x}.,${z}.)),vec2(996.)))){
    delta=p-vec2(${x}.,${z}.);
    q=vec2(${i%2}.,${i>>1}.)*.5;
  }`).join('')}
  return vec3(q+.25+delta*.00025,1.-smoothstep(850.,995.,max(abs(delta.x),abs(delta.y))));
}
float meadowCover(vec2 p){
  vec3 tile=siteUV(p);
  vec3 rgb=tile.z>.5?textureLod(tSite,tile.xy,0.).rgb:textureLod(tLake,closeUV(p),0.).rgb;
  return smoothstep(-.017,.052,rgb.g-rgb.r)*(1.-smoothstep(.19,.36,rgb.b));
}
float heightAt(vec2 p){
  float blend=section(p);
  vec2 bytes=vec2(0.);
  if(blend<1.)bytes=textureLod(tRegional,farUV(p),0.).rg;
  if(blend>0.)bytes=mix(bytes,textureLod(tLocal,closeUV(p),0.).rg,blend);
  vec3 coords=siteUV(p);
  if(coords.z>0.)bytes=mix(bytes,textureLod(tPatch,coords.xy,0.).rg,coords.z);
  float h=dot(bytes,vec2(63.75,16320.));
  // Set the bed under the water, especially on distant shallow coasts.
  if(h<580.){
    vec2 q=(p+vec2(26000.,10000.))/vec2(34000.,12000.);
    float bed=textureLod(tChart,q,0.).r;
    h-=min(5.5,bed*bed*261.);
  }
  return h;
}
`;

// Keep sample locations fixed while blending to the parent triangles.
// Each odd vertex is the midpoint of a parent edge or its NE–SW diagonal.
const SIDE=16, CAPACITY=8192;
const vertices=geography+/* glsl */`
uniform vec3 uLod;
attribute vec3 patchData;
varying vec3 vDelta,vSlope;
void main(){
  float stepSize=patchData.z;
  vec2 xz=patchData.xy+position.xz*stepSize;
  float r=length(vec3(cameraPosition.xz-xz,uLod.y))/(stepSize*uLod.x);
  float height=heightAt(xz);
  vec2 edge=mod(position.xz,vec2(2.))*vec2(stepSize,-stepSize);
  if(r>uLod.z && dot(edge,edge)>.1){
    float parent=.5*(heightAt(xz-edge)+heightAt(xz+edge));
    height=mix(height,parent,smoothstep(uLod.z,.999,r));
  }
  vDelta=vec3(xz.x,height,xz.y)-cameraPosition;
  vSlope=vec3(0.);
  #ifndef MIRROR
    // A smoothed normal for metres around a launch apron. Derivatives
    // use eye-relative distances to retain millimetres at the boots.
    float strength=1.-smoothstep(163.,395.,length(vDelta));
    if(strength>.0){
      vec3 field=siteUV(xz);
      if(field.z>0.){
        vec2 dx=vec2(.00060,0.);
        vec2 dz=dx.yx;
        vec2 a=textureLod(tPatch,field.xy-dx,0.).rg-textureLod(tPatch,field.xy+dx,0.).rg;
        vec2 b=textureLod(tPatch,field.xy-dz,0.).rg-textureLod(tPatch,field.xy+dz,0.).rg;
        vec2 metres=vec2(63.75,16320.)/4.8;
        vSlope=vec3(dot(a,metres),1.,dot(b,metres))*strength*field.z;
      }
    }
  #endif
  gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*vDelta,1.);
}`;

const land = air + geography + /* glsl */`
uniform sampler2D tCrag,tGrass,tRockN,tPattern,tTexture,tTurfN;
uniform vec3 uBoots[2];
varying vec3 vDelta,vSlope;

vec3 surface(vec2 p){
  vec3 coords=siteUV(p);
  vec2 dx=dFdx(p),dy=dFdy(p);
  vec3 base=vec3(0.);
  float blend=section(p);
  if(blend<1.)base=textureGrad(tBern,farUV(p),dx*.0000131,dy*.0000131).rgb;
  if(blend>0.)base=mix(base,textureGrad(tLake,closeUV(p),dx*.0000346,dy*.0000346).rgb,blend);
  if(coords.z>0.)base=mix(base,textureGrad(tSite,coords.xy,dx*.0002,dy*.0002).rgb,coords.z);
  return base;
}

void main(){
  vec3 p=vDelta+cameraPosition;
  float dist=length(vDelta);
  vec3 base=surface(p.xz);
  vec3 normal=normalize(cross(dFdx(vDelta),dFdy(vDelta)));
  normal=normalize(normal*(1.-vSlope.y)+vSlope);
  float direct=dot(texture(tSun,gridUV(p.xz),-.55).rgb,uLight);
  #ifdef MIRROR
    if(p.y<uMirror+.35)discard;
  #else
  {
    vec2 uv=p.xz*.00421+vec2(.0026,.0047)*p.y;
    vec3 cut=texture(tCrag,uv,-.62).rgb;
    vec2 grassUV=mat2(.8,-.6,.6,.8)*p.xz;
    vec3 turf=texture(tGrass,grassUV*.0083,-.71).rgb;
    vec3 soil=texture(tPattern,uv*.41,-.51).rgb;
    float green=smoothstep(-.017,.052,base.g-base.r);
    float snow=smoothstep(.357,.695,base.b)*smoothstep(1780.,2250.,p.y);
    float rough=mix(cut.r,turf.g,green);
    base*=clamp(.784+1.46*rough+.54*(soil.r-.5)+.51*(soil.b-.5),.57,1.53);
    if(dist<5100.){
      // Two scales of broken limestone and a finer layer of alpine turf.
      // Rock faces are textured across their ledges, not from overhead.
      vec2 ledge=vec2(p.x*.76+p.z*.65,p.y*.97+p.z*.22-p.x*.16);
      vec2 seam=ledge*.018+soil.rb*.011;
      vec3 corrugation=texture(tTexture,seam,-.54).rgb;
      float greenSlope=green*smoothstep(.426,.79,normal.y+.28*(soil.r-.5));
      float rocky=(1.-greenSlope)*(1.-snow);
      vec3 stone=texture(tCrag,seam,-.59).rgb;
      float grit=dot(stone,vec3(.25,.55,.2));
      vec2 flank=vec2(p.x*.71-p.z*.69,p.y+p.z*.19+p.x*.26);
      float stratum=texture(tTexture,flank*vec2(.007,.023),-.72).b;
      float far=1.-smoothstep(1380.,4980.,dist);
      base*=mix(1.,clamp(.655+grit*2.27+.63*(stratum-.401)+.61*(corrugation.b-.415),.43,1.79),far*rocky);
      // On steep meadows the vertical axis of the cliff breaks up the
      // stretch of the top-down survey. Small scree fans follow the strata.
      float scarp=(1.-smoothstep(.50,.92,normal.y))*(1.-snow)*far;
      vec3 slab=texture(tCrag,flank*.0301+soil.rg*.038,-.78).rgb;
      float split=smoothstep(.09,.55,.21+.89*(stratum-.45)+.45*(corrugation.b-.56)+.62*(soil.r-.5));
      float crags=scarp*(.16+.65*split);
      vec3 broken=mix(slab*.93,stone*1.02,.37)*vec3(.934,.978,1.065);
      base=mix(base*mix(1.,clamp(.631+2.18*slab.g, .47,1.36),scarp),broken,crags);
      if(dist<1280.){
        vec2 fst=ledge*.078;
        vec3 face=texture(tCrag,fst,-.39).rgb;
        vec2 sod=p.xz*.107+.067*soil.rb;
        vec3 meadow=texture(tGrass,sod,-.44).rgb;
        vec3 bump=texture(tRockN,fst).rgb*2.-1.;
        if(dist<340.)bump=mix(bump,texture(tTurfN,sod,-.55).rgb*2.-1.,greenSlope*(1.-smoothstep(115.,322.,dist)));
        vec3 small=normalize(normal+vec3(bump.x*.376,0.,bump.y*.376)*(.29+.91*rocky));
        float near=1.-smoothstep(95.,1190.,dist);
        float echo=smoothstep(0.,.205,direct);
        direct=mix(direct,echo*max(0.,dot(small,uSun)),.68*near);
        float pasture=clamp(.358+3.7*meadow.g,.44,1.78);
        float rock=clamp(.32+3.74*dot(face,vec3(.25,.55,.2)),.31,1.83);
        base*=mix(1.,mix(pasture,rock,rocky),near*(1.-snow));
        vec3 pigment=mix(meadow*vec3(.901,1.26,.664),face*vec3(.935,.95,1.011),rocky);
        float plants=smoothstep(.02,.09,base.g-base.r);
        float slope=1.-smoothstep(.58,.81,normal.y);
        base=mix(base,pigment,near*.53*max(plants,slope)*(1.-snow));
        // Break up the metre-scale survey between the grass blades and the
        // broad pasture. Keep the two projections independent on steep faces.
        vec3 tuft=texture(tGrass,grassUV*.031+.042*soil.rb,-.69).rgb;
        float clumps=texture(tTexture,grassUV*.053+tuft.rg*.063,-.52).b;
        float cover=greenSlope*near*(1.-snow);
        float dry=smoothstep(.44,.74,clumps+.6*(tuft.g-.17));
        base*=mix(vec3(1.),mix(vec3(.88,.96,.91),vec3(1.19,1.,.83),dry)*
          clamp(.54+2.73*tuft.g+.69*(clumps-.42),.55,1.48),cover);
        // Keep sunlit firn below the shoulder of the film response. Wind
        // packs the surface into irregular ridges with a blue lee side.
        if(snow>.002){
          vec2 q=mat2(.8,.6,-.6,.8)*p.xz;
          vec4 drift=texture(tTexture,q*vec2(.0042,.015)+soil.rg*.021,-.39);
          vec4 flake=texture(tTexture,q*vec2(.045,.109)+drift.rg*.004,-.55);
          vec2 crystals=(drift.rg-.5)*.64+(flake.rg-.5)*.49;
          vec3 facet=normalize(normal+vec3(.8*crystals.x+.6*crystals.y,0.,.8*crystals.y-.6*crystals.x));
          float pack=.929+.25*(drift.a-.5)+.172*(flake.b-.5)+.091*(stratum-.44);
          vec3 firn=vec3(.523,.589,.675)*pack;
          firn*=.77+.23*clamp(base.b,.52,1.13);
          base=mix(base,firn,snow*near);
          float facing=dot(facet,uSun);
          direct=mix(direct,echo*sat(facing+.045*(drift.a-.51)),near*snow);
        }
        // Up close, grass, gravel and snow retain their own grain even
        // where the overhead survey is in shade or under a cloud.
        float nearFoot=1.-smoothstep(17.,178.,dist);
        if(nearFoot>.0){
          vec4 grain=texture(tTexture,p.xz*vec2(.286,.357));
          vec3 rockDust=texture(tCrag,p.xz*.58).rgb;
          vec3 shortTurf=texture(tGrass,p.xz*.771+soil.rb*.083).rgb;
          float streak=.80+.95*(grain.b-.21);
          vec3 grit=mix(rockDust,shortTurf*vec3(.86,1.21,.75),greenSlope);
          float fibre=dot(grit,vec3(.26,.62,.12));
          float roughness=clamp((.57+3.76*fibre)*streak,.41,1.52);
          float pebbles=smoothstep(.59,.74,grain.b+.059*grain.a);
          vec3 gravel=min(vec3(.481),rockDust*1.39+.012);
          vec3 soil=mix(base*roughness,gravel,pebbles*.78);
          vec3 ice=base*(.881+.169*grain.a+.102*grain.y+.069*(grain.b-.51));
          base=mix(base,mix(soil,ice,snow),.83*nearFoot);
          vec3 detailNormal=normalize(normal+vec3(grain.r-.5,.0,grain.g-.5)*(.47-.21*snow));
          vec2 blades=texture(tTurfN,p.xz*.52,-.45).rg*2.-1.;
          detailNormal=normalize(detailNormal+vec3(blades.x,0.,blades.y)*greenSlope*(1.-snow)*.577);
          direct=mix(direct,max(0.,dot(detailNormal,uSun))*echo,(.62-.41*snow)*nearFoot);
          float frost=snow*pow(grain.a,12.)*nearFoot;
          base+=vec3(.71,.82,.98)*frost*echo;
        }
        direct*=1.-.91*wingShadow(p);
        // Ground contact follows the actual sole of each moving boot.
        vec3 local=p-uPilot;
        if(dot(local,local)<4.){
          vec2 forward=vec2(sin(uHeading),-cos(uHeading));
          for(int i=0;i<2;i++){
            vec3 offset=local-uBoots[i];
            offset.xz-=forward*clamp(dot(offset.xz,forward),-.09,.09);
            base*=.47+.53*smoothstep(.02,.205,length(offset));
          }
        }
        vec2 goal=p.xz-vec2(${meadowCentre.x}.,${meadowCentre.z}.);
        float radius=length(goal);
        if(radius<15.){
          float rim=abs(radius-11.);
          float mark=1.-smoothstep(.52,.89,rim);
          float red=step(0.,sin(atan(goal.y,goal.x)*6.));
          base=mix(base,mix(vec3(.89,.875,.822),vec3(.928,.143,.019),red),.84*mark);
          base=mix(base,vec3(.97,.144,.022),1.-smoothstep(1.58,1.79,radius));
        }
      }
    }
  }
  if(dist<2740.)direct*=contact(p);
  #endif
  vec3 lighting=uFill+uBeam*(direct*shadow(p));
  gl_FragColor=vec4(grade(haze(base*lighting,p)),1.);
  #include <colorspace_fragment>
}`;

export class Alps {
  private readonly patches=new T.InstancedBufferAttribute(new Float32Array(CAPACITY*3),3);
  private readonly geometry=new T.InstancedBufferGeometry();
  private readonly bounds=new T.Box3();
  private readonly frustum=new T.Frustum();
  private readonly proj=new T.Matrix4();
  private readonly eye=new T.Vector3();
  private readonly lod=new T.Vector3();
  private count=0;
  private readonly smallGrid:T.PlaneGeometry;
  private readonly grid:T.PlaneGeometry;
  private readonly surface:T.Mesh;
  private readonly material:T.ShaderMaterial;
  private readonly mirror:T.ShaderMaterial;

  private readonly heights:ReturnType<typeof bounds>;

  constructor(scene:T.Scene,env:Environment,ground:Ground) {
    this.heights=bounds(ground);
    const grid=(size:number)=>new T.PlaneGeometry(size,size,size,size).rotateX(-Math.PI/2).translate(size/2,0,size/2);
    this.grid=grid(SIDE);
    this.smallGrid=grid(SIDE/2);
    this.patches.setUsage(T.DynamicDrawUsage);
    this.geometry.setAttribute('position',this.grid.attributes.position);
    this.geometry.setIndex(this.grid.index);
    this.geometry.setAttribute('patchData',this.patches);
    const surface={uniforms:{...env,uLod:{value:this.lod}},vertexShader:vertices,fragmentShader:land};
    this.material=new T.ShaderMaterial(surface);
    this.mirror=new T.ShaderMaterial({...surface,defines:{MIRROR:1}});
    this.surface=new T.Mesh(this.geometry,this.material);
    this.surface.frustumCulled=false;
    scene.add(this.surface);
  }

  private side=SIDE;
  get resources(){return [this.grid,this.smallGrid,this.material,this.mirror]}
  update(camera:T.PerspectiveCamera,clearance=0,range=122,mirror=false) {
    const grid=range<62?this.smallGrid:this.grid;
    this.side=grid.parameters.width;
    this.geometry.setAttribute('position',grid.attributes.position);
    this.geometry.setIndex(grid.index);
    this.surface.material=mirror?this.mirror:this.material;
    this.eye.copy(camera.position);
    this.frustum.setFromProjectionMatrix(this.proj.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    // A child tile abuts a neighbour at most sqrt(2)*side parent
    // samples away from the split radius. Don't start moving the parent
    // until every vertex on the finer edge can land on its original grid.
    const start=Math.max(.705,.501+Math.SQRT2*this.side/range);
    this.lod.set(range,clearance*.65,start);
    this.count=0;
    this.select(-40960,-40960,81920/this.side);
    this.geometry.instanceCount=this.count;
    this.patches.clearUpdateRanges();
    this.patches.addUpdateRange(0,this.count*3);
    this.patches.needsUpdate=true;
  }

  private select(x:number,z:number,step:number){
    const size=this.side*step, half=size*.5;
    const [bottom,top]=this.heights(x,z,size);
    this.bounds.min.set(x,bottom,z);
    this.bounds.max.set(x+size,top,z+size);
    if(!this.frustum.intersectsBox(this.bounds))return;
    const dx=Math.max(0,Math.abs(x+half-this.eye.x)-half);
    const dz=Math.max(0,Math.abs(z+half-this.eye.z)-half);
    if(step>1.25 && dx*dx+dz*dz+this.lod.y**2 < (this.lod.x*step*.5)**2){
      this.select(x,z,step*.5);
      this.select(x+half,z,step*.5);
      this.select(x,z+half,step*.5);
      this.select(x+half,z+half,step*.5);
    }else this.patches.setXYZ(this.count++,x,z,step);
  }
}
