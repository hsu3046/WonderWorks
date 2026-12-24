// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Wiring, transistor, crystal, atom, nucleus, proton, quark.
import { gl, Program, Mesh, V, target, tex2D, fullscreen, FSV, roundedBoxGeo, quadGeo, rng, smooth, mix } from './gl.js';
import { NOISE, LIGHT, BOXV, HM } from './chunks.js';
import { Batch, heightMap, prepass, srgb } from './macro.js';

const DARK = { uKd: V.norm([-.42, .78, .40]), uKl: [1.9, 1.85, 1.8], uKc: [2.6, 2.5, 2.4], uKs: .90, uE0: [.012, .014, .020], uE1: [.085, .10, .135], uE2: [.26, .30, .38] };

// ---------- copper wiring: a stepped pit through fourteen metal layers ----------
// pitch, thickness, bottom height in micrometres; direction alternates
const METAL = [[.030, .022, .072], [.042, .030, .122], [.042, .030, .184], [.048, .036, .246], [.080, .060, .33], [.080, .060, .46], [.080, .060, .59], [.13, .10, .73], [.13, .10, .94], [.25, .20, 1.18], [.25, .20, 1.60], [.72, .60, 2.10], [.72, .60, 3.30], [3.6, 2.0, 4.70]];
const TOP = METAL.map(m => m[2] + m[1]), HOLE = METAL.map((m, i) => 1.12 * (m[2] + m[1]) + .012 + m[0] * .22);
const WIRE_F = NOISE + LIGHT + `
in vec3 vP,vN,vL;flat in vec3 vH;flat in vec4 vC,vM;out vec4 o;uniform float uY[14],uW[14],uOpen;
void main(){vec3 N=normalize(vN),V=normalize(uCam-vP),a=vC.rgb,em=vec3(0.);float ro=vM.x,mt=vC.a;int k=int(vM.y+.5);float fp=length(fwidth(vP));
  if(k==3){float m0=max(abs(vP.x),abs(vP.z)),R=uOpen*.172;if(m0<R){o=vec4(0.);return;}em=vec3(.35,.70,1.)*exp((R-m0)*90.)*step(.001,uOpen)*1.6;}
  float m=max(abs(vP.x),abs(vP.z)),oc=0.,sh=1.;
  for(int i=0;i<14;i++){float H=uY[i]-vP.y;if(H<uY[i]*.012)continue;float d=max(uW[i]-m,0.);oc=max(oc,H/sqrt(H*H+d*d*1.4));vec2 q=abs(vP.xz+uKd.xz*H/uKd.y);sh*=smoothstep(-.10,.10,(uW[i]-max(q.x,q.y))/(H+.004));}
  float ao=1.-.66*oc;
  if(k==1){ // a signal runs along some wires
    bool lx=vH.x>vH.z;float ww=lx?vH.z:vH.x,ax=lx?vP.x:vP.z,cr=lx?vP.z:vP.x;float id=floor(cr/(ww*4.)+.5)+floor(vP.y*31.)*17.;float h=h11(id*3.7+5.),ph=ax/(ww*64.)*(h<.5?1.:-1.)-uT*(.22+.2*h)+h*9.,f=fract(-ph),on=step(.66,h21(vec2(id,floor(-ph))));
    em=mix(vec3(.30,.72,1.),vec3(1.,.80,.45),step(.5,fract(h*13.)))*on*exp(-f*64.*.22)*smoothstep(1.,.985,f)*2.3;}
  if(k==1){ // copper with a liner and polishing texture
    vec2 u=vH.x>vH.z?vL.xz:vL.zx,h=vH.x>vH.z?vH.xz:vH.zx;float w=h.y;float e=(w-abs(u.y))/w;float n=vn(vP.xz/w*1.3+vM.z*40.);a*=.84+.30*n;ro+=.10*(vn(vP.xz/w*4.)-.5);if(N.y>.6){float t=clamp(u.y/w,-1.,1.);vec2 k=vH.x>vH.z?vec2(0.,1.):vec2(1.,0.);N=normalize(N+vec3(k.x,0.,k.y)*(t*.34+.10*(vn(vP.xz/w*.9)-.5))+vec3(k.y,0.,k.x)*.10*(vn(vP.xz/w*.7+9.)-.5));}
    a=mix(a,vec3(.42,.44,.50),(1.-smoothstep(.10,.10+fp/w,e))*step(.6,N.y));}
  else if(k==2){a*=.8+.4*vn(vP.xz*3./max(vH.y,.02));float g=(vP.y-vM.w)/max(vH.y*2.,1e-3);a*=1.+.5*step(abs(g-.02),.02);}
  vec3 c=shade(N,V,a,mt,ro,ao,sh)+em;o=vec4(c,1.);}`;
export const wires = {
  id: 'wires', U: 1e-6, w: L => (L < -4.15 ? 1 : 0) * smooth(-7.1, -6.86, L), far: 60, target: L => [0, 6.7 * smooth(-5.2, -4.6, L), 0],
  init() {
    const B = new Batch(roundedBoxGeo(1)), r = rng(5), cu = srgb(247, 168, 126), co = srgb(168, 186, 204);
    METAL.forEach(([p, t, y], i) => {
      const w = p * .5, h = HOLE[i], out = i === 13 ? 42 : HOLE[i + 1] + p * 1.5 + (METAL[i + 1][0]) * .3, y0 = i ? TOP[i - 1] - .001 : .045, y1 = y + t * .965, metal = i < 2 ? co : cu, alongX = i % 2 === 0;
      const sc = i % 2 ? [.030, .042, .064] : [.022, .032, .052], sb = (cx, cz, hx, hz) => B.add([cx, (y0 + y1) / 2, cz], [hx, (y1 - y0) / 2, hz], { r: t * .02, k: 2, c: sc, ro: .16, g: y0 });
      const q = (out - h) / 2, m = (out + h) / 2; sb(-m, 0, q, out); sb(m, 0, q, out); sb(0, -m, h, q); sb(0, m, h, q);
      const put = (a, b, u) => { if (b - a < w * .8) return; const c = (a + b) / 2, l = (b - a) / 2; B.add(alongX ? [c, y + t / 2, u] : [u, y + t / 2, c], alongX ? [l, t / 2, w / 2] : [w / 2, t / 2, l], { r: w * .09, k: 1, c: metal, m: 1, ro: .24 + r() * .06 }); };
      const n = Math.floor(out / p);
      for (let j = -n; j <= n; j++) {
        const u = j * p; if (Math.abs(u) > out - w) continue; const inside = Math.abs(u) < h + w * .5;
        let a = -out; while (a < out) { const len = p * (i === 13 ? 40 : 5 + r() * 26), b = Math.min(out, a + len), a1 = a + (r() < .3 ? p * .5 : 0); if (!inside) put(a1, b - p * .35, u); else { put(a1, Math.min(b - p * .35, -h - .0), u); put(Math.max(a1, h), b - p * .35, u); } a = b; }
        if (inside) for (const s of [-1, 1]) { const g = i === 13 ? 1 : .9; if (r() < .9) put(s > 0 ? h - p * .12 : -h - p * (2 + r() * 3), s > 0 ? h + p * (2 + r() * 3) : -h + p * .12, u); if (r() < .42 && i) B.add(alongX ? [s * (h - p * .02), (TOP[i - 1] + y) / 2, u] : [u, (TOP[i - 1] + y) / 2, s * (h - p * .02)], [w * .40, (y - TOP[i - 1]) / 2 + t * .02, w * .40], { r: w * .12, k: 1, c: metal, m: 1, ro: .26 }); }
        else if (i && r() < .16) for (const s of [-1, 1]) B.add(alongX ? [s * (Math.abs(u) + p), y - t * .02, u] : [u, y - t * .02, s * (Math.abs(u) + p)], [w * .4, t * .1, w * .4], { r: w * .1, k: 1, c: metal, m: 1 });
      }
    });
    B.add([0, .02, 0], [.17, .02, .17], { r: .001, k: 3, c: [.03, .042, .062], ro: .2 });
    this.b = B.build(); this.p = new Program(BOXV, WIRE_F); return [this.p];
  },
  draw(c, f) { this.p.use({ ...c, ...DARK, uOpen: smooth(-5.8, -6.5, f.L), uE1: [.13, .15, .19], uE2: [.62, .66, .76], uKl: [2.3, 2.2, 2.05], uY: new Float32Array(TOP), uW: new Float32Array(HOLE) }); gl.enable(gl.CULL_FACE); this.b.draw(); gl.disable(gl.CULL_FACE); },
};

