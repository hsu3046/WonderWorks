// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The moon and the night sky. Everything in the scene asks this file how much light reaches it.
import {
  Color, DepthTexture, FloatType, LessEqualCompare, LinearFilter, Matrix4, OrthographicCamera, RedFormat, UnsignedByteType, Vector3,
  WebGLRenderTarget, type Material, type Mesh, type Scene, type WebGLRenderer,
} from 'three';
import {windGLSL} from '../../shared/runtime/wind.ts';
import {clamp, mix, smooth} from './land.ts';

/** Texels along the shadow map. WebGL 2 itself promises only 2048. */
const SHADOW = 4096;
/** Things on this layer cast a shadow. */
export const CASTER = 1;

export const lightGLSL = /* glsl */`
precision highp float;
precision highp int;
precision highp sampler2D;
precision highp sampler2DShadow;
precision highp samplerCube;
uniform vec3 uMoonDir,uMoonLight,uMoonGlint,uSkyUp,uSkySide;
uniform sampler2DShadow tShadow;
uniform mat4 uShadowMatrix;
uniform float uTime;
${windGLSL}
// Thin cloud high above, moved by the same wind.
float veil(vec2 q){
  q+=uWindTravel*.004;
  float n=windNoise(q*1.7)*.5+windNoise(q*3.9+4.1)*.27+windNoise(q*8.3+9.2)*.15+windNoise(q*17.+2.7)*.08;
  return smoothstep(.42,.78,n);
}
vec3 skyAt(vec3 d){
  float h=max(d.y,0.),near=max(dot(d,uMoonDir),0.);
  vec3 c=mix(uSkySide,uSkyUp,pow(h,.42));
  c+=mix(uMoonLight,uMoonGlint*.8,.55)*(.012*pow(near,5.)+.040*pow(near,48.)+.13*pow(near,700.));
  return c;
}
// Light from the whole sky on a surface that faces n.
vec3 skyLight(vec3 n){
  return mix(uSkySide*.42,mix(uSkySide,uSkyUp,.55),.5+.5*n.y)+uMoonLight*.012*(.6+.4*dot(n,uMoonDir));
}
// How much of the moon is visible from p, between 0 and 1.
float moonSeen(vec3 p,vec3 n){
  vec4 s=uShadowMatrix*vec4(p+n*.05,1.);
  vec3 q=s.xyz*.5+.5;
  // A cloud far above throws no sharp shadow, so its two largest shapes are enough.
  vec2 w=p.xz*.012+uMoonDir.xz*2.+uWindTravel*.004;
  float cloud=1.-.42*smoothstep(.36,.80,windNoise(w*1.7)*.62+windNoise(w*3.9+4.1)*.38);
  if(any(lessThan(q,vec3(.002)))||any(greaterThan(q,vec3(.998))))return cloud;
  q.z-=.0006;
  vec2 o=vec2(1.6/float(textureSize(tShadow,0).x),0.);
  float sum=textureLod(tShadow,vec3(q.xy+o.xx,q.z),0.)+textureLod(tShadow,vec3(q.xy-o.xx,q.z),0.)
    +textureLod(tShadow,vec3(q.xy+vec2(o.x,-o.x),q.z),0.)+textureLod(tShadow,vec3(q.xy+vec2(-o.x,o.x),q.z),0.);
  // Four corners that agree are not on an edge. Only edges need the other five.
  if(sum<.001)return 0.;
  if(sum>3.999)return cloud;
  sum+=textureLod(tShadow,q,0.)+textureLod(tShadow,vec3(q.xy+o.xy,q.z),0.)+textureLod(tShadow,vec3(q.xy-o.xy,q.z),0.)
    +textureLod(tShadow,vec3(q.xy+o.yx,q.z),0.)+textureLod(tShadow,vec3(q.xy-o.yx,q.z),0.);
  return cloud*sum/9.;
}
// The bright lobe around a mirror direction, for a surface whose slopes vary by a2.
float glint(vec3 n,vec3 v,vec3 l,float a2){
  vec3 h=normalize(v+l);
  float nh=max(dot(n,h),1e-3),nl=max(dot(n,l),0.),nv=max(dot(n,v),.03),c2=nh*nh;
  float d=exp((c2-1.)/(c2*a2))/(3.14159*a2*c2*c2);
  return d*min(1.,2.*nh*min(nv,nl)/max(dot(v,h),1e-3))/(4.*nv);
}
float fresnel(float c){c=1.-clamp(c,0.,1.);float c2=c*c;return .02+.98*c2*c2*c;}
// Earth and stone. Gloss is a film of water on top: 0 dry, 1 soaked.
vec3 solid(vec3 p,vec3 n,vec3 v,vec3 albedo,float gloss,float a2,float open){
  float seen=moonSeen(p,n),nl=dot(n,uMoonDir);
  vec3 c=albedo*(uMoonLight*max(nl,0.)*seen+skyLight(n)*open);
  if(gloss>.01){
    vec3 r=reflect(-v,n);r.y=abs(r.y);
    vec3 h=normalize(v+uMoonDir);
    vec3 spark=uMoonGlint*3.14159*seen*fresnel(dot(v,h))*glint(n,v,uMoonDir,a2)*step(0.,nl);
    c+=gloss*(.55*spark/(1.+spark.r)+skyAt(r)*fresnel(max(dot(n,v),.22))*open);
  }
  return c;
}
`;

