// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. https://www.aib.vote
// Every blade is a bent ribbon of its own. With distance there are fewer of them and each gets wider.
import * as T from 'three';
import { BEND, caster, env, matter, MIRROR, Pass, type Shadows } from './env';
import { GRASS_HUE, POND, type Land } from './land';

const FULL = 1500;                                // blades on a square metre beside the camera
const LEVELS = [                                  // up to this distance, blades in a patch, segments
  { to: 4.2, blades: FULL, segments: 4 },
  { to: 10.5, blades: 1010, segments: 2 },
  { to: 27, blades: 300, segments: 1 },
  { to: 63, blades: 86, segments: 1 },
] as const;
const REACH = 63;

const BLADE = /* glsl */`
in vec4 aBlade;in vec2 aT;in vec4 aCell;
float keepAt(float d){return min(1.,pow(3.05/max(d,.01),1.35));}
struct Blade{vec3 p,n,s;float t,h,sun,rnd;vec2 root;};
Blade grow(){
  Blade b;b.t=aT.x;
  vec2 q=aBlade.xy;float turn=aCell.z;q=turn<.5?q:turn<1.5?vec2(-q.y,q.x):turn<2.5?-q:vec2(q.y,-q.x);if(aCell.w>.5)q.x=-q.x;
  vec2 root=aCell.xy+q;b.root=root;
  vec2 r=hash22(root*91.7),r2=hash22(root*37.1+5.);b.rnd=r.x;
  vec4 m=textureLod(uMask,landUv(root),0.);
  vec4 clump=textureLod(uNoise,root*.83,0.),broad=textureLod(uNoise,root*.21+.5,0.);
  float d=distance(uEye.xz,root),keep=keepAt(d);
  float alive=clamp((keep-aBlade.z)/(keep*.22),0.,1.);
  alive*=1.-smoothstep(.12+r.y*.42,.32+r.y*.42,m.r);
  alive*=1.-smoothstep(${(REACH - 14).toFixed(1)},${(REACH - 1).toFixed(1)},d);
  float h=mix(.085,.205,r.x*.62+clump.r*.5)*(.55+1.05*m.g)*(1.+.9*step(.965,r2.x)*m.g);
  h*=mix(1.,.55,smoothstep(.02,.3,m.r))*alive;b.h=h;
  vec2 e=(root-uBendAt)/${BEND.toFixed(1)}+.5;
  vec4 bend=all(greaterThan(e,vec2(.01)))&&all(lessThan(e,vec2(.99)))?textureLod(uBend,e,0.):vec4(0.);
  float a=r.y*6.2831853+clump.g*4.;vec2 lean=vec2(cos(a),sin(a))*(.16+.42*r2.y)+(broad.rg-.5)*.9;
  vec3 w=windAt(root);float quick=sin(uTime*(5.+4.*r.x)+root.x*3.1+r.y*6.28)*.085*(.3+w.z);
  lean+=w.xy*.46*(.6+.7*r2.x)+vec2(-w.y,w.x)*quick;
  lean=mix(lean,bend.xy*1.5+lean*.25,min(1.,bend.z*1.15));h*=1.-.34*bend.z;
  float l=length(lean);lean*=min(1.,.93/max(l,1e-4));l=min(l,.93);
  float rise=mix(sqrt(1.-l*l),.10,bend.z*.86);
  vec3 o=vec3(root.x,landY(root)-.004,root.y),c=vec3(lean.x*.16,.60*mix(1.,.42,bend.z),lean.y*.16)*h,z=vec3(lean.x,rise,lean.y)*h;
  float t=b.t;vec3 spine=2.*t*(1.-t)*c+t*t*z,tan0=normalize(2.*(1.-t)*c+2.*t*(z-c)+vec3(0.,1e-5,0.));
  vec3 view=normalize(uEye-o);float f=r2.x*6.2831853;
  vec3 side=vec3(cos(f),0.,sin(f)),face=normalize(cross(tan0,view)+vec3(1e-5));if(dot(side,face)<0.)side=-side;
  side=normalize(mix(side,face,.55));side=normalize(side-tan0*dot(side,tan0));
  float wide=mix(.0015,.0031,r2.y)*(.6+.55*m.g)*pow(1./keep,.62)*min(1.,alive*3.);
  // Never thinner than most of a pixel: the far meadow must not sparkle.
  wide=max(wide,min(.03,d*.00052)*alive);
  float taper=mix(1.,.0,pow(t,2.1))*mix(.72,1.,smoothstep(0.,.28,t));
  b.p=o+spine+side*aT.y*wide*taper;b.s=side*aT.y;b.n=normalize(cross(side,tan0));
  return b;
}`;