// ---------- gate-all-around transistor, unit 10 nm ----------
const FET_F = NOISE + LIGHT + HM + `
in vec3 vP,vN,vL;flat in vec3 vH;flat in vec4 vC,vM;out vec4 o;uniform float uOn,uDis;
vec3 grain(vec2 p){vec2 i=floor(p),f=fract(p);float d=9.,e=9.;vec2 b=i;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 g=vec2(x,y),q=g+h22(i+g)-f;float l=dot(q,q);if(l<d){e=d;d=l;b=i+g;}else if(l<e)e=l;}return vec3(h22(b+7.),sqrt(e)-sqrt(d));}
void main(){vec3 N=normalize(vN),V=normalize(uCam-vP),a=vC.rgb;float ro=vM.x,mt=vC.a;int k=int(vM.y+.5);float fp=length(fwidth(vP));vec3 em=vec3(0.);
  if(k==4&&uDis>0.){vec3 q=floor(vP/vec3(.0384,.0272,.0384));float t=uDis*1.5-length(vP*vec3(1.,1.2,.45))*.55-.25*h21(q.xy+q.z*7.3);if(t>0.){o=vec4(0.);return;}em+=vec3(.30,.66,1.4)*exp(t*20.)*1.7;}
  if(k==1||k==4){float q=abs(N.y)>.6?vP.z:vP.y;if(abs(N.x)<.5){float ln=floor(q/.115),h=h11(ln*3.3+floor(vP.z*.4)*7.),X=vP.x*.42-uT*(.55+.5*h)+h*7.,f=fract(X);float e=exp(-pow((f-.5)*(f<.5?7.:20.),2.)-pow((fract(q/.115)-.5)*3.4,2.));em+=vec3(.42,.82,1.5)*e*uOn*2.2*step(.30,h11(floor(X)*1.7+ln*5.1));}}
  if(k==4)k=1;
  if(k==1){ // silicon: atomic rows resolve as the camera closes in
    vec3 n=abs(N);vec2 u=n.x>.6?vP.zy/vec2(.0384,.0272):n.y>.6?vP.xz/vec2(.0384,.0384):vP.xy/vec2(.0384,.0272);u.x+=.5*mod(floor(u.y+.5),2.);vec2 q=fract(u+.5)-.5;float d=exp(-dot(q,q)*14.);float vis=smoothstep(.026,.008,fp);a*=mix(1.,.45+1.5*d,vis*.75);ro=mix(ro,.45,vis);}
  else if(k==2){a*=.86+.28*fbm(vP.xz*1.7+vP.y*1.9);}
  else if(k==3){vec2 q=abs(N.x)>.6?vP.zy:abs(N.y)>.6?vP.xz:vP.xy;vec3 g=grain(q*vec2(7.5,5.)),g2=grain(q*17.);float s=smoothstep(.12,.015,fp),st=vn(vec2(q.x*26.,q.y*1.6));N=normalize(N+(vec3(g.x,g.y,g.x*g.y*2.)-.5)*.15*s+(vec3(g2.x,g2.y,g2.y)-.5)*.06*s);a*=mix(1.,.93+.10*g.x+.05*g2.x,s)*(.93+.12*st);a*=1.-.10*(1.-smoothstep(.0,.10,g.z))*s;ro+=.12*(g.y-.5)*s;vec2 dg=max(vec2(abs(mod(vP.z+2.75,5.5)-2.75)-1.62,abs(vP.y)-1.8),0.);em+=vec3(1.,.58,.20)*uOn*exp(-length(dg)*3.2)*.42*step(vP.y,3.4);}
  float ao=hao(vP,N,5.),sh=hsh(vP,N,uKd,7.);
  vec3 c=shade(N,V,a,mt,ro,ao,sh)+em;if(k==2&&vC.r+vC.g>.25)c+=a*uOn*.22;
  float d=length(vP.xz);c*=mix(1.,.25,smoothstep(12.,26.,d));o=vec4(c,1.);}`;
