// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {
  ClampToEdgeWrapping, DepthTexture, Matrix4, NearestFilter, OrthographicCamera, RepeatWrapping,
  SRGBColorSpace, TextureLoader, UnsignedIntType, Vector2, Vector3, Vector4, WebGLRenderTarget,
  type Scene, type WebGLRenderer, type Texture,
} from 'three';
import {Wind,windGLSL} from '../runtime/wind';
import {warm} from '../runtime/quality';
import type {Uniforms} from './model';

async function load(file: string, colour=true, repeat=true) {
  const filename=file+'.webp';
  const embedded=document.getElementById('map-'+filename)?.textContent;
  const texture=await new TextureLoader().loadAsync(embedded||import.meta.env.BASE_URL+'assets/'+filename);
  if (colour) texture.colorSpace=SRGBColorSpace;
  texture.wrapS=texture.wrapT=repeat?RepeatWrapping:ClampToEdgeWrapping;
  texture.anisotropy=4;
  return texture;
}

export async function materials() {
  const [bark, barkN, stone, stoneN, leaf, detail, moon, environment] = await Promise.all([
    load('bark'), load('bark-normal',false), load('boulder-colour'), load('boulder-normal',false),
    load('leaves',true,false), load('leaves-detail',false,false), load('moon',true,false),
    load('environment',false,false),
  ]);
  environment.wrapS=RepeatWrapping;
  return {bark,barkN,stone,stoneN,leaf,detail,moon,environment};
}

export class Light {
  readonly wind = new Wind(1.92,-.25,.89);
  readonly time = {value:0};
  readonly echo = {value:new Vector4(0,0,0,-100)};
  readonly pixels = {value:new Vector2(1,1)};
  readonly moon = {value:new Vector3(.249,.521,-1.).normalize()};
  readonly lightMatrix = {value:new Matrix4()};
  readonly shadowMap = {value:null as Texture|null};
  readonly casting = {value:false};
  readonly reflection = {value:false};
  readonly uniforms: Uniforms;
  private shadow?:WebGLRenderTarget;
  constructor(maps: Awaited<ReturnType<typeof materials>>) {
    this.uniforms={
      ...this.wind.uniforms, uTime:this.time,uEcho:this.echo,uPixels:this.pixels,uMoon:this.moon,
      uShadow:this.shadowMap,uLight:this.lightMatrix,uCasting:this.casting,uReflection:this.reflection,
      tBark:{value:maps.bark},tBarkN:{value:maps.barkN},tStone:{value:maps.stone},tStoneN:{value:maps.stoneN},
      tLeaf:{value:maps.leaf},tDetail:{value:maps.detail},tMoon:{value:maps.moon},
      tSurround:{value:maps.environment},
    };
  }
  // Only the woods and the ground go into this plate. The main draw reads it for silver edges
  // on the snow, long shadows across the stream, and shafts of light in the airborne ice.
  async expose(renderer: WebGLRenderer, scene: Scene) {
    const size = Math.min(renderer.capabilities.maxTextureSize,innerWidth<680?2048:3072);
    const shadow = this.shadow = new WebGLRenderTarget(size,size,{
      depthTexture:new DepthTexture(size,size,UnsignedIntType), minFilter:NearestFilter,magFilter:NearestFilter,
    });
    const camera=new OrthographicCamera(-136,136,124,-124,5,580);
    const middle=new Vector3(0,54,68);
    camera.position.copy(middle).addScaledVector(this.moon.value,292);
    camera.layers.enable(1);
    camera.lookAt(middle);
    camera.updateMatrixWorld();
    this.lightMatrix.value.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    this.casting.value = true;
    try { await warm(renderer,scene,camera,shadow); }
    finally { this.casting.value=false; this.shadowMap.value=shadow.depthTexture; }
  }
  tick(time: number) {
    const dt = time-this.time.value;
    this.time.value=time;
    // Integrate the gust front analytically. Captures, pause and scrubbing give identical snow.
    const travel = this.wind.uniforms.uWindTravel.value;
    const speed = 1.85 + .55*Math.sin(time*.38)+.18*Math.sin(time*.91);
    this.wind.speed = speed;
    this.wind.settle();
    const dir = this.wind.uniforms.uWind.value;
    const phase = 2.165*time+(.9*.55/.38)*(1-Math.cos(time*.38))+(.9*.18/.91)*(1-Math.cos(time*.91));
    travel.set(dir.x*phase,dir.y*phase);
    if(dt<0) this.echo.value.w=-100;
  }
  dispose(){this.shadow?.dispose()}
}

