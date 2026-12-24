// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Earth, fab campus, clean room, wafer and die.
import { gl, Program, Mesh, V, loadTex, target, fullscreen, FSV, smooth, rot } from './gl.js';
import { asset } from './assets.js';
import { NOISE, LIGHT, BOXV, HEIGHTF } from './chunks.js';

const LAT = 37.0349 * Math.PI / 180, LON = 127.0597 * Math.PI / 180, RE = 6.371;
export const ROOF = .85;                    // height of the roof the view enters, 100 m
export const tex = {};
const img = n => asset(n + '.webp');
export async function loadImages(step) {
  const L = [['earth', 'earth', { repeat: 1 }], ['mask', 'mask', { repeat: 1 }], ['p1', 'p1'], ['p2', 'p2'], ['cloud', 'cloud', { repeat: 1, gray: 1 }], ['p3', 'p3'], ['p4', 'p4'], ['p5', 'p5'], ['h2', 'h2', { gray: 1 }], ['h3', 'h3', { gray: 1 }]];
  let n = 0; await Promise.all(L.map(async ([k, f, o]) => { try { tex[k] = await loadTex(img(f), o); } catch (e) { console.warn(e); } step(++n / L.length, k); }));
}
let blank = null; export const T = k => tex[k] || (blank ||= (() => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([4, 10, 26, 255])); return t; })());

// ---------- box batches ----------
export class Batch {
  constructor(geo, flat) { this.geo = geo; this.a = []; this.flat = flat; }
  // centre, half size, radius, yaw, linear colour, metal, rough, kind, seed, glow
  add(c, h, o = {}) { const k = o.c || [.7, .7, .7]; this.a.push(c[0], c[1], c[2], this.flat ? 0 : o.r ?? .01, h[0], h[1], h[2], rot(o.yaw, o.tilt), k[0], k[1], k[2], o.m || 0, o.ro ?? .6, o.k || 0, o.s ?? Math.random(), o.g || 0); return this; }
  build() { this.mesh = new Mesh(this.geo[0], this.geo[1], new Float32Array(this.a), 4); this.a = null; return this; }
  draw(n) { if (this.mesh.count) this.mesh.draw(gl.TRIANGLES, n); }
}
export const srgb = (r, g, b) => [Math.pow(r / 255, 2.2), Math.pow(g / 255, 2.2), Math.pow(b / 255, 2.2)];

// draw depth first, then shade each visible pixel once
let depthProg = null;
export function prepass(c, list) {
  depthProg ||= new Program(BOXV, 'in vec3 vP;out vec4 o;void main(){o=vec4(0.);}');
  gl.colorMask(false, false, false, false); for (const b of list) { (b.depth || depthProg).use(c); b.draw(); } gl.colorMask(true, true, true, true); gl.depthFunc(gl.LEQUAL);
}
let heightProg = null;
export function heightMap(batches, cx, cz, half, floor, size = 1024) {
  heightProg ||= new Program(BOXV, HEIGHTF);
  const t = target(size, size, { depth: true, r16: true }); gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb); gl.viewport(0, 0, size, size);
  gl.clearColor(floor, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
  const o = { uVP: [1 / half, 0, 0, 0, 0, 0, -1 / 200, 0, 0, 1 / half, 0, 0, -cx / half, -cz / half, 0, 1], uSink: 0 };
  for (const b of batches) { (b.height || heightProg).use(o); b.draw(); }
  return { uHM: t.t, uHB: [cx, cz, half, floor] };
}