export const fet = {
  id: 'fet', U: 1e-8, w: L => (L < -5.75 ? 1 : 0) * smooth(-9.02, -8.78, L), far: 60, target: () => [0, 0, 0],
  init() {
    const B = new Batch(roundedBoxGeo(2)), A = (x0, x1, y0, y1, z0, z1, o) => B.add([(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], [(x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2], o);
    const si = { c: srgb(132, 164, 200), m: .25, ro: .30, r: .10, k: 1 }, hk = { c: srgb(168, 206, 212), ro: .30, r: .16 }, tin = { c: srgb(222, 172, 92), m: .7, ro: .46, r: .24, k: 3 }, wf = { c: srgb(178, 186, 200), m: .85, ro: .34, r: .06, k: 3 };
    const sp = { c: srgb(116, 108, 150), ro: .35, r: .03 }, epN = { c: srgb(84, 172, 152), ro: .30, r: .34, k: 2 }, epP = { c: srgb(218, 118, 92), ro: .30, r: .34, k: 2 }, ct = { c: srgb(196, 204, 216), m: .8, ro: .30, r: .05, k: 3 }, ox = { c: srgb(48, 66, 96), ro: .18, r: .03, k: 2 }, sub = { c: srgb(96, 126, 160), m: .2, ro: .35, r: .02, k: 2 }, cap = { c: srgb(74, 78, 112), ro: .3, r: .04 };
    const CG = 4.8, G0 = -1.5, CUT = -1.1, ZB = -5.5, rows = [-22, -16.5, -11, -5.5, 0, 5.5, 11, 16.5], Y = [-1.2, 0, 1.2], ep = z => (Math.round(z / 5.5) & 1 ? epP : epN);
    // ground: silicon with oxide trenches
    A(-30, 20, -9, -5.4, -26, 22, sub); for (const z of rows) { A(-30, 20, -5.5, -2.15, z - 1.25, z + 1.25, { ...sub, r: .05 }); A(-30, 20, -5.45, -2.28, z + 1.25, z + 4.25, ox); }
    const region = (x) => x <= CUT ? [-26, 19] : [-26, ZB];       // solid z-range at a given x
    for (let k = -5; k <= 3; k++) {
      const g = G0 + k * CG, cut = k === 0, z0 = -26, z1 = k <= 0 ? 19 : ZB, x1 = g + .8;
      const seg = cut ? [[g - .8, CUT, ZB, z1], [g - .8, x1, z0, ZB]] : [[g - .8, x1, z0, z1]];
      for (const [a, b, c, d] of seg) { A(a, b, -2.15, 3.4, c, d, wf); A(a, b, 3.42, 4.05, c, d, cap); }
      const S = cut ? [[g - 1.3, g - .8, z0, z1], [g + .8, g + 1.3, z0, ZB]] : [[g - 1.3, g - .8, z0, z1], [g + .8, g + 1.3, z0, z1]]; for (const [a, b, c, d] of S) A(a, b, 1.48, 4.1, c, d, sp), A(a, b, -2.15, 1.5, c, d, { ...sp, c: srgb(98, 92, 130) });
      // source and drain between this gate and the next
      const a = g + 1.3, b = g + CG - 1.3, zt = k < 0 ? 19 : ZB; A(a, b, -2.2, 3.0, -26, zt - .06, ox);
      for (const z of rows) { if (z > zt) continue; const e = Math.min(z + 1.75, zt), s = ep(z); A(a, b, -2.3, 2.15, z - 1.75, e, s); A(a + .28, b - .28, 2.05, 4.35, z - 1.5, Math.min(z + 1.5, zt), ct); A(a + .2, b - .2, 1.98, 2.16, z - 1.55, Math.min(z + 1.55, zt) + .01, { c: srgb(150, 140, 190), m: .8, ro: .3, r: .03 }); }
      // section facing +z at the back wall: sheets run through gate and spacers
      if (k >= 0) for (const y of Y) { const f = ZB; A(g - 1.32, g + 1.32, y - .25, y + .25, f - .5, f + .10, { ...si, r: .05 }); A(g - .8, g + .8, y - .42, y + .42, f - .5, f + .06, { ...hk, r: .05 }); A(g - .8, g + .8, y - .56, y + .56, f - .5, f + .035, { ...tin, r: .06 }); }
    }
    // section facing +x: each row shows three sheets wrapped by oxide, liner and metal
    for (const z of rows) { if (z < ZB + 1) continue; const hero = z === 0;
      for (const y of Y) { const e = hero ? 0 : CUT + .16; A(-2.3, e, y - .25, y + .25, z - 1.25, z + 1.25, { ...si, r: hero ? .045 : .09, k: hero && y === 0 ? 4 : 1 }); A(-2.3, CUT + (hero ? .34 : .11), y - .42, y + .42, z - 1.42, z + 1.42, hk); A(-2.3, CUT + (hero ? .17 : .06), y - .58, y + .58, z - 1.58, z + 1.58, tin); } }
    for (const z of [11, 16.5]) for (let k = 0; k < 2; k++) { const x = -.35 + k * CG; A(x, x + 1.9, -2.3, k ? .4 : 1.7, z - 1.6, z + 1.6, { ...ep(z), r: .42 }); }
    // first wires overhead, kept to the far side
    for (let i = 0; i < 5; i++) A(-30, 20, 5.3, 6.6, -9.4 - i * 3, -7.9 - i * 3, { ...ct, c: srgb(190, 200, 214), r: .12 }); for (let k = -5; k <= 3; k++) for (let i = 0; i < 5; i += 1 + (k & 1)) A(G0 + k * CG + 1.9, G0 + k * CG + 2.9, 4.3, 5.35, -9.2 - i * 3, -8.1 - i * 3, ct);
    for (let i = 0; i < 4; i++) A(-30, -9.5, 5.3, 6.6, -5 + i * 6 - .8, -5 + i * 6 + .8, { ...ct, c: srgb(190, 200, 214), r: .12 });
    this.b = B.build(); this.p = new Program(BOXV, FET_F); return [this.p];
  },
  prep() { this.h ||= heightMap([this.b], 0, 0, 24, -9, 2048); },
  draw(c, f) { gl.enable(gl.CULL_FACE); prepass({ ...c, uSink: 0 }, [this.b]); this.p.use({ ...c, uOn: gate(f.t), uDis: smooth(-7.72, -8.5, f.L), ...DARK, uKd: V.norm([.58, .70, .42]), uKl: [1.8, 1.75, 1.7], uE0: [.05, .055, .07], uE1: [.26, .285, .34], uE2: [.50, .54, .62], ...this.h }); gl.enable(gl.CULL_FACE); this.b.draw(); gl.disable(gl.CULL_FACE); },
};

// the gate opens and closes the channel every few seconds
export const gate = t => { const s = t / 5.2 - Math.floor(t / 5.2); return smooth(.06, .14, s) * smooth(.70, .60, s); };

// ---------- silicon crystal ----------
const A0 = .5431, C45 = Math.SQRT1_2;
export const BONDS = [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]].map(d => { const [x, y, z] = d.map(v => v * A0 / 4); return [(x - z) * C45, y, (x + z) * C45]; });
const SPHV = `in vec2 aP;in vec4 i0,i1;out vec3 vP;flat out vec4 vS,vI;
uniform vec3 uDir;uniform float uCone,uBall;
void main(){vec3 c=i0.xyz;float r=i0.w*uBall;vec3 j=sin(uT*vec3(23.,19.,27.)*.35+i1.x*vec3(61.,47.,83.))*.0062;c+=j;
  float al=dot(c,uDir),pe=length(c-uDir*al);float cut=al>.03?smoothstep(.55,.85,pe/max(al*.62+.05,1e-3)):1.;r*=mix(1.,cut,uCone);
  vec3 w=uCam-c;float d=length(w);w/=d;vec3 x=normalize(cross(vec3(0.,1.,0.),w)),y=cross(w,x);float s=r*1.04/sqrt(max(1.-r*r/(d*d),.05));vS=vec4(c,r);vI=i1;vP=c+(x*aP.x+y*aP.y)*s;gl_Position=r>1e-5?uVP*vec4(vP,1.):vec4(2.,2.,2.,1.);}`;
const SPHF = NOISE + LIGHT + `in vec3 vP;flat in vec4 vS,vI;out vec4 o;uniform float uDis;
void main(){vec3 rd=normalize(vP-uCam),oc=uCam-vS.xyz;float b=dot(oc,rd),q=length(oc-rd*b),e=uPx*-b;float cov=clamp((vS.w-q)/e+.5,0.,1.);if(cov<=0.)discard;float h=sqrt(max(vS.w*vS.w-q*q,0.));vec3 P=uCam+rd*(-b-h),N=normalize(P-vS.xyz);
  vec3 V=-rd;float nv=max(dot(N,V),0.);float foc=vI.y;
  vec3 a=vec3(.16,.27,.42)*(.92+.16*vI.x);vec3 c=shade(N,V,a,.35,.30,1.,1.);
  float wrap=pow(max(dot(N,uKd)*.5+.5,0.),2.);c+=vec3(.05,.16,.34)*wrap*.55;c+=vec3(.10,.30,.62)*pow(1.-nv,3.)*.55;
  float dep=length(vS.xyz);c*=mix(1.,.16,smoothstep(1.2,8.,dep))*mix(1.,smoothstep(-1.2,.35,vS.y)*.55+.45,.6);
  
#ifdef EXACT
  vec4 cp=uVP*vec4(P,1.);gl_FragDepth=clamp(cp.z/cp.w*.5+.5,0.,1.);
#endif
  float al=cov;if(uDis>0.){float n=vn(N.xy*4.+vI.x*40.)*.5+vn(N.yz*9.+vI.x*17.)*.32+vn(N.zx*21.)*.18,t=uDis*1.75-n-min(dep,.6);if(t>0.)discard;c+=vec3(.35,.72,1.5)*exp(t*11.)*1.5;}
  o=vec4(c*al,al);}`;
const BONDF = LIGHT + `in vec3 vP,vN,vL;flat in vec3 vH;flat in vec4 vC,vM;out vec4 o;uniform float uA;void main(){vec3 N=normalize(vN),V=normalize(uCam-vP);vec3 c=shade(N,V,vec3(.13,.21,.33),.5,.34,1.,1.);float dep=length(vP);c*=mix(1.,.16,smoothstep(1.2,8.,dep));c+=vec3(.10,.30,.60)*pow(1.-max(dot(N,V),0.),2.)*.5;o=vec4(c*uA,uA);}`;
const BONDV = `in vec3 aP,aN;in vec4 i0,i1,i2,i3;out vec3 vP,vN,vL;flat out vec3 vH;flat out vec4 vC,vM;uniform vec3 uDir;uniform float uCone;
void main(){vec3 c=i0.xyz,d=i1.xyz;float al=dot(c,uDir),pe=length(c-uDir*al);float cut=al>.03?smoothstep(.55,.85,pe/max(al*.62+.05,1e-3)):1.;float r=i0.w*mix(1.,cut,uCone);vec3 x=normalize(cross(d,vec3(.31,.9,.2))),z=cross(x,normalize(d));vN=normalize(x*aP.x+z*aP.z);vP=c+d*aP.y*.5+vN*r;vL=aP;vH=d;vC=i2;vM=i3;gl_Position=uVP*vec4(vP,1.);}`;
export const crystal = {
  id: 'crystal', U: 1e-9, w: L => L < -7.66 && L > -9.72 ? 1 : 0, far: 90, target: () => [0, 0, 0],
  init() {
    const r = rng(3), at = [], bo = [], fcc = [[0, 0, 0], [.5, .5, 0], [.5, 0, .5], [0, .5, .5]], n = 26;
    for (let i = -n; i <= n; i++) for (let j = -5; j <= 5; j++) for (let k = -n; k <= n; k++) for (const f of fcc) for (const b of [0, .25]) {
      const X = (i + f[0] + b) * A0, y = (j + f[1] + b) * A0, Z = (k + f[2] + b) * A0, x = (X - Z) * C45, z = (X + Z) * C45;
      const d = Math.hypot(x, y, z); if ((x > .02 && d > .25) || x < -9 || Math.abs(y) > 2.5 || Math.abs(z) > 12.5) continue;
      if (d > 3.2 && !(x > -.75 || Math.abs(y) > 1.9 || Math.abs(z) > 11.9)) continue;
      at.push(x, y, z, .1175, r(), d < .01 ? 1 : 0, 0, 0);
      if (d < 2.6 && b === 0) for (const e of BONDS) { const q = [x + e[0] / 2, y + e[1] / 2, z + e[2] / 2]; if ((d < .01 || x + e[0] < .02) && x < .02 && Math.abs(y + e[1]) < 2.5) bo.push(q[0], q[1], q[2], .0135, e[0], e[1], e[2], 0, 0, 0, 0, 0, 0, 0, 0, 0); }
    }
    this.at = new Mesh(...quadGeo(), new Float32Array(at), 2);
    const P = [], I = [], sg = 10; for (let y = -1; y < 2; y += 2) for (let i = 0; i <= sg; i++) P.push(Math.cos(i / sg * 6.2832), y, Math.sin(i / sg * 6.2832)); for (let i = 0; i < sg; i++) I.push(i, i + 1, i + sg + 2, i, i + sg + 2, i + sg + 1);
    this.bo = new Mesh({ aP: [3, new Float32Array(P)] }, new Uint16Array(I), new Float32Array(bo), 4);
    this.p = new Program(SPHV, SPHF); this.x = new Program(SPHV, '#define EXACT\n' + SPHF); this.q = new Program(BONDV, BONDF); return [this.p, this.x, this.q];
  },
  draw(c, f) {
    const cone = smooth(-8.6, -9.0, f.L), L = { ...DARK, uE1: [.10, .13, .19], uE2: [.34, .42, .56] };
    gl.enable(gl.BLEND);
    if (f.L < -8.5) { const a = smooth(-8.5, -8.75, f.L) * smooth(-9.5, -9.25, f.L); if (a < 1) gl.depthMask(false); this.q.use({ ...c, ...L, uDir: f.dir, uCone: cone, uA: a }); this.bo.draw(); gl.depthMask(true); }
    gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    (f.L < -8.48 && f.L > -9.65 ? this.x : this.p).use({ ...c, ...L, uDir: f.dir, uCone: cone, uBall: mix(1, .55, smooth(-8.5, -8.92, f.L)), uDis: smooth(-9.14, -9.66, f.L) }); this.at.draw();
    gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.disable(gl.BLEND);
  },
};

// ---------- silicon atom: electron density from Slater-type orbitals, unit 100 pm ----------
const BOHR = .529177, SHELL = [ // occupancy, n, effective charge (Clementi-Raimondi)
  [[2, 1, 13.575]], [[2, 2, 9.020], [6, 2, 9.945]], [[2, 3, 4.903], [2, 3, 4.285]]];
const slater = (r, n, z) => { const k = z / n / BOHR; return Math.pow(r * k, 2 * n - 2) * Math.exp(-2 * k * r) * k * k * k; };
const ATOMF = NOISE + `in vec2 vUv;out vec4 o;uniform sampler2D tP;uniform vec3 uX,uY,uZ,uB[4];uniform vec2 uTan;uniform vec4 uG;uniform float uNb,uSt,uRg;
void main(){vec2 p=(vUv*2.-1.)*uTan;vec3 rd=normalize(uX*p.x+uY*p.y-uZ);float t=-dot(uCam,rd);float b=length(uCam+rd*t);
  float u=(log(max(b,1e-5))/2.302585+5.)/6.;vec3 P=texture(tP,vec2(clamp(u,0.,1.),.5)).rgb;
  vec3 c=vec3(1.,.80,.56)*P.r*uG.x+vec3(.26,.62,1.)*P.g*uG.y+vec3(.16,.30,.78)*P.b*uG.z;
  if(uNb>0.)for(int i=0;i<4;i++){vec3 q=uCam-uB[i]*.5;float d=length(cross(q,rd));c+=vec3(.20,.44,.95)*exp(-d*d*5.5)*.11*uNb;q=uCam-uB[i];d=length(cross(q,rd));float v=(log(max(d,1e-4))/2.302585+5.)/6.;vec3 Q=texture(tP,vec2(v,.5)).rgb;c+=(vec3(.26,.62,1.)*Q.g*.30+vec3(.16,.30,.78)*Q.b*.13)*uNb;}
  float px=b/(length(uCam)*uPx);
  c+=uSt*(vec3(1.,.86,.66)*exp(-px*px*.16)*5.+vec3(1.,.62,.34)*.45/(1.+px*px*.06)+vec3(1.,.55,.3)*.030/(1.+px*.12));
  for(int k=1;k<6;k++){float R=pow(10.,-float(k));float d=abs(b-R)/(length(uCam)*uPx);float a=atan(dot(uCam+rd*t,uY),dot(uCam+rd*t,uX));float vis=smoothstep(.02,.08,R/(length(uCam)*uTan.y))*smoothstep(1.3,.7,R/(length(uCam)*uTan.y));c+=vec3(.55,.70,.90)*(1.-smoothstep(.4,1.3,d))*step(.38,fract(a*28.6479))*vis*.22*uRg;}
  c+=(h21(gl_FragCoord.xy)-.5)*.0016;o=vec4(max(c,0.),1.);}`;
const EPV = `in vec4 aP;out vec4 vK;uniform vec4 uG;
float h(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
void main(){float s=fract(aP.w),sh=floor(aP.w);float t=uT*(.35+.5*s)+s*97.,n=floor(t),l=fract(t);float r=length(aP.xyz);
  float z=h(n*7.13+s*611.)*2.-1.,a=h(n*3.71+s*223.)*6.2832;vec3 d=vec3(sqrt(1.-z*z)*cos(a),z,sqrt(1.-z*z)*sin(a));vec3 p=sh>1.5?normalize(aP.xyz+d*.35*r)*r:d*r;
  gl_Position=uVP*vec4(p,1.);float D=length(p-uCam);float D0=length(uCam);
  gl_PointSize=clamp(uRes.y*.0042*D0/D,1.,9.);float fl=max(sin(3.1416*l),0.);
  vec3 k=sh<.5?vec3(1.,.80,.55)*uG.x:sh<1.5?vec3(.42,.76,1.)*uG.y:vec3(.36,.52,1.)*uG.z;vK=vec4(k*fl*smoothstep(.08,.45,D/D0),1.);}`;
const EPF = `in vec4 vK;out vec4 o;void main(){vec2 q=gl_PointCoord*2.-1.;float a=exp(-dot(q,q)*3.2);o=vec4(vK.rgb*a,0.);}`;
export const atom = {
  id: 'atom', U: 1e-10, w: L => (L < -9.08 ? 1 : 0) * smooth(-14.0, -13.6, L), far: 40, target: () => [0, 0, 0],
  init() {
    const N = 512, D = new Float32Array(N * 4); const max = [0, 0, 0];
    for (let i = 0; i < N; i++) { const b = 10 ** (-5 + 6 * i / (N - 1)); SHELL.forEach((sh, k) => { let s = 0; for (const [q, n, z] of sh) { let pz = 0; const e = n * n * BOHR / z * 7; for (let j = 0; j < 160; j++) { const zz = e * ((j + .5) / 160) ** 2, dz = e * 2 * ((j + .5) / 160) / 160; pz += slater(Math.hypot(b, zz), n, z) * dz; } s += q * pz; } D[i * 4 + k] = s; max[k] = Math.max(max[k], s); }); }
    for (let i = 0; i < N; i++) for (let k = 0; k < 3; k++) D[i * 4 + k] = Math.pow(D[i * 4 + k] / max[k], .92);
    this.t = tex2D(N, 1, gl.RGBA16F, gl.RGBA, gl.FLOAT, D);
    const r = rng(9), P = [], cnt = [2600, 9000, 15000];
    SHELL.forEach((sh, k) => { for (let i = 0; i < cnt[k]; i++) { const [, n, z] = sh[sh.length > 1 && r() < (k === 1 ? .75 : .5) ? 1 : 0]; let g = 0; for (let j = 0; j < 2 * n + 1; j++) g -= Math.log(1 - r()); const R = g * n * BOHR / z / 2; let d; for (; ;) { const u = r() * 2 - 1, a = r() * 6.2832, s = Math.sqrt(1 - u * u); d = [s * Math.cos(a), u, s * Math.sin(a)]; if (k < 2) break; let m = -1; for (const e of BONDS) m = Math.max(m, V.dot(d, V.norm(e))); if (r() < .15 + .85 * Math.max(0, m) ** 4) break; } P.push(d[0] * R, d[1] * R, d[2] * R, k + r() * .999); } });
    this.m = new Mesh({ aP: [4, new Float32Array(P)] });
    this.B = new Float32Array(BONDS.flat().map(v => v * 10)); this.p = new Program(FSV, ATOMF); this.q = new Program(EPV, EPF); return [this.p, this.q];
  },
  draw(c, f) {
    const L = f.L, G = [mix(.34, .006, smooth(-10.55, -11.75, L)) * smooth(-9.7, -10.5, L), mix(.44, .006, smooth(-9.85, -11.0, L)), mix(.15, .003, smooth(-9.7, -10.5, L)), 0];
    gl.disable(gl.DEPTH_TEST);
    this.p.use({ ...c, tP: this.t, uX: f.right, uY: f.up, uZ: f.dir, uTan: f.tan, uB: this.B, uNb: smooth(-10.5, -9.95, L), uSt: smooth(-9.7, -10.3, L) * smooth(-14., -13.5, L) * mix(.35, 1, smooth(-10, -11.5, L)), uRg: smooth(-10.7, -11.3, L), uG: G }); fullscreen();
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); this.q.use({ ...c, uG: [.9 * smooth(-10.2, -10.9, L), .62, .50, 0] }); this.m.draw(gl.POINTS); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.BLEND);
  },
};

