// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The fab campus: footprints and roads from Overture Maps, satellite ground, a roof that slides open.
import { gl, Program, Mesh, V, plainBoxGeo, roundedBoxGeo, cylinderGeo, quadGeo, blobGeo, rng, smooth, clamp, rot } from './gl.js';
import { asset } from './assets.js';
import { NOISE, LIGHT, BOXV, HEIGHTF, HM } from './chunks.js';
import { Batch, heightMap, prepass, T, ROOF } from './macro.js';

const SUN = { uKd: V.norm([.50, .78, .46]), uKl: [1.42, 1.28, 1.06], uKc: [2.2, 2.0, 1.7], uKs: .995, uE0: [.10, .095, .085], uE1: [.30, .35, .42], uE2: [.16, .25, .42] };
export const HOLE = [.44, .34];                       // half size of the roof opening, 100 m
const CAMPUS_F = NOISE + LIGHT + HM + `
in vec3 vP,vN,vL;flat in vec3 vH;flat in vec4 vC,vM;out vec4 o;uniform sampler2D t5;uniform float uHole,uSink,uFar;
float seg(vec2 p,vec2 a,vec2 b){vec2 d=b-a;float h=clamp(dot(p-a,d)/dot(d,d),0.,1.);return length(p-a-d*h);}
vec3 fogC(vec3 c,float d){return mix(c,vec3(.52,.62,.74),(1.-exp(-pow(d/900.,1.5)))*.75);}
void main(){vec3 N=normalize(vN),V=normalize(uCam-vP),a=vC.rgb;float ro=vM.x,mt=vC.a,al=1.;int k=int(vM.y+.5);vec2 g=vP.xz;float fp=length(fwidth(vP))*.8;vec3 em=vec3(0.);
  if(uHole>0.&&k==1&&N.y>.5&&vP.y>${(ROOF - .012).toFixed(3)}&&vP.y<${(ROOF + .012).toFixed(3)}&&abs(g.x)<${HOLE[0]}&&abs(g.y)<${HOLE[1]}){o=vec4(0.);return;}
  vec3 sat=lin(texture(t5,g/40.+.5).rgb);sat=mix(sat,lin(textureLod(t5,g/40.+.5,2.6).rgb),smoothstep(.04,.012,fp)*.62*step(8.5,float(k)));sat=mix(vec3(dot(sat,vec3(.3,.5,.2))),sat,.60)*.78;
  if(k==9){
    float pk=smoothstep(.05,.018,fp)*.42;if(pk>0.){vec2 q=g/vec2(.15,.12);float rw=floor(q.y);q.x+=h11(rw+90.);vec2 i=vec2(floor(q.x),rw),u=fract(q);vec2 cc=i+.5;cc.x-=h11(rw+90.);vec3 s2=lin(textureLod(t5,cc*vec2(.15,.12)/40.+.5,0.).rgb);s2=mix(vec3(dot(s2,vec3(.3,.5,.2))),s2,.50)*.82*(.85+.3*h21(i*7.3));vec2 ed=min(u,1.-u)*vec2(.15,.12);s2*=1.-.28*(1.-smoothstep(.003,.003+fp,min(ed.x,ed.y)));sat=mix(sat,s2,pk);}
    float d1=fbm(g*9.),d2=vn(g*160.),d3=vn(g*420.);float gr=smoothstep(.0,.05,sat.g-max(sat.r,sat.b)*.92);
    float dt=fbm(g*vec2(31.,27.)+4.),tr=vn(vec2(g.x*3.+g.y*9.,g.y*60.-g.x*20.));vec3 b=sat*(.62+.62*d1)*(.74+.52*dt)*(.86+.28*mix(mix(d2,d3,.5),.5,smoothstep(.002,.012,fp)))*(1.-.14*smoothstep(.55,.8,tr));b=mix(b,b*vec3(.80,1.05,.62)*(.7+.6*d3),gr*.6);
    float inn=1.-smoothstep(5.2,6.4,max(abs(g.x-.6),abs(g.y+.3)));
    vec3 conc=mix(vec3(.27,.265,.25),vec3(.38,.365,.34),d1)*(1.-.16*line(g.x/.12,.05,fp/.12))*(1.-.16*line(g.y/.12,.05,fp/.12))*(.92+.16*d2);
    float gray=smoothstep(.32,.10,abs(sat.r-sat.b)+abs(sat.g-sat.r));b=mix(b,conc*(.55+.8*dot(sat,vec3(.33))),inn*.72*gray);a=b;ro=.85;al=mix(1.-smoothstep(12.,16.5,length(g)),1.,uFar);
  }else if(k==1){
    if(N.y>.6){a=mix(a,sat,.22);a*=.84+.22*fbm(g*14.);a*=1.-.22*line(g.x/.10,.06,fp/.10);a*=1.-.10*line(g.y/.05,.10,fp/.05);float st=fbm(g*vec2(3.,40.));a*=.90+.2*st;ro=.55;}
    else{float s=dot(g,vec2(-N.z,N.x)),h=vL.y+vH.y;vec2 c=vec2(s/.30,h/.135),i=floor(c);float q=h21(i+vC.r*91.);vec3 w=mix(vec3(.50,.53,.56),vec3(.64,.65,.66),q);
      w=q>.80?vec3(.30,.42,.60):q>.70?vec3(.46,.58,.70):q>.62?vec3(.70,.55,.38):w;
      w*=1.-.30*line(c.x*5.,.05,fp/.06)-.22*line(c.y*3.,.07,fp/.045);w*=1.-.35*line(c.x,.022,fp/.3);w*=.90+.14*fbm(vec2(s*30.,h*4.));
      float win=step(h,.10)*step(.35,fract(s/.045));w=mix(w,vec3(.05,.07,.09),win*.8);a=w;ro=mix(.45,.12,win);}
  }else if(k==2){ // town blocks and sheds
    if(N.y>.6){a*=.80+.3*fbm(g*22.+vM.z*40.);a*=1.-.25*line(dot(g,normalize(vec2(1.,.6)))/.05,.10,fp/.05);}
    else{float s=dot(g,vec2(-N.z,N.x)),h=vL.y+vH.y;a=mix(a,mix(vec3(.55,.54,.51),vec3(.42,.30,.22),step(.62,vM.z)*.7),.7);vec2 u=vec2(s/.034,h/.032);float w=step(.38,fract(u.x))*step(.42,fract(u.y));w=mix(w,.36,smoothstep(.006,.03,fp));vec3 gls=mix(vec3(.05,.07,.10),vec3(.16,.20,.25),h21(floor(u)+vM.z*9.));a=mix(a,gls,w*.8);ro=mix(.6,.15,w);}
  }else if(k==5){ // apartment towers
    if(N.y>.6)a=vec3(.42,.42,.40)*(.85+.3*fbm(g*30.));
    else{float s=dot(g,vec2(-N.z,N.x)),h=vL.y+vH.y;a=vec3(.66,.655,.63);vec2 u=vec2(s/.045,h/.029);float w=step(.24,fract(u.x))*step(.38,fract(u.y));float av=smoothstep(.005,.024,fp);w=mix(w,.47,av);a=mix(a,mix(vec3(.10,.13,.17),vec3(.24,.28,.32),h21(floor(u))),w*.85);a*=1.-.35*step(.86,fract(s/.18));a=mix(a,vec3(.36,.47,.60),step(vH.y*2.-.07,h)*.8);ro=mix(.55,.14,w);}
  }else if(k==3){float n=vn(vP.xz*70.+vP.y*50.);a*=.55+.9*n;N=normalize(N+.7*(vec3(vn(vP.xy*90.),vn(vP.yz*90.),vn(vP.zx*90.))-.5));}
  else if(k==4){a*=1.-.35*line(vL.x/.012,.3,fp/.012)*step(.5,abs(N.y));a*=.9+.2*vn(vP.xz*200.);}
  else if(k==6){ // sliding roof panel with hazard edge
    vec2 q=vH.xz-abs(vL.xz);float e=1.-smoothstep(.010,.010+fp,q.x);a*=1.-.25*line(vL.z/.045,.06,fp/.045);a=mix(a,mix(vec3(.62,.44,.03),vec3(.03),step(.5,fract((vL.z+vL.x)*22.))),e*step(.5,abs(N.y)));}
  float ao=mix(1.,hao(vP,N,2.2),1.-uSink),sh=mix(1.,hsh(vP,N,uKd,2.6),1.-uSink);
  vec3 c=k==9?a*(vec3(.36,.39,.44)*ao+vec3(.70,.63,.55)*sh):shade(N,V,a,mt,ro,ao,sh);
  if(uHole>0.&&vP.y>${(ROOF - .02).toFixed(3)}){vec2 q=abs(g)-vec2(${HOLE[0]},${HOLE[1]});float d=max(q.x,q.y);c+=vec3(.75,.88,1.)*exp(-max(d,0.)*26.)*uHole*.8*step(abs(g.y),.8)*step(abs(g.x),1.4);}
  c=fogC(c,length(vP-uCam));o=vec4(c*al,al);}`;
