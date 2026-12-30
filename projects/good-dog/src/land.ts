// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. https://www.aib.vote
// The shape of the meadow: hills, the dirt track, and the maps that every plant reads.
import * as T from 'three';
import { caster, env, matter, MIRROR, mix, smooth, WORLD, type Noise, type Shadows } from './env';

type P2 = readonly [number, number];
const TRACK: P2[][] = [
  [[9, 30], [5.5, 17], [2.2, 8], [.4, 2], [-.6, -2.4], [-3.4, -8], [-8, -14], [-12.2, -19], [-14, -23]],
  [[-.6, -2.4], [3.2, -6.4], [8.6, -9.2], [16, -10.6], [27, -9.5], [40, -13], [60, -12]],
];
const lines = TRACK.map(points => new T.CatmullRomCurve3(points.map(([x, z]) => new T.Vector3(x, 0, z)), false, 'centripetal').getSpacedPoints(90));
export const BARN = { x: -15.5, z: -26.5, turn: .42 };
/** A bare, trodden patch where the two tracks meet. */
const YARD = { x: -.4, z: -1.2, r: 1.9 };

/** 1 on the track, 0 on grass. */
export function trackAt(noise: Noise, x: number, z: number): number {
  let near = 1e9;
  for (const line of lines) for (let i = 1; i < line.length; i++) {
    const a = line[i - 1]!, b = line[i]!, dx = b.x - a.x, dz = b.z - a.z, t = Math.min(1, Math.max(0, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)));
    near = Math.min(near, Math.hypot(x - a.x - dx * t, z - a.z - dz * t));
  }
  const rough = (noise.at(x * .11, z * .11, 0) - .5) * .9 + (noise.at(x * .42, z * .42, 1) - .5) * .42;
  const yard = Math.hypot(x - YARD.x, z - YARD.z) - YARD.r;
  const barn = Math.max(Math.abs((x - BARN.x) * Math.cos(BARN.turn) - (z - BARN.z) * Math.sin(BARN.turn)) - 3.4, Math.abs((x - BARN.x) * Math.sin(BARN.turn) + (z - BARN.z) * Math.cos(BARN.turn)) - 2.5);
  return smooth(.42, -.30, Math.min(near - .82, yard, barn) + rough);
}

/** The pond beside the track. Its water level follows from the land around it. */
export const POND = { x: -8.9, z: -4.7, half: 6.4, level: 0 };
const LONG = 4.5, WIDE = 3.25, TURN = -.16;
const round = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const polar = (x: number, z: number) => { const c = Math.cos(TURN), s = Math.sin(TURN), dx = x - POND.x, dz = z - POND.z, u = dx * c - dz * s, v = dx * s + dz * c; return { a: Math.atan2(v / WIDE, u / LONG), r: Math.hypot(u / LONG, v / WIDE), l: Math.hypot(u, v) }; };
/** About how many metres it is to the shore: above 0 on land, below 0 in the water. */
export function shoreAt(noise: Noise, x: number, z: number): number {
  const { a, r, l } = polar(x, z), bays = 1 + .085 * Math.sin(2 * a + .8) + .07 * Math.sin(3 * a + 2.1) + .035 * Math.sin(5 * a + .4);
  return (r - bays) * (r > .05 ? l / r : WIDE) + (noise.at(x * .35, z * .35, 1) - .5) * .42 * Math.min(1, r);
}
/** 1 where the shore is a flat beach of pebbles, 0 where grass and reeds reach the water. */
export function beachAt(x: number, z: number): number { const { a } = polar(x, z), wide = (at: number, w: number) => smooth(w + .30, w - .25, Math.abs(round(a - at))); return Math.max(wide(1.0, .72), .8 * wide(-1.35, .26)); }
/** Points along the shore with the direction that leads away from the water. */
export function shoreLine(noise: Noise, count: number): { x: number; z: number; nx: number; nz: number; beach: number }[] {
  return Array.from({ length: count }, (_, i) => {
    const a = i / count * Math.PI * 2, c = Math.cos(TURN), s = Math.sin(TURN), u = Math.cos(a) * LONG, v = Math.sin(a) * WIDE, dx = u * c + v * s, dz = -u * s + v * c; let lo = .4, hi = 1.7;
    for (let k = 0; k < 24; k++) { const m = (lo + hi) / 2; if (shoreAt(noise, POND.x + dx * m, POND.z + dz * m) < 0) lo = m; else hi = m; }
    const x = POND.x + dx * lo, z = POND.z + dz * lo, e = .15, gx = shoreAt(noise, x + e, z) - shoreAt(noise, x - e, z), gz = shoreAt(noise, x, z + e) - shoreAt(noise, x, z - e), l = Math.hypot(gx, gz); return { x, z, nx: gx / l, nz: gz / l, beach: beachAt(x, z) };
  });
}

