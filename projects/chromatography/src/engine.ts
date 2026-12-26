// SPDX-License-Identifier: GPL-3.0-only · © 2026 AIB Inc.
import {
  CustomBlending, NormalBlending, AddEquation, OneFactor, DynamicDrawUsage, Camera, Mesh, Scene,
  InstancedBufferAttribute, InstancedBufferGeometry, Float32BufferAttribute, Vector2, Vector3,
  WebGLRenderer, WebGLRenderTarget, HalfFloatType, LinearFilter, NearestFilter, ShaderMaterial, GLSL3, Vector4,
  type Texture,
} from 'three';
import {pass, Passes} from '../runtime/flow';
import {settled} from '../runtime/quality';
import {rgb, type Formula} from './mix.ts';
import {papers, type Paper} from './catalog.ts';
import makePaper from './shaders/paper.glsl?raw';
import stampVert from './shaders/stamp.vert?raw';
import stampFrag from './shaders/stamp.frag?raw';
import exchange from './shaders/flux.glsl?raw';
import advance from './shaders/step.glsl?raw';
import pull from './shaders/pull.glsl?raw';
import {flight,fallHeight,type Drop} from './drop.ts';
import bead from './shaders/air.glsl?raw';
import read from './shaders/read.glsl?raw';
import shimmer from './shaders/shimmer.glsl?raw';

export const WIDTH=1200, HEIGHT=900, HZ=32;
export const capacity=2048;
// Coordinates are in paper units, y down, irrespective of zoom, DPR and layout.
type Footprint = [x:number,y:number,radius:number,angle:number,dye:number,water:number,aspect:number,
  shape:number,vx:number,vy:number,seed:number,hairs:number];
// 12 entries are still valid for the original local drafts and dry study plates.
// New moving marks can carry a preceding sweep through a wet pool.
type Sweep = [...Footprint, dilution:number, pickup:number, dx:number, dy:number];
export type StrokeMark=[...Footprint, dilution:number];
type Landing=[...StrokeMark, inner:number, outer:number];
export type Dab = Footprint | StrokeMark | Sweep | Landing;
export type Impression = {ink: Formula; marks: Dab[]};
const field = (width:number,height:number,count:number) => new WebGLRenderTarget(width,height,{
  count, type:HalfFloatType, magFilter:LinearFilter, minFilter:LinearFilter,
  depthBuffer:false, stencilBuffer:false, generateMipmaps:false,
});
const texture = () => ({value:null as null|Texture});
// Geometry and water vary within a stroke. The formula stays constant for
// a whole impression, even when the study includes both nib and brush marks.
const attributes=['mark','load','motion','dilution'];
const batchBuffer=(name:string)=>{
  const size=name==='dilution'?1:4;
  return new InstancedBufferAttribute(new Float32Array(capacity*size),size).setUsage(DynamicDrawUsage);
};