// extruded footprints: aP position, aN normal + growth delay, aC colour + height
const CITYV = `in vec3 aP;in vec4 aN,aC;out vec3 vP,vN,vL;flat out vec3 vH;flat out vec4 vC,vM;invariant gl_Position;uniform float uSink;
void main(){vP=aP;vN=aN.xyz;float H=aC.a;vL=vec3(0.,aP.y-H*.5,0.);vH=vec3(1.,H*.5,1.);vC=vec4(aC.rgb,0.);vM=vec4(.6,H>.38?5.:2.,aN.w,0.);
if(uSink>0.){float g=clamp((1.-uSink)*2.3-min(length(aP.xz),18.)*.055-.2*aN.w,0.,1.);g=1.-pow(1.-g,3.);vP.y=vP.y*g-.02*(1.-g);}gl_Position=uVP*vec4(vP,1.);}`;
const ROADV = `in vec3 aP;in vec4 aN,aC;out vec3 vP;out vec2 vU;flat out vec2 vW;uniform float uWide;void main(){float k=aC.w>1.5&&aC.w<5.5?uWide:mix(1.,uWide,.35);vP=aP+vec3(aN.x,0.,aN.y)*k;vU=aC.xy;vW=vec2(aC.z*k,aC.w);gl_Position=uVP*vec4(vP,1.);}`;
const ROADF = NOISE + HM + `in vec3 vP;in vec2 vU;flat in vec2 vW;out vec4 o;uniform vec3 uKd;uniform float uFar,uSink;
void main(){float w=vW.x,x=vU.x*w,e=w-abs(x),fp=fwidth(x)+1e-5,k=vW.y,A=clamp(e/fp+.5,0.,1.);vec3 a;
  if(k>5.5){a=vec3(.23,.21,.19)*(.7+.6*vn(vP.xz*300.));a=mix(a,vec3(.12,.10,.09),line(vU.y/.0065,.4,fp/.0065)*step(abs(x),.012));float r=1.-smoothstep(.0008,.0008+fp,abs(abs(x)-.0072));a=mix(a,vec3(.45,.42,.40),r*.8);}
  else{a=vec3(.062,.064,.070)*(.80+.3*vn(vP.xz*200.)+.35*fbm(vP.xz*8.));if(k<1.5)a*=1.45;float mk=smoothstep(.030,.004,fp);
    if(k>.5)a=mix(a,vec3(.58),(1.-smoothstep(.0009,.0009+fp,abs(e-.006)))*.7*mk);
    if(k>1.5)a=mix(a,vec3(.62,.44,.07),(1.-smoothstep(.0010,.0010+fp,abs(x)))*.85*mk);
    if(k>2.5)a=mix(a,vec3(.6),(1.-smoothstep(.0009,.0009+fp,abs(abs(x)-w*.5)))*.75*mk*step(.45,fract(vU.y/.10)));}
  float ao=mix(1.,hao(vP,vec3(0.,1.,0.),2.2),1.-uSink),sh=mix(1.,hsh(vP,vec3(0.,1.,0.),uKd,2.6),1.-uSink);vec3 c=a*(vec3(.36,.39,.44)*ao+vec3(.70,.63,.55)*sh);
  float d=length(vP-uCam);c=mix(c,vec3(.52,.62,.74),(1.-exp(-pow(d/900.,1.5)))*.75);A*=.94*mix(1.-smoothstep(12.,16.5,length(vP.xz)),1.,uFar);o=vec4(c*A,A);}`;