const tint = (stops: [number, number, number, number][], at: number): Color => {
  let i = 0;
  while (i < stops.length - 2 && at > stops[i + 1]![0]) i++;
  const [a, b] = [stops[i]!, stops[i + 1]!], t = clamp((at - a[0]) / (b[0] - a[0]));
  return new Color(mix(a[1], b[1], t), mix(a[2], b[2], t), mix(a[3], b[3], t));
};

export class Light {
  /** Degrees above the horizon, degrees around it, and the lit part from 0 to 1. */
  height = 37;
  bearing = 136;
  phase = 1;
  readonly uniforms = {
    uMoonDir: {value: new Vector3(0, 1, 0)}, uMoonLight: {value: new Color()}, uMoonGlint: {value: new Color()}, uSkyUp: {value: new Color()}, uSkySide: {value: new Color()},
    tShadow: {value: null as DepthTexture | null}, uShadowMatrix: {value: new Matrix4()}, uTime: {value: 0},
  };
  private readonly target: WebGLRenderTarget;
  private readonly camera = new OrthographicCamera(-1, 1, 1, -1, 1, 150);

  /** `most` is the size of the largest texture that the device takes. */
  constructor(most: number) {
    const size = Math.min(SHADOW, most), depth = new DepthTexture(size, size, FloatType);
    depth.compareFunction = LessEqualCompare;
    depth.minFilter = depth.magFilter = LinearFilter;
    this.target = new WebGLRenderTarget(size, size, {format: RedFormat, type: UnsignedByteType, depthTexture: depth});
    this.uniforms.tShadow.value = depth;
    this.camera.layers.set(CASTER);
    this.aim();
  }

  /** Work out colours from where the moon stands. Low moonlight crosses more air and turns amber. */
  aim(): void {
    const up = this.height * Math.PI / 180, round = this.bearing * Math.PI / 180, {uMoonDir, uMoonLight, uMoonGlint, uSkyUp, uSkySide} = this.uniforms;
    uMoonDir.value.set(Math.cos(round) * Math.cos(up), Math.sin(up), Math.sin(round) * Math.cos(up));
    const colour = tint([[3, 1, .15, .04], [12, 1, .25, .13], [26, 1, .19, .14], [38, 1, .23, .19], [54, .98, .80, .74], [72, .86, .93, 1]], this.height);
    // A half moon gives far less than half the light, because its craters fill with shadow.
    const strength = (.12 + .88 * this.phase ** 1.7) * mix(.42, 1, smooth(3, 40, this.height));
    // Mirrored light is bright enough to keep its colour. What it falls on looks paler to the eye.
    uMoonGlint.value.copy(colour).multiplyScalar(1.25 * strength);
    const pale = colour.r * .3 + colour.g * .5 + colour.b * .2;
    uMoonLight.value.setRGB(mix(pale, colour.r, .26), mix(pale * 1.01, colour.g, .26), mix(pale * 1.08, colour.b, .26)).multiplyScalar(.95 * strength);
    const glow = .35 + .65 * strength;
    uSkyUp.value.setRGB(.060, .090, .134).multiplyScalar(glow);
    uSkySide.value.setRGB(.112, .156, .206).multiplyScalar(glow).add(colour.multiplyScalar(.018 * strength * smooth(45, 8, this.height)));
  }

  /** Draw the shadow map: the scene from the moon. */
  shade(renderer: WebGLRenderer, scene: Scene, casters: readonly Mesh[], middle: Vector3, reach: number): void {
    const {camera, target} = this, direction = this.uniforms.uMoonDir.value;
    camera.left = camera.bottom = -reach;
    camera.right = camera.top = reach;
    camera.position.copy(middle).addScaledVector(direction, 75);
    camera.up.set(0, 1, 0);
    camera.lookAt(middle);
    camera.updateMatrixWorld();
    camera.updateProjectionMatrix();
    this.uniforms.uShadowMatrix.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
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
    this.target.dispose();
  }
}