// ---------- Earth ----------
const EARTH_F = NOISE + `
in vec3 vP;out vec4 o;
uniform sampler2D tE,tC,tM,t1,t2,t3,t4,t5;uniform mat3 uR;uniform vec3 uS;uniform vec4 uHas;
vec3 atmoC(float s){return mix(vec3(1.,.32,.10),vec3(.22,.48,1.),smoothstep(-.12,.28,s));}
vec2 ll(vec3 e){return vec2(atan(e.y,e.x)/6.2831853+.5,.5-asin(clamp(e.z,-1.,1.))/3.14159265);}
vec4 pat(sampler2D t,vec2 q,float s,float lo){vec2 u=q/s;float m=max(abs(u.x),abs(u.y));float w=(1.-smoothstep(.36,.495,m+.03*(vn(u*22.)-.5)))*smoothstep(lo,lo-.45,uL);return w>0.?vec4(lin(texture(t,u+.5).rgb),w):vec4(texture(t,u+.5).rgb*0.,0.);}
void main(){
  vec3 c0=vec3(0.,-6.371,0.),n=normalize(vP-c0),V=normalize(uCam-vP);
  float st=length(n.xz),th=atan(st,n.y),k=st<2e-3?1.:th/st;vec2 q=vP.xz*k;
  vec3 e=uR*n;vec2 uv=ll(e),dx=dFdx(uv),dy=dFdy(uv);dx.x-=floor(dx.x+.5);dy.x-=floor(dy.x+.5);
  vec3 a=lin(textureGrad(tE,uv,dx,dy).rgb);vec3 mk=textureGrad(tM,uv,dx,dy).rgb;float wat=mk.b;
  a=mix(a*1.55,vec3(.006,.020,.052)+a*.8,wat);
  vec4 p=pat(t1,q,3.,7.25);p.rgb=mix(p.rgb*1.25,vec3(.006,.020,.052)+p.rgb*.8,smoothstep(.035,.012,p.r+p.g*.4));a=mix(a,p.rgb,p.a);
  p=pat(t2,q,.7,6.45);p.rgb=mix(p.rgb*1.15,vec3(.006,.022,.050)+p.rgb*.9,smoothstep(.03,.01,p.r+p.g*.4));a=mix(a,p.rgb,p.a);
  p=pat(t3,q,.19,5.75);a=mix(a,p.rgb,p.a);p=pat(t4,q,.024,4.85);a=mix(a,p.rgb,p.a);p=pat(t5,q,.004,4.05);p.rgb=mix(vec3(dot(p.rgb,vec3(.3,.5,.2))),p.rgb,.72)*.80;a=mix(a,p.rgb,p.a);
  float s=dot(n,uS),near=smoothstep(6.6,5.2,uL),day=mix(smoothstep(-.10,.22,s)*clamp(s*1.05+.18,0.,1.2),1.02,near);
  float cf=smoothstep(5.9,6.45,uL);
  vec2 cu=uv+vec2(uT*.00004,0.);float cl=textureGrad(tC,cu,dx,dy).r;float dt=smoothstep(7.0,6.3,uL);if(dt>0.&&cf>0.)cl=clamp(cl*mix(1.,.35+1.35*fbm(q*62.),dt*.8),0.,1.);
  vec3 es=uR*normalize(n+(uS-n*s)*.0045);float sh=textureLod(tC,ll(es)+vec2(uT*.00004,0.),1.).r;
  vec3 warm=mix(vec3(1.,.50,.26),vec3(1.,.97,.92),smoothstep(-.02,.34,s));
  vec3 col=a*day*warm*(1.-.62*sh*cf)*mix(1.,1.45,smoothstep(4.2,5.8,uL));
  vec3 h=normalize(uS+V);float fr=pow(1.-max(dot(n,V),0.),5.);
  float w2=wat*smoothstep(5.4,6.4,uL);
  col+=w2*(vec3(1.,.90,.72)*pow(max(dot(n,h),0.),22.)*.055*smoothstep(0.,.25,s)+vec3(.10,.20,.36)*fr*day)*(1.-cl*cf);
  float night=smoothstep(.06,-.16,s)*(1.-near);
  col+=vec3(1.,.66,.30)*pow(mk.r,1.35)*night*2.6*(1.-.8*cl)+a*.004*night;
  vec3 cc=vec3(.98,.99,1.)*warm*(smoothstep(-.12,.25,s)*(.30+.85*max(s,0.)))*1.18;
  col=mix(col,cc,clamp(cl*1.05,0.,1.)*cf);
  float nv=max(dot(n,V),0.),hz=1.-exp(-.085/max(nv,.045));float dd=smoothstep(-.18,.30,s);
  col=mix(col,atmoC(s)*dd*.95,hz*mix(.05,1.,smoothstep(4.4,6.8,uL))*dd);
  float ds=length(vP-uCam);col=mix(col,vec3(.52,.62,.74),(1.-exp(-pow(ds*1e4/900.,1.5)))*.5*smoothstep(5.2,4.3,uL));
  o=vec4(col,1.);}`;