/** Where the dog has been. Grass goes down at once and needs seconds to stand up again. */
export class Trample {
  private read: T.WebGLRenderTarget;
  private write: T.WebGLRenderTarget;
  private readonly pass: Pass;
  private readonly at = new T.Vector2();
  private readonly u = {
    uOld: { value: null as T.Texture | null }, uShift: { value: new T.Vector2() }, uAt: { value: new T.Vector2() }, uDt: { value: 0 },
    uStamp: { value: Array.from({ length: 10 }, () => new T.Vector4()) }, uPush: { value: Array.from({ length: 10 }, () => new T.Vector3()) },
  };
  constructor() {
    const make = () => new T.WebGLRenderTarget(512, 512, { type: T.HalfFloatType, depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter });
    this.read = make(); this.write = make();
    this.pass = Pass.of(/* glsl */`uniform sampler2D uOld;uniform vec2 uShift,uAt;uniform float uDt;uniform vec4 uStamp[10];uniform vec3 uPush[10];
      void main(){vec2 o=vUv+uShift;vec4 c=all(greaterThan(o,vec2(0.)))&&all(lessThan(o,vec2(1.)))?texture(uOld,o):vec4(0.);
        float back=exp(-uDt/7.5)*(1.-uDt*.02);c.z*=back;c.xy*=exp(-uDt/9.);
        vec2 p=uAt+(vUv-.5)*${BEND.toFixed(1)};
        for(int i=0;i<10;i++){vec4 s=uStamp[i];if(s.w<=0.)continue;vec2 d=p-s.xy;float l=length(d),k=(1.-smoothstep(s.z*.45,s.z,l))*s.w;
          vec2 dir=d/max(l,1e-4)*.62+uPush[i].xy;c.xy=mix(c.xy,dir*.62,k*(1.-exp(-uDt*16.)));c.z=mix(c.z,max(c.z,k),1.-exp(-uDt*18.));}
        outColor=c;}`, this.u);
  }
  update(renderer: T.WebGLRenderer, x: number, z: number, dt: number, stamps: readonly { x: number; z: number; r: number; force: number; vx: number; vz: number }[]): void {
    const texel = BEND / 512, nx = Math.round(x / texel) * texel, nz = Math.round(z / texel) * texel;
    this.u.uShift.value.set((nx - this.at.x) / BEND, (nz - this.at.y) / BEND); this.at.set(nx, nz); this.u.uAt.value.copy(this.at);
    this.u.uDt.value = dt; this.u.uOld.value = this.read.texture;
    this.u.uStamp.value.forEach((v, i) => { const s = stamps[i]; if (s) { v.set(s.x, s.z, s.r, s.force); this.u.uPush.value[i]!.set(s.vx, s.vz, 0).clampLength(0, .9); } else v.set(0, 0, 0, 0); });
    this.pass.draw(renderer, this.write);
    [this.read, this.write] = [this.write, this.read];
    env.uBend.value = this.read.texture; env.uBendAt.value.copy(this.at);
  }
}

