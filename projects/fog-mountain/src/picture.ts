// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Turns the scene into a picture. Solid things come first, then light is followed through the
// fog along every line of sight, then each frame joins the ones before it: that is what smooths
// the edges of a thousand grass blades and lets the fog be sampled so sparsely.
import {
  DepthTexture, FloatType, HalfFloatType, LinearFilter, Matrix4, NearestFilter, RGBAFormat, Scene, Vector2, Vector3, WebGLRenderTarget,
  type Data3DTexture, type IUniform, type PerspectiveCamera, type WebGLRenderer,
} from 'three';
import {pass, type Passes} from '../../shared/runtime/flow';
import {compile} from '../../shared/runtime/quality';
import type {Reveal, RevealOptions} from '../../shared/runtime/reveal';
import {lightGLSL, THICK} from './light';

const LEVELS = 6;
/** Metres that thin sheets of fog rise above the top of the layer. */
const WISPS = 16;
/** Frames that a still picture gathers before it rests. */
export const STILL = 48;
const halton = (i: number, base: number): number => {
  let share = 1, sum = 0;
  for (; i > 0; i = Math.floor(i / base)) sum += (share /= base) * (i % base);
  return sum;
};
const ways = /* glsl */`
uniform highp sampler2D tDepth;
uniform mat4 uUnproject;
uniform vec2 uScreen;
uniform ivec2 uPick;
vec3 placeAt(vec2 pixel,float depth){
  vec4 p=uUnproject*vec4(pixel/uScreen*2.-1.,depth*2.-1.,1.);
  return p.xyz/p.w;
}
`;

export class Picture {
  readonly solid = new Scene();
  exposure = 1;
  /** The maps of what is calculated, drawn over part of the picture. */
  over: Reveal | null = null;
  /** How many frames in a row had nothing new to show. */
  still = 0;
  private frame = 0;
  private readonly scene: WebGLRenderTarget;
  private readonly fog: WebGLRenderTarget;
  private readonly mixed: WebGLRenderTarget;
  private readonly past: [WebGLRenderTarget, WebGLRenderTarget];
  private readonly glow: WebGLRenderTarget[] = [];
  private readonly bloomed: WebGLRenderTarget[] = [];
  private readonly shared: Record<string, IUniform>;
  private readonly before = new Matrix4();
  private readonly plain = new Matrix4();
  private readonly march;
  private readonly join;
  private readonly gather;
  private readonly shrink = pass(/* glsl */`
    precision highp float;uniform sampler2D t;uniform vec2 texel;uniform float first;in vec2 vUv;out vec4 result;
    vec3 at(float x,float y){vec3 c=texture(t,vUv+vec2(x,y)*texel).rgb;return first>.5?c/(1.+max(c.r,max(c.g,c.b))*.3):c;}
    void main(){
      vec3 c=at(0.,0.)*.125+(at(-1.,-1.)+at(1.,-1.)+at(-1.,1.)+at(1.,1.))*.125
        +(at(-2.,0.)+at(2.,0.)+at(0.,-2.)+at(0.,2.))*.0625+(at(-2.,-2.)+at(2.,-2.)+at(-2.,2.)+at(2.,2.))*.03125;
      if(first>.5)c=max(c-.42,0.);
      result=vec4(c,1.);
    }`, {t: {value: null}, texel: {value: new Vector2()}, first: {value: 0}});
  private readonly grow = pass(/* glsl */`
    precision highp float;uniform sampler2D t,own;uniform vec2 texel;uniform float share;in vec2 vUv;out vec4 result;
    vec3 at(float x,float y){return texture(t,vUv+vec2(x,y)*texel).rgb;}
    void main(){
      vec3 c=(at(-1.,-1.)+at(1.,-1.)+at(-1.,1.)+at(1.,1.)+2.*(at(0.,-1.)+at(0.,1.)+at(-1.,0.)+at(1.,0.))+4.*at(0.,0.))/16.;
      result=vec4(texture(own,vUv).rgb+c*share,1.);
    }`, {t: {value: null}, own: {value: null}, texel: {value: new Vector2()}, share: {value: .85}});
  private readonly finish = pass(/* glsl */`
    precision highp float;uniform sampler2D t,glow;uniform vec2 texel;uniform float exposure,seed,aspect;in vec2 vUv;out vec4 result;
    float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
    void main(){
      vec3 c=texture(t,vUv).rgb;
      // Joining frames softens the picture a little; give the edges back.
      vec3 round=(texture(t,vUv+vec2(texel.x,0.)).rgb+texture(t,vUv-vec2(texel.x,0.)).rgb+texture(t,vUv+vec2(0.,texel.y)).rgb+texture(t,vUv-vec2(0.,texel.y)).rgb)*.25;
      c=max(c+(c-round)*.42,min(c,round)*.6);
      c+=texture(glow,vUv).rgb*.07;
      vec2 q=(vUv-.5)*vec2(min(aspect,1.4),1.);
      c*=exposure*(1.-.22*smoothstep(.3,1.,length(q)));
      // A film curve: deep greens stay dark and bright fog keeps its shapes.
      c=max(c-.0022,0.);
      c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14);
      float grey=dot(c,vec3(.2126,.7152,.0722));
      c=mix(vec3(grey),c,1.06)*mix(vec3(.975,1.,1.035),vec3(1.012,1.,.985),smoothstep(.08,.6,grey));
      c=clamp(c,0.,1.);
      c=mix(12.92*c,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c));
      c+=(hash(gl_FragCoord.xy+seed)-.5)*.012;
      result=vec4(clamp(c,0.,1.),1.);
    }`, {t: {value: null}, glow: {value: null}, texel: {value: new Vector2()}, exposure: {value: 1}, seed: {value: 0}, aspect: {value: 1}});

