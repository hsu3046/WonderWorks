// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import type {Districts} from './districts';
import type {Sun} from './sun';
import {air,type Environment} from './air';

// One simple gable for each oriented footprint. Ridge direction follows
// the survey's long edge. Large sheds have shallower, metal roofs.
function cottage(){
  const xy:number[]=[], sides:number[]=[];
  function face(i:number,...corners:number[][]) {
    for(const k of corners.length===4 ? [0,1,2,2,3,0] : [0,1,2]){
      xy.push(...corners[k]);sides.push(i);
    }
  }
  for(const s of [-1,1]){
    face(0,[s,0,1],[s,1,1],[s,1,-1],[s,0,-1]);
    face(0,[s,1,1],[s,2,0],[s,1,-1]);
    face(1,[-1,0,s],[1,0,s],[1,1,s],[-1,1,s]);
    face(s<0?2:3,[-1,1,s],[1,1,s],[1,2,0],[-1,2,0]);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(xy,3));
  g.setAttribute('face',new T.Float32BufferAttribute(sides,1));
  return g;
}
const vertexShader=/* glsl */`
  uniform vec3 uPilot;
  uniform float uVillageRange;
  attribute vec4 site,plan;
  attribute float face;
  varying vec3 vPlace,vNormal,vLocal;
  varying vec2 vWall,vSection;
  varying float vSeed,vRoof,vHeight;
  void main(){
    float shed=smoothstep(7.,14.,plan.y);
    float pitch=min(plan.z*.34,plan.y*.56)*(1.-.97*shed);
    float eave=plan.z-pitch;
    vec3 p=position;
    p.xz*=plan.xy;
    vec3 normal=face<.5?vec3(position.x,0.,0.):vec3(0.,0.,position.z);
    if(face>1.5){
      // Both triangles of a roof face have the same slope.
      normal=vec3(0.,1.,(face<2.5?-1.:1.)*pitch/plan.y);
      p.xz+=position.xz*.39;
    }
    p.y=position.y<.5?-min(19.,4.+plan.x*.45):(position.y>1.5?plan.z:eave);
    vLocal=p;
    vWall=vec2(face<.5?p.z:p.x,p.y);
    vSection=vec2(face<.5?plan.y:plan.x,eave);
    mat2 angle=mat2(cos(plan.w),sin(plan.w),-sin(plan.w),cos(plan.w));
    p.xz=angle*p.xz;
    normal.xz=angle*normal.xz;
    vNormal=normal;
    vSeed=site.w*(1.-.79*shed);vRoof=face;vHeight=plan.z;
    float fade=smoothstep(.67,1.,distance(uPilot,site.xyz)/uVillageRange);
    vPlace=site.xyz+p*(1.-fade);
    gl_Position=projectionMatrix*viewMatrix*vec4(vPlace,1.);
  }`;
