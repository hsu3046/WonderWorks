// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The sun, the sky and how much of either reaches a place. The hour sets everything: where the
// sun stands, its colour, the long shadows of the ridges and how the fog lights up.
import {
  Color, DepthTexture, FloatType, HalfFloatType, LessEqualCompare, LinearFilter, Matrix4, OrthographicCamera, RGBAFormat, RedFormat, UnsignedByteType, Vector2, Vector3,
  DataTexture, WebGLRenderTarget, type IUniform, type Material, type Mesh, type Scene, type WebGLRenderer,
} from 'three';
import {pass, type Passes} from '../../shared/runtime/flow';
import {windGLSL} from '../../shared/runtime/wind';
import {fogGLSL} from './fog';
import {CELL, CELLS, clamp, mix, smooth} from './land';

/** Texels along the shadow map. WebGL 2 itself promises only 2048. */
const SHADOW = 4096;
const WIDE = CELLS * CELL;
/** Things on this layer cast a sharp shadow near the visitor. */
export const CASTER = 1;
/** Light lost in a metre of thick fog. */
export const THICK = .042;

export const lightGLSL = /* glsl */`
precision highp float;
precision highp int;
precision highp sampler2D;
precision highp sampler3D;
precision highp sampler2DShadow;
uniform vec3 uSunDir,uSun,uSkyUp,uSkySide;
uniform sampler2D tShade; // below this height a place lies in the shadow of the land
uniform sampler2DShadow tShadow;
uniform mat4 uShadowMatrix;
uniform float uTime,uFrame;
// A different grain each frame. Joined over time, it becomes a smooth edge.
float speckle(vec2 p){return fract(52.9829189*fract(dot(p+5.588238*mod(uFrame,64.),vec2(.06711056,.00583715))));}
${windGLSL}
${fogGLSL}
// Thin cloud high above, moved by the same wind.
float veil(vec2 q){
  q+=uWindTravel*.0012;
  float n=windNoise(q*1.7)*.5+windNoise(q*3.9+4.1)*.27+windNoise(q*8.3+9.2)*.15+windNoise(q*17.+2.7)*.08;
  return smoothstep(.34,.74,n);
}
vec3 skyAt(vec3 d){
  float h=max(d.y,0.),near=max(dot(d,uSunDir),0.);
  vec3 c=mix(uSkySide,uSkyUp,pow(h,.45));
  return c+uSun*(.030*pow(near,3.)+.07*pow(near,24.)+.35*pow(near,400.));
}
vec3 skyLight(vec3 n){
  return mix(uSkySide*.30,mix(uSkySide,uSkyUp,.55),.5+.5*n.y)+uSun*.035*(.6+.4*dot(n,uSunDir));
}
// Sunlight past the ridges: 0 in their shadow.
float landSeen(vec3 p){return smoothstep(-1.4,1.6,p.y-texture(tShade,mapUv(p.xz)).r);}
// Fog between p and the sun, without its small shapes.
float fogTowards(vec3 p){
  float sum=0.,from=0.;
  const vec4 to=vec4(9.,28.,75.,190.);
  for(int i=0;i<4;i++){
    float middle=.5*(from+to[i]);
    vec3 q=p+uSunDir*middle;
    vec4 l=texture(tLayer,mapUv(q.xz));
    sum+=smoothstep(-3.,8.,l.x-q.y)*smoothstep(.2,3.,l.y)*(to[i]-from);
    from=to[i];
  }
  return sum*uDrift.w*${THICK};
}
float sunSeen(vec3 p,vec3 n){
  float land=landSeen(p);
  if(land<=0.)return 0.;
  land*=exp(-.8*fogTowards(p));
  vec4 s=uShadowMatrix*vec4(p+n*.04,1.);
  vec3 q=s.xyz*.5+.5;
  if(any(lessThan(q,vec3(.002)))||any(greaterThan(q,vec3(.998))))return land;
  q.z-=.0005;
  vec2 o=vec2(1.6/float(textureSize(tShadow,0).x),0.);
  float sum=textureLod(tShadow,vec3(q.xy+o.xx,q.z),0.)+textureLod(tShadow,vec3(q.xy-o.xx,q.z),0.)
    +textureLod(tShadow,vec3(q.xy+vec2(o.x,-o.x),q.z),0.)+textureLod(tShadow,vec3(q.xy+vec2(-o.x,o.x),q.z),0.)+textureLod(tShadow,q,0.);
  return land*sum*.2;
}
// Earth, stone and grass. Gloss is morning dew: 0 dry, 1 soaked.
vec3 solid(vec3 p,vec3 n,vec3 v,vec3 albedo,float gloss,float open){
  float seen=sunSeen(p,n);
  vec3 c=albedo*(uSun*max(dot(n,uSunDir),0.)*seen+skyLight(n)*open);
  vec3 h=normalize(v+uSunDir);
  float f=pow(1.-max(dot(n,v),0.),5.);
  c+=gloss*(uSun*seen*.05*pow(max(dot(n,h),0.),42.)*step(0.,dot(n,uSunDir))+skyAt(normalize(reflect(-v,n)+vec3(0.,.35,0.)))*(.016+.14*f)*open);
  return c;
}
`;

