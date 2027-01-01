// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. https://www.aib.vote
// A coat of narrow cards. Each carries about 25 hairs and is lit as hair, not as a sheet:
// light glances off it, passes through it, and bounces inside it before it leaves again.
import * as T from 'three';
import { caster, env, matter, mix, smooth, type Noise } from './env';

const random = (seed: number) => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
const LOCKS = 8, WISPS = 2;   // the last ones hold only a few loose hairs

/** Eight locks side by side. Red: cover. Green: tone of the hair. Blue: which way its round side faces. */
export function lockTexture(): T.DataTexture {
  const w = 2048, h = 512, cell = w / LOCKS, cover = new Float32Array(w * h), tone = new Float32Array(w * h).fill(.5), round = new Float32Array(w * h).fill(.5), rnd = random(4711);
  for (let k = 0; k < LOCKS; k++) {
    const loose = k >= LOCKS - WISPS, hairs = loose ? 9 + Math.floor(rnd() * 3) : 26 + Math.floor(rnd() * 5), wave = rnd() * 6.28, bend = (rnd() - .5) * .10;
    for (let i = 0; i < hairs; i++) {
      const x0 = .10 + .80 * (i + .2 + .6 * rnd()) / hairs, gather = .50 + (rnd() - .5) * .9, pull = (rnd() - .35) * .34, end = .34 + .66 * rnd() ** .75, thick = loose ? 2.1 + .8 * rnd() : 2.0 + 1.2 * rnd(), shade = .30 + .50 * rnd(), p = rnd() * 6.28, a = .018 + .034 * rnd();
      for (let y = 0; y < h * end; y++) {
        const t = y / h, u = x0 + (gather - x0) * pull * t ** 1.5 + bend * Math.sin(t * 4 + wave) * t + a * Math.sin(t * (7 + 4 * shade) + p) * t, x = (k + Math.min(.97, Math.max(.03, u))) * cell, r = thick * (1 - .62 * smooth(.35, 1, t / end)) * smooth(0, .03, t + .02);
        for (let q = Math.floor(x - r - 1); q <= x + r + 1; q++) {
          if (q < k * cell || q >= (k + 1) * cell) continue;
          const d = (q + .5 - x) / Math.max(.4, r), c = Math.min(1, Math.max(0, (1 - Math.abs(d)) * r + .5)), j = y * w + q;
          if (c > cover[j]! * .98) { cover[j] = Math.max(cover[j]!, c); tone[j] = shade; round[j] = .5 + .5 * Math.max(-1, Math.min(1, d)); }
        }
      }
    }
  }
  const data = new Uint8Array(w * h * 4);
  for (let j = 0; j < w * h; j++) { data[j * 4] = cover[j]! * 255; data[j * 4 + 1] = tone[j]! * 255; data[j * 4 + 2] = round[j]! * 255; data[j * 4 + 3] = 255; }
  const t = new T.DataTexture(data, w, h, T.RGBAFormat); t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t;
}

/** The way a hair grows, in the resting body: metres, up is y, the dog looks along +z. */
export interface Growth { p: T.Vector3; n: T.Vector3; flow: T.Vector3; length: number; width: number; lift: number; colour: T.Color; fall: number }
export type Groom = (g: Growth, rnd: () => number) => boolean;
/** How much denser than elsewhere the coat grows at a place. */
export type Dense = (p: T.Vector3) => number;
export interface Extra { p: T.Vector3; n: T.Vector3; bones: readonly [number, number]; blend: number }

