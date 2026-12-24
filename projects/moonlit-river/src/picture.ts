// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Turns the scene into a picture: solid things, then water that looks through to them, then glow
// and the way eyes see at night.
import {
  DepthTexture, FloatType, HalfFloatType, LinearFilter, Mesh, NearestFilter, PlaneGeometry, RGBAFormat, Scene, ShaderMaterial, GLSL3, Vector2, WebGLRenderTarget,
  type PerspectiveCamera, type WebGLRenderer,
} from 'three';
import {pass, passVertex, type Passes} from '../../shared/runtime/flow';
import {compile} from '../../shared/runtime/quality';
import type {Reveal, RevealOptions} from '../../shared/runtime/reveal';
import type {Water} from './water';

const LEVELS = 6;

export class Picture {
  readonly solid = new Scene();
  readonly wet = new Scene();
  exposure = 1.45;
  /** The maps of what is calculated, drawn over part of the picture. */
  over: Reveal | null = null;
  private readonly target: WebGLRenderTarget;
  private readonly glow: WebGLRenderTarget[] = [];
  private readonly copy: ShaderMaterial;
  private readonly shrink = pass(/* glsl */`
    precision highp float;uniform sampler2D t;uniform vec2 texel;uniform float first;in vec2 vUv;out vec4 result;
    vec3 at(float x,float y){vec3 c=texture(t,vUv+vec2(x,y)*texel).rgb;return first>.5?c/(1.+max(c.r,max(c.g,c.b))*.35):c;}
    void main(){
      vec3 c=at(0.,0.)*.125+(at(-1.,-1.)+at(1.,-1.)+at(-1.,1.)+at(1.,1.))*.125
        +(at(-2.,0.)+at(2.,0.)+at(0.,-2.)+at(0.,2.))*.0625+(at(-2.,-2.)+at(2.,-2.)+at(-2.,2.)+at(2.,2.))*.03125;
      if(first>.5)c=max(c-.16,0.);
      result=vec4(c,1.);
    }`, {t: {value: null}, texel: {value: new Vector2()}, first: {value: 0}});
  private readonly grow = pass(/* glsl */`
    precision highp float;uniform sampler2D t,own;uniform vec2 texel;uniform float share;in vec2 vUv;out vec4 result;
    vec3 at(float x,float y){return texture(t,vUv+vec2(x,y)*texel).rgb;}
    void main(){
      vec3 c=(at(-1.,-1.)+at(1.,-1.)+at(-1.,1.)+at(1.,1.)+2.*(at(0.,-1.)+at(0.,1.)+at(-1.,0.)+at(1.,0.))+4.*at(0.,0.))/16.;
      result=vec4(texture(own,vUv).rgb+c*share,1.);
    }`, {t: {value: null}, own: {value: null}, texel: {value: new Vector2()}, share: {value: .8}});
  private readonly bloomed: WebGLRenderTarget[] = [];
  private readonly finish = pass(/* glsl */`
    precision highp float;uniform sampler2D t,glow;uniform float exposure,time,aspect;in vec2 vUv;out vec4 result;
    float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
    void main(){
      vec3 c=texture(t,vUv).rgb+texture(glow,vUv).rgb*.055;
      vec2 q=(vUv-.5)*vec2(min(aspect,1.4),1.);
      c*=exposure*(1.-.42*smoothstep(.25,.95,length(q)));
      // Dim light reaches only the rods of the eye: it loses its colour and drifts towards blue.
      float dim=dot(c,vec3(.12,.60,.28)),day=smoothstep(.0,.36,dot(c,vec3(.2126,.7152,.0722)));
      c=mix(mix(c,dim*vec3(.80,1.,1.24),.70),c,day);
      // A film curve that keeps the glitter from burning out to flat white.
      c=max(c-.0009,0.);
      c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14)*1.02;
      c=mix(12.92*c,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c));
      c+=(hash(gl_FragCoord.xy+fract(time*7.13)*517.)-.5)*.016;
      result=vec4(clamp(c,0.,1.),1.);
    }`, {t: {value: null}, glow: {value: null}, exposure: {value: 1}, time: {value: 0}, aspect: {value: 1}});