type Stop = readonly [number, number, number, number];
const tint = (stops: readonly Stop[], at: number): Color => {
  let i = 0;
  while (i < stops.length - 2 && at > stops[i + 1]![0]) i++;
  const [a, b] = [stops[i]!, stops[i + 1]!], t = clamp((at - a[0]) / (b[0] - a[0]));
  return new Color(mix(a[1], b[1], t), mix(a[2], b[2], t), mix(a[3], b[3], t));
};
/** By degrees above the horizon. Low sunlight crosses more air, so it is weak and red. */
const SUN: readonly Stop[] = [[-2, 0, 0, 0], [1, .20, .07, .022], [5, .72, .36, .17], [10, 1.22, .80, .50], [22, 1.75, 1.45, 1.14], [48, 2.15, 1.98, 1.76]];
const UP: readonly Stop[] = [[-6, .030, .046, .085], [1, .115, .160, .250], [9, .185, .250, .365], [48, .260, .370, .560]];
const SIDE: readonly Stop[] = [[-6, .062, .080, .125], [1, .270, .262, .300], [9, .400, .425, .485], [48, .560, .625, .720]];

export class Light {
  hour = 7;
  readonly uniforms: Record<string, IUniform>;
  private readonly direction = new Vector3(0, 1, 0);
  private readonly target: WebGLRenderTarget;
  private readonly camera = new OrthographicCamera(-1, 1, 1, -1, 1, 170);
  private readonly shades: [WebGLRenderTarget, WebGLRenderTarget];
  private readonly sweep;
  private readonly first;

  /** `tops` holds the height of the ground, or of the trees that stand on it. */
  constructor(private readonly passes: Passes, tops: Float32Array) {
    const size = Math.min(SHADOW, passes.renderer.capabilities.maxTextureSize), depth = new DepthTexture(size, size, FloatType);
    depth.compareFunction = LessEqualCompare;
    depth.minFilter = depth.magFilter = LinearFilter;
    this.target = new WebGLRenderTarget(size, size, {format: RedFormat, type: UnsignedByteType, depthTexture: depth});
    this.camera.layers.set(CASTER);
    const map = new DataTexture(tops, CELLS, CELLS, RedFormat, FloatType);
    map.needsUpdate = true;
    const make = () => new WebGLRenderTarget(CELLS, CELLS, {type: HalfFloatType, format: RGBAFormat, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false});
    this.shades = [make(), make()];
    this.first = pass('precision highp float;uniform highp sampler2D t;out vec4 r;void main(){r=vec4(texelFetch(t,ivec2(gl_FragCoord.xy),0).r-3.);}', {t: {value: map}});
    // Each round looks twice as far towards the sun, so ten rounds cross the whole map.
    this.sweep = pass(/* glsl */`
      precision highp float;uniform highp sampler2D t;uniform vec2 uWay;uniform float uFall,uOwn;in vec2 vUv;out vec4 r;
      void main(){
        vec2 q=vUv+uWay;float far=texture(t,q).r-uFall;
        if(any(lessThan(q,vec2(0.)))||any(greaterThan(q,vec2(1.))))far=-1e3;
        r=vec4(max(texture(t,vUv).r-uOwn,far));
      }`, {t: {value: null}, uWay: {value: new Vector2()}, uFall: {value: 0}, uOwn: {value: 0}});
    this.uniforms = {
      uSunDir: {value: this.direction}, uSun: {value: new Color()}, uSkyUp: {value: new Color()}, uSkySide: {value: new Color()},
      tShade: {value: this.shades[0].texture}, tShadow: {value: depth}, uShadowMatrix: {value: new Matrix4()}, uTime: {value: 0}, uFrame: {value: 0},
    };
    this.aim();
  }
  /** Degrees above the horizon. */
  get height(): number { return 50 * Math.sin(Math.PI * (this.hour - 6.05) / 12.4); }
  /** 0 at night, 1 in full daylight. */
  get day(): number { return smooth(-6, 12, this.height); }