const ROWS = 7;
/** Indices of one card. */
export const CARD = (ROWS - 1) * 6;
export function growCoat(surface: T.BufferGeometry, noise: Noise, count: number, groom: Groom, extras: readonly Extra[], dense: Dense = () => 1): T.BufferGeometry {
  const rnd = random(20261230), pos = surface.getAttribute('position'), nor = surface.getAttribute('normal'), index = surface.getIndex()!, si = surface.getAttribute('skinIndex'), sw = surface.getAttribute('skinWeight');
  const faces = index.count / 3, sum = new Float64Array(faces), a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), q = new T.Vector3(); let total = 0, even = 0;
  for (let i = 0; i < faces; i++) { a.fromBufferAttribute(pos, index.getX(i * 3)); b.fromBufferAttribute(pos, index.getX(i * 3 + 1)); c.fromBufferAttribute(pos, index.getX(i * 3 + 2)); const area = b.sub(a).cross(c.sub(a)).length() * (a.y > .25 && a.z > .10 ? (a.z > .150 ? 3.6 : 2.1) : a.y < .05 ? 2.4 : 1); even += area; total += area * dense(a); sum[i] = total; }
  // The dense places get cards of their own, so that the rest of the coat stays as full as it was.
  count = Math.round(count * total / even);
  const all = count + extras.length, V = all * ROWS * 2, root = new Float32Array(V * 3), off = new Float32Array(V * 4), skin = new Float32Array(V * 3), side = new Float32Array(V * 3), tone = new Uint8Array(V * 4), uv = new Float32Array(V * 2), sI = new Uint8Array(V * 4), sW = new Float32Array(V * 4), ix = new Uint32Array(all * (ROWS - 1) * 6);
  const g: Growth = { p: new T.Vector3(), n: new T.Vector3(), flow: new T.Vector3(), length: .03, width: .009, lift: .5, colour: new T.Color(), fall: .5 }, blend = new Map<number, number>(), points = Array.from({ length: ROWS }, () => new T.Vector3()), d = new T.Vector3(), s = new T.Vector3(), curl = new T.Vector3();
  const order = Array.from({ length: all }, (_, i) => i); for (let i = all - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j]!, order[i]!]; }
  let made = 0;
  for (const card of order) {
    blend.clear();
    if (card < count) {
      let grown = false;
      for (let tries = 0; tries < 12 && !grown; tries++) {
        const want = rnd() * total; let lo = 0, hi = faces - 1; while (lo < hi) { const m = (lo + hi) >>> 1; if (sum[m]! < want) lo = m + 1; else hi = m; }
        const u = Math.sqrt(rnd()), v = rnd(), w = [1 - u, u * (1 - v), u * v]; g.p.set(0, 0, 0); g.n.set(0, 0, 0); blend.clear();
        for (let k = 0; k < 3; k++) { const i = index.getX(lo * 3 + k); g.p.addScaledVector(q.fromBufferAttribute(pos, i), w[k]!); g.n.addScaledVector(q.fromBufferAttribute(nor, i), w[k]!); for (let m = 0; m < 4; m++) { const x = sw.getComponent(i, m) * w[k]!; if (x > 0) { const bone = si.getComponent(i, m); blend.set(bone, (blend.get(bone) ?? 0) + x); } } }
        g.n.normalize(); grown = groom(g, rnd);
      }
      if (!grown) continue;
    } else { const e = extras[card - count]!; g.p.copy(e.p); g.n.copy(e.n); blend.set(e.bones[0], 1 - e.blend); blend.set(e.bones[1], (blend.get(e.bones[1]) ?? 0) + e.blend); if (!groom(g, rnd)) continue; }
    const four = [...blend].sort((x, y) => y[1] - x[1]).slice(0, 4), sumW = four.reduce((x, y) => x + y[1], 0);
    // Neighbours share a wave, which gathers them into locks.
    const at = (m: number, o: number, ch: number) => noise.at((g.p.x + g.p.y * .7) * m + o, (g.p.z - g.p.y * .4) * m + o * 1.7, ch) - .5;
    curl.set(at(3.4, .1, 0), at(3.4, .4, 0) * .7, at(3.4, .8, 0)).multiplyScalar(1.5).add(q.set(at(9, .3, 1), at(9, .6, 1), at(9, .9, 1)).multiplyScalar(1.15)); curl.addScaledVector(g.n, -curl.dot(g.n));
    g.flow.addScaledVector(g.n, -g.flow.dot(g.n)).normalize(); g.flow.add(curl.multiplyScalar(.85)).add(q.set(rnd() - .5, rnd() - .5, rnd() - .5).multiplyScalar(.34)); g.flow.addScaledVector(g.n, -g.flow.dot(g.n)).normalize();
    // Tufts: whole patches stand a little higher or lower. A few loose hairs stray over them.
    const stray = rnd() < .09, tuft = .80 + .55 * smooth(-.16, .20, at(6.5, .2, 2));
    const length = g.length * tuft * (stray ? 1.16 : .62 + .52 * rnd()), lift = Math.min(.95, g.lift * (.75 + .5 * rnd()) + (stray ? .10 : 0)), phase = at(4.2, .55, 1) * 22 + rnd() * 1.1, wave = Math.min(.0068, length * .15) * (.55 + .8 * rnd()) * (stray ? .4 : 1), tuck = (stray ? .22 : .62) * (.7 + .6 * rnd());
    d.copy(g.flow).multiplyScalar(1 - lift).addScaledVector(g.n, lift).normalize(); s.crossVectors(g.n, d).normalize(); if (s.lengthSq() < .5) s.set(1, 0, 0);
    // Cards twist a little about their own length, so that the coat has no single glossy face.
    s.applyAxisAngle(d, (rnd() - .5) * 1.5);
    points[0]!.copy(g.p).addScaledVector(g.n, -.0018);
    for (let j = 1; j < ROWS; j++) { const t = j / (ROWS - 1); d.addScaledVector(g.flow, .18 * t).addScaledVector(q.set(0, -1, 0), g.fall * .25 * t).addScaledVector(g.n, -tuck * t * (.35 + .45 * t)); const high = q.subVectors(points[j - 1]!, g.p).dot(g.n), into = d.dot(g.n); const floor = .10 - high * 18; if (into < floor) d.addScaledVector(g.n, (floor - into) * .8); d.normalize(); points[j]!.copy(points[j - 1]!).addScaledVector(d, length / (ROWS - 1)); }
    const base = made * ROWS * 2, lock = stray ? LOCKS - WISPS + Math.floor(rnd() * WISPS) : Math.floor(rnd() * (LOCKS - WISPS)), flip = rnd() > .5, bright = (.94 + .10 * rnd()) * mix(.80, 1.05, smooth(.84, 1.22, tuft)), nx = g.n.clone().addScaledVector(curl, 1.15 * smooth(.010, .045, g.length)).normalize(), wide = g.width * (.75 + .5 * rnd());
    for (let j = 0; j < ROWS; j++) for (let e = 0; e < 2; e++) {
      const v = base + j * 2 + e, t = j / (ROWS - 1), sign = e ? 1 : -1, shape = mix(.78, 1, smooth(0, .3, t)) * mix(1, 1.12, smooth(.45, 1, t)), sway = (Math.sin(t * 6.4 + phase) - Math.sin(phase)) * wave * smooth(0, .5, t), rise = (Math.cos(t * 6.4 + phase) - Math.cos(phase)) * wave * .7 * smooth(0, .5, t);
      root.set([g.p.x, g.p.y, g.p.z], v * 3); const o = points[j]!; off.set([o.x - g.p.x + s.x * sway + g.n.x * rise, o.y - g.p.y + s.y * sway + g.n.y * rise, o.z - g.p.z + s.z * sway + g.n.z * rise, length], v * 4); side.set([s.x * sign * wide * shape * .5, s.y * sign * wide * shape * .5, s.z * sign * wide * shape * .5], v * 3);
      skin.set([nx.x, nx.y, nx.z], v * 3); tone.set([Math.min(255, Math.sqrt(g.colour.r) * 255), Math.min(255, Math.sqrt(g.colour.g) * 255), Math.min(255, Math.sqrt(g.colour.b) * 255), bright * 220], v * 4); uv.set([(lock + (e !== Number(flip) ? .985 : .015)) / LOCKS, t * .995 + .002], v * 2);
      four.forEach(([bone, x], m) => { sI[v * 4 + m] = bone; sW[v * 4 + m] = x / sumW; });
    }
    for (let j = 0; j < ROWS - 1; j++) { const v = base + j * 2; ix.set([v, v + 1, v + 2, v + 1, v + 3, v + 2], (made * (ROWS - 1) + j) * 6); }
    made++;
  }
  const out = new T.BufferGeometry(), n = made * ROWS * 2; out.setAttribute('position', new T.BufferAttribute(root.subarray(0, n * 3), 3)); out.setAttribute('aOff', new T.BufferAttribute(off.subarray(0, n * 4), 4)); out.setAttribute('normal', new T.BufferAttribute(skin.subarray(0, n * 3), 3)); out.setAttribute('aSide', new T.BufferAttribute(side.subarray(0, n * 3), 3)); out.setAttribute('aTone', new T.BufferAttribute(tone.subarray(0, n * 4), 4, true)); out.setAttribute('uv', new T.BufferAttribute(uv.subarray(0, n * 2), 2)); out.setAttribute('skinIndex', new T.BufferAttribute(sI.subarray(0, n * 4), 4)); out.setAttribute('skinWeight', new T.BufferAttribute(sW.subarray(0, n * 4), 4)); out.setIndex(new T.BufferAttribute(ix.subarray(0, made * (ROWS - 1) * 6), 1)); out.computeBoundingSphere(); return out;
}