// ---------- nucleus: 14 protons and 14 neutrons, unit 1 fm ----------
const NUCV = `in vec2 aP;in vec4 i0,i1;out vec3 vP;flat out vec4 vS,vI;uniform vec3 uDir;uniform float uOpen;
void main(){vec3 c=i0.xyz;float s=i1.x;float me=step(.001,length(c));c+=me*.10*vec3(sin(uT*2.1+s*50.),sin(uT*1.7+s*90.),sin(uT*2.4+s*130.));
  float al=dot(c,uDir);vec3 pe=c-uDir*al;float f=smoothstep(-.6,.8,al)*uOpen*me;c+=normalize(pe+vec3(1e-3))*f*(2.3+.7*max(al,0.));
  float r=i0.w;vec3 w=uCam-c;float d=length(w);w/=d;vec3 x=normalize(cross(vec3(0.,1.,0.),w)),y=cross(w,x);vS=vec4(c,r);vI=i1;vP=c+(x*aP.x+y*aP.y)*r*1.12/sqrt(max(1.-r*r/(d*d),.05));gl_Position=uVP*vec4(vP,1.);}`;
const NUCF = NOISE + LIGHT + `in vec3 vP;flat in vec4 vS,vI;out vec4 o;uniform float uIn;uniform mat4 uPV;
void main(){vec3 rd=normalize(vP-uCam),oc=uCam-vS.xyz;float b=dot(oc,rd),q=length(oc-rd*b),e=uPx*-b,q0=q;float cov=clamp((vS.w-q)/e+.5,0.,1.);if(cov<=0.)discard;float h=sqrt(max(vS.w*vS.w-q*q,0.));vec3 P=uCam+rd*(-b-h),N=(P-vS.xyz)/vS.w,V=-rd;
  float pr=vI.y,nv=max(dot(N,V),0.);vec3 s=N*2.4+vI.x*37.;s.x+=uT*.35;float n=fbm(s.xy+s.z)*.5+fbm(s.yz*1.3-s.x+4.)*.5;
  vec3 a=pr>.5?mix(vec3(.62,.075,.035),vec3(.95,.27,.10),n):mix(vec3(.085,.12,.20),vec3(.24,.31,.44),n);
  vec3 c=shade(normalize(N+.35*(n-.5)),V,a,.0,.42,1.,1.)*.95;
  c+=(pr>.5?vec3(1.,.30,.10):vec3(.24,.42,.85))*(pow(1.-nv,2.6)*.75+.05);
  for(int i=0;i<3;i++){float t=uT*(1.3+.4*vI.x)+float(i)*2.094+vI.x*60.;vec3 k=.45*vec3(cos(t),sin(t*1.31+vI.x*9.),sin(t));vec3 w=oc-k;float d=length(cross(w,rd));c+=(pr>.5?vec3(1.,.62,.30):vec3(.55,.75,1.))*exp(-d*d*16.)*.50*nv;}
  float dep=length(vS.xyz);c*=mix(1.,.30,smoothstep(.5,-4.2,dot(vS.xyz,normalize(uCam))));
  float al=cov;if(dep<.01&&uIn>0.){float q=fbm(N.xy*3.+N.z*2.+uT*.05)*.6+fbm(N.yz*6.+3.)*.4,t=uIn*1.35-q-.12;if(t>0.){float rm=smoothstep(.955,.995,q0/vS.w)*cov;o=vec4(vec3(1.,.50,.20)*rm*1.1,rm*.8);vec4 cq=uVP*vec4(P,1.);gl_FragDepth=clamp(cq.z/cq.w*.5+.5,0.,1.);return;}else c+=vec3(1.,.62,.25)*exp(t*18.)*2.;}
  vec4 cp=uVP*vec4(P,1.);gl_FragDepth=clamp(cp.z/cp.w*.5+.5,0.,1.);o=vec4(c*al,al);}`;