  /** Work out the sun, the sky and the shadows of the land. It rises over the far end of the glen and sets behind the visitor's left. */
  aim(): void {
    const {height} = this, up = height * Math.PI / 180, round = mix(-66, 150, smooth(6, 18.6, this.hour)) * Math.PI / 180;
    this.direction.set(Math.cos(round) * Math.cos(up), Math.sin(up), Math.sin(round) * Math.cos(up));
    (this.uniforms.uSun!.value as Color).copy(tint(SUN, height));
    (this.uniforms.uSkyUp!.value as Color).copy(tint(UP, height));
    (this.uniforms.uSkySide!.value as Color).copy(tint(SIDE, height));
    const {passes, shades, sweep} = this, flat = Math.hypot(this.direction.x, this.direction.z), fall = Math.max(this.direction.y, .004) / flat;
    passes.draw(this.first, shades[0]);
    // The last round leaves a place's own height out, or every crown would darken itself.
    for (let k = 0; k < 11; k++) {
      const far = k < 10 ? CELL * 1.05 * 2 ** k : CELL * 2.5;
      sweep.uniforms.uOwn!.value = k < 10 ? 0 : 1e4;
      sweep.uniforms.t!.value = shades[0].texture;
      (sweep.uniforms.uWay!.value as Vector2).set(this.direction.x, this.direction.z).multiplyScalar(far / flat / WIDE);
      sweep.uniforms.uFall!.value = far * fall;
      passes.draw(sweep, shades[1]);
      shades.reverse();
    }
    this.uniforms.tShade!.value = shades[0].texture;
  }

  /** Draw the sharp shadows near the visitor: the scene from the sun. */
  shade(renderer: WebGLRenderer, scene: Scene, casters: readonly Mesh[], middle: Vector3, reach: number): void {
    const {camera, target} = this;
    camera.left = camera.bottom = -reach;
    camera.right = camera.top = reach;
    camera.position.copy(middle).addScaledVector(this.direction, 85);
    camera.up.set(0, 1, 0);
    camera.lookAt(middle);
    camera.updateMatrixWorld();
    camera.updateProjectionMatrix();
    (this.uniforms.uShadowMatrix!.value as Matrix4).multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    const before = renderer.getRenderTarget(), kept = casters.map(mesh => mesh.material);
    for (const mesh of casters) mesh.material = mesh.userData.shadow as Material;
    renderer.setRenderTarget(target);
    renderer.clear();
    renderer.render(scene, camera);
    renderer.setRenderTarget(before);
    casters.forEach((mesh, i) => { mesh.material = kept[i]!; });
  }
  dispose(): void {
    this.target.depthTexture?.dispose();
    for (const target of [this.target, ...this.shades]) target.dispose();
    this.first.dispose();
    this.sweep.dispose();
  }
}