export class Land {
  readonly size = 1024;
  private readonly heights: Float32Array;
  private readonly tracks: Float32Array;
  readonly mask: Uint8Array<ArrayBuffer>;
  constructor(readonly noise: Noise) {
    const n = this.size, step = WORLD / n;
    this.heights = new Float32Array(n * n); this.tracks = new Float32Array(n * n); this.mask = new Uint8Array(n * n * 4);
    // The track is costly to measure, so measure it on a quarter of the grid.
    const c = n / 4, coarse = new Float32Array((c + 1) * (c + 1));
    for (let j = 0; j <= c; j++) for (let i = 0; i <= c; i++) coarse[j * (c + 1) + i] = trackAt(noise, i * 4 * step - WORLD / 2, j * 4 * step - WORLD / 2);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = (i + .5) * step - WORLD / 2, z = (j + .5) * step - WORLD / 2, k = j * n + i;
      const u = (i + .5) / 4, v = (j + .5) / 4, iu = Math.floor(u), iv = Math.floor(v), fu = u - iu, fv = v - iv;
      const g = (a: number, b: number) => coarse[Math.min(c, b) * (c + 1) + Math.min(c, a)]!;
      let track = mix(mix(g(iu, iv), g(iu + 1, iv), fu), mix(g(iu, iv + 1), g(iu + 1, iv + 1), fu), fv);
      const fine = noise.at(x * .9, z * .9, 1) - .5;
      track = Math.min(1, Math.max(0, track + fine * .55 * (1 - Math.abs(track * 2 - 1))));
      const edge = smooth(WORLD / 2 - 1, WORLD / 2 - 12, Math.max(Math.abs(x), Math.abs(z)));
      this.heights[k] = ((noise.at(x * .0085 + .2, z * .0085, 0) - .5) * 2.3 + (noise.at(x * .021, z * .021 + .4, 1) - .5) * .30) * edge
        + (noise.at(x * .11, z * .11, 0) - .5) * .05 - track * .03 + track * (noise.at(x * .5, z * .5, 0) - .5) * .022;
      this.tracks[k] = track;
      const tall = smooth(.40, .74, noise.at(x * .024 + .61, z * .024 + .13, 0)) * smooth(3.0, 9, Math.hypot(x, z - 1)), tuft = noise.at(x * .31, z * .31, 1);
      const lawn = .30 + tuft * .34 + tall * .62;
      this.mask[k * 4] = track * 255;
      this.mask[k * 4 + 1] = Math.min(1, lawn) * 255;
      this.mask[k * 4 + 2] = smooth(.46, .70, noise.at(x * .052 + .3, z * .052 + .77, 0)) * (1 - track) * 255;
      this.mask[k * 4 + 3] = 0;
    }
    // Dig the pond. The water stands a little below the lowest land around it, so it cannot run out.
    const shore = new Float32Array(n * n).fill(9), at = (v: number) => Math.round((v / WORLD + .5) * n - .5), reach = POND.half + .5, inside = (f: (k: number, x: number, z: number) => void) => { for (let j = at(POND.z - reach); j <= at(POND.z + reach); j++) for (let i = at(POND.x - reach); i <= at(POND.x + reach); i++) f(j * n + i, (i + .5) * step - WORLD / 2, (j + .5) * step - WORLD / 2); };
    const rim: number[] = []; inside((k, x, z) => { shore[k] = shoreAt(noise, x, z); if (shore[k]! > 0 && shore[k]! < 2.4) rim.push(this.heights[k]!); }); rim.sort((a, b) => a - b); POND.level = rim[Math.floor(rim.length * .30)]! - .04;
    inside((k, x, z) => {
      this.heights[k] = Math.max(this.heights[k]!, POND.level + .07 + .03 * noise.at(x * .3, z * .3, 0));
      const s = shore[k]!, q = -s, beach = beachAt(x, z), lumps = (noise.at(x * .27, z * .27, 0) - .5) * .09;
      const deep = POND.level - .74 * smooth(0, mix(1.7, 3.2, beach), q) - .045 * (1 - beach) * smooth(0, .22, q) + lumps * smooth(.3, 1.4, q), bank = POND.level + .055 * (1 - beach) * smooth(0, .16, s) + mix(.11, .075, beach) * s;
      if (s < 3.4) this.heights[k] = s < 0 ? deep : mix(bank, this.heights[k]!, smooth(.1, 3.4, s));
      const rough = (noise.at(x * .8, z * .8, 1) - .5) * .7, edge = 1.35 * beach - .06, bare = smooth(edge + .42, edge - .22, s + rough * beach);
      this.tracks[k] = Math.max(this.tracks[k]!, bare); this.mask[k * 4] = this.tracks[k]! * 255; this.mask[k * 4 + 2]! *= 1 - bare;
      this.mask[k * 4 + 1]! *= 1 - .45 * beach * smooth(4, 1.5, s);
      this.mask[k * 4 + 1] = Math.min(255, this.mask[k * 4 + 1]! + 90 * (1 - beach) * smooth(1.6, .2, Math.abs(s)));
      this.mask[k * 4 + 3] = beach * smooth(3.4, 2.2, s) * 255;
    });
    const half = new Uint16Array(n * n * 4), to = T.DataUtils.toHalfFloat;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const k = j * n + i, h = (a: number, b: number) => this.heights[Math.min(n - 1, Math.max(0, b)) * n + Math.min(n - 1, Math.max(0, a))]!;
      half[k * 4] = to(this.heights[k]!); half[k * 4 + 1] = to((h(i - 1, j) - h(i + 1, j)) / (2 * step)); half[k * 4 + 2] = to((h(i, j - 1) - h(i, j + 1)) / (2 * step)); half[k * 4 + 3] = to(shore[k]!);
    }
    const land = new T.DataTexture(half, n, n, T.RGBAFormat, T.HalfFloatType), mask = new T.DataTexture(this.mask, n, n, T.RGBAFormat);
    for (const t of [land, mask]) { t.magFilter = t.minFilter = T.LinearFilter; t.needsUpdate = true; }
    env.uLand.value = land; env.uMask.value = mask;
  }
  private sample(data: Float32Array, x: number, z: number): number {
    const n = this.size, u = Math.min(n - 1.001, Math.max(0, (x / WORLD + .5) * n - .5)), v = Math.min(n - 1.001, Math.max(0, (z / WORLD + .5) * n - .5)), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j;
    return mix(mix(data[j * n + i]!, data[j * n + i + 1]!, a), mix(data[(j + 1) * n + i]!, data[(j + 1) * n + i + 1]!, a), b);
  }
  height(x: number, z: number): number { return this.sample(this.heights, x, z); }
  track(x: number, z: number): number { return this.sample(this.tracks, x, z); }
  /** Metres to the shore of the pond; below 0 in the water. */
  shore(x: number, z: number): number { return Math.max(Math.abs(x - POND.x), Math.abs(z - POND.z)) > POND.half ? 9 : shoreAt(this.noise, x, z); }
  /** Metres of water above the ground. */
  depth(x: number, z: number): number { return Math.max(Math.abs(x - POND.x), Math.abs(z - POND.z)) > POND.half ? 0 : Math.max(0, POND.level - this.height(x, z)); }
  /** How many flowers want to grow here, 0 to 1. */
  bloom(x: number, z: number): number { const n = this.size, i = Math.floor((x / WORLD + .5) * n), j = Math.floor((z / WORLD + .5) * n); return i < 0 || j < 0 || i >= n || j >= n ? 0 : this.mask[(j * n + i) * 4 + 2]! / 255; }
  tall(x: number, z: number): number { const n = this.size, i = Math.floor((x / WORLD + .5) * n), j = Math.floor((z / WORLD + .5) * n); return i < 0 || j < 0 || i >= n || j >= n ? 0 : this.mask[(j * n + i) * 4 + 1]! / 255; }
}