export const nucleus = {
  id: 'nucleus', U: 1e-15, w: L => smooth(-13.3, -13.62, L) * smooth(-14.92, -14.66, L), far: 60, target: () => [0, 0, 0],
  init() {
    const r = rng(21), n = 28, p = [[0, 0, 0]]; for (let i = 1; i < n; i++) p.push([(r() - .5) * 6, (r() - .5) * 6, (r() - .5) * 6]);
    for (let k = 0; k < 900; k++) { for (let i = 1; i < n; i++) p[i] = V.mul(p[i], .985); for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { const d = V.sub(p[j], p[i]), l = V.len(d) || 1e-3; if (l < 1.72) { const m = V.mul(d, (1.72 - l) / l * .5); if (i) { p[i] = V.sub(p[i], m); p[j] = V.add(p[j], m); } else p[j] = V.add(p[j], V.mul(m, 2)); } } }
    this.radius = Math.max(...p.map(V.len)); const kind = [1]; while (kind.length < n) kind.push(kind.length % 2 ? 0 : 1);
    this.m = new Mesh(...quadGeo(), new Float32Array(p.flatMap((q, i) => [...q, .90, r(), kind[i], 0, 0])), 2); this.pos = p; this.kind = kind;
    this.p = new Program(NUCV, NUCF); return [this.p];
  },
  draw(c, f) { gl.enable(gl.BLEND); gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); this.p.use({ ...c, ...DARK, uE0: [.05, .03, .03], uE1: [.12, .11, .13], uE2: [.34, .34, .40], uDir: f.dir, uOpen: smooth(-13.95, -14.5, f.L), uIn: smooth(-14.2, -14.62, f.L) }); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); this.m.draw(gl.TRIANGLES, 1); gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); this.m.draw(); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.disable(gl.BLEND); },
};

