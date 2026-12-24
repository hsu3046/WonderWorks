// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Something that runs downhill over a landscape: a river, or cold fog that pools in a valley.
// It solves the shallow-water equations on the GPU. Depth lives in the middle of each cell and
// speed on the faces between cells, after Stelling and Duinmeijer (2003), so water that hits a
// rock piles up, goes round it and drops into a jump behind it without being told to.
import {
  DataTexture, FloatType, HalfFloatType, NearestFilter, RedFormat, RGBAFormat, ShaderMaterial, Vector2, WebGLRenderTarget,
  GLSL3, NoBlending, type IUniform, type Texture, type WebGLRenderer,
} from 'three';
import {FullScreenQuad} from 'three/addons/postprocessing/Pass.js';

export const passVertex = 'out vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';

/** A pass that fills its target. */
export function pass(fragmentShader: string, uniforms: Record<string, IUniform>): ShaderMaterial {
  return new ShaderMaterial({
    glslVersion: GLSL3, vertexShader: passVertex, fragmentShader, uniforms,
    depthTest: false, depthWrite: false, blending: NoBlending, toneMapped: false,
  });
}

/** One full-screen triangle, shared by every pass that a scene runs. */
export class Passes {
  private readonly quad = new FullScreenQuad();
  readonly renderer: WebGLRenderer;
  constructor(renderer: WebGLRenderer) { this.renderer = renderer; }
  /** `slice` picks one layer of a target that has depth. */
  draw(material: ShaderMaterial, target: WebGLRenderTarget | null, slice = 0): void {
    const before = this.renderer.getRenderTarget();
    this.renderer.setRenderTarget(target, slice);
    this.quad.material = material;
    this.quad.render(this.renderer);
    this.renderer.setRenderTarget(before);
  }
  dispose(): void { this.quad.dispose(); }
}

export const flowGLSL = /* glsl */`
precision highp float;
precision highp int;
precision highp sampler2D;
uniform sampler2D tFlow; // depth, speed through the +x face, speed through the +z face
uniform sampler2D tBed;
uniform ivec2 uCells;
uniform float uCell,uStep;
#define DRY .0015
vec4 cellAt(ivec2 c){return texelFetch(tFlow,clamp(c,ivec2(0),uCells-1),0);}
float bedAt(ivec2 c){return texelFetch(tBed,clamp(c,ivec2(0),uCells-1),0).r;}
// Van Leer's limiter: second order where the flow is smooth, first order at a jump.
float slope(float a,float b){return a*b<=0.?0.:2.*a*b/(a+b);}
`;

/** Momentum on the face between a cell and its neighbour along `e`. */
const momentum = (name: string, e: string, f: string, a: string, b: string): string => /* glsl */`
float ${name}(ivec2 c,out float depth){
  const ivec2 e=${e},f=${f};
  vec4 s=cellAt(c),n=cellAt(c+e),nn=cellAt(c+2*e),p=cellAt(c-e),pp=cellAt(c-2*e);
  float bs=bedAt(c),bn=bedAt(c+e),level=bs+s.x,next=bn+n.x;
  depth=.5*(s.x+n.x);
  bool dryHere=s.x<DRY,dryNext=n.x<DRY;
  if((dryHere&&dryNext)||(dryHere&&bs>=next)||(dryNext&&bn>=level))return 0.;
  float u=s.${a};
  vec4 t=cellAt(c+f),te=cellAt(c+f+e),d=cellAt(c-f),de=cellAt(c-f+e);
  float up=(t.x<DRY||te.x<DRY)?u*uSlip:t.${a},down=(d.x<DRY||de.x<DRY)?u*uSlip:d.${a};
  float upper=cellAt(c+2*f).${a},lower=cellAt(c-2*f).${a};
  float q=u*depth,qn=n.${a}*.5*(n.x+nn.x),qp=p.${a}*.5*(p.x+s.x);
  float right=.5*(q+qn),left=.5*(q+qp);
  float top=.25*(s.${b}*(s.x+t.x)+n.${b}*(n.x+te.x));
  float bottom=.25*(d.${b}*(d.x+s.x)+de.${b}*(de.x+n.x));
  // Next to a dry cell the depth of the neighbours says little about this face. Nothing is carried
  // much faster than the water around it moves.
  float swift=1.25*max(max(abs(u),max(abs(n.${a}),abs(p.${a}))),max(max(abs(s.${b}),abs(n.${b})),max(abs(d.${b}),abs(de.${b}))));
  vec4 pace=clamp(vec4(right,left,top,bottom)/max(depth,.01),-swift,swift);
  // Looking half a step back keeps the second-order terms from feeding ripples two cells long.
  vec4 k=.5*max(vec4(0),1.-abs(pace)*uStep/uCell);
  float uRight=right>0.?u+k.x*slope(u-p.${a},n.${a}-u):n.${a}-k.x*slope(n.${a}-u,nn.${a}-n.${a});
  float uLeft=left>0.?p.${a}+k.y*slope(p.${a}-pp.${a},u-p.${a}):u-k.y*slope(u-p.${a},n.${a}-u);
  float uTop=top>0.?u+k.z*slope(u-down,up-u):up-k.z*slope(up-u,upper-up);
  float uBottom=bottom>0.?down+k.w*slope(down-lower,u-down):u-k.w*slope(u-down,up-u);
  float carry=(pace.x*(uRight-u)-pace.y*(uLeft-u)+pace.z*(uTop-u)-pace.w*(uBottom-u))/uCell;
  // Friction inside the water, only where neighbouring speeds disagree, as in a jump.
  float n0=n.${a},p0=p.${a},quarrel=max(max(abs(n0-u),abs(p0-u)),max(abs(up-u),abs(down-u)));
  float mix4=min(.2,uStep*uThick*quarrel/uCell);
  return u-uStep*(uGravity*(next-level)/uCell+carry)+mix4*(n0+p0+up+down-4.*u);
}`;