  constructor(private readonly renderer: WebGLRenderer, private readonly passes: Passes, private readonly light: Record<string, IUniform>, puffs: Data3DTexture) {
    const depth = new DepthTexture(4, 4, FloatType);
    depth.minFilter = depth.magFilter = NearestFilter;
    const make = (type: typeof HalfFloatType = HalfFloatType) => new WebGLRenderTarget(4, 4, {type, format: RGBAFormat, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false});
    this.scene = new WebGLRenderTarget(4, 4, {type: HalfFloatType, format: RGBAFormat, minFilter: NearestFilter, magFilter: NearestFilter, depthTexture: depth});
    this.fog = make();
    this.fog.texture.minFilter = this.fog.texture.magFilter = NearestFilter;
    this.mixed = make();
    this.past = [make(), make()];
    for (let i = 0; i < LEVELS; i++) {
      this.glow.push(make());
      if (i < LEVELS - 1) this.bloomed.push(make());
    }
    this.shared = {
      tDepth: {value: depth}, uUnproject: {value: new Matrix4()}, uScreen: {value: new Vector2(4, 4)}, uPick: {value: new Vector2()},
      uEye: {value: new Vector3()},
    };
    this.march = pass(lightGLSL + ways + /* glsl */`
    uniform sampler3D tPuff;uniform vec3 uEye;out vec4 result;
    float lobe(float c,float g){return (1.-g*g)/pow(1.+g*g-2.*g*c,1.5);}
    // Thickness of the fog at p from 0 to 1. The layer gives its top; the noise gives its shapes.
    float fogAt(vec3 p,vec4 l,float far){
      float under=l.x-p.y;
      if(under<-${WISPS}.||l.y<.03)return 0.;
      vec4 drift=texture(tDrift,mapUv(p.xz));
      float share=uDrift.x,rise=p.y*1.5-uDrift.z*.24;
      vec3 a=vec3(p.x-drift.x,rise,p.z-drift.y),b=vec3(p.x-drift.z,rise+53.,p.z-drift.w);
      vec4 n=mix(texture(tPuff,a/190.),texture(tPuff,b/190.),share);
      // Two pictures of noise laid over each other look flat, so stretch them back.
      n=(n-.5)/sqrt(share*share+(1.-share)*(1.-share))+.5;
      float fade=1.-smoothstep(300.,1000.,far);
      vec4 m=fade>0.?texture(tPuff,(share<.5?a:b)/53.+.3+.10*n.a):vec4(.5);
      float lump=(n.r-.5)*2.,small=(m.g-.5)*fade,thread=(m.a-.45)*fade+(m.b-.5)*.8*fade;
      float deep=smoothstep(1.,15.,l.y);
      float h=under-1.+lump*(3.+9.*deep)+small*(2.5+5.*deep);
      float d=smoothstep(-1.5,11.,h);
      // Holes and veils inside it, closed only near the ground.
      d*=mix(smoothstep(-.65,.75,lump+small*1.4+thread*.7+h*.03),1.,.10+.35*smoothstep(10.,30.,under));
      // Thin sheets rise from the top and tear.
      float veil=smoothstep(.06,.62,(n.a-.45)*.9+lump*.45+thread*.55)*exp(-max(-under,0.)*.10)*smoothstep(-${WISPS}.,-5.,under);
      d=max(d,veil*.17*deep);
      return d*smoothstep(0.,1.6,l.y);
    }
    void main(){
      ivec2 pixel=ivec2(gl_FragCoord.xy)*2+uPick;
      float depth=texelFetch(tDepth,min(pixel,ivec2(uScreen)-1),0).r;
      vec3 end=placeAt(vec2(pixel)+.5,min(depth,.9999999)),way=end-uEye;
      float reach=length(way);way/=reach;
      bool sky=depth>=1.;
      if(sky)reach=4000.;
      float c=dot(way,uSunDir);
      const float THIN=.00030;
      vec3 haze=mix(uSkySide,uSkyUp,.55)*vec3(.70,.80,.94)+uSun*(.022+.026*lobe(c,.62)+.012*lobe(c,.86));
      float phase=.20+.115*lobe(c,.55)+.05*lobe(c,.82);
      // Skip the clear air above the fog.
      float roof=uDrift.y+${WISPS + 10}.,t=0.,stop=min(reach,1750.);
      if(uEye.y>roof)t=way.y<0.?(uEye.y-roof)/-way.y:stop;
      else if(way.y>0.)stop=min(stop,(roof-uEye.y)/way.y);
      vec3 light=vec3(0.);
      float clear=1.,spread=speckle(gl_FragCoord.xy),air=exp(-THIN*min(t,reach));
      light+=haze*(1.-air);
      float through=-1.;
      bool first=true;
      for(int i=0;i<76&&t<stop&&clear>.008;i++){
        vec3 p=uEye+way*t;
        vec4 l=texture(tLayer,mapUv(p.xz));
        float above=p.y-l.x-${WISPS}.;
        // Long steps through clear air and through the thin sheets, short ones inside the fog.
        float step=above>0.?max(1.2+.012*t,min(above*.8,70.)):(1.1+.0135*t)*(l.y<.03?3.:p.y>l.x+3.?1.7:1.);
        if(first){step*=spread;first=false;}
        step=min(step,stop-t);
        vec3 q=p+way*step*.5;
        float next=exp(-THIN*(t+step));
        light+=haze*clear*(air-next);
        if(above<2.){
          if(step>3.)l=texture(tLayer,mapUv(q.xz));
          float d=fogAt(q,l,t);
          if(d>.004){
            float under=l.x-q.y,lost=1.-exp(-d*uDrift.w*${THICK}*step);
            float sun=landSeen(q);
            // Between here and the sun the fog hardly changes in one short step.
            if(sun>0.&&(step>6.||(i&1)==0||through<0.))through=fogTowards(q);
            vec3 c1=uSun*sun*(phase*exp(-max(through,0.))+.10*exp(-.22*max(through,0.)));
            // Light from the sky sinks into the top of the fog, and the ground sends some back.
            vec3 c2=mix(uSkySide,uSkyUp,.45)*(.40+.72*exp(-max(under,0.)*.05*uDrift.w));
            light+=(c1+c2)*clear*lost*next;
            clear*=1.-lost;
          }
        }
        air=next;
        t+=step;
      }
      if(clear<=.008)clear=0.;
      float behind=exp(-THIN*min(reach,2600.));
      if(sky)behind=air;
      light+=haze*clear*max(0.,air-behind);
      result=vec4(light,clear*behind);
    }`, {...light, ...this.shared, tPuff: {value: puffs}});
    this.join = pass(/* glsl */`
    precision highp float;precision highp int;
    uniform sampler2D tScene,tFog;uniform vec2 uRange;out vec4 result;
    ${ways}
    float away(float d){return uRange.x*uRange.y/(uRange.y-d*(uRange.y-uRange.x));}
    void main(){
      ivec2 p=ivec2(gl_FragCoord.xy),low=ivec2(floor(vec2(p-uPick)*.5)),most=textureSize(tFog,0)-1;
      float here=away(texelFetch(tDepth,p,0).r),sum=0.;
      vec2 f=vec2(p-uPick)*.5-vec2(low);
      vec4 fog=vec4(0.);
      // Each fog sample counts by how well its distance matches this pixel's.
      for(int k=0;k<4;k++){
        ivec2 o=ivec2(k&1,k>>1),i=clamp(low+o,ivec2(0),most);
        vec2 b=mix(1.-f,f,vec2(o));
        float there=away(texelFetch(tDepth,min(i*2+uPick,ivec2(uScreen)-1),0).r),w=(b.x*b.y+.02)/(.004+abs(there-here)/here);
        fog+=texelFetch(tFog,i,0)*w;sum+=w;
      }
      fog/=sum;
      result=vec4(texelFetch(tScene,p,0).rgb*fog.a+fog.rgb,1.);
    }`, {...this.shared, tScene: {value: this.scene.texture}, tFog: {value: this.fog.texture}, uRange: {value: new Vector2()}});
    this.gather = pass(/* glsl */`
    precision highp float;precision highp int;
    uniform sampler2D tNow,tPast;uniform mat4 uBefore;uniform float uShare,uTrust;in vec2 vUv;out vec4 result;
    ${ways}
    vec3 code(vec3 c){c/=1.+max(c.r,max(c.g,c.b));return vec3(dot(c,vec3(.25,.5,.25)),dot(c,vec3(.5,0.,-.5)),dot(c,vec3(-.25,.5,-.25)));}
    vec3 decode(vec3 c){float t=c.x-c.z;c=max(vec3(t+c.y,c.x+c.z,t-c.y),0.);return c/max(1.-max(c.r,max(c.g,c.b)),1e-3);}
    // Bicubic reading keeps the past sharp however often it is moved.
    vec3 past(vec2 uv){
      vec2 p=uv*uScreen,i=floor(p-.5)+.5,f=p-i;
      vec2 a=f*(-.5+f*(1.-.5*f)),b=1.+f*f*(-2.5+1.5*f),c=f*(.5+f*(2.-1.5*f)),d=f*f*(-.5+.5*f),m=b+c;
      vec2 u=(i-1.)/uScreen,v=(i+c/m)/uScreen,w=(i+2.)/uScreen;
      vec4 s=vec4(texture(tPast,vec2(v.x,u.y)).rgb,1.)*m.x*a.y+vec4(texture(tPast,vec2(u.x,v.y)).rgb,1.)*a.x*m.y+vec4(texture(tPast,v).rgb,1.)*m.x*m.y
        +vec4(texture(tPast,vec2(w.x,v.y)).rgb,1.)*d.x*m.y+vec4(texture(tPast,vec2(v.x,w.y)).rgb,1.)*m.x*d.y;
      return max(s.rgb/s.a,0.);
    }
    void main(){
      ivec2 p=ivec2(gl_FragCoord.xy),most=ivec2(uScreen)-1,front=p;
      float nearest=2.;vec3 now=vec3(0),mean=vec3(0),square=vec3(0);
      for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
        ivec2 q=clamp(p+ivec2(x,y),ivec2(0),most);
        vec3 c=code(texelFetch(tNow,q,0).rgb);
        if(x==0&&y==0)now=c;
        mean+=c;square+=c*c;
        float d=texelFetch(tDepth,q,0).r;
        if(d<nearest){nearest=d;front=q;}
      }
      vec4 was=uBefore*vec4(placeAt(vec2(front)+.5,min(nearest,.9999999)),1.);
      vec2 uv=was.xy/was.w*.5+.5+(vec2(p-front))/uScreen;
      if(uShare>=1.||was.w<0.||any(lessThan(uv,vec2(0)))||any(greaterThan(uv,vec2(1)))){result=vec4(decode(now),1.);return;}
      vec3 old=code(past(uv));
      mean/=9.;
      vec3 room=sqrt(max(square/9.-mean*mean,0.))*1.15+.0015,off=old-mean,over=abs(off/room);
      float far=max(over.x,max(over.y,over.z));
      vec3 kept=far>1.?mean+off/far:old;
      result=vec4(decode(mix(mix(kept,old,uTrust),now,uShare)),1.);
    }`, {...this.shared, tNow: {value: this.mixed.texture}, tPast: {value: null}, uBefore: {value: new Matrix4()}, uShare: {value: 1}, uTrust: {value: 0}});
  }

