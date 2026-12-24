// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Cold fog is a little heavier than the air around it, so it runs downhill like very lazy water:
// it fills the glen, laps round spurs and pours over saddles. The shared solver moves its depth;
// this file adds the wind, the trees that slow it, and the hand that parts it.
import {
  DataTexture, FloatType, HalfFloatType, LinearFilter, RGBAFormat, RedFormat, Vector2, Vector3, Vector4, WebGLRenderTarget,
  UnsignedByteType, type IUniform, type ShaderMaterial, type TextureDataType, type WebGLRenderer,
} from 'three';
import {Flow, flowGLSL, pass, type Passes} from '../../shared/runtime/flow';
import {windGLSL, type Wind} from '../../shared/runtime/wind';
import {CELL as FINE, CELLS as WIDE, NORTH, WEST, clamp, type Land} from './land';

export const CELLS = 512, CELL = WIDE * FINE / CELLS;
/** Fog moves slowly. The work shows it a little faster than life, as a time-lapse does. */
export const HASTE = 2.4;
/** The pictures of fog that ride on the flow are renewed this often, in the fog's own seconds. */
const RENEW = 110;
const EYE = 128;
/** The hand and the ear get heights as three bytes, because not every phone can draw into floats. */
const LOWEST = -1024, FINENESS = 256;

export const fogGLSL = /* glsl */`
uniform sampler2D tLayer; // level of the top, depth, speed towards +x and +z
uniform sampler2D tDrift; // how far the fog has travelled since each of two pictures was renewed
uniform vec4 uDrift; // share of the second picture, height of the ordinary top, fog's own time, thickness
vec2 mapUv(vec2 p){return (p-vec2(${WEST.toFixed(1)},${NORTH.toFixed(1)}))/${(WIDE * FINE).toFixed(1)};}
`;

export class Fog {
  /** Metres above the bottom of the glen, and thickness: 1 is an ordinary morning. */
  level = 30;
  amount = 1;
  readonly uniforms: Record<string, IUniform>;
  private readonly flow: Flow;
  private readonly layer: WebGLRenderTarget;
  private readonly small: WebGLRenderTarget;
  private drift: [WebGLRenderTarget, WebGLRenderTarget];
  private readonly packing: ShaderMaterial;
  private readonly shrinking: ShaderMaterial;
  private readonly drifting: ShaderMaterial;
  private readonly own = {uLevel: {value: 30}, uHand: {value: new Vector4(0, 0, 1, 0)}, uPull: {value: new Vector2()}, uClock: {value: 0}, uEager: {value: 0}};
  private readonly bytes = new Uint8Array(EYE * EYE * 4);
  private readonly seen = new Float32Array(EYE * EYE);
  private reading = false;
  private clock = 0;
  private spare = 0;