export interface FlowOptions {
  columns: number;
  rows: number;
  /** Metres. */
  cell: number;
  /** Metres a second squared. Fog is hardly heavier than the air around it, so its is small. */
  gravity: number;
  /** Manning's roughness of the ground. */
  roughness: number;
  /** How freely it slides along a wall, from 0 to 1. */
  slip?: number;
  /** How strongly uneven speeds even out. */
  thick?: number;
  /** Seconds in one step. A wave may not cross half a cell in this time. */
  step: number;
  fastest: number;
  /** Extra forces: change `vec2 speed` at `vec2 place`, given `float depth`. */
  push?: string;
  /** Springs and sinks: change `float depth` and `vec2 speed` in cell `c` at `vec2 place`. */
  feed?: string;
  declare?: string;
  uniforms?: Record<string, IUniform>;
}

export class Flow {
  readonly options: FlowOptions;
  private readonly passes: Passes;
  readonly bed: Float32Array;
  readonly bedTexture: DataTexture;
  private readonly targets: [WebGLRenderTarget, WebGLRenderTarget];
  private readonly speed: ShaderMaterial;
  private readonly depth: ShaderMaterial;
  private readonly raise: ShaderMaterial;
  private readonly change: DataTexture;
  private readonly shared: Record<string, IUniform>;
  private spare = 0;