export class Grass {
  readonly group = new T.Group();
  private readonly levels: { mesh: T.Mesh; cells: T.InstancedBufferAttribute; geometry: T.InstancedBufferGeometry; count: number }[] = [];
  private readonly shade: { cells: T.InstancedBufferAttribute; geometry: T.InstancedBufferGeometry };
  private readonly order: { x: number; z: number; d: number }[] = [];
  private readonly frustum = new T.Frustum();
  private readonly box = new T.Box3();
  drawn = 0;
  constructor(readonly land: Land, shadows: Shadows) {
    let s = 9001; const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
    const seeds = Array.from({ length: FULL }, (_, i) => [rnd() - .5, rnd() - .5, i / FULL, rnd()] as const);
    const patch = (blades: number, segments: number, capacity: number) => {
      const per = segments * 2 + 1, blade = new Float32Array(blades * per * 4), at = new Float32Array(blades * per * 2), index = new Uint32Array(blades * (segments * 2 - 1) * 3);
      let k = 0;
      for (let i = 0; i < blades; i++) {
        for (let j = 0; j < per; j++) { const v = i * per + j; blade.set(seeds[i]!, v * 4); at[v * 2] = j === per - 1 ? 1 : Math.floor(j / 2) / segments; at[v * 2 + 1] = j === per - 1 ? 0 : j % 2 ? 1 : -1; }
        for (let j = 0; j < segments; j++) { const v = i * per + j * 2; if (j < segments - 1) { index.set([v, v + 1, v + 2, v + 2, v + 1, v + 3], k); k += 6; } else { index.set([v, v + 1, v + 2], k); k += 3; } }
      }
      const geometry = new T.InstancedBufferGeometry(), cells = new T.InstancedBufferAttribute(new Float32Array(capacity * 4), 4);
      cells.setUsage(T.DynamicDrawUsage);
      geometry.setAttribute('position', new T.BufferAttribute(new Float32Array(blades * per * 3), 3));
      geometry.setAttribute('aBlade', new T.BufferAttribute(blade, 4)); geometry.setAttribute('aT', new T.BufferAttribute(at, 2)); geometry.setAttribute('aCell', cells);
      geometry.setIndex(new T.BufferAttribute(index, 1)); geometry.instanceCount = 0;
      return { geometry, cells };
    };
    const dress = (blade: string) => matter({
      name: 'grass', side: T.DoubleSide,
      vertex: blade + GRASS_HUE + /* glsl */`
        out vec3 vP,vN,vS,vC;out vec4 vL;
        void main(){Blade b=grow();vP=b.p;vN=b.n;vS=b.s;vC=grassHue(b.root,b.rnd)*(.70+.62*hash12(b.root*13.7));{float dry=hash12(b.root*31.3+4.);vC=mix(vC,vec3(.215,.150,.068)*(.6+.7*b.rnd),smoothstep(.80,.92,dry)*.85);}
          vec3 gn=landN(b.root);float d=distance(uEye,b.p);
          float sun=min(farShadow(b.p+gn*.04),nearShadow(b.p,.0012,b.rnd));
          // Blades stand in each other's shade: only their upper part sees the low sun.
          float deep=mix(smoothstep(-.05,.85,b.t),.8,smoothstep(12.,45.,d));
          vL=vec4(b.t,sun*mix(.16,1.,deep),mix(.20,1.,smoothstep(0.,.9,b.t)),smoothstep(5.,24.,d));
          gl_Position=projectionMatrix*viewMatrix*vec4(b.p,1.);}`,
      fragment: /* glsl */`
        in vec3 vP,vN,vS,vC;in vec4 vL;
        void main(){vec3 v=normalize(uEye-vP),n=normalize(vN);if(dot(n,v)<0.)n=-n;
          n=normalize(n+vS*.55);n=normalize(mix(n,vec3(0.,1.,0.),.18+.42*vL.w));
          float t=vL.x;vec3 alb=vC*mix(.62,1.22,t);alb=mix(alb,alb*vec3(1.42,1.18,.72),smoothstep(.62,1.,t)*.7);
          vec3 thin=alb*vec3(1.55,1.62,.62)*mix(.35,1.35,smoothstep(0.,.8,t));
          vec3 c=shade(alb,n,vP,.62,.028,vL.z,vL.y,thin);
          // A little of the sun always comes through the sheet, whatever way it faces.
          c+=thin/PI*uSunCol*vL.y*.34*pow(max(0.,dot(-v,uSunDir)),2.);
          outColor=vec4(air(c,vP),1.);}`,
    }), material = dress(BLADE);
    for (const [i, level] of LEVELS.entries()) {
      const { geometry, cells } = patch(level.blades, level.segments, [80, 320, 1500, 6000][i]!);
      const mesh = new T.Mesh(geometry, material); mesh.frustumCulled = false; mesh.renderOrder = 10 + i;
      this.levels.push({ mesh, cells, geometry, count: 0 }); this.group.add(mesh);
    }
    // The bank as the water mirrors it: few, wide blades that never change.
    const bank = patch(300, 1, 160), cut = 'float d=distance(uEye.xz,root)'; let n = 0; if (!BLADE.includes(cut)) throw new Error('grass');
    for (let z = Math.floor(POND.z - 8); z < POND.z + 8; z++) for (let x = Math.floor(POND.x - 9); x < POND.x + 9; x++) { const d = land.shore(x + .5, z + .5); if (d > -.8 && d < 2.6 && n < 160) bank.cells.setXYZW(n++, x + .5, z + .5, n & 3, n >> 2 & 1); }
    bank.geometry.instanceCount = n; const strip = new T.Mesh(bank.geometry, dress(BLADE.replace(cut, 'float d=max(11.,distance(uEye.xz,root))'))); strip.frustumCulled = false; strip.renderOrder = 12; strip.layers.set(MIRROR); this.group.add(strip);
    // Around the dog the blades throw shadows on fur and soil.
    const few = patch(420, 1, 80), depth = caster('grass', BLADE + 'void main(){Blade b=grow();gl_Position=projectionMatrix*viewMatrix*vec4(b.p,1.);}');
    const shadow = new T.Mesh(few.geometry, depth); shadow.frustumCulled = false; shadow.layers.disableAll(); this.shade = few; this.group.add(shadow); shadows.add(shadow, depth, true, false);
  }
  /** `hole`: leave out the grass around this place. */
  update(camera: T.PerspectiveCamera, dog: T.Vector3, hole?: { x: number; z: number }): void {
    this.frustum.setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const { x: cx, z: cz } = camera.position, order = this.order; order.length = 0;
    for (let z = Math.floor(cz - REACH); z <= cz + REACH; z++) for (let x = Math.floor(cx - REACH); x <= cx + REACH; x++) {
      const px = x + .5, pz = z + .5, d = Math.hypot(Math.max(0, Math.abs(px - cx) - .5), Math.max(0, Math.abs(pz - cz) - .5));
      if (d > REACH - 1 || Math.abs(px) > 62 || Math.abs(pz) > 62 || hole && Math.hypot(px - hole.x, pz - hole.z) < 8.5) continue;
      if (this.land.track(px, pz) > .97 && this.land.track(px + .4, pz + .4) > .97 && this.land.track(px - .4, pz - .4) > .97) continue;
      const y = this.land.height(px, pz); this.box.min.set(px - .7, y - .25, pz - .7); this.box.max.set(px + .7, y + .55, pz + .7);
      if (this.frustum.intersectsBox(this.box)) order.push({ x: px, z: pz, d });
    }
    order.sort((a, b) => a.d - b.d);   // nearest first: hidden blades then cost nothing
    for (const l of this.levels) l.count = 0;
    this.drawn = 0;
    for (const cell of order) {
      const i = LEVELS.findIndex(l => cell.d < l.to), level = this.levels[i];
      if (!level || (level.count + 1) * 4 > level.cells.array.length) continue;
      const k = Math.abs(Math.imul(cell.x * 2 | 0, 73856093) ^ Math.imul(cell.z * 2 | 0, 19349663)) >>> 3;
      level.cells.setXYZW(level.count++, cell.x, cell.z, k & 3, k >> 2 & 1); this.drawn += LEVELS[i]!.blades;
    }
    for (const l of this.levels) { l.geometry.instanceCount = l.count; l.mesh.visible = l.count > 0; l.cells.clearUpdateRanges(); l.cells.addUpdateRange(0, l.count * 4); l.cells.needsUpdate = true; }
    let n = 0;
    for (let z = Math.floor(dog.z - 3); z <= dog.z + 3; z++) for (let x = Math.floor(dog.x - 3); x <= dog.x + 3; x++) {
      if (n >= 80) break;
      const px = x + .5, pz = z + .5, k = Math.abs(Math.imul(px * 2 | 0, 73856093) ^ Math.imul(pz * 2 | 0, 19349663)) >>> 3;
      this.shade.cells.setXYZW(n++, px, pz, k & 3, k >> 2 & 1);
    }
    this.shade.geometry.instanceCount = n; this.shade.cells.needsUpdate = true;
  }
}