export const SKIN = /* glsl */`
#include <skinning_pars_vertex>
mat4 skinned(){return modelMatrix*bindMatrixInverse*(skinWeight.x*getBoneMatrix(skinIndex.x)+skinWeight.y*getBoneMatrix(skinIndex.y)+skinWeight.z*getBoneMatrix(skinIndex.z)+skinWeight.w*getBoneMatrix(skinIndex.w))*bindMatrix;}`;

const COAT_V = SKIN + /* glsl */`
in vec4 aOff;in vec3 aSide;in vec4 aTone;uniform vec3 uDrag;uniform float uThin;uniform vec2 uWet;
out vec3 vP,vT,vS,vN,vC;out vec2 vUv;out vec4 vK;
void main(){
  mat4 m=skinned();mat3 r=mat3(m);vec3 root=(m*vec4(position,1.)).xyz,o=r*aOff.xyz,n=normalize(r*normal);float t=uv.y,len=aOff.w;
  // Long hair lags behind the body and leans with the same gust as the grass.
  vec3 w=windAt(root.xz);float q=sin(uTime*(6.+w.z*5.)+dot(root,vec3(70.,40.,60.)))*.5+.5;
  vec3 push=vec3(w.x,-.06,w.y)*(.30+.30*q)+uDrag;push-=n*min(0.,dot(push,n)+.0)*.86;
  float soft=t*t*smoothstep(.006,.05,len)*.95;vec3 o2=o+push*len*soft;o=length(o)>1e-5?normalize(o2)*length(o):o2;
  o+=n*max(0.,.0010-dot(o,n))*step(.02,t);
  // Wet hair clings to the body in narrow, dripping points.
  float wet=uWet.x*smoothstep(uWet.y+.030,uWet.y-.020,position.y);o-=n*dot(o,n)*.72*wet;o.y-=len*t*t*.35*wet;
  vec3 p=root+o;p.y=max(p.y,landY(p.xz)+.002);
  vec3 side=r*aSide;
  // From afar fewer and wider cards make the same coat.
  p+=side*(1.+uThin)*mix(1.,mix(1.,.55,t),wet);
  vP=p;vT=normalize(r*vec3(aOff.xyz)*step(.01,t)+push*len*soft*1.6+n*(1.-t)*.004+vec3(0.,1e-5,0.));vS=normalize(side);vN=n;vC=aTone.rgb*aTone.rgb*(aTone.a*1.16);vUv=uv;vK=vec4(t,len,fract(dot(position,vec3(531.,917.,713.))),wet);
  gl_Position=clip(p);
}`;
const COAT_CUT = /* glsl */`in vec2 vUv;uniform sampler2D uLock;float lod;vec4 lock(){vec4 c=texture(uLock,vUv);vec2 a=dFdx(vUv)*vec2(2048.,512.),b=dFdy(vUv)*vec2(2048.,512.);lod=max(0.,.5*log2(max(dot(a,a),dot(b,b))));return c;}`;

