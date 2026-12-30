// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. https://www.aib.vote
// The pond. Ripples are simulated; they bend the light that falls on the bed. The surface mirrors the dog and
// the bank live, and takes everything further away from pictures made once from the middle of the water.
import * as T from 'three';
import { env, matter, MIRROR, Pass, smooth, WORLD, type Noise } from './env';
import { BED, POND, RISE, shoreLine, type Land } from './land';
import { worn, type Stones } from './stones';
import { edgeSamples } from '../runtime/quality';
import type { Motion } from './motion';

const N = 512, SPAN = POND.half * 2, STEP = 1 / 60;
const target = (w: number, h: number, extra: T.RenderTargetOptions = {}) => new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter, ...extra });
const random = (seed: number) => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;

/** Drops thrown up by paws and by a shaking coat. */
class Spray {
  readonly n = 420; private readonly at = new Float32Array(this.n * 4); private readonly go = new Float32Array(this.n * 3); private next = 0; readonly mesh: T.Mesh; private readonly a: T.InstancedBufferAttribute; private readonly b: T.InstancedBufferAttribute;
  constructor() {
    const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 1, 3, 2]);
    g.setAttribute('aAt', this.a = new T.InstancedBufferAttribute(this.at, 4)); g.setAttribute('aGo', this.b = new T.InstancedBufferAttribute(this.go, 3)); this.a.setUsage(T.DynamicDrawUsage); this.b.setUsage(T.DynamicDrawUsage); g.instanceCount = this.n;
    const m = matter({
      name: 'spray', side: T.DoubleSide,
      vertex: 'in vec4 aAt;in vec3 aGo;out vec3 vP;out vec2 vQ;void main(){float r=aAt.w,v=length(aGo);vec3 d=v>1e-4?aGo/v:vec3(0.,1.,0.),e=normalize(cameraPosition-aAt.xyz),s=normalize(cross(d,e)+vec3(1e-5));vQ=position.xy;vP=aAt.xyz+(s*position.x+d*position.y*(1.+v*.9))*max(r,distance(cameraPosition,aAt.xyz)*.0007)*step(1e-5,r);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}',
      fragment: 'in vec3 vP;in vec2 vQ;void main(){float r=dot(vQ,vQ);if(r>1.)discard;vec3 v=normalize(cameraPosition-vP),n=normalize(v+vec3(vQ.x*.4,vQ.y*.6,0.));float sun=min(farShadow(vP),nearShadow(vP,.001,.3));vec3 c=sky(normalize(vec3(v.x*.3,1.,v.z*.3)),4.)*(.26+.24*vQ.y)+sky(normalize(-v+vec3(0.,.5*vQ.y,0.)),3.)*.35+uSunCol*sun*(pow(max(0.,dot(-v,uSunDir)),6.)*.55+.05+.35*smoothstep(.75,.98,dot(n,normalize(v+uSunDir))));outColor=vec4(air(c,vP),.80*(1.-r));}',
    });
    m.transparent = true; m.depthWrite = false; m.blending = T.CustomBlending; m.blendSrc = T.SrcAlphaFactor; m.blendDst = T.OneMinusSrcAlphaFactor; m.blendSrcAlpha = T.ZeroFactor; m.blendDstAlpha = T.OneFactor;
    this.mesh = new T.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 60; this.mesh.visible = false;
  }
  throw(x: number, y: number, z: number, vx: number, vy: number, vz: number, r: number): void { const i = this.next; this.next = (i + 1) % this.n; this.at.set([x, y, z, r], i * 4); this.go.set([vx, vy, vz], i * 3); }
  update(dt: number, floor: (x: number, z: number) => number, hit: (x: number, z: number, r: number) => void): void {
    let busy = false;
    for (let i = 0; i < this.n; i++) { const r = this.at[i * 4 + 3]!; if (r <= 0) continue; busy = true; this.go[i * 3 + 1]! -= 9.8 * dt; for (let k = 0; k < 3; k++) { this.go[i * 3 + k]! *= 1 - dt * .9; this.at[i * 4 + k]! += this.go[i * 3 + k]! * dt; } const x = this.at[i * 4]!, z = this.at[i * 4 + 2]!; if (this.at[i * 4 + 1]! < floor(x, z)) { hit(x, z, r); this.at[i * 4 + 3] = 0; } }
    this.mesh.visible = busy; this.a.needsUpdate = this.b.needsUpdate = true;
  }
}