const STEAMV = `in vec2 aP;in vec4 i0;out vec2 vU;out float vA;void main(){float l=fract(uT*.09*(.7+i0.w*.6)+i0.w*7.);vec3 c=i0.xyz+vec3(.55*l*l+.03*sin(l*9.+i0.w*40.),l*.62,-.42*l*l);vec3 w=normalize(uCam-c),x=normalize(cross(vec3(0,1,0),w)),y=cross(w,x);float r=.05+.26*l;vU=aP+i0.w*31.;vA=smoothstep(0.,.12,l)*pow(1.-l,1.6);gl_Position=uVP*vec4(c+(x*aP.x+y*aP.y)*r,1.);}`;

// light thrown ahead of a car (white) and trailing behind it (red)
const GLOWV = `in vec2 aP;in vec4 i0,i1;out vec2 vQ;out float vK;void main(){float s=aP.y*.5+.5;vec2 d=i0.zw,n=vec2(-d.y,d.x);vec2 p=i0.xy+d*mix(-i1.x,i1.y,s)+n*aP.x*i1.z;vQ=vec2(aP.x,mix(-1.,1.,s*(i1.x+i1.y)>i1.x?1.:0.));vQ.y=mix(-i1.x,i1.y,s);vK=i1.w;gl_Position=uVP*vec4(p.x,.006+i1.z*.5,p.y,1.);}`;
const GLOWF = `in vec2 vQ;in float vK;out vec4 o;uniform vec2 uLen;uniform float uA;void main(){float y=vQ.y,x=exp(-vQ.x*vQ.x*4.5)-.011;vec3 c=y>0.?vec3(1.,.90,.70)*pow(max(1.-y/uLen.y,0.),2.)*1.25:vec3(1.,.07,.035)*pow(max(1.+y/uLen.x,0.),2.2)*1.25;o=vec4(c*max(x,0.)*uA*vK,0.);}`;
// join map pieces into long routes so cars keep going instead of blinking out at every junction
function routes(ways) {
  const key = (x, z) => Math.round(x * 40) + '|' + Math.round(z * 40), at = new Map(), ends = w => { const p = w.p, n = p.length; return [[p[0], p[1]], [p[n - 2], p[n - 1]]]; }; ways.forEach(w => ends(w).forEach((e, i) => { const k = key(...e); (at.get(k) || at.set(k, []).get(k)).push([w, i]); }));
  const dirAt = (p, i) => { const n = p.length, a = i ? [p[n - 4], p[n - 3], p[n - 2], p[n - 1]] : [p[0], p[1], p[2], p[3]], l = Math.hypot(a[2] - a[0], a[3] - a[1]) || 1; return [(a[2] - a[0]) / l, (a[3] - a[1]) / l]; }, flip = p => { const q = []; for (let i = p.length - 2; i >= 0; i -= 2) q.push(p[i], p[i + 1]); return q; }, out = [];
  for (const w of [...ways].sort((a, b) => b.k - a.k)) { if (w.u) continue; w.u = 1; let p = w.p.slice(); for (const back of [0, 1]) for (let g = 0; g < 60; g++) { const n = p.length, e = back ? [p[0], p[1]] : [p[n - 2], p[n - 1]], d = dirAt(p, back ? 0 : 1); let best = null, bs = .55; for (const [v, i] of at.get(key(...e)) || []) { if (v.u || Math.abs(v.k - w.k) > 1) continue; const ok = back ? i === 1 : i === 0; if (!ok && w.k > 4) continue; let q = ok ? v.p : flip(v.p); const c = dirAt(q, back ? 1 : 0), s = c[0] * d[0] + c[1] * d[1]; if (s > bs) { bs = s; best = [v, q]; } } if (!best) break; best[0].u = 1; p = back ? best[1].slice(0, -2).concat(p) : p.concat(best[1].slice(2)); }
    const c = [0]; for (let i = 2; i < p.length; i += 2) c.push(c[c.length - 1] + Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1])); out.push({ p, c, s: c[c.length - 1], w: w.w, k: w.k }); }
  // a road with a parallel twin running the other way carries one direction only
  const seg = []; out.forEach(o => { for (let i = 0; i < o.p.length - 2; i += 2) { const l = Math.hypot(o.p[i + 2] - o.p[i], o.p[i + 3] - o.p[i + 1]) || 1; seg.push([o, (o.p[i] + o.p[i + 2]) / 2, (o.p[i + 1] + o.p[i + 3]) / 2, (o.p[i + 2] - o.p[i]) / l, (o.p[i + 3] - o.p[i + 1]) / l, l]); } });
  for (const o of out) { let hit = 0, all = 0; for (const a of seg) { if (a[0] !== o || all > 40) continue; all++; if (seg.some(b => b[0] !== o && b[0].k === o.k && a[3] * b[3] + a[4] * b[4] < -.8 && Math.abs((b[1] - a[1]) * a[4] - (b[2] - a[2]) * a[3]) < .45 && Math.abs((b[1] - a[1]) * a[3] + (b[2] - a[2]) * a[4]) < b[5] / 2 + .3)) hit++; } o.one = o.k > 4 || hit > all * .4; }
  return out.filter(o => o.s > 1.6);
}
function earcut(p) {                                  // footprints are small, so plain ear clipping is enough
  const n = p.length / 2, id = [...Array(n).keys()], out = []; const cr = (a, b, c) => (p[b * 2] - p[a * 2]) * (p[c * 2 + 1] - p[a * 2 + 1]) - (p[b * 2 + 1] - p[a * 2 + 1]) * (p[c * 2] - p[a * 2]);
  let A = 0; for (let i = 0; i < n; i++) { const j = (i + 1) % n; A += p[i * 2] * p[j * 2 + 1] - p[j * 2] * p[i * 2 + 1]; } const s = Math.sign(A) || 1; let guard = 0;
  while (id.length > 3 && guard++ < 400) { let cut = false; for (let i = 0; i < id.length; i++) { const a = id[(i + id.length - 1) % id.length], b = id[i], c = id[(i + 1) % id.length]; if (cr(a, b, c) * s <= 0) continue; let ok = true; for (const q of id) if (q !== a && q !== b && q !== c && cr(a, b, q) * s >= 0 && cr(b, c, q) * s >= 0 && cr(c, a, q) * s >= 0) { ok = false; break; } if (ok) { out.push(a, b, c); id.splice(i, 1); cut = true; break; } } if (!cut) break; }
  if (id.length === 3) out.push(...id); return [out, s];
}
const L22 = v => Math.pow(v / 255, 2.2);