/** After Marschner et al. 2003 with the fits of Karis 2016: three paths through one hair, then many through the coat. */
const HAIR = /* glsl */`
float gauss(float b,float x){return exp(-.5*x*x/(b*b))/(2.50662827*b);}
float fres(float c){float q=1.-clamp(c,0.,1.),q2=q*q;return .0465+.9535*q2*q2*q;}
vec3 hair(vec3 t,vec3 v,vec3 l,vec3 alb,float rough,float back){
  float vl=dot(v,l),sl=clamp(dot(t,l),-1.,1.),sv=clamp(dot(t,v),-1.,1.),cd=cos(.5*abs(asin(sv)-asin(sl)));
  vec3 lp=l-sl*t,vp=v-sv*t;float cp=dot(lp,vp)*inversesqrt(dot(lp,lp)*dot(vp,vp)+1e-4),ch=sqrt(clamp(.5+.5*cp,0.,1.));
  float np=1.19/cd+.36*cd,b=rough*rough;const float s=.035;vec3 c=vec3(0.);
  float sa=sin(-2.*s),ca=cos(-2.*s),shift=2.*sa*(ca*ch*sqrt(1.-sv*sv)+sa*sv);
  c+=gauss(b*1.4142*max(ch,.15),sl+sv-shift)*.25*ch*fres(sqrt(clamp(.5+.5*vl,0.,1.)))*1.6*mix(1.,back,clamp(-vl,0.,1.));
  float a=1./np,h=ch*(1.+a*(.6-.8*cp)),f=fres(cd*sqrt(clamp(1.-h*h,0.,1.)));
  c+=gauss(b*.5+.10,sl+sv-s)*exp(-3.65*cp-3.98)*sq(1.-f)*pow(alb,vec3(.5*sqrt(max(0.,1.-sq(h*a)))/cd))*back;
  f=fres(cd*.5);c+=gauss(b*2.,sl+sv-4.*s)*exp(17.*cp-16.78)*sq(1.-f)*f*pow(alb,vec3(.8/cd));
  return c;
}`;