  constructor(private readonly renderer: WebGLRenderer, private readonly passes: Passes, private readonly water: Water) {
    this.target = new WebGLRenderTarget(4, 4, {type: HalfFloatType, format: RGBAFormat, samples: 4, minFilter: LinearFilter, magFilter: LinearFilter, depthTexture: this.depth()});
    this.copy = new ShaderMaterial({
      glslVersion: GLSL3, uniforms: {t: {value: this.target.texture}}, depthTest: false, depthWrite: false,
      vertexShader: passVertex, fragmentShader: 'precision highp float;uniform sampler2D t;in vec2 vUv;out vec4 result;void main(){result=texture(t,vUv);}',
    });
    const back = new Mesh(new PlaneGeometry(2, 2), this.copy);
    back.frustumCulled = false;
    back.renderOrder = -10;
    // Most browsers still hold the picture with its samples. Headsets throw it away, so it is put back.
    back.visible = /OculusBrowser/.test(navigator.userAgent);
    this.wet.add(back);
    for (let i = 0; i < LEVELS; i++) {
      const make = () => new WebGLRenderTarget(4, 4, {type: HalfFloatType, format: RGBAFormat, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false});
      this.glow.push(make());
      if (i < LEVELS - 1) this.bloomed.push(make());
    }
  }
  private depth(): DepthTexture {
    const depth = new DepthTexture(4, 4, FloatType);
    depth.minFilter = depth.magFilter = NearestFilter;
    return depth;
  }
  size(width: number, height: number): void {
    this.target.setSize(width, height);
    this.water.own.uScreen.value.set(width, height);
    for (let i = 0; i < LEVELS; i++) {
      const w = Math.max(1, width >> i + 1), h = Math.max(1, height >> i + 1);
      this.glow[i]!.setSize(w, h);
      this.bloomed[i]?.setSize(w, h);
    }
  }
  /** What the maps read of the finished frame. */
  get finished(): Pick<RevealOptions, 'picture' | 'depth' | 'unproject' | 'exposure'> {
    const {tDepth, uUnproject} = this.water.own;
    return {picture: this.finish.uniforms.t!, depth: tDepth, unproject: uUnproject, exposure: () => this.exposure};
  }
  async prepare(camera: PerspectiveCamera): Promise<void> {
    for (const scene of [this.solid, this.wet]) await compile(this.renderer, scene, camera, this.target);
  }
  draw(camera: PerspectiveCamera, time: number): void {
    const {renderer, target, passes, water: {own}} = this;
    own.tSolid.value = target.texture;
    own.tDepth.value = target.depthTexture;
    own.uProject.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    own.uUnproject.value.copy(own.uProject.value).invert();
    target.resolveDepthBuffer = true;
    renderer.setRenderTarget(target);
    renderer.clear();
    renderer.render(this.solid, camera);
    // The depth of the solid things stays, so water still hides behind rocks with smooth edges.
    // Nothing reads the depth after the water, so it need not be gathered again.
    target.resolveDepthBuffer = false;
    renderer.render(this.wet, camera);
    renderer.setRenderTarget(null);
    const {shrink, grow, finish} = this;
    let from = target;
    this.glow.forEach((level, i) => {
      shrink.uniforms.t!.value = from.texture;
      (shrink.uniforms.texel!.value as Vector2).set(1 / from.width, 1 / from.height);
      shrink.uniforms.first!.value = i ? 0 : 1;
      passes.draw(shrink, level);
      from = level;
    });
    for (let i = LEVELS - 2; i >= 0; i--) {
      grow.uniforms.t!.value = from.texture;
      grow.uniforms.own!.value = this.glow[i]!.texture;
      (grow.uniforms.texel!.value as Vector2).set(1 / from.width, 1 / from.height);
      passes.draw(grow, this.bloomed[i]!);
      from = this.bloomed[i]!;
    }
    finish.uniforms.t!.value = target.texture;
    finish.uniforms.glow!.value = from.texture;
    finish.uniforms.exposure!.value = this.exposure;
    finish.uniforms.time!.value = time;
    finish.uniforms.aspect!.value = target.width / target.height;
    passes.draw(finish, null);
    if (this.over?.due) {
      this.over.aim(camera.position, target.width, target.height, 2 * Math.tan(camera.fov * Math.PI / 360) / target.height, time);
      passes.draw(this.over.material, null);
    }
  }
  dispose(): void {
    this.target.depthTexture?.dispose();
    for (const target of [this.target, ...this.glow, ...this.bloomed]) target.dispose();
    for (const material of [this.shrink, this.grow, this.finish, this.copy]) material.dispose();
  }
}