  size(width: number, height: number): void {
    for (const target of [this.scene, this.mixed, ...this.past]) target.setSize(width, height);
    this.fog.setSize(Math.ceil(width / 2), Math.ceil(height / 2));
    (this.shared.uScreen!.value as Vector2).set(width, height);
    for (let i = 0; i < LEVELS; i++) {
      const w = Math.max(1, width >> i + 1), h = Math.max(1, height >> i + 1);
      this.glow[i]!.setSize(w, h);
      this.bloomed[i]?.setSize(w, h);
    }
    this.fresh = true;
  }
  /** What the maps read of the finished frame. */
  get finished(): Pick<RevealOptions, 'picture' | 'depth' | 'unproject' | 'exposure'> {
    const {tDepth, uUnproject} = this.shared;
    return {picture: this.finish.uniforms.t!, depth: tDepth!, unproject: uUnproject!, exposure: () => this.exposure};
  }
  /** The past no longer matches: start again from the next frame. */
  fresh = true;
  async prepare(camera: PerspectiveCamera): Promise<void> { await compile(this.renderer, this.solid, camera, this.scene); }

  draw(camera: PerspectiveCamera, moving: boolean): void {
    const {renderer, passes, scene, shared, march, join, gather, mixed, past} = this, {width, height} = scene;
    this.still = moving ? 0 : this.still + 1;
    const n = this.frame = (this.frame + 1) % 4096, k = n % 16 + 1;
    this.light.uFrame!.value = n;
    (shared.uPick!.value as Vector2).set(n & 1, (n >> 1 ^ n) & 1);
    // Shift the picture by a part of a pixel, a different part each time.
    const {elements} = camera.projectionMatrix, jx = (halton(k, 2) - .5) * 2 / width, jy = (halton(k, 3) - .5) * 2 / height;
    this.plain.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    elements[8]! += jx;
    elements[9]! += jy;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    renderer.setRenderTarget(scene);
    renderer.clear();
    renderer.render(this.solid, camera);
    (shared.uUnproject!.value as Matrix4).multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).invert();
    elements[8]! -= jx;
    elements[9]! -= jy;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    (shared.uEye!.value as Vector3).copy(camera.position);
    passes.draw(march, this.fog);
    (join.uniforms.uRange!.value as Vector2).set(camera.near, camera.far);
    passes.draw(join, mixed);
    gather.uniforms.tPast!.value = past[0].texture;
    (gather.uniforms.uBefore!.value as Matrix4).copy(this.before);
    gather.uniforms.uShare!.value = this.fresh ? 1 : this.still > 8 ? Math.max(1 / (this.still - 2), .02) : .1;
    gather.uniforms.uTrust!.value = this.still > 8 ? 1 : 0;
    passes.draw(gather, past[1]);
    past.reverse();
    this.before.copy(this.plain);
    this.fresh = false;

    const {shrink, grow, finish} = this;
    let from = past[0];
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
    finish.uniforms.t!.value = past[0].texture;
    finish.uniforms.glow!.value = from.texture;
    (finish.uniforms.texel!.value as Vector2).set(1 / width, 1 / height);
    finish.uniforms.exposure!.value = this.exposure;
    finish.uniforms.seed!.value = n % 97 * 5.3;
    finish.uniforms.aspect!.value = width / height;
    passes.draw(finish, null);
    if (this.over?.due) {
      this.over.aim(camera.position, width, height, 2 * Math.tan(camera.fov * Math.PI / 360) / height, this.light.uTime!.value as number);
      passes.draw(this.over.material, null);
    }
  }
  dispose(): void {
    this.scene.depthTexture?.dispose();
    for (const target of [this.scene, this.fog, this.mixed, ...this.past, ...this.glow, ...this.bloomed]) target.dispose();
    for (const material of [this.march, this.join, this.gather, this.shrink, this.grow, this.finish]) material.dispose();
  }
}