export interface CoatMaterials { look: T.ShaderMaterial; depth: T.ShaderMaterial; uniforms: { uDrag: { value: T.Vector3 }; uWet: { value: T.Vector2 }; uThin: { value: number }; uLock: { value: T.Texture } } }
export function coatMaterials(): CoatMaterials {
  const uniforms = { uDrag: { value: new T.Vector3() }, uWet: { value: new T.Vector2(0, 0) }, uThin: { value: 0 }, uLock: { value: lockTexture() as T.Texture } };
  const look = matter({
    name: 'coat', side: T.DoubleSide, coverage: true, uniforms, vertex: COAT_V,
    fragment: COAT_CUT + HAIR + /* glsl */`in vec3 vP,vT,vS,vN,vC;in vec4 vK;
      void main(){vec4 k=lock();float t=vK.x,spin=fract(ign(gl_FragCoord.xy)+vK.z);
        // Close by each hair has its own edge. Further off a lock is a thin veil, never a leaf with a point.
        float a=mix(clamp((k.r-.42)/max(fwidth(k.r),.02)+.5,0.,1.),k.r*mix(1.75,1.35,t),smoothstep(.4,1.9,lod));a=clamp(a+(spin-.5)*.17*step(.02,a),0.,1.);if(a<.09)discard;vec3 v=normalize(cameraPosition-vP),tan_=normalize(vT+vS*(k.g-.5)*.34),n=normalize(vN);
        // Hair from a hidden side, inside an ear or under the tail, takes the light of the side that is seen.
        n=normalize(n+v*max(0.,.12-dot(n,v))*2.6);
        vec3 alb=vC*mix(.90,1.07,k.g)*mix(vec3(.97,.94,.90),vec3(1.03),smoothstep(0.,.5,t));alb=min(alb,vec3(.94));float wet=vK.w,h0=under(vP);alb=mix(alb,vec3(dot(alb,vec3(.34)))*vec3(.60,.555,.50),wet*.85);
        // How much coat lies between this hair and the sun; blue is lost first, so thin fur glows warm.
        vec3 pass=sunThrough(vP+uSunDir*.0045,spin,5.2/2048.,.0025,vec3(43.,50.,61.))*farShadow(vP+n*.02);float direct=pass.g;if(h0>0.)pass*=webAt(entry(vP,h0),h0);pass=mix(pass,vec3(dot(pass,vec3(.34))),.45*(1.-pass.g));
        vec3 fake=normalize(v-tan_*dot(v,tan_)),nn=normalize(mix(fake,n,.80)+vS*(k.b-.5)*.26);
        vec3 c=hair(tan_,v,uSunDir,alb,mix(.42,.30,wet),direct)*uSunCol*pass*.72;
        float wrap=(dot(nn,uSunDir)+.75)/sq(1.75);c+=sqrt(alb)*alb*uSunCol*pass*max(0.,wrap)/PI*1.06;
        // Light from the sky and the grass, less of it deep in the coat and under the belly.
        float open=mix(.76,1.,smoothstep(0.,.65,t)),h=clamp((vP.y-landY(vP.xz))/.24,0.,1.);
        float under_=mix(.50,1.,smoothstep(-.9,.35,n.y+h*.4));vec3 e=(irradiance(normalize(n+tan_*.25))*.75+irradiance(nn)*.25)*vec3(1.09,1.,.87);c+=alb*mix(vec3(1.),sqrt(alb),.4)/PI*e*open*under_*1.18;
        c+=sky(reflect(-v,normalize(nn+v*.2)),5.)*mix(.022,.05,wet)*open*under_;if(h0>0.)c=sunk(c,vP,h0);
        outColor=vec4(air(c,vP),a);}`,
  });
  return { look, uniforms, depth: caster('coat', COAT_V, COAT_CUT + 'void cut(){vec4 k=lock();if(k.r*(1.+.24*lod)<.52)discard;}', uniforms) };
}
export { env };