export const campus = {
  id: 'campus', U: 100, w: L => smooth(4.05, 3.75, L) * (L > 1.46 ? 1 : 0), far: 90, target: L => [0, ROOF * smooth(3.3, 2.5, L), 0],
  init() {
    const B = new Batch(roundedBoxGeo(1)), G = new Batch(roundedBoxGeo(1)), C = new Batch(cylinderGeo(18)), r = rng(7), wh = [.52, .53, .54], gal = [.60, .61, .62];
    const fab = (x0, x1, z0, z1, h, mid) => {
      const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, hx = (x1 - x0) / 2, hz = (z1 - z0) / 2, clear = (x, z) => mid && Math.abs(x) < 1.12 && Math.abs(z) < .46;
      B.add([cx, h / 2, cz], [hx, h / 2, hz], { r: .012, k: 1, c: wh }); const cap = h * .95 + .09; B.add([mid ? 0 : cx, cap / 2, mid ? 0 : cz], [hx * .82, cap / 2, hz * .56], { r: .006, k: 1, c: [.21, .21, .37] });
      for (const s of [-1, 1]) { B.add([cx, h * .42, cz + s * (hz + .10)], [hx * .97, h * .42, .11], { r: .01, k: 1, c: wh }); B.add([cx, h + .018, cz + s * hz * .92], [hx * .93, .008, .008], { r: .006, c: [.70, .70, .68], m: .8, ro: .3 }); B.add([cx, h + .03, cz + s * hz * .60], [hx * .9, .012, .012], { r: .01, c: [.62, .63, .64], m: .7, ro: .35 }); }
      for (const s of [-1, 1]) for (let x = x0 + .12; x < x1 - .1; x += .115) { if (r() < .12) continue; B.add([x, h + .022, cz + s * hz * .78], [.034 + r() * .012, .022 + r() * .012, .05 + r() * .03], { r: .004, k: 4, c: gal, m: .3, ro: .5 }); C.add([x, h + .049, cz + s * hz * .78 - .02], [.016, .006, .016], { r: .002, c: [.12, .12, .13] }); if (r() < .55) C.add([x + .02, h + .055, cz + s * hz * .66], [.010, .055, .010], { r: .002, c: [.7, .7, .7], m: .7, ro: .35 }); if (r() < .4) B.add([x, h + .012, cz + s * hz * .70], [.006, .006, .05], { r: .005, c: gal, m: .7, ro: .3 }); }
      for (let i = 0; i < 34; i++) { const x = cx + (r() * 2 - 1) * hx * .76, z = cz + (r() * 2 - 1) * hz * .46; if (clear(x, z)) continue; B.add([x, cap + .012, z], [.02 + r() * .05, .012, .016 + r() * .02], { r: .004, k: 4, c: [.50, .51, .55], m: .3, ro: .5 }); }
      for (let i = 0; i < 9; i++) { const x = x0 + .2 + (x1 - x0 - .4) * i / 8; if (!clear(x, 0)) B.add([x, cap + .004, cz], [.010, .006, hz * .52], { r: .003, c: [.40, .40, .50], ro: .6 }); }
      for (let z = z0 + .1; z < z1; z += .16) for (const s of [-1, 1]) B.add([cx + s * (hx + .02), h * .30, z], [.02, h * .30, .025], { r: .006, c: gal, m: .5, ro: .4 });
    };
    fab(-2.6, 2.5, -1.05, .92, .80, true); fab(-4.4, .72, -5.05, -3.15, .78); fab(-2.6, 3.7, 1.62, 3.45, .82);
    B.add([-3.85, .30, -.42], [.62, .30, .72], { r: .012, k: 2, s: .2, c: [.26, .24, .50] }); B.add([-3.85, .36, -.42], [.5, .30, .58], { r: .012, k: 2, s: .2, c: [.26, .24, .50] });
    for (let i = 0; i < 7; i++) for (let j = 0; j < 3; j++) { const R = .10 + .02 * ((i * 7 + j * 3) % 3) / 2, h = .10 + .03 * (j % 2); C.add([4.55 + j * .28, h, -2.5 + i * .30], [R, h, R], { r: .02, c: [.72, .73, .74], m: .15, ro: .35 }); C.add([4.55 + j * .28, h * 2 + .004, -2.5 + i * .30], [R * .3, .006, R * .3], { r: .002, c: [.4, .4, .42], m: .5 }); }
    this.puff = []; for (let i = 0; i < 10; i++) { const z = -2.62 + i * .27; B.add([3.35, .09, z], [.16, .09, .115], { r: .008, k: 2, s: .1, c: gal }); C.add([3.35, .20, z], [.085, .024, .085], { r: .01, c: [.35, .36, .38], m: .3 }); C.add([3.35, .226, z], [.07, .003, .07], { r: .001, c: [.05, .05, .06] }); for (let q = 0; q < 7; q++) this.puff.push(3.35, .22, z, (q + r()) / 7); }
    for (let i = 0; i < 14; i++) B.add([5.9, .06 + .01 * (i % 3), -2.7 + i * .42], [.012, .06, .012], { r: .003, c: [.45, .46, .48], m: .6 });
    for (let i = 0; i < 6; i++) B.add([5.83 + i * .028, .135, .15], [.009, .009, 2.95], { r: .008, c: i % 3 ? [.75, .75, .73] : [.70, .55, .22], m: .5, ro: .35 });
    for (const [x, z, w, d, h] of [[3.15, .0, .42, .95, .30], [4.1, -.1, .22, .7, .22], [5.2, .3, .45, .55, .2], [4.55, 2.2, .38, 1.1, .28], [5.35, 2.1, .3, .8, .18], [2.0, -5.3, .42, .55, .2], [3.7, -4.2, .8, .62, .22], [-.1, -1.95, 2.4, .42, .32], [3.2, -2.05, 1.2, .3, .24]]) { B.add([x, h / 2, z], [w, h / 2, d], { r: .01, k: 2, s: r() * .5, c: [.55, .56, .57] }); for (let q = 0; q < 5; q++) B.add([x + (r() - .5) * w * 1.5, h + .015, z + (r() - .5) * d * 1.5], [.03 + r() * .04, .015, .03 + r() * .03], { r: .004, k: 4, c: gal, m: .3 }); }
    for (let i = 0; i < 900; i++) { const px = -9.8 + r() * 4.4, pz = .6 + Math.floor(r() * 26) * .22 + (r() < .5 ? 0 : .06); if (r() < .22) continue; this.auto(B, Math.round(px / .028) * .028, pz, 0, r()); }
    G.add([0, -.02, 0], [30, .02, 30], { r: .001, k: 9 });
    this.t = new Batch(blobGeo()); this.b = [B.build(), C.build()]; this.g = G.build(); this.car = new Batch(plainBoxGeo(), 1).add([0, 0, 0], [1, 1, 1]).build(); this.gl = new Mesh(...quadGeo(), new Float32Array(8), 2); this.gp = new Program(GLOWV, GLOWF); this.pan = new Batch(roundedBoxGeo(1)).add([0, 0, 0], [1, 1, 1]).build();
    this.p = new Program(BOXV, CAMPUS_F); this.cp = new Program(CITYV, CAMPUS_F); this.ch = new Program(CITYV, HEIGHTF); this.cd = new Program(CITYV, 'in vec3 vP;out vec4 o;void main(){o=vec4(0.);}'); this.rp = new Program(ROADV, ROADF);
    this.sp = new Program(`in vec2 aP;in vec4 i0;out vec2 vQ;out vec2 vA;` + STEAMV.slice(STEAMV.indexOf('void main')).replace('vU=aP+i0.w*31.;', 'vQ=aP;').replace('vA=smoothstep(0.,.12,l)*pow(1.-l,1.6);', 'vA=vec2(smoothstep(0.,.12,l)*pow(1.-l,1.6),i0.w*31.+l*.6);'), NOISE + `in vec2 vQ;in vec2 vA;out vec4 o;uniform float uA;void main(){float r=length(vQ),n=fbm(vQ*1.7+vA.y);float a=smoothstep(1.,.15,r+.55*(n-.45))*vA.x*uA*.55;o=vec4(vec3(.80,.83,.88)*(.75+.4*n)*a,a);}`);
    this.st = new Mesh(...quadGeo(), new Float32Array(this.puff), 1);
    fetch(asset('city.json')).then(q => q.json()).then(d => this.city(d)).catch(e => { console.warn(e); this.t.build(); this.cityOn = 1; });
    return [this.p, this.cp, this.ch, this.cd, this.rp, this.sp, this.gp];
  },
  auto(B, x, z, yaw, q) { const c = q < .4 ? [.62, .63, .64] : q < .65 ? [.04, .04, .05] : q < .85 ? [.25, .26, .28] : q < .93 ? [.08, .14, .32] : [.36, .05, .04]; B.add([x, .0068, z], [.0092, .0042, .0225], { r: .003, c, yaw, ro: .2, m: .2 }); B.add([x, .0118, z + .001], [.0078, .0032, .0115], { r: .003, c: [.03, .035, .045], yaw, ro: .1 }); },
  city(D) {
    const P = [], N = [], C = [], I = [], RP = [], RD = [], RC = [], RI = [], r = rng(13), ways = []; this.lanes = [];
    for (const { k, d } of D) {
      if (k === 'b') {
        const H = d[0] / 1000, c = [L22(d[1]) * .85, L22(d[2]) * .85, L22(d[3]) * .85, H], p = d.slice(4).map(v => v / 200), n = p.length / 2, w = r(), [tri, s] = earcut(p);
        for (let i = 0; i < n; i++) { const j = (i + 1) % n, ax = p[i * 2], az = p[i * 2 + 1], bx = p[j * 2], bz = p[j * 2 + 1], l = Math.hypot(bx - ax, bz - az) || 1, nx = s * (bz - az) / l, nz = -s * (bx - ax) / l, b = P.length / 3; P.push(ax, 0, az, bx, 0, bz, bx, H, bz, ax, H, az); for (let q = 0; q < 4; q++) { N.push(nx, 0, nz, w); C.push(...c); } s > 0 ? I.push(b, b + 2, b + 1, b, b + 3, b + 2) : I.push(b, b + 1, b + 2, b, b + 2, b + 3); }
        const b = P.length / 3; for (let i = 0; i < n; i++) { P.push(p[i * 2], H, p[i * 2 + 1]); N.push(0, 1, 0, w); C.push(...c); } for (let i = 0; i < tri.length; i += 3) s > 0 ? I.push(b + tri[i], b + tri[i + 2], b + tri[i + 1]) : I.push(b + tri[i], b + tri[i + 1], b + tri[i + 2]);
      } else if (k === 'r') {
        const w = d[1] / 2000, p = d.slice(2).map(v => v / 200), n = p.length / 2, y = .0006 + d[0] * .00025; let s = 0;
        for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1); let dx = p[b * 2] - p[a * 2], dz = p[b * 2 + 1] - p[a * 2 + 1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; let m = 1; if (i && i < n - 1) { const e = [p[i * 2] - p[a * 2], p[i * 2 + 1] - p[a * 2 + 1]], q = Math.hypot(...e) || 1; m = 1 / Math.max(.6, (e[0] * dx + e[1] * dz) / q); } if (i) s += Math.hypot(p[i * 2] - p[i * 2 - 2], p[i * 2 + 1] - p[i * 2 - 1]); const o = RP.length / 3; for (const e of [-1, 1]) { RP.push(p[i * 2], y, p[i * 2 + 1]); RD.push(-dz * w * e * m, dx * w * e * m, 0, 0); RC.push(e, s, w, d[0]); } if (i < n - 1) RI.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
        if (d[0] >= 2 && d[0] < 6) ways.push({ p, w, k: d[0] });
      } else for (let i = 0; i < d.length; i += 3) { const s = d[i + 2] / 1000 * .85; this.t.add([d[i] / 200, s * .95, d[i + 1] / 200], [s, s * (1 + r() * .5), s], { r: 9, k: 3, c: [.040 + r() * .03, .080 + r() * .035, .022], ro: .95 }); }
    }
    const m = new Mesh({ aP: [3, new Float32Array(P)], aN: [4, new Float32Array(N)], aC: [4, new Float32Array(C)] }, new Uint32Array(I)); this.cm = { draw: () => m.draw(), height: this.ch, depth: this.cd };
    this.rd = new Mesh({ aP: [3, new Float32Array(RP)], aN: [4, new Float32Array(RD)], aC: [4, new Float32Array(RC)] }, new Uint32Array(RI)); this.t.build(); this.cityOn = 1; this.h = null;
    this.mv = []; const near = o => { let m = 99; for (let i = 0; i < o.p.length; i += 2) m = Math.min(m, Math.hypot(o.p[i], o.p[i + 1])); return m; };
    for (const o of routes(ways).filter(o => near(o) < 17).sort((a, b) => near(a) - near(b))) for (const dir of o.one ? [1] : [1, -1]) for (const n of o.k > 2 ? [0, 1] : [0]) { const v = (.27 + .05 * n + .05 * r()) * [0, 0, .62, .8, .95, 1.2][o.k], gap = [0, 0, 1.5, .85, .62, .55][o.k]; for (let q = r() * gap; q < o.s && this.mv.length < 1700; q += .24 + -Math.log(1 - r() * .97) * gap * .75) { const t = r(); this.mv.push({ o, dir, v, q, h: t, e: o.k > 2 ? (o.one ? [-.45, .45][n] : [.27, .72][n]) : .46, i: 0, c: t < .32 ? [.72, .73, .74] : t < .46 ? [.05, .05, .06] : t < .62 ? [.34, .36, .39] : t < .71 ? [.06, .16, .48] : t < .79 ? [.55, .05, .035] : t < .84 ? [.70, .42, .03] : t < .92 ? [.68, .69, .70] : t < .96 ? [.05, .22, .50] : [.06, .34, .16] }); } }
    this.ca = new Float32Array(this.mv.length * 32); this.ga = new Float32Array(this.mv.length * 8);
  },
  prep() { if (!this.h && this.cityOn) this.h = heightMap([...this.b, ...(this.cm ? [this.cm] : []), this.t], 0, 0, 13, 0, 2048); },
  draw(c, f) {
    if (!this.h) return; const L = f.L, open = smooth(2.86, 2.28, L), u = { ...c, ...SUN, ...this.h, t5: T('p5'), uHole: smooth(2.9, 2.86, L), uFar: smooth(3.0, 2.86, L), uSink: 1 - smooth(3.92, 3.12, L), uWide: 1 + .85 * smooth(2.7, 3.0, L) };
    gl.enable(gl.CULL_FACE); const list = this.cm ? [this.b[0], this.cm] : [this.b[0]]; prepass(u, list);
    gl.enable(gl.BLEND); this.p.use(u); this.g.draw();
    if (this.rd) { gl.disable(gl.CULL_FACE); gl.depthMask(false); this.rp.use(u); this.rd.draw(); gl.depthMask(true); gl.enable(gl.CULL_FACE); } gl.disable(gl.BLEND);
    this.p.use(u); for (const b of this.b) b.draw(); this.t.draw();
    if (L < 3.75 && this.mv) this.traffic(f, u); if (L < 3.1) this.roof(open, u);
    if (this.cm) { this.cp.use(u); this.cm.draw(); }
    if (L < 3.5) { gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.depthMask(false); this.sp.use({ ...u, uA: smooth(3.5, 3.2, L) * smooth(2.3, 2.6, L) }); this.st.draw(); gl.depthMask(true); gl.disable(gl.BLEND); }
    gl.disable(gl.CULL_FACE);
  },
  roof(open, u) {                                     // four telescoping panels a side
    const a = []; for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const w = HOLE[0] / 8, t = smooth(0, 1, clamp(open * 1.5 - (3 - i) * .12, 0, 1)), x = s * ((i + .5) * w * 2 * (1 - t) + (HOLE[0] + w * 1.05 + (3 - i) * .012) * t); a.push(x, ROOF + .006 + (3 - i) * .0065 * (.15 + .85 * t), 0, .002, w * 1.02, .0032, HOLE[1] * 1.03, rot(), .24, .24, .39, .2, .5, 6, .3, 0); }
    for (const s of [-1, 1]) a.push(0, ROOF + .005, s * HOLE[1] * 1.05, .002, 1.02, .008, .008, rot(), .5, .5, .52, .7, .35, 0, .3, 0);
    this.pan.mesh.update(new Float32Array(a)); this.pan.draw();
  },
  traffic(f, u) {                                     // drawn about twice life size from afar, or the flow could not be seen
    const L = f.L, K = 1 + 1.25 * smooth(2.65, 3.0, L) + 1.2 * smooth(3.05, 3.7, L), wide = u.uWide, A = this.ca, G = this.ga, back = .20 * K, fore = .085 * K; let j = 0, g = 0;
    for (const m of this.mv) { const o = m.o, c = o.c, S = o.s; let s = (m.q + f.t * m.v) % S; const fade = Math.min(1, s / .25, (S - s) / .25); if (m.dir < 0) s = S - s; let i = m.i; if (i >= c.length - 1 || c[i] > s) i = 0; while (i < c.length - 2 && c[i + 1] < s) i++; m.i = i; const p = o.p, t = (s - c[i]) / (c[i + 1] - c[i] || 1); let ux = p[i * 2 + 2] - p[i * 2], uz = p[i * 2 + 3] - p[i * 2 + 1]; const d = Math.hypot(ux, uz) || 1, x0 = p[i * 2] + ux * t, z0 = p[i * 2 + 1] + uz * t; ux *= m.dir / d; uz *= m.dir / d; const e = o.w * wide * m.e, x = x0 - uz * e, z = z0 + ux * e, y = rot(Math.atan2(ux, uz)), k = K * fade, big = m.h > .84, C = m.c;
      if (big) { A.set([x, .019 * k, z, 0, .0125 * k, .0155 * k, .048 * k, y, C[0], C[1], C[2], .1, .4, 0, m.h, 0, x + ux * .060 * k, .013 * k, z + uz * .060 * k, 0, .0118 * k, .010 * k, .011 * k, y, .62, .63, .64, .2, .2, 0, m.h, 0], j); }
      else A.set([x, .0075 * k, z, 0, .0092 * k, .0045 * k, .0225 * k, y, C[0], C[1], C[2], .2, .2, 0, m.h, 0, x - ux * .002 * k, .0142 * k, z - uz * .002 * k, 0, .0076 * k, .0030 * k, .0115 * k, y, C[0] * .25 + .02, C[1] * .25 + .025, C[2] * .25 + .03, 0, .1, 0, m.h, 0], j); j += 32;
      const l = big ? .07 : .022; G.set([x, z, ux, uz, back + l * k, fore + l * k, .017 * K, fade], g); g += 8; }
    this.car.mesh.update(A); this.car.draw(); this.gl.update(G); gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false); this.gp.use({ ...u, uLen: [back + .022 * K, fore + .022 * K], uA: smooth(2.5, 2.85, L) }); this.gl.draw(); gl.depthMask(true); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.BLEND); gl.enable(gl.CULL_FACE); this.p.use(u);
  },
};