const fragmentShader=air+/* glsl */`
  varying vec3 vPlace,vNormal,vLocal;
  varying vec2 vWall,vSection;
  uniform sampler2D tPattern;
  varying float vSeed,vRoof,vHeight;
  void main(){
    float dist=length(vPlace-cameraPosition);
    vec3 n=normalize(vNormal);
    float a=fract(13.65*vSeed);
    vec3 wall=mix(vec3(.297,.221,.139),vec3(.707,.695,.617),a);
    vec3 wood=mix(vec3(.095,.051,.029),vec3(.22,.111,.062),fract(a*8.1));
    vec3 roof=mix(vec3(.073,.068,.057),vec3(.241,.091,.042),vSeed);
    if(vSeed<.21)roof=mix(vec3(.129,.152,.159),vec3(.36,.368,.369),a);
    vec3 c;
    float detail=1.-smoothstep(255.,808.,dist);
    float grainSize=length(fwidth(vLocal));
    float closeness=1.-smoothstep(.12,.66,grainSize);
    float patina=texture(tPattern,(vLocal.xz+vLocal.y*.76)*.021+vSeed).b;
    float hood=1.;
    if(vRoof>1.5){
      c=roof*(.96+.04*sin(vLocal.x*13.51));
      if(detail>.0){
        vec2 course=vLocal.xz*vec2(4.18,2.91);
        float tile=fract(course.x+.5*floor(course.y));
        float valley=1.-smoothstep(.05,.17,min(tile,1.-tile));
        float lap=1.-smoothstep(.02,.158,fract(course.y));
        c*=1.-(.26*valley+.25*lap)*closeness;
        c*=1.+(patina-.5)*.46*detail;
        float ridge=1.-smoothstep(.135,.31,abs(vLocal.z));
        c=mix(c,roof*1.34,ridge*detail);
      }
      vec3 lo=normalize(vPlace-cameraPosition);
      float shine=pow(max(0.,dot(reflect(lo,n),uSun)),37.);
      c+=uBeam*shine*.098;
    }else{
      // Lay the windows out in whole bays between the measured corners.
      // Some of the shorter buildings are timber over white plaster.
      vec2 span=vec2(vSection.x*2.,vSection.y);
      vec2 bays=max(vec2(1.),floor(span/vec2(2.996+.44*vSeed,3.09)+.5));
      vec2 grid=(vWall+vec2(vSection.x,0.))*bays/span;
      vec2 uv=fract(grid)-.5;
      float timber=step(.54,vSeed)*(1.-smoothstep(8.,15.,vSection.x));
      float top=step(.93,min(grid.y,max(bays.y-1.,.0)));
      wall=mix(wall,wood,top*timber);
      c=wall*.806;
      if(detail>.0){
        float trim=smoothstep(.0,.065,abs(uv.y+.5));
        float reveal=1.-smoothstep(-.033,.035,max(abs(uv.x)-.269,abs(uv.y)-.302));
        float pane=1.-smoothstep(-.02,.024,max(abs(uv.x)-.211,abs(uv.y)-.223));
        float bars=1.-smoothstep(.012,.032,min(abs(uv.x),abs(uv.y-.076)));
        float paneId=fract(dot(floor(grid),vec2(.381,.713))+a*11.49);
        vec3 sash=mix(vec3(.22,.178,.137),vec3(.629,.636,.605),timber*top);
        vec3 glazing=mix(vec3(.018,.029,.046),vec3(.094,.147,.163),paneId);
        glazing+=uFill*.53*pow(1.-abs(dot(n,normalize(cameraPosition-vPlace))),3.);
        glazing*=.79+.61*smoothstep(-.26,.17,uv.y);
        glazing=mix(glazing,sash,bars*closeness);
        float shutter=step(.29,abs(uv.x))*step(abs(uv.x),.433)*step(abs(uv.y),.27);
        vec3 cladding=wall*(.971+.24*(patina-.5));
        cladding*=1.-timber*top*closeness*.153*abs(sin(13.3*grid.y*3.14159));
        cladding=mix(cladding,wood,shutter*.84*(1.-smoothstep(8.,14.,vSection.x)));
        cladding=mix(cladding,sash,reveal*.61);
        cladding=mix(cladding,glazing,pane);
        cladding*=.86+.14*trim;
        float balcony=step(.68,fract(vSeed*3.9))*step(.95,grid.y)*step(.347,abs(uv.y));
        float rails=smoothstep(.21,.78,sin(41.*uv.x))*.48+.39;
        cladding=mix(cladding,wood*rails,balcony*.84*closeness);
        float cornice=smoothstep(vSection.y-.59,vSection.y-.11,vLocal.y);
        hood=1.-detail*.78*cornice;
        cladding*=1.-.31*cornice;
        c=mix(c,cladding,detail);
      }
      c*=.496+.5*smoothstep(.02,.507,vLocal.y/vHeight);
    }
    float beam=shadow(vPlace)*openSky(vPlace)*hood;
    if(dist<2100.&&uMirror==0.)beam*=contact(vPlace+n*.43);
    vec3 rgb=c*(uFill+uBeam*(max(0.,dot(n,uSun))*beam));
    gl_FragColor=vec4(grade(haze(rgb,vPlace)),1.);
    #include <colorspace_fragment>
  }`;

export function villages(scene:T.Scene,env:Environment,sun:Sun,towns:Districts){
  const blocks: {mesh:T.Mesh;shape:T.Mesh;bounds:T.Sphere}[]=[];
  const house=cottage();
  const uniforms={...env,uVillageRange:{value:7100}};
  const material=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,side:T.DoubleSide});
  const depth=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader:'void main(){gl_FragColor=vec4(0.);}',side:T.DoubleSide,colorWrite:false});
  for(const cell of towns.cells.values()){
    const sites:number[]=[],plans:number[]=[];
    const box=new T.Box3();
    const point=new T.Vector3();
    for(const p of cell){
      sites.push(p.x,p.y,p.z,p.seed);plans.push(p.width,p.depth,p.height,p.angle);
      box.expandByPoint(point.set(p.x,p.y,p.z));
    }
    const g=new T.InstancedBufferGeometry();
    g.setAttribute('position',house.attributes.position);
    g.setAttribute('face',house.attributes.face);
    g.setAttribute('site',new T.InstancedBufferAttribute(new Float32Array(sites),4));
    g.setAttribute('plan',new T.InstancedBufferAttribute(new Float32Array(plans),4));
    g.instanceCount=cell.length;
    g.boundingSphere=box.expandByScalar(55).getBoundingSphere(new T.Sphere());
    const mesh=new T.Mesh(g,material);
    const shape=new T.Mesh(g,depth);
    scene.add(mesh);sun.casters.add(shape);
    blocks.push({mesh,shape,bounds:g.boundingSphere});
  }
  return (eye:T.Vector3,compact:boolean)=>{
    const range=compact?3800:7100;
    uniforms.uVillageRange.value=range;
    for(const {mesh,shape,bounds} of blocks){
      const d=bounds.distanceToPoint(eye);
      shape.visible=d<2340;
      mesh.visible=d<range+50;
    }
  };
}