const ATMO_F = `in vec3 vP;out vec4 o;uniform vec3 uS;
void main(){vec3 rd=normalize(vP-uCam),ro=uCam-vec3(0.,-6.371,0.);float t=-dot(ro,rd);if(t<0.)discard;vec3 c=ro+rd*t;float b=length(c)/6.371,h=max(b-1.,0.);float s=dot(normalize(c),uS);
float d=exp(-h/.0085)*.95+exp(-h/.028)*.22;vec3 k=mix(vec3(1.,.30,.09),vec3(.20,.47,1.),smoothstep(-.10,.26,s+h*3.));o=vec4(k*d*smoothstep(-.24,.22,s)*1.25,0.);}`;
const STAR_F = NOISE + `in vec2 vUv;out vec4 o;uniform vec3 uX,uY,uZ;uniform vec2 uTan;uniform float uA;
void main(){vec2 p=(vUv*2.-1.)*uTan;vec3 d=normalize(uX*p.x+uY*p.y-uZ);vec3 c=vec3(0.);
for(int k=0;k<2;k++){float S=k==0?46.:120.;vec3 g=d*S,i=floor(g);float h=h21(i.xy+i.z*37.17+float(k)*9.);if(h>.965){vec3 f=vec3(h11(h*911.),h11(h*377.),h11(h*133.))*.6+.2;float r=length(g-i-f)/(S*uPx);float b=pow(h11(h*71.),6.)*2.2+.10;c+=mix(vec3(1.,.82,.66),vec3(.72,.84,1.),h11(h*53.))*b*exp(-r*r*.9);}}
float m=dot(d,normalize(vec3(.35,.62,.70)));vec2 q=vec2(atan(d.z,d.x)*2.2,m*5.);float mw=exp(-m*m*16.)*(.35+.9*fbm(q*2.2))*(.45+.8*fbm(q*6.+3.));c+=vec3(.55,.60,.80)*mw*.020;
o=vec4(c*uA,uA);}`;
const LOWCLOUD_F = NOISE + `in vec3 vP;out vec4 o;void main(){vec2 q=vP.xz*52.;float d=length(vP-uCam);float n=fbm(q+vec2(uT*.004,0.));n+=.30*(fbm(q*4.7+9.)-.5);float a=smoothstep(.60,.86,n)*smoothstep(4.0,4.7,uL)*smoothstep(5.9,5.3,uL)*smoothstep(.0025,.0105,d)*smoothstep(.5,.16,length(vP.xz));
float l=smoothstep(.62,.95,n+.12*(fbm(q*4.7+vec2(9.6,8.7))-.5));vec3 c=mix(vec3(.62,.69,.80),vec3(1.34,1.32,1.28),l);o=vec4(c*a*.94,a*.94);}`;