/** Shared face values conserve water and dissolved ink, including at a receding front. */
export class Press {
  private readonly renderer:WebGLRenderer;
  private readonly passes:Passes;
  private readonly geometry=new InstancedBufferGeometry();
  private readonly stamps=attributes.map(batchBuffer);
  private readonly stampScene=new Scene();
  private readonly camera=new Camera();
  private readonly inkBrush:ShaderMaterial;
  private readonly finishBrush:ShaderMaterial;
  private readonly washBrush:ShaderMaterial;
  private readonly mesh:Mesh<InstancedBufferGeometry,ShaderMaterial>;
  private readonly film;
  private readonly surface;
  private readonly flux;
  private readonly pores;
  private readonly tooth;
  private readonly uniforms;
  private readonly transport;
  private readonly pull;
  private readonly stain;
  private readonly chemistry;
  private readonly absorb;
  private readonly compose;
  private readonly capture;
  private readonly reflection;
  private readonly highlights=new WebGLRenderTarget(1,1,{
    count:2,depthBuffer:false,stencilBuffer:false,generateMipmaps:false,
    minFilter:NearestFilter,magFilter:NearestFilter
  });
  private hasFlakes=false;
  get hasShimmer(){return this.hasFlakes&&!this.uniforms.uBack.value}
  private readonly air;
  private readonly gl:WebGL2RenderingContext;
  private readonly paperTexture;
  private sheet?:Paper;
  private front=0;
  private query:WebGLQuery|null=null;
  private readonly probe;
  private shaderError='';
  private readonly box={x:0,y:0,r:0,b:0};
  private readonly width:number;
  private readonly height:number;
  private bounded=false;
  constructor(canvas:HTMLCanvasElement) {
    const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,preserveDrawingBuffer:true,depth:false,stencil:false});
    if(!gl||!(gl.getExtension('EXT_color_buffer_float')||gl.getExtension('EXT_color_buffer_half_float'))
      ||gl.getParameter(gl.MAX_DRAW_BUFFERS)<4)throw Error('WebGL 2 floating-point render targets unavailable');
    this.gl=gl;
    const renderer=this.renderer=new WebGLRenderer({canvas,context:gl,alpha:false,antialias:false});
    renderer.autoClear=false;
    renderer.setClearColor(0,0);
    renderer.debug.onShaderError=(ctx,program,vs,fs)=>{
      this.shaderError=[ctx.getProgramInfoLog(program),ctx.getShaderInfoLog(vs),ctx.getShaderInfoLog(fs)].filter(Boolean).join(' ')||'Shader unavailable';
    };
    this.passes=new Passes(renderer);
    const small=matchMedia('(max-width: 700px)').matches;
    const w=this.width=small?816:1200, h=this.height=w*3/4;
    this.film=[field(w,h,4),field(w,h,4)];
    this.surface=[field(w,h,4),field(w,h,4)];
    this.flux=field(w,h,2);
    // Attachment 1 records pen dose, wicking and penetration weighted by
    // dye mass, and the total dose. Mixtures retain these properties locally.
    // Attachment 2 is the embedded part of the bound stain (RGB optical
    // density and dye amount). It is never added to the total a second time.
    this.pores=[field(w,h,3),field(w,h,3)];
    this.tooth=new WebGLRenderTarget(small?1776:2400,small?1332:1800,{depthBuffer:false,stencilBuffer:false});
    const u=this.uniforms={
      uGrid:{value:new Vector2(w,h)}, uSize:{value:new Vector2(WIDTH,HEIGHT)}, uScale:{value:w/WIDTH},
      uBead:{value:new Vector4()},uDropInk:{value:new Vector3()},uRaise:{value:fallHeight},
      uTuft:{value:new Vector4()},uDrag:{value:new Vector2()},uCopy:{value:false},
      uWater:texture(),uPores:texture(),uOrigin:texture(),uInside:texture(),uNextDry:texture(),uNextWater:texture(),uSlow:texture(),uFast:texture(),uDry:texture(),
      uGlint:texture(),uMica:texture(),uTraits:texture(),uFringe:texture(),
      uPaper:{value:this.tooth.texture},uFlux:{value:this.flux.textures[0]},uDyeFlux:{value:this.flux.textures[1]},
      uGrain:{value:new Vector4()},uUptake:{value:0},uResponse:{value:new Vector2()},
      uWashSlow:{value:new Vector4()},uWashFast:{value:new Vector3()},
      uPenSlow:{value:new Vector4()},uPenFast:{value:new Vector3()},
      uSheenDose:{value:new Vector4()},uPowderDose:{value:new Vector4()},
      uComposition:{value:new Vector4()},uEdgeDose:{value:new Vector4()},
      uRetention:{value:1},uWick:{value:0},uTooth:{value:0},uReflect:{value:0},uBleed:{value:0},uGhost:{value:0},
      uStock:{value:new Vector3()},uView:{value:new Vector3(.5,.5,1)},uLight:{value:new Vector2(-.34,.36)},
      uRuling:{value:0},uBack:{value:false},uBlot:{value:false},uDt:{value:0},uFlowStep:{value:1},uTilt:{value:new Vector2()},
    };
    const brush=(layer:'ink'|'finish'|'water')=>new ShaderMaterial({
      glslVersion:GLSL3,uniforms:u, vertexShader:stampVert, fragmentShader:stampFrag,defines:layer==='finish'?{FINISH:1}:layer==='water'?{PORES:1}:{},
      transparent:true,depthWrite:false,depthTest:false,blending:CustomBlending,
      blendEquation:AddEquation,blendSrc:OneFactor,blendDst:OneFactor,toneMapped:false
    });
    this.geometry.setAttribute('position',new Float32BufferAttribute([-1,-1,0,1,-1,0,-1,1,0,1,1,0],3));
    // The paper uses y down. Reverse the triangle winding before the y flip in stamp.vert.
    this.geometry.setIndex([0,2,1,2,3,1]);
    attributes.forEach((name,i)=>this.geometry.setAttribute(name,this.stamps[i]));
    this.inkBrush=brush('ink');this.finishBrush=brush('finish');this.washBrush=brush('water');
    this.mesh=new Mesh(this.geometry,this.inkBrush);
    this.mesh.frustumCulled=false;
    this.stampScene.add(this.mesh);
    this.paperTexture=pass(makePaper,u);
    this.transport=pass(exchange,u);
    this.pull=[pass(pull,u),pass('#define FINISH 1\n'+pull,u),pass('#define PORES 1\n'+pull,u)];
    this.stain=pass(advance,u);
    this.chemistry=pass('#define FINISH 1\n'+advance,u);
    this.absorb=pass('#define PORES 1\n'+advance,u);
    this.compose=pass(read,u);
    this.capture=pass('#define FACETS 1\n'+read,u);
    this.reflection=pass(shimmer,{
      uPicture:{value:this.highlights.textures[0]},uFacets:{value:this.highlights.textures[1]},
      uView:u.uView,uSeconds:{value:0}
    });
    this.air=pass(bead,u);this.air.transparent=true;this.air.blending=NormalBlending;
    this.probe=pass(`
      uniform sampler2D uWater,uPores;
      layout(location=0) out vec4 emptyCell;
      layout(location=1) out vec4 emptyDye;
      void main(){
        ivec2 p=ivec2(gl_FragCoord.xy);
        vec4 paper=texelFetch(uPores,p,0);
        if(texelFetch(uWater,p,0).x<.003&&paper.b<.0005&&paper.a<.0005)discard;
        emptyCell=emptyDye=vec4(0.);
      }`,u);
    this.clear();
  }

  async prepare() {
    for(const target of [this.film[0],this.surface[0],this.pores[0],this.tooth,this.flux]){
      this.renderer.setRenderTarget(target);
      if(this.gl.checkFramebufferStatus(this.gl.FRAMEBUFFER)!==this.gl.FRAMEBUFFER_COMPLETE)
        throw Error('Floating-point framebuffer unavailable');
    }
    this.renderer.setRenderTarget(null);
    this.stock(this.sheet??papers[0]);
    this.step(1/HZ);
    this.draw();
    await this.finish();
  }
  async finish(){
    await settled(this.gl);
    if(this.shaderError)throw Error(this.shaderError);
    if(this.gl.isContextLost())throw Error('Graphics device unavailable');
  }
  stock(page:Paper){
    if(page===this.sheet)return;
    const u=this.uniforms;
    const {seed,length,angle,variation}=page.grain;
    u.uGrain.value.set(seed,length,angle,variation);
    u.uUptake.value=page.uptake;
    u.uStock.value.fromArray(rgb(page.hex));
    u.uTooth.value=page.tooth;u.uReflect.value=page.reflect;u.uRetention.value=page.retention;
    u.uWick.value=page.wick;u.uGhost.value=page.ghost;u.uBleed.value=page.bleed;
    // Regenerate on a stock change only. Undo and replay return to the same fibres.
    this.passes.draw(this.paperTexture,this.tooth);
    this.sheet=page;
  }
  set ruling(n:number){this.uniforms.uRuling.value=n;}
  set back(on:boolean){this.uniforms.uBack.value=on;}
  light(x:number,y:number){this.uniforms.uLight.value.set(x,y);}
  view(x:number,y:number,zoom:number){this.uniforms.uView.value.set(x,1-y,1/zoom);}
  resize(width:number,height:number){
    const canvas=this.renderer.domElement;
    if(canvas.width!==width||canvas.height!==height)this.renderer.setSize(width,height,false);
  }
  private bind(){
    const u=this.uniforms;
    [u.uWater.value,u.uSlow.value,u.uFast.value,u.uDry.value]=this.film[this.front].textures;
    [u.uPores.value,u.uOrigin.value,u.uInside.value]=this.pores[this.front].textures;
    [u.uGlint.value,u.uMica.value,u.uTraits.value,u.uFringe.value]=this.surface[this.front].textures;
  }
  private cancelProbe(){
    if(this.query)this.gl.deleteQuery(this.query);
    this.query=null;
  }
  // Asynchronous occlusion query. Once no wet cells remain the frame loop can
  // sleep. The scratch flux texture is recomputed unconditionally on the next tick.
  checkDry(){
    const gl=this.gl;
    if(this.query){
      if(!gl.getQueryParameter(this.query,gl.QUERY_RESULT_AVAILABLE))return false;
      const wet=gl.getQueryParameter(this.query,gl.QUERY_RESULT);
      this.cancelProbe();
      if(!wet)return true;
    }
    this.query=gl.createQuery();
    if(this.query){
      gl.beginQuery(gl.ANY_SAMPLES_PASSED,this.query);
      this.passes.draw(this.probe,this.flux);
      gl.endQuery(gl.ANY_SAMPLES_PASSED);
    }
    return false;
  }
  clear(){
    this.hasFlakes=false;
    this.cancelProbe();
    this.front=0;
    for(const target of [...this.film,...this.surface,...this.pores,this.flux]){
      target.scissorTest=false;
      this.renderer.setRenderTarget(target);
      this.renderer.clear(true,false,false);
    }
    this.renderer.setRenderTarget(null);
    this.bounded=false;
    this.bind();
  }
  private include(mark:Dab){
    const [x,y,r]=mark, span=r*1.7*Math.max(1,mark[6])+3;
    const q=this.width/WIDTH,b=this.box;
    if(!this.bounded){b.x=this.width;b.y=this.height;b.r=b.b=0;this.bounded=true;}
    b.x=Math.min(b.x,Math.floor((x-span)*q)); b.y=Math.min(b.y,Math.floor((HEIGHT-y-span)*q));
    b.r=Math.max(b.r,Math.ceil((x+span)*q)); b.b=Math.max(b.b,Math.ceil((HEIGHT-y+span)*q));
  }
  // Use the other side of each ping-pong pair as scratch, only under the
  // travelling brush. Copy the modified patch back without advancing time.
  private sweep(mark:Sweep){
    const [x,y,r]=mark,q=this.width/WIDTH;
    const dx=Math.round(mark[14]*q),dy=Math.round(-mark[15]*q);
    if(!dx&&!dy)return;
    const u=this.uniforms,cx=x*q-dx,cy=(HEIGHT-y)*q-dy,radius=r*q;
    u.uTuft.value.set(cx,cy,radius,mark[13]);u.uDrag.value.set(dx,dy);
    const span=Math.ceil(radius*1.12)+2;
    const left=Math.max(0,Math.floor(cx+Math.min(0,dx))-span);
    const low=Math.max(0,Math.floor(cy+Math.min(0,dy))-span);
    const right=Math.min(this.width,Math.ceil(cx+Math.max(0,dx))+span);
    const top=Math.min(this.height,Math.ceil(cy+Math.max(0,dy))+span);
    if(right<=left||top<=low)return;
    this.include(mark);
    const b=this.box;
    b.x=Math.min(b.x,left);b.y=Math.min(b.y,low);b.r=Math.max(b.r,right);b.b=Math.max(b.b,top);
    for(let pass=0;pass<2;pass++){
      const next=1-this.front;
      u.uCopy.value=pass===1;
      const fields=[this.film[next],this.surface[next],this.pores[next]];
      for(let i=0;i<fields.length;i++){
        const target=fields[i];
        target.scissorTest=true;target.scissor.set(left,low,right-left,top-low);
        this.passes.draw(this.pull[i],target);
      }
      this.front=next;this.bind();
    }
    u.uCopy.value=false;
  }
  deposit({marks,ink}:Impression){
    this.cancelProbe();
    // Splitting on the recorded mark keeps pickup order invariant even if
    // replay has combined several pointer events into a single command.
    let start=0;
    for(let i=0;i<marks.length;i++){
      const mark=marks[i];
      if(mark.length!==16)continue;
      if(i>start)this.stamp(marks.slice(start,i),ink);
      this.sweep(mark);start=i;
    }
    if(start<marks.length)this.stamp(start?marks.slice(start):marks,ink);
  }
  private stamp(marks:Dab[],ink:Formula){
    if(!this.hasFlakes&&ink.mica.some(v=>v>0)&&marks.some(m=>m[4]>0))this.hasFlakes=true;
    const {od,fast,penOD,penFast,seconds}=ink;
    const u=this.uniforms;
    u.uResponse.value.set(ink.paper[0],ink.paper[this.sheet?.officeStudy?2:1]);
    u.uWashSlow.value.set(od[0]-fast[0],od[1]-fast[1],od[2]-fast[2],seconds);
    u.uPenSlow.value.set(penOD[0]-penFast[0],penOD[1]-penFast[1],penOD[2]-penFast[2],seconds);
    u.uWashFast.value.fromArray(fast);
    u.uPenFast.value.fromArray(penFast);
    u.uSheenDose.value.fromArray(ink.sheen);
    u.uPowderDose.value.fromArray(ink.mica);
    u.uComposition.value.fromArray(ink.traits);
    u.uEdgeDose.value.fromArray(ink.fringe);
    const [location,load,impulse,dilution]=this.stamps;
    const renderer=this.renderer;
    for(let start=0;start<marks.length;start+=capacity){
      const count=Math.min(marks.length-start,capacity);
      for(let i=0;i<count;i++){
        const dab=marks[start+i];
        this.include(dab);
        const [x,y,r,angle,dye,water,aspect,shape,vx,vy,seed,hairs]=dab;
        location.setXYZW(i,x,y,r,angle);
        const impact=dab.length===15;
        load.setXYZW(i,dye,water,aspect,impact?6:shape);
        impulse.setXYZW(i,impact?dab[13]:vx,impact?dab[14]:vy,seed,hairs);
        dilution.setX(i,dab[12]??(shape===3||dye===0?1:0));
      }
      for(const attr of this.stamps){
        attr.clearUpdateRanges();attr.addUpdateRange(0,count*attr.itemSize);attr.needsUpdate=true;
      }
      this.geometry.instanceCount=count;
      this.mesh.material=this.inkBrush;
      const film=this.film[this.front],surface=this.surface[this.front];
      film.scissorTest=surface.scissorTest=false;
      renderer.setRenderTarget(film);
      renderer.render(this.stampScene,this.camera);
      this.mesh.material=this.finishBrush;
      renderer.setRenderTarget(surface);
      renderer.render(this.stampScene,this.camera);
      // Even undiluted colour starts with a full supply of undeveloped dye.
      const pores=this.pores[this.front];
      pores.scissorTest=false;
      this.mesh.material=this.washBrush;
      renderer.setRenderTarget(pores);
      renderer.render(this.stampScene,this.camera);
      renderer.setRenderTarget(null);
      if(this.shaderError)throw Error(this.shaderError);
    }
  }
  /** One simulation tick. Only the liquid and paper follow the drying clock. */
  step(dt:number,tiltX=0,tiltY=0,blot=false){
    // At the highest rate a single frame would move more water than a
    // face can carry. Subdivide it without accelerating input or a drop.
    const steps=dt*HZ>8?2:1;
    for(let i=0;i<steps;i++)this.advance(dt/steps,tiltX,tiltY,blot);
  }
  private advance(dt:number,tiltX:number,tiltY:number,blot:boolean){
    const u=this.uniforms;
    // Fast dry is the reference rate. Fractional transport at Normal
    // preserves all intervening frames, including during a speed change.
    // A zero drying interval is also used by the pure transfer check.
    u.uFlowStep.value=dt>0?dt*HZ/5:1;
    u.uDt.value=dt;u.uTilt.value.set(tiltX,-tiltY);u.uBlot.value=blot;
    const next=1-this.front;
    // A cell can only send to its four neighbours. Grow the scissor with that
    // stencil. Outside the live area both ping-pong targets are identical.
    const b=this.box;
    b.x=Math.max(0,b.x-2);b.y=Math.max(0,b.y-2);
    b.r=Math.min(this.width,b.r+2);b.b=Math.min(this.height,b.b+2);
    for(const target of [this.flux,this.film[next],this.surface[next],this.pores[next]]){
      target.scissorTest=this.bounded;
      if(this.bounded)target.scissor.set(b.x,b.y,Math.max(0,b.r-b.x),Math.max(0,b.b-b.y));
    }
    if(!blot)this.passes.draw(this.transport,this.flux);
    this.passes.draw(this.stain,this.film[next]);
    this.passes.draw(this.chemistry,this.surface[next]);
    u.uNextWater.value=this.film[next].textures[0];
    u.uNextDry.value=this.film[next].textures[3];
    this.passes.draw(this.absorb,this.pores[next]);
    this.front=next;this.bind();
  }
  dry(){
    this.cancelProbe();
    // Synchronise both buffers so the next wet stroke can start with a tiny scissor.
    this.step(0,0,0,true);this.step(0,0,0,true);this.bounded=false;
  }
  // Once dry, replay just the light on cached facets. Neither the solver nor
  // the full paper shader runs again until a real change invalidates the view.
  glint(seconds:number){
    this.reflection.uniforms.uSeconds.value=seconds;
    this.passes.draw(this.reflection,null);
  }
  draw(drops?:Iterable<Drop>,now=0,seconds?:number){
    if(seconds!==undefined&&this.hasShimmer){
      const {width,height}=this.renderer.domElement;
      this.highlights.setSize(width,height);
      this.passes.draw(this.capture,this.highlights);
      this.glint(seconds);
    }else this.passes.draw(this.compose,null);
    if(!drops||this.uniforms.uBack.value)return;
    for(const drop of drops){
      const t=(now-drop.start)/flight;
      // The first wet patch replaces the airborne bead at contact.
      if(t<0||t>=1||drop.landed)continue;
      const [x,y,r,,dose]=drop.mark;
      this.uniforms.uBead.value.set(x,y,r,t);
      this.uniforms.uDropInk.value.fromArray(drop.ink.od).multiplyScalar(Math.min(1.35,.27+.79*dose));
      this.passes.draw(this.air,null);
    }
  }
  async png(){
    const canvas=this.renderer.domElement;
    const {width,height}=canvas;
    const view=this.uniforms.uView.value.clone();
    try{
      this.view(.5,.5,1);
      this.resize(3600,2700);
      this.draw();
      // toBlob snapshots synchronously. Restore the viewport before the next paint.
      return new Promise<Blob>((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error('PNG encoding failed')),'image/png'));
    }finally{
      this.uniforms.uView.value.copy(view);
      this.resize(width,height);this.draw();
    }
  }
  dispose(){
    this.cancelProbe();
    for(const target of [...this.film,...this.surface,...this.pores,this.flux,this.tooth,this.highlights])target.dispose();
    for(const m of [this.inkBrush,this.finishBrush,this.washBrush,this.paperTexture,this.transport,...this.pull,this.stain,this.chemistry,this.absorb,this.compose,this.capture,this.reflection,this.air,this.probe])m.dispose();
    this.passes.dispose();this.geometry.dispose();this.renderer.dispose();
  }
}
