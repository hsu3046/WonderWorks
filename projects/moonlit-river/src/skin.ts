// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// What rides on the river: waves too short for the flow solver, and foam. Both are really carried
// by the current on a grid twice as fine, so waves fan out behind a rock, crowd together where the
// current holds them back, and foam is torn into threads instead of being a pattern that slides.
import {HalfFloatType, LinearFilter, LinearMipmapLinearFilter, RGBAFormat, WebGLRenderTarget, type IUniform, type ShaderMaterial, type Texture} from 'three';
import {pass, type Passes} from '../../shared/runtime/flow.ts';
import {CELL, COLUMNS, ROWS} from './land.ts';
import {riverGLSL, type River} from './river.ts';

const FINER = 2, WIDE = COLUMNS * FINER, HIGH = ROWS * FINER, FINE = CELL / FINER, STEP = 1 / 60;

/** Reads the surface anywhere on the river, with `riverUv`. */
export const skinGLSL = /* glsl */`
uniform sampler2D tSkin; // height of the short waves, how fast it changes, foam, air under the surface
uniform sampler2D tFine; // slope x and z with the foam's own bulk, squared slope, foam
#define FOAM_BULK .045
`;

export class Skin {
  readonly uniforms: Record<'tSkin' | 'tFine', IUniform>;
  private readonly state: [WebGLRenderTarget, WebGLRenderTarget];
  private readonly look: WebGLRenderTarget;
  private readonly carry: ShaderMaterial;
  private readonly slopes: ShaderMaterial;
  private readonly clock = {uSeconds: {value: STEP}, uTime: {value: 0}};
  private readonly passes: Passes;
  private spare = 0;