export const earth = {
  id: 'earth', sky: 1, U: 1e6, w: L => L > 2.82 ? smooth(8.95, 8.75, L) : 0, far: 400,
  target: L => [0, -RE * smooth(6.5, 7.22, L) + ROOF * 1e-4 * smooth(3.3, 2.5, L), 0],
  init() {
    const P = [], I = [], nr = 150, np = 128;            // rings bunch up at the site so the surface stays exact at any zoom
    for (let i = 0; i <= nr; i++) { const th = i === 0 ? 0 : i <= 90 ? Math.pow(10, -7 + 6.3 * (i - 1) / 89) : 0.1995 + (Math.PI - 0.1995) * (i - 90) / 60; for (let j = 0; j <= np; j++) { const f = j / np * Math.PI * 2, s = Math.sin(th) * RE; P.push(s * Math.cos(f), -2 * RE * Math.sin(th / 2) ** 2, s * Math.sin(f)); } }
    for (let i = 0; i < nr; i++) for (let j = 0; j < np; j++) { const a = i * (np + 1) + j; I.push(a, a + 1, a + np + 2, a, a + np + 2, a + np + 1); }
    this.mesh = new Mesh({ aP: [3, new Float32Array(P)] }, new Uint32Array(I));
    const pv = `in vec3 aP;out vec3 vP;uniform vec4 uSc;void main(){vP=aP*uSc.x+vec3(0.,uSc.y,0.);gl_Position=uVP*vec4(vP,1.);}`;
    // a grid that is finest near the site, lifted by the elevation maps (heights drawn three times too tall)
    const G = [], J = [], n = 300; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const f = t => Math.sign(t) * Math.abs(t) ** 1.9 * .345; G.push(f(i / n * 2 - 1), f(j / n * 2 - 1)); } for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i; J.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2); }
    this.hill = new Mesh({ aP: [2, new Float32Array(G)] }, new Uint32Array(J));
    this.hp = new Program(`in vec2 aP;out vec3 vP;uniform sampler2D h2,h3;uniform float uUp;void main(){float a=textureLod(h2,aP/.7+.5,0.).r,b=textureLod(h3,aP/.19+.5,0.).r,m=max(abs(aP.x),abs(aP.y));float h=mix(a*a*2800.,b*b*1500.,smoothstep(.092,.07,m))*smoothstep(.0045,.012,m)*smoothstep(.34,.28,m);float r=length(aP);vec2 d=aP/max(r,1e-9);float t=r/6.371,s=sin(t*.5);vP=vec3(d.x*sin(t)*6.371,-12.742*s*s,d.y*sin(t)*6.371);vP.y+=h*1e-6*uUp+uUp*1.5e-6*smoothstep(0.,.004,m);gl_Position=uVP*vec4(vP,1.);}`, EARTH_F);
    this.p = new Program(pv, EARTH_F); this.at = new Program(pv, ATMO_F); this.st = new Program(FSV, STAR_F); this.lc = new Program(pv, LOWCLOUD_F);
    // local axes: x east, y up, z south, expressed in Earth-fixed axes; columns of the matrix
    const cl = Math.cos(LAT), sl = Math.sin(LAT), co = Math.cos(LON), so = Math.sin(LON);
    this.R = [-so, co, 0, cl * co, cl * so, sl, sl * co, sl * so, -cl]; this.S = V.norm([.60, .50, .34]);
    return [this.p, this.hp, this.at, this.st, this.lc];
  },
  draw(c, f) {
    if (f.L > 5.2 && this.sky > 0) { gl.disable(gl.DEPTH_TEST); this.st.use({ ...c, uA: this.sky, uX: f.right, uY: f.up, uZ: f.dir, uTan: f.tan }); fullscreen(); }
    gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    if (f.L > 5.6) { this.at.use({ ...c, uS: this.S, uSc: [1.16, 1.16 * RE - RE, 0, 0] }); this.mesh.draw(); }
    gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST);
    const u = { ...c, uSc: [1, f.L < 6.5 && f.L > 4.2 && tex.h2 ? -.0022 * smooth(6.5, 6.2, f.L) * smooth(4.2, 4.6, f.L) : 0, 0, 0], uR: this.R, uS: this.S, tE: T('earth'), tC: T('cloud'), tM: T('mask'), t1: T('p1'), t2: T('p2'), t3: T('p3'), t4: T('p4'), t5: T('p5') }; this.p.use(u); this.mesh.draw();
    if (f.L < 6.6 && f.L > 4.1 && tex.h2 && tex.h3) { this.hp.use({ ...u, h2: tex.h2, h3: tex.h3, uUp: 3 * smooth(6.5, 6.1, f.L) * smooth(4.15, 4.6, f.L) }); this.hill.draw(); }
    if (f.L > 4 && f.L < 5.9) { gl.enable(gl.BLEND); gl.depthMask(false); this.lc.use({ ...c, uSc: [1, .0019, 0, 0] }); this.mesh.draw(); gl.depthMask(true); gl.disable(gl.BLEND); }
  },
};

