// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The river itself: the shared flow solver on this valley, plus the foam that breaking water
// makes and carries away, and the textures that the picture reads.
import {HalfFloatType, LinearFilter, RGBAFormat, Vector4, WebGLRenderTarget, type IUniform, type ShaderMaterial} from 'three';
import {Flow, flowGLSL, pass, type Passes} from '../../shared/runtime/flow';
import {windGLSL, type Wind} from '../../shared/runtime/wind';
import {CELL, COLUMNS, LENGTH, ROWS, WIDTH, fall, ground, middle, half, sandbar} from './land';

const STEP = 1 / 240, SOURCE = -LENGTH / 2;

/** Reads the river anywhere in the scene. */
export const riverGLSL = /* glsl */`
uniform sampler2D tWater; // level, speed x, speed z, and depth, or how far away the water is as a negative number
uniform sampler2D tFoam; // foam on the surface, air under it, wet ground, churn
uniform sampler2D tSlope; // slope x and z of the level, curl, how hard the current is squeezed
const vec2 RIVER_SIZE=vec2(${LENGTH.toFixed(4)},${WIDTH.toFixed(4)});
vec2 riverUv(vec2 p){return p/RIVER_SIZE+.5;}
`;

export class River {
  readonly flow: Flow;
  readonly uniforms: Record<'tWater' | 'tFoam' | 'tSlope', IUniform>;
  /** How much water arrives. 1 is an ordinary night. */
  current = 1;
  private readonly push = {uTime: {value: 0}, uInflow: {value: new Vector4()}, uSwell: {value: 0},
    uTouch: {value: new Vector4(0, 0, 1, 0)}, uTouchPush: {value: new Vector4()}};
  private readonly water: [WebGLRenderTarget, WebGLRenderTarget];
  private readonly slope: WebGLRenderTarget;
  private readonly foam: [WebGLRenderTarget, WebGLRenderTarget];
  private readonly show: ShaderMaterial;
  private readonly incline: ShaderMaterial;
  private readonly froth: ShaderMaterial;
  private readonly frothTime = {value: 0};
  private readonly before: IUniform = {value: null};
  private readonly natural: Float32Array;
  private readonly change = new Float32Array(COLUMNS * ROWS);
  private running = false;
  private arriving = 1;