  /** `ripple` is a tile of random waves: its slopes stir the foam and its heights stand for pebbles on the bed. */
  constructor(passes: Passes, river: Pick<River, 'uniforms' | 'hand'>, ripple: Texture) {
    this.passes = passes;
    const options = {type: HalfFloatType, format: RGBAFormat, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false} as const;
    this.state = [new WebGLRenderTarget(WIDE, HIGH, options), new WebGLRenderTarget(WIDE, HIGH, options)];
    this.look = new WebGLRenderTarget(WIDE, HIGH, {...options, minFilter: LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: 4});
    this.uniforms = {tSkin: {value: this.state[0].texture}, tFine: {value: this.look.texture}};
    const head = /* glsl */`
    precision highp float;precision highp sampler2D;
    ${riverGLSL}${skinGLSL}
    const vec2 GRID=vec2(${WIDE}.,${HIGH}.);const float FINE=${FINE.toFixed(7)};
    in vec2 vUv;out vec4 result;`;
    this.carry = pass(head + /* glsl */`
    uniform sampler2D tRipple;uniform float uSeconds,uTime;uniform vec4 uTouch;
    float windHash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
    // Catmull-Rom from five reads. Plain linear reads would smear foam and waves away within a metre.
    vec4 sharp(vec2 uv){
      vec2 p=uv*GRID-.5,i=floor(p),f=p-i;
      vec2 a=f*(-.5+f*(1.-.5*f)),b=1.+f*f*(-2.5+1.5*f),c=f*(.5+f*(2.-1.5*f)),d=f*f*(-.5+.5*f),m=b+c;
      vec2 u0=(i-.5)/GRID,u1=(i+.5+c/m)/GRID,u2=(i+2.5)/GRID;
      vec4 r=textureLod(tSkin,vec2(u1.x,u0.y),0.)*m.x*a.y+textureLod(tSkin,vec2(u0.x,u1.y),0.)*a.x*m.y+textureLod(tSkin,u1,0.)*m.x*m.y
            +textureLod(tSkin,vec2(u2.x,u1.y),0.)*d.x*m.y+textureLod(tSkin,vec2(u1.x,u2.y),0.)*m.x*d.y;
      return r/(m.x*a.y+a.x*m.y+m.x*m.y+d.x*m.y+m.x*d.y);
    }
    void main(){
      vec4 water=textureLod(tWater,vUv,0.);
      // Most of the grid is dry land, where there is nothing to work out.
      if(water.w<.006){result=vec4(0);return;}
      vec4 slope=textureLod(tSlope,vUv,0.);
      vec2 p=(vUv-.5)*RIVER_SIZE;
      float quick=length(water.yz),deep=smoothstep(.01,.12,water.w),churn=textureLod(tChurn,vUv,0.).r;
      vec2 speed=textureLod(tWater,vUv-.5*water.yz*uSeconds/RIVER_SIZE,0.).yz;
      // Eddies the solver cannot hold. A slope turned a quarter is a current without springs or sinks.
      vec4 e=textureLod(tRipple,p/2.9+vec2(-.27,.12)*uTime,2.5),g=textureLod(tRipple,p/1.3+vec2(-.55,-.31)*uTime+.37,1.5);
      float shear=smoothstep(.6,6.,abs(slope.z));
      vec2 swirl=vec2(e.y,-e.x)*.6+vec2(g.y,-g.x)*.6;
      // The water stays restless for as long as it holds air, so foam is still torn apart below the rapid.
      float rest=clamp(textureLod(tSkin,vUv,0.).a,0.,1.);
      speed+=swirl*(min(quick,2.6)+1.6*rest)*(.06+.12*shear+.40*churn+.30*rest)*deep;
      vec2 from=vUv-speed*uSeconds/RIVER_SIZE,o=1./GRID;
      vec4 old=sharp(from);
      vec4 n=textureLod(tSkin,from+vec2(0.,o.y),0.),s=textureLod(tSkin,from-vec2(0.,o.y),0.),r=textureLod(tSkin,from+vec2(o.x,0.),0.),l=textureLod(tSkin,from-vec2(o.x,0.),0.);
      vec4 round4=(n+s+r+l)*.25,here=textureLod(tSkin,from,0.);

      // Short waves: they spread at their own pace while the current carries them along.
      const float PACE=.78;
      float height=old.r,rate=old.g;
      rate+=uSeconds*PACE*PACE*4.*(round4.r-here.r)/(FINE*FINE);
      rate+=.10*(round4.g-here.g);
      // Pebbles push the water up from below, always in the same places, so waves stand there.
      float bed=textureLod(tRipple,p/3.7+.13,2.).a+.6*textureLod(tRipple,p/9.1+.51,1.).a;
      // Boils rise from the bottom, drift and vanish.
      float boil=textureLod(tRipple,p/2.3+vec2(-.31,.07)*uTime,2.).a*textureLod(tRipple,p/3.1+vec2(-.12,-.09)*uTime+.7,2.).a;
      float force=bed*quick*quick*.07/(.3+water.w)+boil*(.05+quick*.16+shear*.3);
      // Most water is calm. There, none of what breaking water needs is worked out.
      if(churn>0.)force+=churn*(1.5*textureLod(tRipple,p/1.3+vec2(-.9,.3)*uTime,1.5).a+1.2*textureLod(tRipple,p/.9+vec2(.5,-.8)*uTime+.4,1.).a);
      float reach=length(p-uTouch.xy)/(uTouch.z*.6);
      if(uTouch.w!=0.&&reach<3.)force-=uTouch.w*9.*exp(-reach*reach*2.)*(1.-reach*reach);
      rate+=uSeconds*force*deep;
      rate*=exp(-uSeconds*(.9+3.*(1.-deep)));
      height=(height+uSeconds*rate)*exp(-uSeconds*(.5+4.*(1.-deep)));

      // Foam: born in clumps where water breaks, gone bubble by bubble.
      float born=0.;
      if(churn>.02){
        float clump=textureLod(tRipple,p/2.1+vec2(-.4,.1)*uTime,1.).a+.7*textureLod(tRipple,p/1.1+vec2(-.7,-.2)*uTime+.6,1.).a;
        born=smoothstep(.13,.55,churn*(.80+.85*clump));
      }
      // Bubbles also wander on their own. Without that, the current would wind them into neat spirals.
      vec2 stray=vec2(windHash(gl_FragCoord.xy+fract(uTime*7.31)*619.),windHash(gl_FragCoord.yx+fract(uTime*5.17)*733.))-.5;
      float foam=max(0.,mix(old.b,textureLod(tSkin,from+stray*3.4*o,0.).b,min(.6,.10+churn*1.6)));
      // Short waves in fast water topple by themselves.
      born=max(born,.55*smoothstep(.055,.12,height)*smoothstep(1.1,2.,quick));
      if(foam+born>0.){
        // Clear water wells up through it and leaves holes, which the current then draws out into a net.
        float hole=smoothstep(.15,1.25,textureLod(tRipple,p/1.6+vec2(.23,-.31)*uTime+.2,1.).a+.6*textureLod(tRipple,p/.7+vec2(-.35,.4)*uTime+.8,1.).a);
        // It gathers on the crests, where the water throws itself apart.
        foam+=uSeconds*born*(3.2+5.6*smoothstep(-.03,.08,height))*max(0.,1.1-foam)*(1.-hole);
        // Away from the breaking water only a thin lace is left, and it drifts a long way.
        foam=max(0.,foam*exp(-uSeconds*(.10+.75*foam+hole*(.7+1.9*min(1.,churn*4.))))-uSeconds*.03);
      }
      float air=max(old.a,0.);
      air=(air+.12*(round4.a-here.a)+uSeconds*churn*2.2*(1.-air))*exp(-uSeconds*.75);
      result=vec4(clamp(height,-.25,.25)*step(.012,water.w),clamp(rate,-3.,3.),min(foam,1.3)*deep,clamp(air,0.,1.));
    }`, {...river.uniforms, ...this.uniforms, tRipple: {value: ripple}, uTouch: river.hand, ...this.clock});
    this.slopes = pass(head + /* glsl */`
    float bulk(ivec2 c){vec4 s=texelFetch(tSkin,clamp(c,ivec2(0),ivec2(GRID)-1),0);return s.r+FOAM_BULK*s.b;}
    void main(){
      ivec2 c=ivec2(gl_FragCoord.xy);
      vec2 slope=vec2(bulk(c+ivec2(1,0))-bulk(c-ivec2(1,0)),bulk(c+ivec2(0,1))-bulk(c-ivec2(0,1)))/(2.*FINE);
      result=vec4(slope,min(dot(slope,slope),40.),texelFetch(tSkin,c,0).b);
    }`, {...river.uniforms, ...this.uniforms});
  }

  private step(): void {
    this.passes.draw(this.carry, this.state[1]);
    this.state.reverse();
    this.uniforms.tSkin.value = this.state[0].texture;
  }
  update(seconds: number, time: number): void {
    this.spare = Math.min(this.spare + seconds, 3.5 * STEP);
    this.clock.uTime.value = time;
    if (this.spare < STEP * .999) return;
    for (; this.spare >= STEP * .999; this.spare -= STEP) this.step();
    this.passes.draw(this.slopes, this.look);
  }
  dispose(): void {
    for (const target of [...this.state, this.look]) target.dispose();
    for (const material of [this.carry, this.slopes]) material.dispose();
  }
}