  constructor(private readonly passes: Passes, land: Land, trees: Float32Array, wind: Wind) {
    const drag = new DataTexture(trees, CELLS, CELLS, RedFormat, FloatType);
    drag.needsUpdate = true;
    const shared = {...wind.uniforms, ...this.own, tTrees: {value: drag}};
    this.flow = new Flow(passes, {
      columns: CELLS, rows: CELLS, cell: CELL, gravity: .16, roughness: .05, slip: .96, thick: .7, step: .2, fastest: 7,
      uniforms: shared,
      declare: windGLSL + /* glsl */`
      uniform float uLevel,uClock,uEager;uniform vec4 uHand;uniform vec2 uPull;uniform sampler2D tTrees;
      vec2 world(vec2 place){return place+vec2(${(WEST + WIDE * FINE / 2).toFixed(1)},${(NORTH + WIDE * FINE / 2).toFixed(1)});}`,
      push: /* glsl */`
      vec2 spot=world(place);
      // Wind drags the top along. Thin fog feels all of it, a deep pool only a share.
      vec2 blow=uWind.xy*uWind.z*(.08+.30*gustAt(spot*.22));
      speed+=uStep*(blow-speed)*(.035+.5/(4.+depth));
      speed*=1.-min(.6,uStep*.30*texelFetch(tTrees,c,0).r);
      float reach=length(spot-uHand.xy)/uHand.z,grip=exp(-reach*reach)*uHand.w;
      speed+=uStep*grip*(uPull+normalize(spot-uHand.xy+1e-3)*2.6*reach);`,
      feed: /* glsl */`
      vec2 spot=world(place);
      float bed=bedAt(c);
      // Moist ground breathes out in some places and dry air drinks it up in others.
      float patchy=windNoise(spot*.0085+vec2(uClock*.004,0.))*.65+windNoise(spot*.021-vec2(0.,uClock*.007))*.35;
      float want=max(0.,uLevel+(patchy-.5)*17.-bed);
      vec2 rim=min(spot-vec2(${WEST.toFixed(1)},${NORTH.toFixed(1)}),vec2(${(WEST + WIDE * FINE).toFixed(1)},${(NORTH + WIDE * FINE).toFixed(1)})-spot);
      float edge=smoothstep(90.,10.,min(rim.x,rim.y));
      depth+=uStep*(want-depth)*(depth<want?.030:.022)+(want-depth)*max(edge*.2,uEager);
      // High on a slope it thins out and is gone.
      depth*=1.-uStep*.05*smoothstep(uLevel+4.,uLevel+34.,bed);
      float reach=length(spot-uHand.xy)/uHand.z;
      depth*=1.-min(.5,uStep*1.5*uHand.w*exp(-reach*reach));
      if(depth<.02)depth=0.;`,
    });
    const {bed} = this.flow, share = CELL / FINE;
    for (let j = 0; j < CELLS; j++) for (let i = 0; i < CELLS; i++) {
      let sum = 0;
      for (let b = 0; b < share; b++) for (let a = 0; a < share; a++) sum += land.heights[(j * share + b) * WIDE + i * share + a]!;
      bed[j * CELLS + i] = sum / share ** 2;
    }
    this.flow.bedTexture.needsUpdate = true;
    const target = (size: number, type: TextureDataType) =>
      new WebGLRenderTarget(size, size, {type, format: RGBAFormat, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false});
    this.layer = target(CELLS, HalfFloatType);
    this.small = target(EYE, UnsignedByteType);
    this.drift = [target(CELLS, HalfFloatType), target(CELLS, HalfFloatType)];
    // Beyond the shore the level is carried on for a few cells, so that it meets the slope smoothly.
    this.packing = pass(flowGLSL + /* glsl */`
    in vec2 vUv;out vec4 result;
    void main(){
      ivec2 c=ivec2(gl_FragCoord.xy);
      vec4 s=cellAt(c),w=cellAt(c-ivec2(1,0)),d=cellAt(c-ivec2(0,1));
      float bed=bedAt(c),level=bed+s.x,wet=smoothstep(0.,1.2,s.x),sum=0.,share=0.;
      for(int b=-2;b<=2;b++)for(int a=-2;a<=2;a++){
        ivec2 q=c+ivec2(a,b);float deep=cellAt(q).x,k=min(deep,3.)*exp(-.35*float(a*a+b*b));
        sum+=(bedAt(q)+deep)*k;share+=k;
      }
      float around=share>.02?min(sum/share,bed+.5):bed-8.;
      result=vec4(mix(around,level,wet),s.x,.5*(s.y+w.y),.5*(s.z+d.z));
    }`, this.flow.uniforms);
    this.shrinking = pass(/* glsl */`
    precision highp float;precision highp int;
    uniform highp sampler2D t;in vec2 vUv;out vec4 result;
    void main(){
      uint height=uint(clamp((texture(t,vUv).x-(${LOWEST.toFixed(1)}))*${FINENESS.toFixed(1)},0.,16777215.));
      result=vec4(float(height&255u),float((height>>8u)&255u),float((height>>16u)&255u),255.)/255.;
    }`, {t: {value: this.layer.texture}});
    this.drifting = pass(/* glsl */`
    precision highp float;precision highp sampler2D;
    uniform sampler2D tLayer,tLast;uniform vec3 uGo;in vec2 vUv;out vec4 result;
    void main(){
      vec2 step=texture(tLayer,vUv).zw*uGo.x;
      vec4 far=texture(tLast,vUv-step/${(WIDE * FINE).toFixed(1)})+step.xyxy;
      result=vec4(uGo.y>.5?vec2(0):far.xy,uGo.z>.5?vec2(0):far.zw);
    }`, {tLayer: {value: this.layer.texture}, tLast: {value: null}, uGo: {value: new Vector3()}});
    this.uniforms = {tLayer: {value: this.layer.texture}, tDrift: {value: null}, uDrift: {value: new Vector4()}};
    this.settle();
  }

