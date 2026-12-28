// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {BufferGeometry, Data3DTexture, DataTexture, Float32BufferAttribute, FloatType, FrontSide, LinearFilter, Mesh, MeshDepthMaterial, MeshPhysicalMaterial, NearestFilter, RGBAFormat, RGFormat, UnsignedByteType, Vector2, Vector3, Vector4, type IUniform} from 'three';
import {DEFORM} from './deform.ts';
import {CELL, FAR, LOW, NX, NY, NZ} from './field.ts';
import {extend, NOISE, swap, type Shader} from './glsl.ts';
import {FILL, GROOVE, LAID_TALL, LAID_WIDE, MAX, RIDGES, SHARP, STRIDE, type Pile} from './pile.ts';

/** Points around the strand. Every ridge has the same number, so ridge lines stay sharp. */
export const SIDES = 96;

export type Uniforms = Record<string, IUniform>;

export const BITES = 7;
/** A bite is a ball with the marks of teeth around its edge. */
export const BITTEN = /* glsl */`
uniform vec4 uBites[${BITES}];uniform vec3 uBiteAxis[${BITES}];uniform int uBiteCount;
float biteRadius(vec3 d,vec3 axis,float r){
  vec3 s=normalize(cross(axis,vec3(0,1,0))),t=cross(s,axis);
  float round=length(d-axis*dot(d,axis))/max(length(d),1e-4);
  return r*(1.+.085*round*(abs(cos(atan(dot(d,t),dot(d,s))*4.5))-.5));
}
bool bitten(vec3 p,int skip){
  for(int i=0;i<uBiteCount;i++){if(i==skip)continue;vec3 d=p-uBites[i].xyz;if(length(d)<biteRadius(d,uBiteAxis[i],uBites[i].w)+(skip<0?.05:-.02))return true;}
  return false;
}
`;

/** Distance to ice cream, then to ice cream with everything on it. */
const FIELD = /* glsl */`
precision highp sampler3D;uniform sampler3D uField;
const vec3 FIELD_LOW=vec3(${LOW.map(v => v.toFixed(3)).join(',')});const vec3 FIELD_SIZE=vec3(${[NX, NY, NZ].map(n => (n * CELL).toFixed(3)).join(',')});
vec2 field(vec3 p){return (textureLod(uField,(p-FIELD_LOW)/FIELD_SIZE+vec3(.5/${NX}.,.5/${NY}.,.5/${NZ}.),0.).rg*2.-1.)*${FAR.toFixed(2)};}
`;

const RINGS = /* glsl */`
uniform highp sampler2D uRings;uniform sampler2D uTints;uniform sampler2D uCoat;
uniform int uUsed;uniform vec4 uStar;uniform vec2 uWall;
${DEFORM}${FILL}
float star(float a){
  float c=.5+.5*cos(a*uStar.x);
  float cut=mix(uStar.y,uStar.y*.4,uMelt);
  return 1.-cut*(1.-pow(c,uStar.z));
}
vec4 ringA(int i){return texelFetch(uRings,ivec2(i,0),0);}
vec4 ringB(int i){return texelFetch(uRings,ivec2(i,1),0);}
vec3 strandAt(int i,float a,float extra){
  vec4 A=ringA(i),B=ringB(i);
  vec3 T=ringA(min(i+1,uUsed-1)).xyz-ringA(max(i-1,0)).xyz;
  float l=length(T);T=l>1e-5?T/l:vec3(0,1,0);
  vec3 side=vec3(-sin(B.x),0,cos(B.x));
  vec3 N=cross(side,T);l=length(N);N=l>1e-4?N/l:vec3(-cos(B.x),0,-sin(B.x));
  side=cross(T,N);
  float b=a-B.x-1.5707963+B.z;
  // Cold metal drags on the surface, which leaves slow ripples along the strand.
  float w=1.+.022*sin(B.w*3.1+a*2.)+.016*sin(B.w*6.7-a*3.+1.3);
  float r=A.w*star(a)*w+extra*step(.02,A.w);
  vec3 p=A.xyz+side*cos(b)*r*mix(1.,${LAID_WIDE.toFixed(3)},B.y)+N*sin(b)*r*mix(1.,${LAID_TALL.toFixed(3)},B.y);
  // The underside of each lap has begun to run. It hangs a little lower here and there.
  float far=length(A.xz);vec3 off=(p-A.xyz)/max(r,.05);
  float under=smoothstep(.15,-.75,off.y)*smoothstep(-.1,.7,far>.05?dot(A.xz/far,off.xz):0.);
  float run=.5+.5*sin(B.w*1.7+sin(B.w*.61)*2.4);
  p.y-=B.y*under*(.05+.3*run*run)*min(1.,A.w);
  p.xz*=mix(1.,fill(uWall,far,p.y,A.w),B.y);
  // Below the rim the cone squeezes it, so nothing comes through the wall.
  // Both bends are rounded, because a sharp one shows the triangles as a row of teeth.
  float inside=1.-smoothstep(uWall.x+.1,uWall.x+.6,far),lip=p.y-.05;
  float room=uWall.x+uWall.y*min(p.y,0.)+.8*(lip+sqrt(lip*lip+.05)),wide=max(length(p.xz),1e-3);
  float bend=max(.5-abs(wide-room),0.);
  p.xz*=mix(1.,(min(wide,room)-bend*bend*.5)/wide,inside);
  return p;
}
`;

