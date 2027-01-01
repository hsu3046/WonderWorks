// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// A close-up lens. Near things on a small stage are only sharp at one distance; that, more than
// any detail, tells the eye how small the car is. Then bloom, tone and a little grain.
import * as T from 'three';
import {samplesFor} from '../runtime/quality';

const quad = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
const LEVELS = 5;

export class Lens {
  readonly scene: T.WebGLRenderTarget;
  private readonly near: T.WebGLRenderTarget;
  private readonly soft: T.WebGLRenderTarget;
  private readonly glow: T.WebGLRenderTarget[] = [];
  private readonly stage = new T.Scene();
  private readonly flat = new T.Camera();
  private readonly mesh: T.Mesh<T.PlaneGeometry, T.ShaderMaterial>;
  private readonly gather; private readonly blur; private readonly down; private readonly up; private readonly finish;

  constructor(private readonly renderer: T.WebGLRenderer, phone: boolean) {
    const half = {type: T.HalfFloatType, depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter} as const;
    this.scene = new T.WebGLRenderTarget(4, 4, {type: T.HalfFloatType, samples: phone ? Math.min(2, samplesFor(renderer, 'RGBA16F')) : samplesFor(renderer, 'RGBA16F')});
    this.scene.depthTexture = new T.DepthTexture(4, 4, T.UnsignedIntType);
    this.near = new T.WebGLRenderTarget(4, 4, half);
    this.soft = new T.WebGLRenderTarget(4, 4, half);
    for (let i = 0; i < LEVELS; i++) this.glow.push(new T.WebGLRenderTarget(4, 4, half));
    const make = (fragmentShader: string, uniforms: Record<string, T.IUniform>, extra: T.ShaderMaterialParameters = {}) => new T.ShaderMaterial({vertexShader: quad, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false, ...extra});
    // The circle of confusion in half-size pixels, negative in front of the focus.
    const circle = /* glsl */`
      uniform sampler2D depth;uniform vec2 range;uniform vec3 lens; // focus, aperture, largest
      float far(vec2 p){float d=texture2D(depth,p).r;return range.x*range.y/(range.y-d*(range.y-range.x));}
      // The whole car stays sharp; the blur begins just before and behind it.
      float circleAt(float z){float c=lens.y*(1.-lens.x/z);return clamp(sign(c)*max(0.,abs(c)-lens.y*.17)*1.16,-lens.z*.8,lens.z);}`;
    this.gather = make(circle + /* glsl */`
      varying vec2 v;uniform sampler2D image;uniform vec2 texel;
      void main(){
        vec2 o=texel*.5;vec3 c=vec3(0.);float w=0.,z=1e6;
        for(int i=0;i<4;i++){vec2 p=v+o*vec2(i%2==0?-1.:1.,i<2?-1.:1.);vec3 s=min(texture2D(image,p).rgb,vec3(60.));
          if(any(isnan(s)))s=vec3(0.);float k=1./(1.+.18*max(s.r,max(s.g,s.b)));c+=s*k;w+=k;z=min(z,far(p));}
        gl_FragColor=vec4(c/w,circleAt(z));}`, {image: {value: null}, depth: {value: null}, texel: {value: new T.Vector2()}, range: {value: new T.Vector2()}, lens: {value: new T.Vector3()}});
    this.blur = make(/* glsl */`
      varying vec2 v;uniform sampler2D image;uniform vec2 texel;uniform float largest;
      float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
      void main(){
        vec4 mid=texture2D(image,v);float own=abs(mid.a);
        vec3 sum=mid.rgb;float total=1.,spill=0.,n=0.;
        float turn=ign(gl_FragCoord.xy)*6.283;
        for(float i=1.;i<=${phone ? '30.' : '54.'};i++){
          float r=sqrt(i/${phone ? '30.' : '54.'})*largest,a=i*2.3999632+turn;
          vec4 s=texture2D(image,v+vec2(cos(a),sin(a))*r*texel);
          float size=abs(s.a);
          // What lies behind must not bleed over something sharp in front of it.
          if(s.a>mid.a)size=min(size,own*1.6);
          float m=smoothstep(r-.9,r+.9,size);
          sum+=mix(sum/total,s.rgb,m);total+=1.;n+=1.;
          spill+=s.a<-.8?m:0.;
        }
        gl_FragColor=vec4(sum/total,clamp(spill/n*2.6,0.,1.));}`, {image: {value: null}, texel: {value: new T.Vector2()}, largest: {value: 8}});
    this.down = make(/* glsl */`
      varying vec2 v;uniform sampler2D image;uniform vec2 texel;uniform float first;
      vec3 at(vec2 o){vec3 c=texture2D(image,v+o*texel).rgb;
        if(first>.5){float l=max(c.r,max(c.g,c.b));c*=smoothstep(.7,2.4,l);}return c;}
      void main(){gl_FragColor=vec4(at(vec2(0.))*.25+(at(vec2(-1.,-1.))+at(vec2(1.,-1.))+at(vec2(-1.,1.))+at(vec2(1.,1.)))*.125
        +(at(vec2(-2.,0.))+at(vec2(2.,0.))+at(vec2(0.,-2.))+at(vec2(0.,2.)))*.0625,1.);}`, {image: {value: null}, texel: {value: new T.Vector2()}, first: {value: 0}});
    this.up = make(/* glsl */`
      varying vec2 v;uniform sampler2D image;uniform vec2 texel;
      void main(){vec3 c=texture2D(image,v).rgb*4.;
        c+=(texture2D(image,v+texel*vec2(1.,0.)).rgb+texture2D(image,v-texel*vec2(1.,0.)).rgb+texture2D(image,v+texel*vec2(0.,1.)).rgb+texture2D(image,v-texel*vec2(0.,1.)).rgb)*2.;
        c+=texture2D(image,v+texel).rgb+texture2D(image,v-texel).rgb+texture2D(image,v+texel*vec2(1.,-1.)).rgb+texture2D(image,v+texel*vec2(-1.,1.)).rgb;
        gl_FragColor=vec4(c/16.,1.);}`, {image: {value: null}, texel: {value: new T.Vector2()}}, {transparent: true, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor});
    this.finish = make(circle + /* glsl */`
      varying vec2 v;uniform sampler2D image,soft,glow;uniform float time,fade;uniform vec2 texel;uniform float saturation;
      #include <tonemapping_pars_fragment>
      float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
      void main(){
        vec3 c=texture2D(image,v).rgb;vec4 s=vec4(0.);
        // The blurred picture has grain from its spiral. Four taps settle it.
        for(int i=0;i<4;i++)s+=texture2D(soft,v+texel*vec2(i%2==0?-1.:1.,i<2?-1.:1.)*1.4)*.25;
        float size=abs(circleAt(far(v)));
        c=mix(c,s.rgb,max(smoothstep(.35,1.5,size),s.a));
        c+=texture2D(glow,v).rgb*.085;
        vec2 q=v-.5;c*=1.-.62*smoothstep(.16,.85,dot(q,q)*1.9);
        // The eye gets used to lamplight. The camera follows it halfway.
        c*=vec3(.965,1.,1.06);
        c=ACESFilmicToneMapping(c);
        float l=dot(c,vec3(.2126,.7152,.0722));
        c=mix(vec3(l),c,saturation);
        c+=vec3(-.004,.001,.010)*(1.-smoothstep(0.,.32,l));
        c=sRGBTransferOETF(vec4(clamp(c,0.,1.),1.)).rgb;
        c+=(hash(gl_FragCoord.xy+fract(time)*91.)-.5)*.020;
        gl_FragColor=vec4(c*fade,1.);}`,
      {image: {value: null}, soft: {value: null}, glow: {value: null}, depth: {value: null}, range: {value: new T.Vector2()}, lens: {value: new T.Vector3()}, time: {value: 0}, fade: {value: 1}, texel: {value: new T.Vector2()}, toneMappingExposure: {value: 1}, saturation: {value: 1.06}});
    this.mesh = new T.Mesh(new T.PlaneGeometry(2, 2), this.finish);
    this.mesh.frustumCulled = false;
    this.stage.add(this.mesh);
  }
  resize(w: number, h: number) {
    this.scene.setSize(w, h);
    const a = Math.ceil(w / 2), b = Math.ceil(h / 2);
    this.near.setSize(a, b); this.soft.setSize(a, b);
    this.glow.forEach((g, i) => g.setSize(Math.max(2, a >> (i + 1)), Math.max(2, b >> (i + 1))));
  }
  private pass(material: T.ShaderMaterial, to: T.WebGLRenderTarget | null, from?: T.WebGLRenderTarget) {
    if (from) { material.uniforms.image!.value = from.texture; (material.uniforms.texel!.value as T.Vector2).set(1 / from.width, 1 / from.height); }
    this.mesh.material = material;
    this.renderer.setRenderTarget(to);
    this.renderer.render(this.stage, this.flat);
  }
  /** `aperture` is the blur of the horizon as a share of the picture's height. */
  render(scene: T.Scene, camera: T.PerspectiveCamera, focus: number, aperture: number, time: number, fade: number, exposure = 1) {
    const {renderer} = this, clear = renderer.autoClear;
    renderer.setRenderTarget(this.scene);
    renderer.clear();
    renderer.render(scene, camera);
    renderer.autoClear = false;
    const h = this.near.height, largest = Math.min(26, .021 * h);
    for (const m of [this.gather, this.finish]) {
      m.uniforms.depth!.value = this.scene.depthTexture;
      (m.uniforms.range!.value as T.Vector2).set(camera.near, camera.far);
      (m.uniforms.lens!.value as T.Vector3).set(focus, aperture * h, largest);
    }
    this.pass(this.gather, this.near, this.scene);
    this.blur.uniforms.largest!.value = largest;
    this.pass(this.blur, this.soft, this.near);
    this.down.uniforms.first!.value = 1;
    this.glow.forEach((g, i) => { this.pass(this.down, g, i ? this.glow[i - 1] : this.near); this.down.uniforms.first!.value = 0; });
    for (let i = LEVELS - 1; i > 0; i--) this.pass(this.up, this.glow[i - 1]!, this.glow[i]);
    const u = this.finish.uniforms;
    u.image!.value = this.scene.texture; u.soft!.value = this.soft.texture; u.glow!.value = this.glow[0]!.texture;
    (u.texel!.value as T.Vector2).set(1 / this.soft.width, 1 / this.soft.height);
    u.time!.value = time; u.fade!.value = fade; u.toneMappingExposure!.value = exposure;
    this.pass(this.finish, null);
    renderer.autoClear = clear;
  }
}