export const air = windGLSL + /* glsl */`
uniform float uTime;
uniform vec4 uEcho;
uniform vec2 uPixels;
uniform vec3 uMoon;
uniform mat4 uLight;
uniform sampler2D uShadow;
uniform bool uCasting,uReflection;
const vec3 gold=vec3(1.,.425,.095), silver=vec3(.41,.72,1.), ice=vec3(.20,.79,.97);
float sq(float x){return x*x;}
float pulse(vec3 p){
  float t=uTime-uEcho.w;
  return exp(-sq((length(p-uEcho.xyz)-t*47.)/14.))*(1.-smoothstep(3.,5.,t));
}
float moonlight(vec3 p){
  vec3 q=(uLight*vec4(p,1.)).xyz*.5+.5;
  float rim=smoothstep(.46,.499,max(abs(q.x-.5),abs(q.y-.5)));
  vec2 t=vec2(.00021,.00014);
  float z=q.z-.00058;
  float s=step(z,texture2D(uShadow,q.xy+t).r)+step(z,texture2D(uShadow,q.xy-t).r)
         +step(z,texture2D(uShadow,q.xy+vec2(-t.y,t.x)).r)+step(z,texture2D(uShadow,q.xy+vec2(t.y,-t.x)).r);
  return mix(.16+.21*s,1.,rim);
}
float radiusAt(float y){return 43.5*pow(clamp((154.-y)/126.,0.,1.),.84)+.75;}
float resin(vec3 p){
  float r=length(p.xz),nearby=exp(-.007*sq(r-radiusAt(p.y)))*smoothstep(6.,18.,p.y);
  float inner=.37*exp(-.018*sq(length(p.xz-vec2(1.,13.))-8.)-.0017*sq(p.y-30.))*smoothstep(8.,18.,p.y);
  return (nearby+inner)*(.24+.76*windNoise(p.xz*.26+p.y*.14)) + .58*exp(-.013*sq(r-8.)-.007*sq(p.y-9.));
}
vec3 fog(vec3 c, vec3 p){
  vec3 d=p-cameraPosition;
  float dist=length(d), y=max(p.y,0.), h=max(cameraPosition.y,0.);
  float low=exp(-.033*(y+h));
  float dawn=pow(max(dot(d/max(.001,dist),uMoon),0.),5.);
  float density=.00057+low*.0014+smoothstep(175.,450.,dist)*.004;
  float bank=smoothstep(20.,129.,h)*smoothstep(55.,114.,length(p.xz));
  float depth=exp(-abs(y-49.)*.019);
  // This high-altitude fog only contributes during flight.
  float glen=0.;
  if(h>20.)glen=windNoise(p.xz*.013-uWindTravel*.001)*.72+windNoise(p.xz*.05-uWindTravel*.0036)*.28;
  density+=bank*depth*(.0023+.0042*glen);
  vec3 mist=mix(vec3(.042,.082,.158),vec3(.045,.114,.152),low)+vec3(.018,.057,.113)*dawn;
  mist+=bank*depth*glen*vec3(.056,.089,.166);
  return mix(c,mist,1.-exp(-dist*density));
}
`;

export const plain = /* glsl */`
attribute vec3 tint;
varying vec3 vP,vN,vTint;
varying vec2 vUv;
void main(){
  vP=(modelMatrix*vec4(position,1.)).xyz;
  vN=mat3(modelMatrix)*normal;vTint=tint;vUv=uv;
  gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
}`;
export const fragment = air + /* glsl */`
varying vec3 vP,vN,vTint;varying vec2 vUv;
uniform sampler2D tBark,tBarkN,tStone,tStoneN;
// Derive a tangent frame from the actual curved bark UVs.
vec3 mapped(vec3 n,vec3 p,vec2 uv, vec3 normalMap, float strength) {
  vec3 a=dFdx(p), b=dFdy(p);
  vec2 u=dFdx(uv), v=dFdy(uv);
  vec3 r=cross(b,n), s=cross(n,a);
  vec3 t=r*u.x+s*v.x, k=r*u.y+s*v.y;
  float inv=inversesqrt(max(max(dot(t,t),dot(k,k)),1e-14));
  return normalize(n+(t*normalMap.x+k*normalMap.y)*inv*strength);
}
vec3 snowLight(vec3 p, vec3 n, float sun, float open) {
  vec3 v=normalize(cameraPosition-p);
  float cosine=max(0.,dot(n,uMoon));
  float rim=pow(max(0.,1.-abs(dot(n,v))),4.);
  float sparkle=pow(max(0.,dot(normalize(v+uMoon),n)),35.);
  vec3 c=vec3(.028,.063,.12)*(.56+.44*n.y)*open;
  c+=vec3(.168,.30,.46)*sun*(cosine*.83+sparkle*.32+.095);
  c+=silver*rim*.033*open;
  return c+gold*(resin(p)*.35+.12*pulse(p));
}
`;