// ---------- wafer and die: one surface, detail resolved by pixel footprint ----------
const STUDIO = { uKd: V.norm([-.78, .52, .34]), uKl: [.9, .9, .95], uKc: [1.5, 1.55, 1.65], uKs: .86, uE0: [.02, .022, .028], uE1: [.16, .18, .215], uE2: [.42, .46, .53] };
const WAFER_F = NOISE + LIGHT + `
in vec3 vP;out vec4 o;uniform float uRoom,uHole;
vec3 spec(float l){vec3 x=(vec3(l)-vec3(.605,.540,.450))/vec3(.062,.052,.040);return exp(-x*x)*vec3(1.,.92,1.05)+vec3(.35,0.,0.)*exp(-pow((l-.44)/.03,2.));}
// 1-D grating: d in micrometres, T across the lines, B along them
vec3 grat(vec3 S,vec3 T,vec3 B,float d,float w){float u=abs(dot(S,T))*d,b=dot(S,B);vec3 c=vec3(0.);for(int n=1;n<6;n++)c+=spec(u/float(n))/(1.+.35*float(n));return c*exp(-b*b*w);}
void main(){
  vec2 p=vP.xz;float r=length(p),f=max(length(dFdx(p)),length(dFdy(p)));if(length(p-vec2(0.,150.3))<1.5)discard;
  vec3 V=normalize(uCam-vP),N=vec3(0.,1.,0.),T=vec3(1,0,0),B=vec3(0,0,1);
  vec2 P=vec2(11.4,13.2),id=floor(p/P+.5),q=p-id*P,H=vec2(5.6,6.5);vec2 far=(abs(id)+.5)*P;float ok=step(length(far),147.),part=step(r,146.5);
  float die=ok*step(abs(q.x),H.x)*step(abs(q.y),H.y);
  vec3 a=vec3(.33,.34,.37);float ro=.16,mt=1.,gx=0.,gy=0.,dx=1.1,dy=1.3,sp=1.;vec3 nb=vec3(0.);
  if(ok+part<.5){a=vec3(.36,.37,.40);ro=.05;}
  else if(die<.5){a=mix(vec3(.30,.27,.25),vec3(.46,.43,.38),step(.5,vn(q*31.)));a=mix(a,vec3(.36,.34,.32),smoothstep(.01,.06,f));ro=.3;if(ok<.5){a*=.72;gx=.35;gy=.35;}}
  else{
    vec2 A=abs(q),e=H-A;float ed=min(e.x,e.y);
    if(ed<.13){a=vec3(.62,.58,.50)*(1.-.5*line(ed/.03,.35,f/.03));ro=.25;}
    else if(ed<.42){vec2 u=(e.x<e.y?q.yx:q)/.105;float pd=step(.18,fract(u.x))*step(.18,fract(u.y+.3));pd=mix(pd,.67,smoothstep(.3,.9,f/.105));a=mix(vec3(.08,.085,.10),vec3(.80,.74,.62),pd);ro=.32;}
    else if(A.x>4.36){ // memory interfaces
      float z=q.y/1.42,s=fract(z),i=floor(z);float u=(A.x-4.36)/.82;a=mix(vec3(.30,.33,.36),vec3(.46,.44,.40),h21(vec2(i,floor(u*4.))));a*=1.-.5*line(z,.03,f/1.42)-.35*line(u*4.,.05,f*4./.82);
      a*=1.-.30*line(q.y/.045,.4,f/.045);gx=.35;gy=.9;dy=.9+.5*h11(floor(u*4.)+3.);}
    else{
      vec2 C=vec2(2.9,2.42),ci=floor(q/C+.5),u=q-ci*C;vec2 od=mod(ci,2.);if(od.x>.5)u.x=-u.x;if(od.y>.5)u.y=-u.y;vec2 cc=C*.5-abs(u);
      float gut=min(cc.x,cc.y);
      if(gut<.035){a=vec3(.17,.165,.17);ro=.35;gx=.2;}
      else if(u.x>.56||u.x<-.92){ // cache arrays
        vec2 t=u/vec2(.186,.139),i=floor(t),v=fract(t);float g=step(.05,v.x)*step(.07,v.y);float mid=1.-step(.06,abs(v.x-.52));
        float big=h21(i*.37+3.);a=mix(vec3(.27,.31,.36),vec3(.36,.33,.38),big);
        a*=mix(1.,.80+.4*step(.5,fract(v.y*8.)),smoothstep(.02,.008,f));a*=1.-.35*line(u.x/.0041,.35,f/.0041);a*=1.-.35*line(u.y/.0017,.4,f/.0017);
        a=mix(vec3(.13,.12,.13),a,g*(1.-.55*mid));gx=1.1*g;gy=.8*g;dx=.92+.10*step(.5,h21(i+9.));dy=1.45;sp=1.25;}
      else{ // logic: recursive floor plan
        vec2 c=u-vec2(-.92,-1.21),s=vec2(1.48,2.42);float h=.317;int n=0;
        for(int i=0;i<9;i++){n=i;float k=mix(.34,.66,h11(h*57.3+float(i)));if(s.x>s.y){float x=s.x*k;if(c.x<x){s.x=x;h=h11(h*31.7+1.);}else{c.x-=x;s.x-=x;h=h11(h*17.9+2.);}}else{float x=s.y*k;if(c.y<x){s.y=x;h=h11(h*41.1+3.);}else{c.y-=x;s.y-=x;h=h11(h*23.3+4.);}}if(i>3&&h11(h*91.)<.30)break;if(max(s.x,s.y)<f*4.)break;}
        vec2 g2=min(c,s-c);float bd=smoothstep(.0008,.0008+f,min(g2.x,g2.y)-.0016);float ty=h11(h*133.);
        vec3 w=mix(vec3(.30,.31,.30),vec3(.42,.38,.33),h11(h*7.7));w*=.82+.36*h11(h*3.3);
        if(ty>.84){w=vec3(.30,.33,.40);w*=1.-.4*line(c.x/.0032,.4,f/.0032);gx=.9;dx=1.02;}
        else{float m=vn(u*150.)*.5+vn(u*520.)*.3+vn(u*1900.)*.2;m=mix(m,.5,smoothstep(.0004,.006,f));w*=.62+.76*m;gx=.28+.25*ty;gy=.36;dx=1.2+ty*.5;dy=1.1+ty*.4;}
        w*=1.-.28*line(u.x/.0288,.16,f/.0288);w*=1.-.22*line(u.y/.0144,.16,f/.0144);
        a=mix(vec3(.12,.115,.12),w,bd);}
      // last metal, matching the wires of the next scene
      float mt1=smoothstep(.0009,.00022,f);if(mt1>0.){float px=u.x/.0036,pz=u.y/.00072;float w1=line(px,.52,f/.0036),w2=line(pz,.5,f/.00072);vec3 cu=vec3(.95,.52,.32);vec3 m=mix(mix(vec3(.030,.034,.045),cu*.42,w2),cu,w1);a=mix(a,m,mt1);float s1=(fract(px+.5)-.5)/.26;nb.x=clamp(s1,-1.,1.)*pow(abs(clamp(s1,-1.,1.)),7.)*w1*.8*mt1;gx*=1.-mt1;gy*=1.-mt1;ro=mix(ro,.26,mt1);}
    }
  }
  if(r>149.2){float k=(r-149.2)/.8;N=normalize(vec3(p.x/r*k*1.3,1.,p.y/r*k*1.3));}
  N=normalize(N+nb);
  float pt=step(.001,gx+gy);vec3 c=shade(N,V,a*mix(1.,mix(.52,.34,uRoom),pt*smoothstep(-3.8,-2.6,uL)),mt,ro,1.,1.);
  if(uRoom>0.){vec3 R=reflect(-V,N);vec2 g=R.xz/max(R.y,.08)*2.6;float pl=(1.-step(.40,abs(fract(g.x/1.2)-.5)))*(1.-step(.42,abs(fract(g.y/2.4)-.5)));c+=uRoom*a*pl*vec3(1.05,1.1,1.18)*.20;}
  if(gx+gy>0.){vec3 S=normalize(vec3(-.30,.72,-.62))+V,S2=normalize(vec3(.72,.50,-.48))+V,S3=normalize(vec3(-.80,.42,-.10))+V;float w=mix(2.6,1.1,smoothstep(1.,-1.5,uL));
    vec3 g=(grat(S,T,B,dx,w)+grat(S2,T,B,dx,w)*.7+grat(S3,T,B,dx,w)*.6)*gx+(grat(S,B,T,dy,w)+grat(S2,B,T,dy,w)*.7+grat(S3,B,T,dy,w)*.6)*gy;c+=g*(a*.8+.10)*sp*mix(1.15,2.3,uRoom)*mix(1.,.45,smoothstep(-2.4,-3.6,uL));}
  if(uRoom>0.){float lx=(p.x-152.*sin(uT*.5))/max(f,.35);c+=vec3(.20,1.,.52)*uRoom*(exp(-lx*lx)*2.4+.20/(1.+lx*lx*.02))*step(r,149.);} // inspection line
  if(uHole>0.){vec2 q2=floor(p/.0036+.5);float th=max(abs(q2.x),abs(q2.y))*.075+h21(q2+3.)*.30,t=uHole*1.65-th;if(t>0.){o=vec4(0.);return;}c+=vec3(1.,.40,.09)*exp(t*13.)*2.6;} // the surface is etched away, plate by plate
  o=vec4(c,1.);}`;