export class Strand {
  readonly mesh: Mesh<BufferGeometry, MeshPhysicalMaterial>;
  readonly uniforms: Uniforms;
  readonly coat = new Uint8Array(MAX * SIDES * 4);
  readonly coatTexture: DataTexture;
  private readonly rings: DataTexture;
  private readonly ringData = new Float32Array(MAX * 8);
  private readonly tints: DataTexture;
  private readonly volume: Data3DTexture;
  private seen = -1;
  private seenTint = -1;
  private seenField = -1;
  private readonly pile: Pile;

  constructor(pile: Pile, light: {direction: Vector3; color: Vector3}) {
    this.pile = pile;
    this.rings = new DataTexture(this.ringData, MAX, 2, RGBAFormat, FloatType);
    this.rings.minFilter = this.rings.magFilter = NearestFilter;
    this.tints = new DataTexture(pile.tints, MAX, 2, RGBAFormat, UnsignedByteType);
    this.tints.minFilter = this.tints.magFilter = NearestFilter;
    this.coatTexture = new DataTexture(this.coat, SIDES, MAX, RGBAFormat, UnsignedByteType);
    this.coatTexture.minFilter = this.coatTexture.magFilter = LinearFilter;
    this.volume = new Data3DTexture(pile.field.bytes, NX, NY, NZ);
    this.volume.format = RGFormat;
    this.volume.type = UnsignedByteType;
    this.volume.minFilter = this.volume.magFilter = LinearFilter;
    this.volume.unpackAlignment = 1;
    this.uniforms = {
      uRings: {value: this.rings}, uTints: {value: this.tints}, uCoat: {value: this.coatTexture}, uField: {value: this.volume},
      uUsed: {value: 0}, uStar: {value: new Vector4(RIDGES, GROOVE, SHARP, 0)}, uWall: {value: new Vector2(2.52, .2)},
      uBites: {value: Array.from({length: BITES}, () => new Vector4())}, uBiteAxis: {value: Array.from({length: BITES}, () => new Vector3(0, 0, 1))}, uBiteCount: {value: 0},
      uLean: {value: new Vector2()}, uMelt: {value: 0}, uTime: {value: 0},
      uPixel: {value: 5e-4}, uSun: {value: light.direction}, uSunColor: {value: light.color},
    };

    const geometry = new BufferGeometry(), at: number[] = [], index: number[] = [];
    for (let i = 0; i < MAX; i++) for (let j = 0; j <= SIDES; j++) at.push(i, j / SIDES * Math.PI * 2, j / SIDES);
    const row = SIDES + 1;
    for (let i = 0; i < MAX - 1; i++) for (let j = 0; j < SIDES; j++) {
      const a = i * row + j, b = a + row;
      index.push(a, b, a + 1, b, b + 1, a + 1);
    }
    geometry.setAttribute('position', new Float32BufferAttribute(at, 3));
    // The shader works out its own normals, but without this Three.js shades every triangle flat.
    geometry.setAttribute('normal', new Float32BufferAttribute(at.length, 3));
    geometry.setIndex(index);
    geometry.setDrawRange(0, 0);

    const material = new MeshPhysicalMaterial({roughness: .5, clearcoat: 1, clearcoatRoughness: .3, specularIntensity: .85, shadowSide: FrontSide});
    extend(material, 'soft-serve-strand', shader => this.shade(shader));
    this.mesh = new Mesh(geometry, material);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    const depth = new MeshDepthMaterial();
    this.mesh.customDepthMaterial = extend(depth, 'soft-serve-strand-depth', shader => {
      Object.assign(shader.uniforms, this.uniforms);
      shader.vertexShader = 'varying vec3 vRest;\n' + RINGS + swap(shader.vertexShader, 'begin_vertex', 'vRest=strandAt(int(position.x),position.y,-.11);vec3 transformed=deform(vRest);');
      shader.fragmentShader = 'varying vec3 vRest;\n' + BITTEN + swap(shader.fragmentShader, 'clipping_planes_fragment', 'if(bitten(vRest,-1))discard;');
    });
  }