// ---------- proton: three quarks held by a fluctuating gluon field ----------
export const QC = [.40, .12, -.24];
const offQ = L => smooth(-15.45, -14.8, L);    // the view slides from the proton's centre onto one quark
const PROF = NOISE + `in vec2 vUv;out vec4 o;uniform sampler3D tN;uniform vec3 uX,uY,uZ,uQ[3],uK[3],uC;uniform vec2 uTan;uniform vec3 uGn;
float sg(vec3 p,vec3 a,vec3 b){vec3 d=b-a;float h=clamp(dot(p-a,d)/dot(d,d),0.,1.);return length(p-a-d*h);}
void main(){vec2 s=(vUv*2.-1.)*uTan;vec3 rd=normalize(uX*s.x+uY*s.y-uZ),ro=uCam;vec3 oc=ro-uC;float R=1.12,b=dot(oc,rd),q=dot(oc,oc)-R*R,D=b*b-q;vec3 c=vec3(0.);float T=1.;
  if(D>0.){float h=sqrt(D),t0=max(-b-h,0.),t1=-b+h;if(t1>0.){const int N=40;float dt=(t1-t0)/float(N),t=t0+dt*h21(gl_FragCoord.xy+fract(uT)*61.);vec3 J=(uQ[0]+uQ[1]+uQ[2])/3.;
    for(int i=0;i<N;i++){vec3 p=ro+rd*t;float r=length(p-uC)/.92;float e=exp(-pow(r,7.)*1.25);
      vec3 w=p*.42+vec3(0.,uT*.012,uT*.008);float n=texture(tN,w).r;float m=texture(tN,p*.95-vec3(uT*.021,0.,uT*.015)+n*.25).r;float hf=texture(tN,p*2.9+vec3(uT*.05,0.,-uT*.04)+m*.3).r,h2=texture(tN,p*6.7-vec3(0.,uT*.08,uT*.05)+hf*.2).r;float rg=pow(1.-abs(2.*hf-1.),7.)*.9+pow(1.-abs(2.*h2-1.),9.)*.7*uGn.z;float f=smoothstep(.50,.80,n*.50+m*.42+hf*.12);
      float fl=min(sg(p,uQ[0],J),min(sg(p,uQ[1],J),sg(p,uQ[2],J)));float tu=exp(-fl*fl*150.)*(.45+1.1*m);
      vec3 em=mix(vec3(.10,.012,.02),vec3(.95,.27,.06),f)*(f*1.0+.08)*e+vec3(1.,.55,.20)*rg*(.10+.9*f+tu)*e*.85+vec3(1.,.62,.24)*tu*1.35*min(e*1.4,1.)+vec3(.02,.16,.22)*smoothstep(.62,.80,m)*e*1.6;
      c+=T*em*dt*1.75*uGn.x;T*=exp(-(f*.9+tu)*e*dt*1.5);t+=dt;}}}
  for(int i=0;i<3;i++){vec3 w=ro-uQ[i];float d=length(cross(w,rd)),z=-dot(w,rd);if(z>0.){float px=d/(z*uPx);float sc=(exp(-d*d*520.)*.55+exp(-d*d*70.)*.10)*uGn.y;c+=(uK[i]*(sc*1.5+.6/(1.+px*px*.10))+vec3(1.)*exp(-px*px*.18)*2.5)*mix(T,1.,.5);}}
  o=vec4(c,1.);}`;