  /** Start again from a glen that has been filling all night. */
  settle(): void {
    const {bed} = this.flow, state = new Float32Array(CELLS * CELLS * 4);
    for (let i = 0; i < bed.length; i++) state[i * 4] = Math.max(0, this.level - bed[i]!);
    this.flow.load(state);
    this.own.uLevel.value = this.level;
    this.touch(0, 0, 1, 0, 0, 0);
    this.clock = this.spare = 0;
    for (const target of this.drift) this.passes.renderer.initRenderTarget(target);
    this.move(0, true);
    this.pack();
  }
  /** The hand: place, radius, strength, and the way it drags. */
  touch(x: number, z: number, radius: number, strength: number, pullX: number, pullZ: number): void {
    this.own.uHand.value.set(x, z, radius, strength);
    this.own.uPull.value.set(pullX, pullZ);
  }
  private pack(): void { this.passes.draw(this.packing, this.layer); }
  private move(seconds: number, fresh = false): void {
    const {uniforms} = this.drifting, go = uniforms.uGo!.value as Vector3;
    const phase = (t: number) => (t / RENEW % 1 + 1) % 1, a = phase(this.clock), b = phase(this.clock + RENEW / 2);
    this.clock += seconds;
    go.x = seconds;
    go.y = Number(fresh || phase(this.clock) < a);
    go.z = Number(fresh || phase(this.clock + RENEW / 2) < b);
    uniforms.tLast!.value = this.drift[0].texture;
    this.passes.draw(this.drifting, this.drift[1]);
    this.drift.reverse();
    this.uniforms.tDrift!.value = this.drift[0].texture;
    // A picture is invisible at the moment when it is renewed.
    const now = phase(this.clock);
    (this.uniforms.uDrift!.value as Vector4).set(Math.abs(now * 2 - 1), this.level, this.clock, this.amount);
  }
  update(seconds: number): void {
    const own = seconds * HASTE, {uLevel} = this.own;
    // The slider moves the level at once, the fog follows in a few seconds.
    const behind = Math.abs(this.level - uLevel.value);
    uLevel.value = this.level;
    this.hurry = clamp(this.hurry + behind * .35, 0, 4);
    this.own.uEager.value = this.hurry > .01 ? .045 : 0;
    this.hurry = Math.max(0, this.hurry - seconds);
    this.own.uClock.value = this.clock;
    this.spare += own;
    if (this.flow.update(own, 4)) this.pack();
    this.move(own);
  }
  private hurry = 0;
  /** While paused, a changed level still has to show. */
  jump(): void {
    if (Math.abs(this.level - this.own.uLevel.value) > .01) this.settle();
    (this.uniforms.uDrift!.value as Vector4).w = this.amount;
  }

  /** Copy a small picture of the layer back, for the hand and the ear. */
  async look(renderer: WebGLRenderer): Promise<void> {
    if (this.reading) return;
    this.reading = true;
    try {
      this.passes.draw(this.shrinking, this.small);
      const {bytes, seen} = this;
      await renderer.readRenderTargetPixelsAsync(this.small, 0, 0, EYE, EYE, bytes);
      for (let i = 0, k = 0; i < seen.length; i++, k += 4) seen[i] = (bytes[k]! + bytes[k + 1]! * 256 + bytes[k + 2]! * 65536) / FINENESS + LOWEST;
    } finally { this.reading = false; }
  }
  /** Height of the fog's top here, as last seen. */
  top(x: number, z: number): number {
    const u = clamp((x - WEST) / (WIDE * FINE) * EYE - .5, 0, EYE - 1.001), v = clamp((z - NORTH) / (WIDE * FINE) * EYE - .5, 0, EYE - 1.001);
    const i = Math.floor(u), j = Math.floor(v), s = u - i, t = v - j, at = (a: number, b: number) => this.seen[(j + b) * EYE + i + a]!;
    return (at(0, 0) * (1 - s) + at(1, 0) * s) * (1 - t) + (at(0, 1) * (1 - s) + at(1, 1) * s) * t;
  }
  dispose(): void {
    this.flow.dispose();
    for (const target of [this.layer, this.small, ...this.drift]) target.dispose();
    for (const material of [this.packing, this.shrinking, this.drifting]) material.dispose();
  }
}