  constructor(passes: Passes, options: FlowOptions) {
    this.passes = passes;
    this.options = options;
    const {columns, rows, cell, step} = options, {extensions} = passes.renderer;
    this.bed = new Float32Array(columns * rows);
    this.bedTexture = new DataTexture(this.bed, columns, rows, RedFormat, FloatType);
    this.bedTexture.needsUpdate = true;
    // Half floats leave a millimetre of noise in the level. Use them only where nothing better can be drawn into.
    const type = extensions.has('EXT_color_buffer_float') ? FloatType : HalfFloatType;
    const make = () => new WebGLRenderTarget(columns, rows, {type, format: RGBAFormat, minFilter: NearestFilter, magFilter: NearestFilter, depthBuffer: false});
    this.targets = [make(), make()];
    this.shared = {
      tFlow: {value: this.texture}, tBed: {value: this.bedTexture}, uCells: {value: new Vector2(columns, rows)},
      uCell: {value: cell}, uStep: {value: step}, uGravity: {value: options.gravity}, uRough: {value: options.roughness},
      uSlip: {value: options.slip ?? .7}, uThick: {value: options.thick ?? .35}, uFastest: {value: options.fastest}, ...options.uniforms,
    };
    this.change = new DataTexture(new Float32Array(columns * rows), columns, rows, RedFormat, FloatType);
    this.raise = pass(flowGLSL + /* glsl */`
    uniform sampler2D tChange,tLevel;out vec4 result;
    void main(){
      ivec2 c=ivec2(gl_FragCoord.xy);
      vec4 s=cellAt(c);
      float up=texelFetch(tChange,c,0).r;
      if(up!=0.){
        if(s.x>.012)s.x=max(0.,s.x-up);
        else if(up<0.)s=vec4(max(0.,texelFetch(tLevel,c,0).x-bedAt(c)),0.,0.,s.w);
      }
      result=s;
    }`, {...this.shared, tChange: {value: this.change}, tLevel: {value: null}});
    const head = flowGLSL + 'uniform float uGravity,uRough,uSlip,uThick,uFastest;\n' + (options.declare ?? '') +
      '\nvec2 placeOf(vec2 c){return (c+.5-.5*vec2(uCells))*uCell;}\nin vec2 vUv;out vec4 result;\n';
    this.speed = pass(head + momentum('along', 'ivec2(1,0)', 'ivec2(0,1)', 'y', 'z') + momentum('across', 'ivec2(0,1)', 'ivec2(1,0)', 'z', 'y') + /* glsl */`
    float drag(float u,float other,float depth){
      return u/(1.+uStep*uGravity*uRough*uRough*length(vec2(u,other))/pow(max(depth,.004),1.3333));
    }
    void main(){
      ivec2 c=ivec2(gl_FragCoord.xy);
      vec4 s=cellAt(c);
      vec2 depths,speed=vec2(along(c,depths.x),across(c,depths.y));
      vec2 place=placeOf(vec2(c));
      float depth=s.x;
      ${options.push ?? ''}
      speed=vec2(depths.x<DRY?0.:drag(speed.x,s.z,depths.x),depths.y<DRY?0.:drag(speed.y,s.y,depths.y));
      result=vec4(s.x,clamp(speed,-uFastest,uFastest),s.w);
    }`, this.shared);
    this.depth = pass(head + /* glsl */`
    float carried(float u,float a,float b,float c,float d,float mine,float theirs){
      float share=u>0.?mine:theirs;
      if(min(b,c)<.03)return share*u*(u>0.?b:c);
      float k=.5*(1.-min(1.,abs(u)*uStep/uCell));
      return share*u*(u>0.?b+k*slope(b-a,c-b):c-k*slope(c-b,d-c));
    }
    // A cell cannot give away more than it holds. Without this, thin fast water would create itself.
    float giving(float right,float left,float top,float bottom){
      return min(1.,.95*uCell/(uStep*(max(right,0.)+max(-left,0.)+max(top,0.)+max(-bottom,0.))+1e-6));
    }
    void main(){
      ivec2 c=ivec2(gl_FragCoord.xy);
      const ivec2 e=ivec2(1,0),f=ivec2(0,1);
      vec4 s=cellAt(c),w=cellAt(c-e),n=cellAt(c+e),d=cellAt(c-f),t=cellAt(c+f);
      float ww=cellAt(c-2*e).x,nn=cellAt(c+2*e).x,dd=cellAt(c-2*f).x,tt=cellAt(c+2*f).x;
      float here=giving(s.y,w.y,s.z,d.z);
      float toEast=giving(n.y,s.y,n.z,cellAt(c+e-f).z),toWest=giving(w.y,cellAt(c-2*e).y,w.z,cellAt(c-e-f).z);
      float toNorth=giving(t.y,cellAt(c-e+f).y,t.z,s.z),toSouth=giving(d.y,cellAt(c-e-f).y,d.z,cellAt(c-2*f).z);
      float flux=carried(s.y,w.x,s.x,n.x,nn,here,toEast)-carried(w.y,ww,w.x,s.x,n.x,toWest,here)
                +carried(s.z,d.x,s.x,t.x,tt,here,toNorth)-carried(d.z,dd,d.x,s.x,t.x,toSouth,here);
      float depth=max(0.,s.x-uStep*flux/uCell);
      vec2 speed=s.yz,place=placeOf(vec2(c));
      ${options.feed ?? ''}
      result=vec4(depth,speed,s.w);
    }`, this.shared);
  }

  get texture() { return this.targets[0].texture; }
  /** `tFlow` always names the current state, so a scene may read it at any time, even while nothing moves. */
  get uniforms(): Record<string, IUniform> { return this.shared; }

  /** Replace the whole state: four numbers a cell, the fourth unused. */
  load(state: Float32Array): void {
    const {columns, rows} = this.options;
    const texture = new DataTexture(state, columns, rows, RGBAFormat, FloatType);
    texture.needsUpdate = true;
    const copy = pass('precision highp float;uniform highp sampler2D t;out vec4 result;void main(){result=texelFetch(t,ivec2(gl_FragCoord.xy),0);}', {t: {value: texture}});
    this.passes.draw(copy, this.targets[0]);
    copy.dispose();
    texture.dispose();
    this.spare = 0;
  }
  /**
   * The ground rose or sank by `change` metres in each cell. The surface stays where it was. Over
   * ground that was dry, `level` says how high the water around it stands.
   */
  shift(change: Float32Array, level: Texture): void {
    (this.change.image.data as Float32Array).set(change);
    this.change.needsUpdate = this.bedTexture.needsUpdate = true;
    this.raise.uniforms.tLevel!.value = level;
    this.run(this.raise);
  }
  private run(material: ShaderMaterial): void {
    this.passes.draw(material, this.targets[1]);
    this.targets.reverse();
    this.shared.tFlow!.value = this.texture;
  }
  once(): void {
    this.run(this.speed);
    this.run(this.depth);
  }
  /** Move on by this much time. A frame that took far too long loses the rest of its time. */
  update(seconds: number, most = 10): number {
    const {step} = this.options;
    this.spare = Math.min(this.spare + seconds, most * step);
    let steps = 0;
    for (; this.spare >= step; steps++) {
      this.spare -= step;
      this.once();
    }
    return steps;
  }
  dispose(): void {
    for (const target of this.targets) target.dispose();
    this.bedTexture.dispose();
    this.change.dispose();
    this.raise.dispose();
    this.speed.dispose();
    this.depth.dispose();
  }
}