export interface Solid { x: number; z: number; r: number }
export class Pond {
  readonly group = new T.Group(); readonly solids: Solid[] = []; readonly spray = new Spray();
  private read = target(N, N); private write = target(N, N); private readonly surface = target(N, N, { generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, anisotropy: 4 }); private readonly web = target(N, N);
  private readonly mirror = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter }); private readonly around = new T.WebGLCubeRenderTarget(512, { type: T.HalfFloatType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter });
  private readonly cube = new T.CubeCamera(.3, 2400, this.around); private readonly eye = new T.PerspectiveCamera(); private readonly water: T.Mesh; private readonly rays: Pass; private readonly sim: Pass; private readonly slope: Pass;
  private readonly u = { uOld: { value: null as T.Texture | null }, uNow: { value: Array.from({ length: 8 }, () => new T.Vector4(0, 0, 1, 0)) }, uWas: { value: Array.from({ length: 8 }, () => new T.Vector4(0, 0, 1, 0)) }, uDrop: { value: Array.from({ length: 10 }, () => new T.Vector4(0, 0, 1, 0)) } };
  private readonly own = { uMirror: { value: this.mirror.texture }, uMirrorMat: { value: new T.Matrix4() }, uAround: { value: this.around.texture } };
  /** Loose stones, and the distance from the pond at which they become too small to see. */
  private readonly little: { mesh: T.Mesh; to: number }[] = [];
  private readonly drops: T.Vector4[] = []; private readonly high: number[] = [0, 0, 0, 0]; private spare = 0; private quiet = 1; private readonly rnd = random(31337); private readonly frustum = new T.Frustum(); private readonly box: T.Box3; private face = 9;

  constructor(readonly land: Land, noise: Noise, pebbles: T.Texture, stones: Stones) {
    env.uPond.value.set(POND.x, POND.z, POND.level, POND.half);
    this.box = new T.Box3(new T.Vector3(POND.x - 5.6, POND.level - .05, POND.z - 4.6), new T.Vector3(POND.x + 5.6, POND.level + .05, POND.z + 4.6));
    const u = { ...env, ...this.u } as unknown as Record<string, T.IUniform>, size = SPAN.toFixed(3), world = WORLD.toFixed(1);
    // Height and speed of the water. A body that moves leaves a dip behind and pushes up a wave in front.
    this.sim = Pass.of(/* glsl */`uniform sampler2D uOld,uLand;uniform vec4 uPond,uNow[8],uWas[8],uDrop[10];
      float lump(vec2 p,vec4 b){vec2 d=(p-b.xy)/b.z;float q=dot(d,d);return q<1.?b.w*(1.-q)*(1.-q):0.;}
      void main(){vec2 p=uPond.xy+(vUv-.5)*${size};float deep=uPond.z-textureLod(uLand,p/${world}+.5,0.).r;if(deep<-.02){outColor=vec4(0.);return;}
        const float e=1./${N}.;vec2 c=textureLod(uOld,vUv,0.).rg;float m=(textureLod(uOld,vUv+vec2(e,0.),0.).r+textureLod(uOld,vUv-vec2(e,0.),0.).r+textureLod(uOld,vUv+vec2(0.,e),0.).r+textureLod(uOld,vUv-vec2(0.,e),0.).r)*.25;
        float v=(c.g+(m-c.r)*mix(.22,1.45,smoothstep(0.,.30,deep)))*.990,h=(c.r+v)*.9985;
        for(int i=0;i<8;i++)h+=lump(p,uWas[i])-lump(p,uNow[i]);for(int i=0;i<10;i++)h-=lump(p,uDrop[i]);
        h*=smoothstep(-.02,.014,deep);outColor=vec4(clamp(h,-.05,.05),clamp(v,-.03,.03),0.,1.);}`, u);
    this.slope = Pass.of(/* glsl */`uniform sampler2D uOld,uNoise,uLand;uniform vec4 uPond;uniform vec3 uWind;uniform float uTime;
      float wind(vec2 p){vec2 d=uWind.xy,q=vec2(dot(p,d)*1.55,dot(p,vec2(-d.y,d.x))*.75);float t=uTime,gust=smoothstep(.34,.74,texture(uNoise,(p-d*t*.9)*.043).r);
        float a=texture(uNoise,q*.42-vec2(t*.082,0.)).g,b=texture(uNoise,mat2(.86,.5,-.5,.86)*q*.95-vec2(t*.13,.02*t)+.3).r,c=texture(uNoise,mat2(.7,-.71,.71,.7)*q*.20-vec2(t*.034,0.)+.7).g;
        return ((a-.5)*.0085+(b-.5)*.0040)*(.16+.95*gust)*(.25+.75*uWind.z)+(c-.5)*.0075*uWind.z;}
      float all_(vec2 u){return textureLod(uOld,u,0.).r+wind(uPond.xy+(u-.5)*${size});}
      void main(){const float e=1./${N}.;vec2 p=uPond.xy+(vUv-.5)*${size};float calm=smoothstep(0.,.10,uPond.z-textureLod(uLand,p/${world}+.5,0.).r);
        outColor=vec4(textureLod(uOld,vUv,0.).r,vec2(all_(vUv+vec2(e,0.))-all_(vUv-vec2(e,0.)),all_(vUv+vec2(0.,e))-all_(vUv-vec2(0.,e)))/(2.*${size}*e)*mix(.35,1.,calm),1.);}`, u);
    // A sheet of sun rays goes through the surface. Where they crowd together on the bed it is bright.
    const web = new T.ShaderMaterial({ uniforms: u, glslVersion: T.GLSL3, depthTest: false, depthWrite: false, side: T.DoubleSide, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, transparent: true,
      vertexShader: /* glsl */`uniform sampler2D uPool;uniform vec3 uSunDir,uSunIn;out vec2 vA;void main(){vec2 q=position.xy*.5+.5;vec4 w=textureLod(uPool,q,0.);vec3 r=refract(-uSunDir,normalize(vec3(-w.y,1.,-w.z)),.75);vec2 o=(r.xz/-r.y+uSunIn.xz/uSunIn.y)*.85;vA=q*${N}.;gl_Position=vec4(position.xy+o/${POND.half.toFixed(2)},0.,1.);}`,
      fragmentShader: 'precision highp float;layout(location=0) out vec4 outColor;in vec2 vA;void main(){vec2 a=dFdx(vA),b=dFdy(vA);outColor=vec4(min(6.,abs(a.x*b.y-a.y*b.x)));}' });
    this.rays = new Pass(web); this.rays.mesh.geometry = new T.PlaneGeometry(2, 2, 256, 256);

    const look = matter({
      name: 'water', uniforms: { ...this.own, uPebbles: { value: pebbles } }, vertex: 'out vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
      fragment: /* glsl */`in vec3 vP;uniform sampler2D uMirror;uniform mat4 uMirrorMat;uniform samplerCube uAround;uniform sampler2D uPebbles;
        void main(){vec2 p=vP.xz;vec4 g=texture(uLand,landUv(p));float deep=uPond.z-g.r;if(deep<-.03)discard;deep-=(texture(uPebbles,p/${BED}).z-.40)*${RISE}*texture(uMask,landUv(p)).a*smoothstep(.05,.01,deep);vec3 e=cameraPosition-vP;float l=length(e);vec3 v=e/l;
          vec4 w=texture(uPool,(p-uPond.xy)/${size}+.5);vec2 f=vec2(texture(uNoise,p*2.6-uWind.xy*uTime*.21).g-texture(uNoise,p*2.6-uWind.xy*uTime*.21+.004).g,texture(uNoise,p*3.1+uTime*.05).r-texture(uNoise,p*3.1+uTime*.05+vec2(0.,.004)).r);
          vec2 s=w.yz+f*.30*uWind.z*smoothstep(7.,1.,l);vec3 n=normalize(vec3(-s.x,1.,-s.y));if(dot(n,v)<.03)n=normalize(n+v*(.03-dot(n,v)));
          float F=.02+.98*pow(1.-clamp(dot(n,v),0.,1.),5.);vec3 r=reflect(-v,n);r.y=abs(r.y)+.004;r=normalize(r);
          // The dog and the bank stand close, so their mirror picture is read where the bent ray would meet them.
          vec4 q=uMirrorMat*vec4(vP+r*clamp(l*.35,.35,1.6),1.),m=texture(uMirror,q.xy/q.w*.5+.5);
          vec3 c=m.rgb+textureLod(uAround,r,.4).rgb*(1.-clamp(m.a,0.,1.));
          float sun=farShadow(vP),nh=max(0.,dot(n,normalize(v+uSunDir))),a=mix(.012,.05,smoothstep(2.,14.,l));c+=uSunCol*sun*min(ggx(nh,a)*.25/max(.12,dot(n,v)),60.)*.10*(1.-clamp(m.a,0.,1.));
          F*=smoothstep(-.003,.009,deep+w.x);outColor=vec4(air(c,vP)*F,F);}`,
    });
    look.transparent = true; look.blending = T.CustomBlending; look.blendSrc = T.OneFactor; look.blendDst = T.OneMinusSrcAlphaFactor; look.blendSrcAlpha = T.ZeroFactor; look.blendDstAlpha = T.OneFactor;
    const plane = new T.PlaneGeometry(SPAN - .4, SPAN - .4).rotateX(-Math.PI / 2).translate(POND.x, POND.level, POND.z); this.water = new T.Mesh(plane, look); this.water.renderOrder = 55; this.group.add(this.water, this.spray.mesh);
    env.uPool.value = this.surface.texture; env.uWeb.value = this.web.texture; this.cobbles(noise, stones);
    this.cube.position.set(POND.x, POND.level + .22, POND.z); this.cube.updateMatrixWorld();
  }

  /** Loose stones on the photographed bed: worn, a little flat, tilted and half sunk. `nest` holds the shade that they cast into the gaps around them. */
  private cobbles(noise: Noise, stones: Stones): void {
    const { land } = this, rnd = random(6464), line = shoreLine(noise, 90), lists: number[][] = Array.from({ length: 14 }, () => []), laid: Solid[] = [], M = 1024, nest = new Float32Array(M * M).fill(1);
    const put = (k: number, x: number, z: number, r: number, sink: number, flat: number) => {
      lists[k]!.push(x, land.height(x, z) + r * flat * (1 - sink), z, r, rnd() * 6.283, flat, rnd(), rnd()); laid.push({ x, z, r });
      const u = (x - POND.x + POND.half) / SPAN * M, v = (z - POND.z + POND.half) / SPAN * M, w = r * 1.95 / SPAN * M + 1;
      for (let b = Math.floor(v - w); b <= v + w; b++) for (let a = Math.floor(u - w); a <= u + w; a++) if (a >= 0 && b >= 0 && a < M && b < M) nest[b * M + a]! *= 1 - .72 * smooth(1.95, .75, Math.hypot(a + .5 - u, b + .5 - v) / (r / SPAN * M + .35));
    };
    const free = (x: number, z: number, r: number) => laid.every(q => Math.abs(q.x - x) > r + q.r || Math.hypot(q.x - x, q.z - z) > .84 * (r + q.r));
    for (const [at, off, r] of [[4, .1, .20], [6, -.42, .13], [7, .35, .10], [21, -.1, .25], [23, .32, .13], [33, .1, .16], [36, -.25, .29], [38, .35, .17], [47, .05, .22], [49, -.35, .12], [58, .15, .31], [60, -.30, .19], [62, .4, .13], [69, -.12, .24], [71, .28, .15], [80, .0, .18], [86, -.2, .27], [88, .25, .14]] as const) { const q = line[at]!, x = q.x + q.nx * off, z = q.z + q.nz * off; put(11 + Math.floor(rnd() * 3), x, z, r, .80, .54 + .20 * rnd()); this.solids.push({ x, z, r: r * .82 }); }
    // Water sorts the stones: they lie in drifts, many small ones to each large one.
    const wanted = [[90, .040, .080], [620, .022, .040], [3300, .0115, .022], [3000, .0055, .0115]] as const;
    for (const [count, least, most] of wanted) for (let made = 0, tries = 0; made < count && tries < count * 40; tries++) {
      const x = POND.x + (rnd() - .5) * 11, z = POND.z + (rnd() - .5) * 9, s = land.shore(x, z), k = land.mask[(Math.floor((z / WORLD + .5) * 1024) * 1024 + Math.floor((x / WORLD + .5) * 1024)) * 4 + 3]! / 255, drift = smooth(.36, .62, noise.at(x * .55, z * .55, 1) + .10 * (rnd() - .5));
      if (k < .25 || s < -1.8 || land.track(x, z) < .5 || rnd() > (.24 + .76 * drift) * (.35 + .65 * k * smooth(-1.8, -.3, s))) continue; const r = least * (most / least) ** (rnd() ** 1.7); if (!free(x, z, r)) continue;
      put(r < .0115 ? Math.floor(rnd() * 3) : r < .022 ? 3 + Math.floor(rnd() * 5) : 8 + Math.floor(rnd() * 3), x, z, r, r > .022 ? .74 + .24 * rnd() : .58 + .40 * rnd(), .42 + .34 * rnd()); made++;
    }
    const shade = new T.DataTexture(Uint8Array.from(nest, v => 255 * v), M, M, T.RedFormat); shade.minFilter = shade.magFilter = T.LinearFilter; shade.needsUpdate = true; env.uNest.value = shade;
    lists.forEach((list, k) => { const large = k > 10, mesh = stones.lay(list, worn(700 + k * 13, large ? 15 : k > 7 ? 5 : k > 2 ? 2 : 1, large ? .055 : .02), k > 2, large); if (!mesh) return; if (large) mesh.layers.enable(MIRROR); else this.little.push({ mesh, to: k > 7 ? 30 : k > 2 ? 14.5 : 9.5 }); this.group.add(mesh); });
  }

  drop(x: number, z: number, r: number, force: number): void { if (this.drops.length < 40 && this.land.depth(x, z) > .004) this.drops.push(new T.Vector4(x, z, r, force)); }

  /** One moment of water: feet, body and falling drops all make waves. */
  live(renderer: T.WebGLRenderer, dt: number, motion: Motion): void {
    const { land, rnd } = this, p = motion.at, near = Math.hypot(p.x - POND.x, p.z - POND.z) < 9; this.quiet -= dt;
    if (this.quiet < 0) { this.quiet = .5 + 2.6 * rnd(); this.drop(POND.x + (rnd() - .5) * 8, POND.z + (rnd() - .5) * 6, .055, .010 + .012 * rnd()); }
    motion.legs.forEach((l, i) => {
      const y = l.at.y, was = this.high[i]!; this.high[i] = y; if (!near || Math.abs(y - was) > .3) return; const deep = land.depth(l.at.x, l.at.z); if (deep < .004) return;
      const fast = motion.speed, down = was > POND.level && y <= POND.level, up = was <= POND.level && y > POND.level; if (!down && !up) return; this.drop(l.at.x, l.at.z, .06, down ? .010 + .006 * fast : .005);
      for (let k = Math.floor((down ? 1 + 11 * fast : 1.5 + 4 * fast) * (.5 + rnd())); k > 0; k--) { const a = rnd() * 6.283, s = (.15 + .55 * rnd()) * (.5 + .55 * fast); this.spray.throw(l.at.x + Math.cos(a) * .03, POND.level + .004, l.at.z + Math.sin(a) * .03, Math.cos(a) * s + Math.sin(motion.yaw) * fast * .45, .35 + (.5 + .85 * fast) * rnd(), Math.sin(a) * s + Math.cos(motion.yaw) * fast * .35, .0016 + (.0024 + .0010 * fast) * rnd() ** 2); }
    });
    // A wet coat throws its water off in a wheel.
    if (motion.shaking > .1 && motion.soak > .08) for (let k = 0; k < 5; k++) { const a = rnd() * 6.283, z = -.17 + .36 * rnd(), c = Math.cos(motion.yaw), s = Math.sin(motion.yaw), side = Math.cos(a), v = 1.0 + 1.3 * rnd(), x = side * .085; this.spray.throw(p.x + x * c + z * s, p.y + .20 + Math.sin(a) * .07, p.z - x * s + z * c, side * c * v, Math.sin(a) * v * .8 + .4, -side * s * v, .0014 + .0030 * rnd() ** 2); }
    this.spray.update(dt, (x, z) => land.shore(x, z) < 0 ? POND.level : land.height(x, z), (x, z, r) => this.drop(x, z, .04, r * 1.6));
    this.spare = Math.min(3 * STEP, this.spare + dt);
    while (this.spare >= STEP) {
      this.spare -= STEP; const { uNow, uWas, uDrop, uOld } = this.u; uNow.value.forEach((v, i) => uWas.value[i]!.copy(v));
      motion.legs.forEach((l, i) => { const deep = near ? POND.level - l.at.y : 0; uNow.value[i]!.set(l.at.x, l.at.z, .058, .016 * smooth(0, .06, deep) * (land.depth(l.at.x, l.at.z) > 0 ? 1 : 0)); });
      [.10, -.02, -.14].forEach((z, i) => { const x = p.x + Math.sin(motion.yaw) * z, y = p.z + Math.cos(motion.yaw) * z; uNow.value[4 + i]!.set(x, y, .125, .034 * smooth(.09, .20, near ? POND.level - p.y : 0)); });
      uDrop.value.forEach(v => { const d = this.drops.shift(); if (d) v.copy(d); else v.set(0, 0, 1, 0); });
      uOld.value = this.read.texture; this.sim.draw(renderer, this.write); [this.read, this.write] = [this.write, this.read];
    }
  }

  /** Is any of the water in the picture? */
  seen(camera: T.PerspectiveCamera): boolean { this.frustum.setFromProjectionMatrix(M.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); return this.frustum.intersectsBox(this.box); }

  /** The surface, the light under it and the live mirror, before the picture itself is drawn. */
  look(renderer: T.WebGLRenderer, scene: T.Scene, camera: T.PerspectiveCamera, width: number, height: number): void {
    if (this.face < 6) this.capture(renderer, scene, this.face++);
    const off = Math.hypot(camera.position.x - POND.x, camera.position.z - POND.z); for (const s of this.little) s.mesh.visible = off < s.to;
    this.water.visible = this.seen(camera); if (!this.water.visible) return;
    this.u.uOld.value = this.read.texture; this.slope.draw(renderer, this.surface);
    renderer.setRenderTarget(this.web); renderer.setClearColor(0, 0); renderer.clear(); this.rays.draw(renderer, this.web);
    const w = Math.ceil(width / 2), h = Math.ceil(height / 2), e = this.eye; if (this.mirror.width !== w || this.mirror.height !== h) { this.mirror.samples = edgeSamples(renderer); this.mirror.setSize(w, h); }
    // The same camera, upside down below the surface.
    e.position.set(camera.position.x, 2 * POND.level - camera.position.y, camera.position.z); A.set(0, 0, -1).transformDirection(camera.matrixWorld); A.y *= -1; B.set(0, 1, 0).transformDirection(camera.matrixWorld); e.up.set(B.x, -B.y, B.z); e.lookAt(C.copy(e.position).add(A)); e.layers.set(MIRROR);
    e.projectionMatrix.copy(camera.projectionMatrix); e.updateMatrixWorld(); e.matrixWorldInverse.copy(e.matrixWorld).invert(); this.own.uMirrorMat.value.multiplyMatrices(e.projectionMatrix, e.matrixWorldInverse);
    // Cut away what is below the water by laying the near plane into the surface.
    PL.set(D.set(0, 1, 0), -POND.level + .001).applyMatrix4(e.matrixWorldInverse); const m = e.projectionMatrix.elements, q = Q.set((Math.sign(PL.normal.x) + m[8]!) / m[0]!, (Math.sign(PL.normal.y) + m[9]!) / m[5]!, -1, (1 + m[10]!) / m[14]!), k = 2 / (PL.normal.x * q.x + PL.normal.y * q.y + PL.normal.z * q.z + PL.constant * q.w);
    m[2] = PL.normal.x * k; m[6] = PL.normal.y * k; m[10] = PL.normal.z * k + 1; m[14] = PL.constant * k; e.projectionMatrixInverse.copy(e.projectionMatrix).invert();
    const eye = env.uEye.value.clone(); env.uEye.value.copy(e.position); env.uSeen.value = 0; renderer.setRenderTarget(this.mirror); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(scene, e); env.uSeen.value = 1; env.uEye.value.copy(eye); renderer.setRenderTarget(null);
  }

  /** Things too near to belong into the distant picture. */
  hide: T.Object3D[] = []; before: (eye: T.PerspectiveCamera) => void = () => {};
  private capture(renderer: T.WebGLRenderer, scene: T.Scene, face: number): void {
    if (face === 3) return;                       // nothing on the surface ever looks straight down
    if (this.cube.coordinateSystem !== renderer.coordinateSystem) { this.cube.coordinateSystem = renderer.coordinateSystem; this.cube.updateCoordinateSystem(); this.cube.updateMatrixWorld(); }
    const eye = this.cube.children[face] as T.PerspectiveCamera, off = [this.group, ...this.hide].filter(o => o.visible), was = env.uEye.value.clone(); for (const o of off) o.visible = false;
    eye.updateMatrixWorld(); eye.matrixWorldInverse.copy(eye.matrixWorld).invert(); env.uEye.value.copy(this.cube.position); env.uSeen.value = env.uDisc.value = 0; this.before(eye); renderer.setRenderTarget(this.around, face); renderer.setClearColor(0, 1); renderer.clear(); renderer.render(scene, eye); renderer.setRenderTarget(null);
    env.uSeen.value = env.uDisc.value = 1; env.uEye.value.copy(was); for (const o of off) o.visible = true;
  }
  /** Paint the distant picture: all at once, or one side in each of the next frames. */
  repaint(renderer?: T.WebGLRenderer, scene?: T.Scene): void { if (renderer && scene) { for (let i = 0; i < 6; i++) this.capture(renderer, scene, i); this.face = 9; } else this.face = 0; }
}
const M = new T.Matrix4(), A = new T.Vector3(), B = new T.Vector3(), C = new T.Vector3(), D = new T.Vector3(), PL = new T.Plane(), Q = new T.Vector4();