export const wafer = {
  id: 'wafer', U: 1e-3, w: L => smooth(1.35, .95, L) * (L > -4.93 ? 1 : 0), far: 60, target: () => [0, 0, 0],
  init() {
    const P = [], I = [], np = 160, R = [0]; for (let e = -5; e < 2.17; e += .18) R.push(10 ** e); R.push(149.2, 150);
    for (const x of R) for (let j = 0; j <= np; j++) { const f = j / np * Math.PI * 2; P.push(Math.cos(f) * x, x > 149.5 ? -.12 : 0, Math.sin(f) * x); }
    const nr = R.length; for (let j = 0; j <= np; j++) { const f = j / np * Math.PI * 2; P.push(Math.cos(f) * 149.9, -.775, Math.sin(f) * 149.9); }
    for (let i = 0; i < nr; i++) for (let j = 0; j < np; j++) { const a = i * (np + 1) + j; I.push(a, a + 1, a + np + 2, a, a + np + 2, a + np + 1); }
    this.mesh = new Mesh({ aP: [3, new Float32Array(P)] }, new Uint32Array(I));
    this.p = new Program(`in vec3 aP;out vec3 vP;void main(){vP=aP;gl_Position=uVP*vec4(aP,1.);}`, WAFER_F); return [this.p];
  },
  draw(c, f) { this.p.use({ ...c, ...STUDIO, uRoom: smooth(-1.1, -.4, f.L), uHole: smooth(-4.2, -4.88, f.L) }); this.mesh.draw(); },
};
