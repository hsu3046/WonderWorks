// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Shows what a scene calculates. Right of a line that the visitor can drag, the finished picture
// gives way to a map of one calculated value, painted on the surface it belongs to.
import {BufferGeometry, Camera, Mesh, Scene, Vector2, Vector3, type IUniform, type Matrix4, type ShaderMaterial, type Texture, type WebGLRenderer} from 'three';
import {pass} from './flow';
import {compile} from './quality';
import {windGLSL} from './wind';

export interface Chart {
  id: string;
  /** On the button, and over the scale. */
  button: string;
  name: string;
  unit: string;
  /** The value at the bright end of the scale. */
  most: () => number;
}
/** From nothing to the most, as sRGB. Each step is lighter than the one before. */
const COLOURS = [[21, 34, 66], [28, 92, 125], [54, 158, 150], [160, 205, 110], [250, 224, 120]] as const;

export interface RevealOptions {
  /** The finished light of the scene, its depth, and the way back from the screen into the scene. */
  picture: IUniform<Texture | null>;
  depth: IUniform<Texture | null>;
  unproject: IUniform<Matrix4>;
  exposure: () => number;
  uniforms: Record<string, IUniform>;
  /**
   * GLSL with three functions. `bool sheet(vec3 eye,vec3 way,float far,out float t)` finds the
   * moving layer along a line of sight, `vec4 chartAt(vec3 p,bool layer)` gives the value at a place
   * (how much, whether there is any, relief around 1, a dark line) and `vec2 stream(vec2 p)` the
   * way things run there. `uMap` holds the number of the chart.
   */
  declare: string;
}

export function revealPass({picture, depth, unproject, uniforms, declare}: RevealOptions, own: Record<string, IUniform>): ShaderMaterial {
  const steps = COLOURS.length - 1, colours = COLOURS.map(c => `vec3(${c.map(x => (x / 255).toFixed(3)).join()})`).join();
  return pass(/* glsl */`
  precision highp float;precision highp int;precision highp sampler2D;precision highp sampler3D;
  uniform sampler2D tPicture,tDepth;uniform mat4 uUnproject;uniform vec3 uEye;uniform vec2 uScreen;
  uniform float uSplit,uMost,uClock,uExposure,uPixel;uniform int uMap;
  in vec2 vUv;out vec4 result;
  ${windGLSL}
  ${declare}
  const vec3 COLOURS[${steps + 1}]=vec3[${steps + 1}](${colours});
  vec3 ramp(float x){
    x=clamp(x,0.,1.)*${steps}.;int i=min(int(x),${steps - 1});
    return mix(COLOURS[i],COLOURS[i+1],x-float(i));
  }
  vec3 placeAt(vec2 pixel,float d){vec4 p=uUnproject*vec4(pixel/uScreen*2.-1.,d*2.-1.,1.);return p.xyz/p.w;}
  // Grains of noise smeared along the stream. The smear slides, so the strokes creep the way it runs.
  float brush(vec2 p,float size){
    float turn=windNoise(p/size*.21+7.)*6.283+uClock*4.5,sum=0.,all=0.;
    for(int side=-1;side<=1;side+=2){
      vec2 q=p;
      for(int i=0;i<9;i++){
        float s=float(i)*float(side),w=(.5+.5*cos(s*.62+turn))*exp(-s*s*.028);
        if(side>0||i>0){sum+=w*windNoise(q/size);all+=w;}
        vec2 v=stream(q);
        q+=float(side)*v/max(length(v),1e-4)*size*.7;
      }
    }
    return clamp((sum/all-.5)*2.6+.5,0.,1.);
  }
  // Strokes of one size on the screen, near and far.
  float strokes(vec2 p,float grain){
    float level=log2(grain),low=floor(level);
    return mix(brush(p,exp2(low)),brush(p,exp2(low+1.)),level-low);
  }
  void main(){
    vec2 pixel=gl_FragCoord.xy;
    if(pixel.x<uSplit*uScreen.x)discard;
    vec3 c=texture(tPicture,vUv).rgb*uExposure;
    float grey=dot(c,vec3(.2126,.7152,.0722));
    vec3 base=vec3(.92,.98,1.06)*pow(grey/(1.+grey),.4545)*.78;
    ivec2 at=ivec2(pixel),most=ivec2(uScreen)-1;
    float d=texelFetch(tDepth,at,0).r;
    vec3 behind=placeAt(pixel,min(d,.9999999)),way=behind-uEye;
    float far=length(way),t=0.;way/=far;
    // How much of this pixel the layer covers. Reading the neighbours keeps its edge smooth.
    float near[9],last=0.,cover=0.;
    for(int k=0;k<9;k++){
      ivec2 o=ivec2(k%3,k/3)-1;float n=texelFetch(tDepth,clamp(at+o,ivec2(0),most),0).r;
      near[k]=n>=1.?1e5:distance(placeAt(pixel+vec2(o),n),uEye);last=max(last,near[k]);
    }
    bool sky=d>=1.,layer=sheet(uEye,way,last+4.,t);
    if(layer){
      float all=0.;
      for(int k=0;k<9;k++){
        ivec2 o=ivec2(k%3,k/3)-1;float w=exp(-.6*float(o.x*o.x+o.y*o.y));
        cover+=w*step(t*.998,near[k]);all+=w;
      }
      cover/=all;
    }
    vec3 shown=base;
    for(int k=0;k<2;k++){
      // First whatever is solid, unless the layer hides it, then the layer.
      if(k==0?sky||layer&&far>t:cover<.01)continue;
      vec3 p=k==0?behind:uEye+way*t;
      vec4 s=chartAt(p,k==1);
      if(s.y<=0.)continue;
      float reach=k==0?far:t,grain=max(reach*uPixel*7./sqrt(max(abs(way.y),.12)),.02);
      vec3 paint=ramp(s.x)*s.z*(.66+.62*strokes(p.xz,grain)*smoothstep(0.,.08,s.x));
      paint*=1.-.55*s.w;
      // Solid things keep some of their own light, so that their shapes stay readable.
      if(k==0)paint*=.66+1.1*base.g;
      shown=mix(shown,paint,s.y*(k==0?1.:cover));
    }
    result=vec4(shown,1.);
  }`, {tPicture: picture, tDepth: depth, uUnproject: unproject, ...uniforms, ...own});
}