  constructor(private readonly passes: Passes, wind: Wind) {
    const uniforms = {...this.push, ...wind.uniforms};
    this.flow = new Flow(passes, {
      columns: COLUMNS, rows: ROWS, cell: CELL, gravity: 9.81, roughness: .042, slip: .55, step: STEP, fastest: 6.5, uniforms,
      declare: windGLSL + /* glsl */`
      uniform float uTime,uSwell;
      uniform vec4 uInflow; // level of the arriving water, its speed, the middle and half width of the channel there
      uniform vec4 uTouch; // a hand in the water: where, how wide, how hard it presses
      uniform vec4 uTouchPush;`,
      push: /* glsl */`
      // Turbulence too fine for the grid keeps nudging the current, or its eddies would die out.
      float quick=dot(speed,speed);
      vec2 a=place*1.15+vec2(-uTime*.9,uTime*.31),b=place*2.7+vec2(-uTime*1.7,-uTime*.6);
      speed+=uStep*quick*.1*(vec2(windNoise(a),windNoise(a+91.3))+.6*vec2(windNoise(b),windNoise(b+17.7))-.8);
      // The wind drags the top of the water along with it.
      if(depth>.03)speed+=uStep*uWind.xy*uWind.z*uWind.z*gustAt(place)*.0011/max(depth,.12);
      float reach=length(place-uTouch.xy)/uTouch.z;
      if(reach<2.5)speed+=uStep*uTouchPush.xy*exp(-reach*reach*2.);`,
      feed: /* glsl */`
      if(c.x<3){
        float bank=(place.y-uInflow.z)/uInflow.w;
        depth=max(0.,uInflow.x-bedAt(c));
        speed=vec2(depth>.02?uInflow.y*(1.-.7*bank*bank):0.,0.);
      }else if(c.x>uCells.x-3){
        depth=w.x;speed=vec2(max(w.y,.6),w.z);
      }
      // A change in the current reaches the whole river within seconds instead of flowing down to it.
      if(depth>.08)depth=max(.05,depth+uStep*uSwell*depth);
      float reach=length(place-uTouch.xy)/uTouch.z;
      if(depth>.02&&reach<2.5)depth=max(.01,depth+uStep*uTouch.w*(2.*reach*reach-1.)*exp(-reach*reach*2.));`,
    });
    this.natural = this.flow.bed.slice();
    for (let j = 0, k = 0; j < ROWS; j++) for (let i = 0; i < COLUMNS; i++, k++)
      this.natural[k] = ground((i + .5 - COLUMNS / 2) * CELL, (j + .5 - ROWS / 2) * CELL);
    this.flow.bed.set(this.natural);
    const make = () => new WebGLRenderTarget(COLUMNS, ROWS, {type: HalfFloatType, format: RGBAFormat, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false});
    this.water = [make(), make()];
    this.slope = make();
    this.foam = [make(), make()];
    this.uniforms = {tWater: {value: this.water[0].texture}, tFoam: {value: this.foam[0].texture}, tSlope: {value: this.slope.texture}};
    const head = flowGLSL + 'in vec2 vUv;out vec4 result;\n';
    // Carry the level on under the banks and rocks, a cell further each time, so that the drawn
    // surface meets them along a clean line instead of ending on the edge of a cell.
    this.show = pass(head + /* glsl */`
    uniform sampler2D tBefore;
    void main(){
      ivec2 c=ivec2(gl_FragCoord.xy);
      vec4 s=cellAt(c);
      vec2 speed=.5*(s.yz+vec2(cellAt(c-ivec2(1,0)).y,cellAt(c-ivec2(0,1)).z));
      float bed=bedAt(c),level=bed+s.x,depth=s.x;
      if(s.x<.012){
        float sum=0.,weight=0.,most=-99.,nearest=-3.;
        for(int k=0;k<8;k++){
          float a=float(k)*.7853982;
          ivec2 o=clamp(c+ivec2(round(1.42*vec2(cos(a),sin(a)))),ivec2(0),ivec2(uCells)-1);
          vec2 there=texelFetch(tBefore,o,0).xw;float near=there.x;
          nearest=max(nearest,min(there.y,0.));
          if(cellAt(o).x>.012){sum+=near;weight++;}
          most=max(most,near);
        }
        level=max(weight>0.?sum/weight:most-${(CELL * .2).toFixed(5)},bed-1.5);
        if(level>bed)level=mix(level,bed,.85);
        speed=vec2(0);depth=max(nearest-${(CELL * 1.2).toFixed(5)},-3.);
      }
      result=vec4(level,speed,depth);
    }`, {...this.flow.uniforms, tBefore: this.before});
    this.incline = pass(/* glsl */`
    precision highp float;precision highp sampler2D;
    uniform sampler2D tWater;in vec2 vUv;out vec4 result;
    vec4 at(ivec2 c){return texelFetch(tWater,clamp(c,ivec2(0),ivec2(${COLUMNS - 1},${ROWS - 1})),0);}
    void main(){
      ivec2 c=ivec2(gl_FragCoord.xy);
      vec4 s=at(c),e=at(c+ivec2(1,0)),w=at(c-ivec2(1,0)),n=at(c+ivec2(0,1)),d=at(c-ivec2(0,1));
      vec4 ne=at(c+ivec2(1,1)),nw=at(c+ivec2(-1,1)),de=at(c+ivec2(1,-1)),dw=at(c-ivec2(1,1));
      vec2 slope=vec2(2.*(e.x-w.x)+ne.x-nw.x+de.x-dw.x,2.*(n.x-d.x)+ne.x-de.x+nw.x-dw.x)/${(8 * CELL).toFixed(6)};
      float squeeze=-(e.y-w.y+n.z-d.z)/${(2 * CELL).toFixed(6)};
      float curl=(e.z-w.z-n.y+d.y)/${(2 * CELL).toFixed(6)};
      result=vec4(slope,curl,squeeze);
    }`, {tWater: this.uniforms.tWater});
    this.froth = pass(/* glsl */`
    precision highp float;precision highp sampler2D;
    uniform sampler2D tWater,tSlope,tFoam;uniform float uSeconds;in vec2 vUv;out vec4 result;
    const vec2 SIZE=vec2(${LENGTH.toFixed(4)},${WIDTH.toFixed(4)});
    // Catmull-Rom from nine reads. Plain linear reads would smear the foam away within a metre.
    vec4 sharp(vec2 uv){
      vec2 grid=vec2(${COLUMNS}.,${ROWS}.),p=uv*grid-.5,i=floor(p),f=p-i;
      vec2 a=f*(-.5+f*(1.-.5*f)),b=1.+f*f*(-2.5+1.5*f),c=f*(.5+f*(2.-1.5*f)),d=f*f*(-.5+.5*f),m=b+c;
      vec2 u0=(i-.5)/grid,u1=(i+.5+c/m)/grid,u2=(i+2.5)/grid;
      vec4 r=texture(tFoam,vec2(u1.x,u0.y))*m.x*a.y+texture(tFoam,vec2(u0.x,u1.y))*a.x*m.y+texture(tFoam,u1)*m.x*m.y
            +texture(tFoam,vec2(u2.x,u1.y))*d.x*m.y+texture(tFoam,vec2(u1.x,u2.y))*m.x*d.y;
      return max(r/(m.x*a.y+a.x*m.y+m.x*m.y+d.x*m.y+m.x*d.y),0.);
    }
    void main(){
      vec4 water=texture(tWater,vUv),slope=texture(tSlope,vUv),here=texture(tFoam,vUv);
      vec2 back=water.yz*uSeconds;
      back=texture(tWater,vUv-.5*back/SIZE).yz*uSeconds;
      vec4 old=sharp(vUv-back/SIZE);
      float speed=length(water.yz),depth=water.w,wet=step(.012,depth);
      // Froude's number: above one the water outruns its own waves, and has to break to slow down.
      float quick=speed/sqrt(9.81*max(depth,.04));
      float jump=max(0.,slope.w-.5)*speed*smoothstep(.1,.3,depth);
      float steep=smoothstep(.22,.6,length(slope.xy))*smoothstep(.7,2.2,speed);
      float shear=smoothstep(3.5,10.,abs(slope.z))*smoothstep(.8,2.,speed);
      float broken=jump*1.0+steep*1.2+shear*.05+smoothstep(1.4,2.2,quick)*smoothstep(1.6,3.,speed)*smoothstep(.05,.2,depth)*.16;
      broken=max(0.,broken-.16)*smoothstep(.02,.07,vUv.x);
      float churn=mix(old.a,min(broken*.5,1.),1.-exp(-uSeconds*3.));
      float foam=(old.r+uSeconds*broken*3.6*(1.15-old.r))*exp(-uSeconds*(.22+1.7*old.r+.5*smoothstep(.9,.2,speed)));
      float air=(old.g+uSeconds*broken*1.5*(1.-old.g))*exp(-uSeconds*.8);
      float damp=max(depth>.012?1.:0.,here.b-uSeconds*.025);
      result=vec4(clamp(foam,0.,1.2)*wet,clamp(air,0.,1.)*wet,damp,churn*wet);
    }`, {...this.uniforms, uSeconds: this.frothTime});
    this.arrive(1);
  }