let noise3 = null;
function noiseTex() {
  if (noise3) return noise3; const N = 32, r = rng(77), d = new Float32Array(N * N * N); const at = (x, y, z) => ((z & 31) * N + (y & 31)) * N + (x & 31);
  for (let o = 4; o <= 16; o *= 2) { const g = new Float32Array(o * o * o).map(() => r()), G = (x, y, z) => g[((z % o) * o + (y % o)) * o + (x % o)], a = 4 / o; for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const X = x * o / N, Y = y * o / N, Z = z * o / N, i = X | 0, j = Y | 0, k = Z | 0, s = t => t * t * (3 - 2 * t), u = s(X - i), v = s(Y - j), w = s(Z - k); let q = 0; for (let c = 0; c < 8; c++) q += G(i + (c & 1), j + (c >> 1 & 1), k + (c >> 2)) * (c & 1 ? u : 1 - u) * (c >> 1 & 1 ? v : 1 - v) * (c >> 2 ? w : 1 - w); d[at(x, y, z)] += q * a; } }
  let lo = 9, hi = 0; for (const v of d) { lo = Math.min(lo, v); hi = Math.max(hi, v); } const u8 = new Uint8Array(d.length).map((_, i) => (d[i] - lo) / (hi - lo) * 255);
  noise3 = gl.createTexture(); gl.bindTexture(gl.TEXTURE_3D, noise3); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage3D(gl.TEXTURE_3D, 0, gl.R8, N, N, N, 0, gl.RED, gl.UNSIGNED_BYTE, u8); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
  for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_3D, k, gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D, k, gl.REPEAT); return noise3;
}
const RGB = [[1, .20, .16], [.22, .92, .40], [.30, .46, 1]];
export function charges(t) { // colour charge swaps when a gluon is exchanged; always one of each
  const k = Math.floor(t / 1.7), u = smooth(.0, .22, t / 1.7 - k), P = [[0, 1, 2], [1, 0, 2], [1, 2, 0], [2, 1, 0], [2, 0, 1], [0, 2, 1]], a = P[k % 6], b = P[(k + 1) % 6]; return [0, 1, 2].map(i => RGB[a[i]].map((v, c) => mix(v, RGB[b[i]][c], u)));
}
export const proton = {
  id: 'proton', U: 1e-15, w: L => (L < -14.12 ? 1 : 0) * smooth(-16.1, -15.5, L), far: 60, target: L => V.mul(QC, offQ(L)),
  init() { this.n = noiseTex(); this.p = new Program(FSV, PROF); this.c = new Program(FSV, `in vec2 vUv;out vec4 o;uniform sampler2D tA;void main(){o=texture(tA,vUv);}`); return [this.p, this.c]; },
  quarks(t) { // the focus quark rests at the origin; the other two circle on the far side of the centre
    const n = V.norm(QC), u = V.norm(V.cross(n, [0, 1, 0])), v = V.cross(n, u), a = t * .5, r = .46 + .05 * Math.sin(t * .9), o = V.mul(QC, 1.42), k = V.add(V.mul(u, Math.cos(a) * r), V.mul(v, Math.sin(a) * r)); return [[0, 0, 0], V.add(o, k), V.sub(V.add(o, V.mul(n, .06 * Math.cos(t * .7))), k)];
  },
  prep(c, f, W, H) {
    const w = Math.max(64, W >> 1), h = Math.max(64, H >> 1); if (!this.rt || this.rt.w !== w || this.rt.h !== h) { this.rt && this.rt.free(); this.rt = target(w, h); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.rt.fb); gl.viewport(0, 0, w, h); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); const q = this.quarks(f.t); this.q = q;
    this.p.use({ ...c, tN: this.n, uX: f.right, uY: f.up, uZ: f.dir, uTan: f.tan, uQ: new Float32Array(q.flat()), uK: new Float32Array(charges(f.t).flat()), uC: QC, uGn: [mix(.13, 1, smooth(-16.2, -14.9, f.L)), smooth(-15.7, -14.9, f.L), smooth(-14.7, -15.2, f.L)] }); fullscreen();
  },
  draw(c) { gl.disable(gl.DEPTH_TEST); this.c.use({ tA: this.rt.t }); fullscreen(); },
};