/** Colour of living grass, shared by blades, ground and hills, so that no border shows. */
export const GRASS_HUE = /* glsl */`
vec3 grassHue(vec2 p,float r){
  vec4 n=textureLod(uNoise,p*.017,0.),m=textureLod(uNoise,p*.11+.3,0.);
  vec3 c=mix(vec3(.062,.082,.018),vec3(.122,.140,.032),smoothstep(.2,.85,n.g*.6+m.r*.4));
  c=mix(c,vec3(.30,.245,.085),smoothstep(.54,1.04,n.b*.55+r*.50)*.72);
  return c;
}`;

/** Width in metres of the photographed river bed, and how high its stones stand. */
export const BED = 1.05, RISE = .0185;
/** Colours of river stones, from one number: the shades found in the photograph. */
export const PEBBLE = /* glsl */`
vec3 pebble(float i){float a=fract(i*7.13),b=fract(i*13.7);vec3 c=a<.32?vec3(.185,.168,.146):a<.56?vec3(.225,.180,.128):a<.72?vec3(.128,.126,.124):a<.83?vec3(.190,.130,.104):a<.94?vec3(.300,.268,.222):vec3(.078,.073,.069);return c*(.78+.50*b);}`;

export function buildGround(land: Land, shadows: Shadows, soil: T.Texture, relief: T.Texture, pebbles: { relief: T.Texture; colour: T.Texture }): { group: T.Group; bank: T.Mesh } {
  // Lines of the grid lie close together at the start and in the pond, and wide apart far away.
  const lines = (middle: number) => { const out: number[] = []; for (let x = -WORLD / 2; x < WORLD / 2 - .05;) { out.push(x); x += mix(.13 + .0145 * Math.abs(x), .10, smooth(POND.half + 2, POND.half - .4, Math.abs(x - middle))); } out.push(WORLD / 2); return out; };
  const xs = lines(POND.x), zs = lines(POND.z), nx = xs.length, nz = zs.length, group = new T.Group(), points = new Float32Array(nx * nz * 3), index = new Uint32Array((nx - 1) * (nz - 1) * 6);
  for (let j = 0, k = 0; j < nz; j++) for (let i = 0; i < nx; i++, k += 3) { const x = xs[i]!, z = zs[j]!; points[k] = x; points[k + 1] = land.height(x, z); points[k + 2] = z; }
  for (let j = 0, k = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++, k += 6) { const a = j * nx + i, b = a + nx; index.set([a, b, a + 1, a + 1, b, b + 1], k); }
  const geometry = new T.BufferGeometry(); geometry.setAttribute('position', new T.BufferAttribute(points, 3)); geometry.setIndex(new T.BufferAttribute(index, 1)); geometry.computeBoundingSphere();
  const vertex = 'out vec3 vP;void main(){vP=position;gl_Position=clip(position);}';
  const material = matter({
    name: 'ground', vertex, uniforms: { uSoil: { value: soil }, uRelief: { value: relief }, uPebbles: { value: pebbles.relief }, uPebbleTone: { value: pebbles.colour } },
    fragment: GRASS_HUE + /* glsl */`
      in vec3 vP;const float BED=${BED.toFixed(3)},RISE=${RISE.toFixed(4)};uniform sampler2D uSoil,uRelief,uPebbles,uPebbleTone,uNest;
      void main(){
        vec2 p=vP.xz;vec4 m=texture(uMask,landUv(p));vec3 n=landN(p);float l=length(cameraPosition-vP);
        vec4 w=texture(uNoise,p*.37);vec2 q=p+.02*w.xy;
        vec3 a=texture(uSoil,q*.62).rgb,b=texture(uSoil,mat2(.8,.6,-.6,.8)*q*1.31).rgb;a=mix(a,b,.42+.3*(w.g-.5));a*=a;
        vec3 r=texture(uRelief,q*.62).xyz*2.-1.,s=texture(uRelief,mat2(.8,.6,-.6,.8)*q*1.31).xyz*2.-1.;
        float grain=texture(uNoise,p*3.1).a*.5+texture(uNoise,p*7.3).r*.5;
        vec3 dirt=mix(dot(a,vec3(.33))*vec3(1.25,.92,.66),a,.45)*vec3(1.38,1.10,.92)*(.72+.5*grain)*mix(.85,1.12,w.r);
        // Under the blades the ground is dark thatch; far away it takes the colour of the blades themselves.
        float crumb=smoothstep(.015,.15,a.g),moss=texture(uNoise,p*2.3).r;vec3 thatch=mix(vec3(.036,.032,.014),mix(vec3(.115,.088,.042),grassHue(p,.35)*1.25,smoothstep(.3,.6,moss)),crumb*.85+.1),lawn=mix(thatch,grassHue(p,.45)*.92,smoothstep(16.,52.,l));
        float bare=smoothstep(.30,.72,m.r+(w.g-.5)*.35);
        vec3 alb=mix(lawn,dirt,bare);
        vec2 t=(r.xy+s.xy)*.62*max(bare,.7)*smoothstep(26.,4.,l);n=normalize(vec3(n.x+t.x,n.y,n.z-t.y));
        float cavity=mix(mix(.80,1.,smoothstep(14.,50.,l)),mix(.62,1.,smoothstep(.02,.20,a.g)),bare);
        // Around the pond: pebbles on the beach, mud under the banks, silt where it is deep.
        float h=under(vP),shoreD=texture(uLand,landUv(p)).a,near=(1.-smoothstep(1.7,2.6,shoreD))*bare,rough=.93;
        vec2 gx=dFdx(p)/BED,gy=dFdy(p)/BED;float own=1.;
        if(near>.002){
          // A photographed bed of river stones. Its height moves with the view, and every stone shades its neighbours.
          vec3 v=normalize(cameraPosition-vP),k,sd=h>0.?uSunIn:uSunDir;vec2 o=p,par=v.xz/max(v.y,.28)*RISE;float soft=max(1.7,.5*log2(max(dot(gx,gx),dot(gy,gy))*1048576.));for(int i=0;i<4;i++)o=mix(o,p+par*(textureLod(uPebbles,o/BED,soft).z-.5),.6);
          k=textureGrad(uPebbles,o/BED,gx,gy).xyz;vec3 tone=textureGrad(uPebbleTone,o/BED,gx,gy).rgb;tone*=tone;tone*=mix(1.,dot(tone,vec3(.36))/.165,.65);float broad=textureLod(uPebbles,o/BED,5.).z,nest=texture(uNest,(o-uPond.xy)/(2.*uPond.w)+.5).r;
          float stony=smoothstep(.12,.42,m.a+(w.g-.5)*.55+(k.z-.5)*.5)*(1.-smoothstep(.22,.62,h+(w.r-.5)*.3)*.75);
          float foot=mix(k.z,textureLod(uPebbles,o/BED,soft).z,.8),flatSun=length(sd.xz),rise=sd.y/flatSun,reach=min(.62*RISE/rise,.08),j=ign(gl_FragCoord.xy);if(l<11.)for(int i=0;i<7;i++){float t=reach*(float(i)+.6+.3*j)/7.;own=min(own,1.-smoothstep(.03,.24,textureLod(uPebbles,(o+sd.xz/flatSun*t)/BED,soft).z-foot-t*rise/RISE));}
          own=mix(1.,mix(own,.80,smoothstep(5.,11.,l)),near*stony);
          vec3 mud=mix(vec3(.120,.086,.054),vec3(.085,.070,.040),smoothstep(0.,.5,h))*(.62+.75*grain),stone=mix(vec3(dot(tone,vec3(.36))),tone,.80)*mix(.82,1.16,w.r)*mix(.9,1.12,texture(uNoise,p*1.7).g);
          alb=mix(alb,mix(mud,stone,stony),near)*mix(1.,.62+.38*nest,near);cavity=mix(cavity,mix(.80,mix(.30,1.,smoothstep(-.17,.05,k.z-broad)),stony)*nest,near);
          vec2 e=(k.xy*2.-1.)*.95;vec3 base=landN(p);n=normalize(mix(n,normalize(vec3(base.x+e.x/sqrt(max(.1,1.-dot(e,e))),1.,base.z+e.y/sqrt(max(.1,1.-dot(e,e))))),near*stony*smoothstep(26.,9.,l)));
        }
        float damp=wetAt(vP);alb*=mix(vec3(1.),vec3(.44,.41,.38),damp);rough=mix(rough,.52,damp*bare*step(h,0.));
        vec3 at=h>0.?entry(vP,h):vP;float spin=ign(gl_FragCoord.xy),sun=min(farShadow(at+n*.05),nearShadow(at,.0007,spin));
        // Blades shade the soil between them.
        sun*=mix(mix(.55,.85,smoothstep(14.,50.,l)),1.,bare);float lit=sun;sun*=own;if(h>0.)sun*=webAt(at,h);
        vec3 c=shade(alb,n,vP,rough,h>0.?.003:mix(.02,.03,damp),cavity,sun,vec3(0.));c+=alb*uSunCol*uSunDir.y*lit*(1.-own)*cavity*vec3(.062,.050,.035);if(h>0.)c=sunk(c,vP,h);
        outColor=vec4(air(c,vP),1.);
      }`,
  });
  const mesh = new T.Mesh(geometry, material); mesh.receiveShadow = false; group.add(mesh);
  shadows.add(mesh, caster('ground', vertex.replace('out vec3 vP;', '').replace('vP=position;', '')), false, false);

  // A narrow strip of the bank for the mirror in the water, which has no need of the whole meadow.
  const line = shoreLine(land.noise, 120), offs = [-.05, .15, .4, .8, 1.4, 2.4, 4], bp: number[] = [], bi: number[] = [];
  line.forEach(q => { for (const o of offs) { const x = q.x + q.nx * o, z = q.z + q.nz * o; bp.push(x, land.height(x, z), z); } });
  line.forEach((_, i) => { const a = i * offs.length, b = (i + 1) % line.length * offs.length; for (let j = 0; j < offs.length - 1; j++) bi.push(a + j, b + j, a + j + 1, b + j, b + j + 1, a + j + 1); });
  const strip = new T.BufferGeometry(); strip.setAttribute('position', new T.Float32BufferAttribute(bp, 3)); strip.setIndex(bi); const bank = new T.Mesh(strip, material); bank.frustumCulled = false; bank.layers.set(MIRROR); group.add(bank);

  // Hills beyond the last blade.
  const rings = 64, turns = 160, hp: number[] = [], hi: number[] = [];
  for (let j = 0; j <= rings; j++) {
    const r = 56 * (1500 / 56) ** (j / rings);
    for (let i = 0; i <= turns; i++) {
      const a = i / turns * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r, u = Math.cos(a) * .5, v = Math.sin(a) * .5;
      const swell = (land.noise.at(u * .9 + .3, v * .9 + r * .00016, 0) - .22), rise = smooth(70, 420, r) * 17 * swell + smooth(330, 1150, r) * 118 * swell * swell * 1.7;
      hp.push(x, -.35 + rise + (land.noise.at(x * .004, z * .004, 1) - .5) * 5 * smooth(66, 170, r), z);
      if (j < rings && i < turns) { const k = j * (turns + 1) + i; hi.push(k, k + 1, k + turns + 1, k + 1, k + turns + 2, k + turns + 1); }
    }
  }
  const hills = new T.BufferGeometry(); hills.setAttribute('position', new T.Float32BufferAttribute(hp, 3)); hills.setIndex(hi); hills.computeVertexNormals();
  const far = new T.Mesh(hills, matter({
    name: 'hills', vertex: 'out vec3 vP,vN;void main(){vP=position;vN=normal;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
    fragment: GRASS_HUE + /* glsl */`in vec3 vP,vN;void main(){vec4 n=texture(uNoise,vP.xz*.0021),m=texture(uNoise,vP.xz*.013);
      vec3 a=grassHue(vP.xz*.23,.45);a=mix(a,vec3(.22,.20,.075),smoothstep(.5,.66,n.b)*.6);a=mix(a,vec3(.030,.052,.018),smoothstep(.54,.62,n.r*.72+m.g*.28)*smoothstep(90.,260.,length(vP.xz)));
      vec3 c=shade(a*(.8+.4*m.r),normalize(vN),vP,.95,.02,1.,.92,a*.25);outColor=vec4(air(c,vP),1.);}`,
  }));
  far.frustumCulled = false; group.add(far); return { group, bank };
}