export class Reveal {
  /** Draw this over the finished picture while `due`. */
  readonly material: ShaderMaterial;
  private readonly own = {
    uEye: {value: new Vector3()}, uScreen: {value: new Vector2(1, 1)}, uSplit: {value: .5}, uMost: {value: 1}, uClock: {value: 0},
    uExposure: {value: 1}, uPixel: {value: .001}, uMap: {value: 0},
  };
  private readonly buttons: HTMLButtonElement[];
  private readonly line = document.createElement('div');
  private readonly grip = document.createElement('button');
  private readonly scale = document.createElement('p');
  private readonly title = document.createElement('b');
  private readonly high = document.createElement('span');
  private chosen = -1;
  private share = .5;
  private untried = false;

  /** The buttons go into `controls` before `next`, the line and the scale into `screen`. */
  constructor(private readonly options: RevealOptions, private readonly charts: readonly Chart[], screen: HTMLElement, controls: HTMLElement, next: Element, private readonly changed: () => void) {
    this.material = revealPass(options, this.own);
    const group = document.createElement('div'), name = document.createElement('span');
    group.className = 'reveal-charts';
    group.setAttribute('role', 'group');
    group.setAttribute('aria-labelledby', name.id = 'reveal-name');
    name.textContent = 'Show the calculation';
    this.buttons = charts.map((chart, i) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.chart = chart.id;
      button.textContent = chart.button;
      button.addEventListener('click', () => this.choose(this.chosen === i ? -1 : i));
      return button;
    });
    group.append(name, ...this.buttons);
    controls.insertBefore(group, next);

    const {line, grip, scale} = this, bar = document.createElement('i'), low = document.createElement('span');
    line.className = 'reveal-line';
    grip.type = 'button';
    grip.setAttribute('role', 'slider');
    grip.setAttribute('aria-label', 'Finished picture on the left, calculation on the right');
    grip.setAttribute('aria-valuemin', '0');
    grip.setAttribute('aria-valuemax', '100');
    line.append(grip);
    scale.className = 'reveal-scale';
    low.textContent = '0';
    bar.style.background = `linear-gradient(90deg,${COLOURS.map(c => `rgb(${c.join()})`).join()})`;
    scale.append(this.title, low, bar, this.high);
    screen.prepend(line, scale);
    const drag = (event: PointerEvent) => { if (line.hasPointerCapture(event.pointerId)) this.split(event.clientX / innerWidth); };
    line.addEventListener('pointerdown', event => { line.setPointerCapture(event.pointerId); drag(event); });
    line.addEventListener('pointermove', drag);
    grip.addEventListener('keydown', event => {
      const step = {ArrowLeft: -.02, ArrowRight: .02, PageDown: -.1, PageUp: .1, Home: -1, End: 1}[event.key];
      if (!step) return;
      event.preventDefault();
      this.split(this.share + step);
    });
    this.split(.5);
    this.choose(-1);
  }
  get on(): boolean { return this.chosen >= 0; }
  get due(): boolean { return this.on || this.untried; }
  /**
   * Call this once the scene runs, so that the first press answers at once. Some drivers finish
   * a program only when it first draws, so the next frame draws it once with nothing to show.
   */
  async prepare(renderer: WebGLRenderer): Promise<void> {
    await compile(renderer, new Scene().add(new Mesh(new BufferGeometry(), this.material)), new Camera());
    this.untried = true;
    this.changed();
  }

  private choose(index: number): void {
    this.chosen = index;
    this.own.uMap.value = Math.max(0, index);
    this.buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
    this.line.hidden = this.scale.hidden = index < 0;
    if (index >= 0) this.title.textContent = this.charts[index]!.name;
    this.changed();
  }
  private split(share: number): void {
    const {line, grip, scale} = this, at = this.share = Math.min(.98, Math.max(.02, share));
    line.style.left = `${at * 100}%`;
    scale.style.setProperty('--at', `${at * 100}%`);
    grip.setAttribute('aria-valuenow', String(Math.round(at * 100)));
    this.changed();
  }
  reset(): void {
    this.split(.5);
    this.choose(-1);
  }
  /** Before drawing: the eye, the size of the picture, the angle of one pixel and the time. */
  aim(eye: Vector3, width: number, height: number, pixel: number, time: number): void {
    const {own} = this, chart = this.charts[Math.max(0, this.chosen)]!, most = chart.most(), text = `${most < 10 ? +most.toFixed(1) : Math.round(most)} ${chart.unit}`;
    own.uEye.value.copy(eye);
    own.uScreen.value.set(width, height);
    own.uPixel.value = pixel;
    own.uClock.value = time;
    own.uExposure.value = this.options.exposure();
    own.uMost.value = most;
    // Past the right edge nothing shows.
    own.uSplit.value = this.on ? this.share : 2;
    this.untried = false;
    if (this.high.textContent !== text) this.high.textContent = text;
  }
}