// ---------- quark: a point at every scale, so the unit follows the zoom ----------
const DEC = 2.9;
const QPV = `in vec2 aP;in vec4 i0,i1;out vec2 vQ;out vec4 vK;uniform float uA;
void main(){float s=fract(i0.w-uL/${DEC});float R=pow(10.,mix(-1.7,1.2,s));float t=uT*(.5+i1.x*.7)+i1.y*20.,l=fract(t);vec3 a=normalize(vec3(sin(i1.x*91.+floor(t)*3.),cos(i1.y*57.+floor(t)*5.),sin(i1.y*33.+floor(t)*7.)));
  vec3 p=i0.xyz*R+a*i1.z*R*.13*sin(3.1416*l);float z=length(p-uCam);vec3 w=(uCam-p)/z,x=normalize(cross(vec3(0,1,0),w)),y=cross(w,x);float r=max(R*.017*(.4+i1.y),z*uPx*1.5);
  gl_Position=uVP*vec4(p+(x*aP.x+y*aP.y)*r,1.);vQ=aP;float f=pow(max(sin(3.1416*s),0.),.8)*max(sin(3.1416*l),0.)*smoothstep(.45,1.,z/length(uCam));
  vK=vec4((i1.w<.5?vec3(1.,.42,.22):i1.w<1.5?vec3(.42,.86,.66):vec3(.46,.62,1.))*f*uA*1.25,1.);}`;
const QPF = `in vec2 vQ;in vec4 vK;out vec4 o;void main(){float d=dot(vQ,vQ);if(d>1.)discard;o=vec4(vK.rgb*(exp(-d*5.)+.7*exp(-d*30.)),0.);}`;
const RBV = `in vec3 aP;out vec4 vK;out float vE;uniform float uA;uniform vec3 uCol;
vec3 pos(float j,float s){float R=pow(10.,mix(-1.9,1.35,s)),g=mix(-1.9,1.35,s)+uL;float a=j*2.39996+sin(g*2.1+j*1.7)*.85+sin(g*5.3+j*4.1+uT*.35)*.22,b=1.-2.*(j+.5)/26.,q=b/sqrt(1.-b*b)*.8+.62*sin(g*1.7+j*2.9)+.14*sin(g*6.1+j-uT*.4),z=q/sqrt(1.+q*q);float c=sqrt(1.-z*z);return vec3(c*cos(a),z,c*sin(a))*R;}
void main(){float j=aP.x,s=aP.y;vec3 p=pos(j,s),q=pos(j,min(s+.006,1.01));vec4 a=uVP*vec4(p,1.),b=uVP*vec4(q,1.);vec2 d=normalize((b.xy/max(b.w,1e-4)-a.xy/max(a.w,1e-4))*vec2(uRes.x/uRes.y,1.)+1e-6);vec2 n=vec2(-d.y,d.x)*vec2(uRes.y/uRes.x,1.);
  float g=mix(-1.9,1.35,s)+uL;float pu=pow(.5+.5*sin(g*7.+j*2.3-uT*1.6),3.);float w=(1.1+1.7*pu)*2./uRes.y*mix(.7,1.7,s);a.xy+=n*aP.z*w*a.w;gl_Position=a;vE=aP.z;
  vK=vec4((mod(j,3.)<.5?mix(vec3(.6),uCol,.8):vec3(1.,.46,.13))*(.05+.95*pu)*mix(1.5,.35,s)*pow(max(sin(3.1416*clamp(s,0.,1.)),0.),.6)*smoothstep(.5,1.,length(p-uCam)/length(uCam))*uA,1.);}`;
const RBF = `in vec4 vK;in float vE;out vec4 o;void main(){o=vec4(vK.rgb*exp(-vE*vE*2.5),0.);}`;
const QBF = NOISE + `in vec2 vUv;out vec4 o;uniform vec3 uCol;uniform vec2 uTan;uniform float uA;void main(){vec4 q=uVP*vec4(0.,0.,0.,1.);vec2 p=(vUv*2.-1.-q.xy/q.w)*uTan/uTan.y;float r=length(p),px=r*uRes.y*.5;float g=log(max(r,1e-4))*1.1-uL*2.3;vec2 a=vec2(atan(p.y,p.x)*1.5,g);
  vec3 c=uCol*(.55/(1.+px*px*.012)+.055/(1.+r*9.))+vec3(1.,.97,.92)*exp(-px*px*.10)*7.+vec3(.05,.018,.012)*exp(-r*1.6);
  c*=uA;c+=(h21(gl_FragCoord.xy)-.5)*.0016;o=vec4(max(c,0.),1.);}`;
export const quark = {
  id: 'quark', U: L => 10 ** L, w: L => smooth(-15.05, -15.75, L) * smooth(-19.7, -19.0, L), far: 60, target: L => V.mul(QC, offQ(L) * 10 ** (-15 - L)),
  init() {
    const r = rng(31), a = []; for (let i = 0; i < 520; i++) { const u = r() * 2 - 1, f = r() * 6.2832, s = Math.sqrt(1 - u * u), d = [s * Math.cos(f), u, s * Math.sin(f)], w = r(), x = r(), y = r(), k = Math.floor(r() * 3); a.push(...d, w, x, y, 1, k, ...d, w, x, y, -1, k); }
    this.m = new Mesh(...quadGeo(), new Float32Array(a), 2);
    const P = [], I = [], n = 150; for (let j = 0; j < 26; j++) for (let i = 0; i <= n; i++) { const b = P.length / 3; P.push(j, i / n, -1, j, i / n, 1); if (i < n) I.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
    this.r = new Mesh({ aP: [3, new Float32Array(P)] }, new Uint16Array(I));
    this.p = new Program(QPV, QPF); this.q = new Program(RBV, RBF); this.b = new Program(FSV, QBF); return [this.p, this.q, this.b];
  },
  draw(c, f) {
    const col = charges(f.t)[0], A = 1; gl.disable(gl.DEPTH_TEST); this.b.use({ ...c, uCol: col, uTan: f.tan, uA: A }); fullscreen();
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); this.q.use({ ...c, uCol: col, uA: .8 }); this.r.draw(); this.p.use({ ...c, uA: .8 }); this.m.draw(); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.BLEND);
  },
};