  get bed(): Float32Array { return this.flow.bed; }

  /** Lay rocks on the bed. `heights` holds their tops, or -Infinity where there is none. */
  obstruct(heights: Float32Array): void {
    const {change, natural, flow: {bed, bedTexture}} = this;
    for (let k = 0; k < bed.length; k++) {
      const next = Math.max(natural[k]!, heights[k]!);
      change[k] = next - bed[k]!;
      bed[k] = next;
    }
    if (this.running) this.flow.shift(change, this.water[0].texture);
    else bedTexture.needsUpdate = true;
  }

  private arrive(amount: number): void {
    // Manning's formula for a wide channel gives the depth and speed that belong to this much water.
    const depth = .8 * amount ** .6, speed = 1.35 * amount ** .4;
    this.push.uInflow.value.set(fall(SOURCE) + .02 + depth - .62, speed, middle(SOURCE), half(SOURCE));
  }

  /** Fill the channel, then let it run until the rocks have shaped it. */
  fill(): void {
    const state = new Float32Array(COLUMNS * ROWS * 4), {bed} = this.flow;
    for (let j = 0, k = 0; j < ROWS; j++) for (let i = 0; i < COLUMNS; i++, k++) {
      const x = (i + .5 - COLUMNS / 2) * CELL, z = (j + .5 - ROWS / 2) * CELL;
      const depth = Math.max(0, fall(x) + .1 - bed[k]!) * (z > middle(x) - half(x) - 2 && sandbar(x, z) < .12 ? 1 : 0);
      state[k * 4] = depth;
      state[k * 4 + 1] = depth > .05 ? 1.7 * Math.min(1, depth / .5) : 0;
    }
    this.flow.load(state);
    this.running = true;
  }
  touch(x: number, z: number, wide: number, press: number, pushX: number, pushZ: number): void {
    this.push.uTouch.value.set(x, z, wide, press);
    this.push.uTouchPush.value.set(pushX, pushZ, 0, 0);
  }

  update(seconds: number, time: number): void {
    this.push.uTime.value = time;
    const before = this.arriving;
    this.arriving += (this.current - before) * (1 - Math.exp(-seconds / 1.5));
    this.arrive(this.arriving);
    this.push.uSwell.value = seconds ? .6 * Math.log(this.arriving / before) / seconds : 0;
    this.flow.update(seconds);
    this.before.value = this.water[0].texture;
    this.passes.draw(this.show, this.water[1]);
    this.water.reverse();
    this.uniforms.tWater.value = this.water[0].texture;
    this.passes.draw(this.incline, this.slope);
    this.frothTime.value = seconds;
    this.uniforms.tFoam.value = this.foam[0].texture;
    this.passes.draw(this.froth, this.foam[1]);
    this.foam.reverse();
    this.uniforms.tFoam.value = this.foam[0].texture;
  }

  dispose(): void {
    this.flow.dispose();
    for (const target of [...this.water, this.slope, ...this.foam]) target.dispose();
    for (const material of [this.show, this.incline, this.froth]) material.dispose();
  }
}