  private shade(shader: Shader): void {
    Object.assign(shader.uniforms, this.uniforms);
    const shared = 'varying vec3 vRest;varying vec3 vRestN;varying vec2 vLine;varying vec4 vTintA;varying vec4 vTintB;varying float vLobe;varying vec2 vCoatUV;\n';
    let v = shared + RINGS + FIELD + shader.vertexShader;
    v = swap(v, 'beginnormal_vertex', `
      int ring=int(position.x);float ang=position.y;
      vCoatUV=vec2(position.z,(position.x+.5)/${MAX}.);
      float over=textureLod(uCoat,vCoatUV,0.).a*.16;
      vec3 rest=strandAt(ring,ang,over);
      vec3 toward=strandAt(ring,ang+.03,over)-strandAt(ring,ang-.03,over);
      vec3 along=strandAt(min(ring+1,uUsed-1),ang,over)-strandAt(max(ring-1,0),ang,over);
      vec3 restN=cross(along,toward);float nl=length(restN);
      vec3 axis=ringA(min(ring+1,uUsed-1)).xyz-ringA(max(ring-1,0)).xyz;
      restN=nl>1e-7?restN/nl:normalize(axis+vec3(0,1e-4,0));
      // Where two laps touch, the soft surfaces run together and fill the crease.
      float join=clamp((.34-field(rest+restN*.36).r)*2.,0.,1.)*ringB(ring).y;
      rest+=restN*join*.13;
      if(join>.01){
        vec3 q=rest+restN*.22;const vec2 e=vec2(.3,-.3);
        vec3 slope=e.xyy*field(q+e.xyy).r+e.yyx*field(q+e.yyx).r+e.yxy*field(q+e.yxy).r+e.xxx*field(q+e.xxx).r;
        float steep=length(slope);if(steep>1e-4)restN=normalize(mix(restN,slope/steep,join*.6));
      }
      vec3 objectNormal=restN;
      vec3 bent=deform(rest);
      {vec3 t=normalize(abs(restN.y)<.9?cross(restN,vec3(0,1,0)):cross(restN,vec3(1,0,0))),q=cross(restN,t);
      objectNormal=normalize(cross(deform(rest+t*.05)-bent,deform(rest+q*.05)-bent));}`);
    v = swap(v, 'begin_vertex', `vec3 transformed=bent;
      vRest=rest;vRestN=restN;vLine=vec2(ringB(ring).w,ang);vLobe=star(ang);
      vTintA=texelFetch(uTints,ivec2(ring,0),0);vTintB=texelFetch(uTints,ivec2(ring,1),0);`);
    shader.vertexShader = v;

    let f = shared + FIELD + `uniform sampler2D uCoat;uniform vec4 uStar;uniform float uMelt;
      uniform vec3 uSun;uniform vec3 uSunColor;uniform float uPixel;uniform mat3 normalMatrix;\n` + shader.fragmentShader;
    f = swap(f, 'common', `#include <common>\n${NOISE}
      float grain(vec3 p){return noise3(p)*.6+noise3(p*2.3+4.)*.4;}
      float occlusion;float coat;float wet;
${BITTEN}`);
    f = swap(f, 'clipping_planes_fragment', 'if(bitten(vRest,-1))discard;');
    f = swap(f, 'color_fragment', `
      vec4 spread=texture2D(uCoat,vCoatUV);
      coat=smoothstep(.16,.42,spread.a);
      // The seam between two flavors sits in a groove and wanders a little.
      float wander=(noise3(vec3(vLine.x*1.3,vLine.y*2.,1.))-.5)*.34+(noise3(vec3(vLine.x*6.,vLine.y*5.,7.))-.5)*.12;
      float half_=smoothstep(-.05,.05,sin(vLine.y-3.14159/uStar.x)+wander);
      vec4 tint=mix(vTintA,vTintB,half_);
      vec3 ice=pow(tint.rgb,vec3(2.2));
      // Tiny air bubbles make the crests paler. Deep grooves keep more color.
      float crest=smoothstep(1.-uStar.y*1.25,1.,vLobe);
      ice=mix(ice*mix(vec3(1),ice,.2),ice,.35+.65*crest);
      ice*=.965+.07*noise3(vRest*5.);
      {vec3 g=vRest*7.,id=floor(g),o=hash33(id);float k=hash31(id+3.),size=.05+.13*o.x*o.y;
      float d=length((fract(g)-.25-.5*o)*vec3(1.,1.6,1.));
      ice=mix(ice,ice*vec3(.2,.15,.12),step(1.-tint.a*.5,k)*smoothstep(size,size*.55,d)*.85);}
      diffuseColor.rgb=mix(ice,pow(spread.rgb,vec3(2.2)),coat);
      vec3 rn=normalize(vRestN);
      float d0=min(field(vRest).g,.0);
      occlusion=max(0.,.3-field(vRest+rn*.3).g+d0)*.9+max(0.,.8-field(vRest+rn*.8).g+d0)*.5+max(0.,1.5-field(vRest+rn*1.5).g+d0)*.26;
      occlusion=clamp(1.-occlusion*.56,.24,1.)*mix(.84,1.,crest);`);
    f = swap(f, 'roughnessmap_fragment', `float roughnessFactor=mix(mix(.38,.28,uMelt),.2,coat);wet=max(coat,mix(.45,.8,uMelt));`);
    f = swap(f, 'normal_fragment_maps', `#include <normal_fragment_maps>
      {float px=length(vViewPosition)*uPixel;float keep=(1.-coat)*(1.-uMelt*.85)*(1.-smoothstep(.03,.12,px));
      vec3 q=vec3(vRest*vec3(13.,17.,13.));float e=.11,h=grain(q);
      vec3 g=vec3(grain(q+vec3(e,0,0))-h,grain(q+vec3(0,e,0))-h,grain(q+vec3(0,0,e))-h)/e;
      g-=vRestN*dot(g,vRestN);normal=normalize(normal-normalMatrix*g*.022*keep);}`);
    f = swap(f, 'lights_physical_fragment', `#include <lights_physical_fragment>
      material.roughness=roughnessFactor;
      material.clearcoat=mix(.29+.4*uMelt,.9,coat);material.clearcoatRoughness=mix(.34,.1,wet);`);
    f = swap(f, 'aomap_fragment', `
      vec3 sunView=normalize((viewMatrix*vec4(uSun,0.)).xyz);
      float facing=dot(normal,sunView);
      // Light enters, scatters and leaves nearby, so the edge of a shadow glows with the flavor.
      vec3 deep=pow(diffuseColor.rgb,vec3(1.25));
      float wrap=max(0.,(facing+.55)/1.55);wrap=wrap*wrap-max(0.,facing)*.42;
      float thin=clamp((field(vRest+uSun*1.1).g+1.1)/1.6,0.,1.);
      float back=pow(max(0.,dot(normalize(vViewPosition),-normalize(sunView+normal*.35))),3.)*thin;
      float open=mix(1.,.35,coat);
      reflectedLight.directDiffuse+=deep*uSunColor*(max(0.,wrap)*.5+back*.4)*open*mix(.6,1.,occlusion);
      // Pale ice cream bounces light inside its own folds.
      vec3 bounce=mix(vec3(occlusion),vec3(1.),pow(diffuseColor.rgb,vec3(1.6))*.62*(1.-coat));
      reflectedLight.indirectDiffuse*=bounce;
      reflectedLight.directDiffuse*=mix(vec3(1.),bounce,.55);
      reflectedLight.indirectSpecular*=occlusion*occlusion;
      clearcoatSpecularIndirect*=occlusion;`);
    shader.fragmentShader = f;
  }

  /** Send what changed to the graphics card. */
  sync(): void {
    const {pile, rings, ringData} = this;
    if (this.seen !== pile.version) {
      this.seen = pile.version;
      for (let i = 0; i < pile.used; i++) for (let k = 0; k < 4; k++) {
        ringData[i * 4 + k] = pile.rings[i * STRIDE + k];
        ringData[(MAX + i) * 4 + k] = pile.rings[i * STRIDE + 4 + k];
      }
      rings.needsUpdate = true;
      this.uniforms.uUsed.value = pile.used;
      this.mesh.geometry.setDrawRange(0, Math.max(0, pile.used - 1) * SIDES * 6);
      this.mesh.visible = pile.used > 1;
    }
    if (this.seenTint !== pile.tintVersion) { this.seenTint = pile.tintVersion; this.tints.needsUpdate = true; }
    if (this.seenField !== pile.field.version) { this.seenField = pile.field.version; this.volume.needsUpdate = true; }
  }

  get fieldTexture(): Data3DTexture { return this.volume; }
}
