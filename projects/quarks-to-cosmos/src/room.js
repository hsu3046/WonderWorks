// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The clean room: process tools built from parts, overhead carriers, people in clean suits, a reflecting floor.
import { gl, Program, V, mul4, roundedBoxGeo, plainBoxGeo, cylinderGeo, rng, smooth, rot } from './gl.js';
import { NOISE, LIGHT, BOXV, HM } from './chunks.js';
import { Batch, heightMap, prepass } from './macro.js';
import { Crew } from './people.js';
import { Hands, HANDV } from './hand.js';
import { Movers } from './body.js';
import { People, BODY } from './person.js';

const ROOM = { uKd: V.norm([.35, .86, .30]), uKl: [.66, .67, .68], uKc: [.8, .82, .86], uKs: .93, uE0: [.09, .10, .115], uE1: [.24, .265, .30], uE2: [.70, .74, .80] };
const ROOM_F = NOISE + LIGHT + HM + BODY + `
in vec3 vP,vN,vL;flat in vec3 vH;flat in vec4 vC,vM;out vec4 o;uniform float uRefl;uniform vec4 uMen[16];
float lamps(vec3 R,float b){vec2 g=R.xz/max(R.y,.1)*2.3;vec2 q=.5-abs(fract(g/vec2(1.2,2.4))-.5);return smoothstep(.12-b,.12+b,q.x)*smoothstep(.08-b,.08+b,q.y)*smoothstep(.05,.3,R.y);}
void main(){vec3 N=normalize(vN),V=normalize(uCam-vP),a=vC.rgb;float ro=vM.x,mt=vC.a,al=1.;int k=int(vM.y+.5);float fp=length(fwidth(vP))*.8;vec2 g=vP.xz;vec3 em=a*vM.w;
  vec3 n=abs(vN);vec2 u=n.y>.6?vL.xz:n.x>n.z?vL.zy:vL.xy,hh=n.y>.6?vH.xz:n.x>n.z?vH.zy:vH.xy;float sd=vM.z;
  if(k==9){vec2 t=g/.6,i=floor(t),q=fract(t)-.5;a=vec3(.40,.43,.46)*(.95+.08*h21(i));float e=line(t.x,.02,fp/.6)+line(t.y,.02,fp/.6);
    vec2 h=fract(q*14.)-.5;float ho=1.-smoothstep(.30,.36,length(h));ho=mix(ho,.32,smoothstep(.012,.04,fp));float in1=step(max(abs(q.x),abs(q.y)),.43);a*=1.-.62*ho*in1;a*=1.-.55*clamp(e,0.,1.);
    float z=min(abs(abs(g.y)-2.55),min(abs(abs(g.y)-12.),min(abs(abs(g.y)-17.),abs(abs(g.y)-26.4)))),ye=(1.-smoothstep(.04,.04+fp,z))*step(4.6,abs(g.x)+step(3.2,abs(g.y))*9.);a=mix(a,vec3(.70,.48,.05),ye*.85);ro=.16;
    float f=pow(1.-max(dot(N,V),0.),3.);al=1.-(.10+.42*f)*(1.-.75*ho*in1)*(1.-ye*.5);em+=lamps(reflect(-V,N),.05)*vec3(.9,.95,1.)*(.05+.35*f)*(1.-ho*in1);}
  else if(k==1){ // painted shell: panel joints, screws, labels
    vec2 c=max(vec2(1.),floor(hh*2./vec2(.78,.92)+.5)),t=(u/hh*.5+.5)*c,i=floor(t),q=fract(t),sz=hh*2./c;float d=min(min(q.x,1.-q.x)*sz.x,min(q.y,1.-q.y)*sz.y);
    a*=.96+.07*h21(i+sd*13.);a*=1.-.65*(1.-smoothstep(.004,.004+fp,d));a*=1.+.10*smoothstep(.012,.006,d)*smoothstep(.003,.006,d);
    vec2 s=(q-.5)*sz,co=abs(s)-(sz*.5-.035);a*=1.-.5*(1.-smoothstep(.006,.006+fp,length(co)));
    if(n.y<.6){float r=h21(i*3.7+sd*41.);if(r>.86){vec2 l=s-vec2(.12,.18);float b=step(abs(l.x),.055)*step(abs(l.y),.035);a=mix(a,r>.94?vec3(.75,.55,.04):vec3(.72,.74,.76),b*.9);a*=1.-.6*b*step(abs(l.y),.006)*step(abs(l.x),.04);}else if(r<.16)a*=1.-.45*step(.5,fract(s.y/.028))*step(abs(s.x),sz.x*.32)*step(abs(s.y),.13)*smoothstep(.02,.006,fp);}
    else if(h21(i*5.1+sd*7.)>.72){float r=length(s),R=min(sz.x,sz.y)*.32;float f=1.-smoothstep(R,R+fp,r);a*=1.-.60*f*(.5+.5*step(.5,fract(r/.03)));}}
  else if(k==2){float f=fbm(vP.xy*vec2(9.,5.)+vP.z*7.);N=normalize(N+(vec3(f,fbm(vP.yz*8.+3.),fbm(vP.zx*9.+7.))-.47)*.55);a*=.88+.2*f;}
  else if(k==12){vec2 q=vec2(vL.x*70.+vL.y*40.,vL.z*150.);float f=fbm(q),e=fbm(q*2.3+7.);N=normalize(N+(vec3(f,e,fbm(q.yx*.8+3.))-.47)*mix(.34,.10,smoothstep(.0008,.004,fp)));a*=.93+.14*f;em=a*.05+vec3(.05,.055,.06)*pow(1.-max(dot(N,V),0.),2.5);}
  else if(k==3){float s=step(.42,fract(u.y/.032));s=mix(s,.58,smoothstep(.01,.03,fp));a*=.25+.75*s;}
  else if(k==5){float b=.5+.5*sin(uT*1.6+sd*40.);em=a*(1.4+1.6*b);}
  else if(k==6){float b=vn(vec2(u.x*6.,u.y*400.)+sd*31.);ro+=.14*(b-.5);a*=.92+.14*b;}
  else if(k==7){ // window: lit interior seen with a little parallax
    vec3 T=n.x>n.z?vec3(0,0,1):vec3(1,0,0);float dx=dot(V,T)/max(dot(V,N),.25);vec2 w=u+vec2(-dx*.35,-V.y*.4);vec3 in1=mix(vec3(.055,.07,.085),vec3(.42,.50,.52),smoothstep(hh.y*.2,hh.y*1.1,w.y))*.55;
    float b=step(.5,h21(floor(w*vec2(3.2,2.4)+sd*17.)));in1*=.45+.65*b;in1+=vec3(.9,.95,1.)*.5*smoothstep(.05,.0,abs(w.y-hh.y*.78));float ar=smoothstep(.05,.03,abs(w.y+.02+.25*sin(w.x*2.+uT*.6+sd*9.)));in1+=vec3(.30,.32,.34)*ar*.5;
    vec2 e=hh-abs(u);float fr=1.-smoothstep(.018,.018+fp,min(e.x,e.y));em=in1*(1.-fr);a=mix(vec3(.012,.015,.02),vec3(.30),fr);ro=mix(.05,.4,fr);}
  else if(k==8){vec2 q=u/hh;float gx=step(abs(q.x),.92)*step(abs(q.y),.88);vec3 s=vec3(.015,.05,.075);float r=floor((q.y*.5+.5)*9.),l=h11(r+sd*50.);s+=vec3(.08,.50,.62)*step(q.x*.5+.5,.10+.45*l)*step(.06,q.x*.5+.5)*step(.35,fract((q.y*.5+.5)*9.))*step(q.x,.1);float wv=abs(q.y*.7-.25*sin(q.x*14.+uT*2.+sd*30.)*sin(q.x*3.+uT));s+=vec3(.15,.85,.45)*(1.-smoothstep(.02,.06,wv))*step(.15,q.x);em=s*gx*1.2;a=vec3(.02);ro=.12;}
  float ao=1.,sh=1.;if(uRefl<.5){ao=hao(vP,N,1.9);sh=hsh(vP,N,uKd,2.4);
    if(k==9)for(int i=0;i<16;i++){vec2 q=g-uMen[i].xy;float q2=dot(q,q);if(uMen[i].w>0.&&q2<4.){float c=cos(uMen[i].z),s=sin(uMen[i].z);vec3 l=normalize(uKd+vec3(0.,.6,0.));vec2 b=body(vec3(q.x*c-q.y*s,0.,q.x*s+q.y*c),vec3(0.,1.,0.),vec3(l.x*c-l.z*s,l.y,l.x*s+l.z*c),i,2.6);b=mix(b,vec2(1.),smoothstep(2.2,4.,q2));ao*=b.x*mix(.42,1.,b.y);sh*=mix(.2,1.,b.y);}}sh=mix(.5,1.,sh);}
  vec3 c=shade(N,V,a,mt,ro,ao,sh)+em;if(k!=9)c+=lamps(reflect(-V,N),.09+ro*.2)*(mt*a*.8+.016)*(1.-ro)*.7;
  float am=smoothstep(11.,14.,vP.z)*smoothstep(32.,28.,vP.z);c*=mix(vec3(1.),vec3(1.30,.88,.20),am*.9);
  float d=max(length(vP-uCam)-length(uCam)*1.05,0.);c=mix(c,vec3(.36,.41,.48),1.-exp(-pow(d/62.,2.)));o=vec4(c*al,al);}`;

export const room = {
  id: 'room', U: 1, w: L => (L < 2.9 ? 1 : 0) * smooth(-1.4, -1.05, L), far: 130, target: () => [0, 0, 0],
  init() {
    const B = new Batch(roundedBoxGeo(1)), Bf = new Batch(plainBoxGeo(), true), S = new Batch(roundedBoxGeo(2)), C = new Batch(cylinderGeo(24)), Cf = new Batch(cylinderGeo(9)), H = new Batch(cylinderGeo(96)), D = new Batch(roundedBoxGeo(2)), r = rng(17), F = -1.02;
    const SH = () => { const q = r(); return q < .68 ? [.56 + r() * .07, .57 + r() * .06, .585 + r() * .05] : q < .84 ? [.10, .11, .125] : [.19, .27, .37]; }, SS = { c: [.56, .57, .59], m: .9, ro: .30, k: 6 }, DK = { c: [.06, .065, .075], ro: .35 };
    const spots = [];                 // places where someone can work: load ports and screens
    const tool = (x, z, f, type) => {
      const c = SH(), close = Math.hypot(x, z) < 15, BB = close ? B : Bf, CC = close ? C : Cf, s = r(), W = { c, k: 1, ro: .28, s }, b = (dx, y, dz, w, h, d, o) => BB.add([x + dx * f, F + y + h / 2, z + dz * f], [w / 2, h / 2, d / 2], { r: .02, ...o }), cy = (dx, y, dz, R, h, o) => CC.add([x + dx * f, F + y + h / 2, z + dz * f], [R, h / 2, R], { r: .012, ...o });
      const tower = (dx, y, dz) => { cy(dx, y, dz, .012, .22, SS); [[.05, .75, .25], [.95, .55, .05], [.8, .06, .04]].forEach((q, i) => cy(dx, y + .22 + i * .055, dz, .024, .05, i === (r() < .86 ? 0 : 1) ? { k: 5, c: q } : { c: q.map(v => v * .35), ro: .2 })); };
      const ports = (dx0, n, dz) => { for (let i = 0; i < n; i++) { const dx = dx0 + i * .56; b(dx, .0, dz + .10, .46, .84, .20, { ...W, r: .015 }); b(dx, .84, dz + .22, .44, .05, .44, SS); b(dx, .92, dz - .005, .40, .42, .03, { ...DK }); const full = r() < .66; spots.push({ kind: 'port', free: !full, x: x + dx * f, z: z + (dz + .22) * f, sx: x + dx * f, sz: z + (dz + .22 + .62) * f, face: f > 0 ? Math.PI : 0, y: 1.055 }); if (full) { const q = i % 2 ? [.58, .22, .04] : [.09, .19, .38]; b(dx, .90, dz + .22, .37, .31, .34, { c: q, ro: .10, r: .04 }); b(dx, 1.21, dz + .22, .16, .035, .16, { c: [.7, .7, .7], ro: .3 }); } } };
      const screen = (dx, y, dz) => { spots.push({ kind: 'screen', x: x + dx * f, z: z + dz * f, sx: x + dx * f, sz: z + (dz + .58) * f, face: f > 0 ? Math.PI : 0, y: y - .30 }); b(dx, y, dz, .42, .28, .03, { k: 8, s: r(), r: .006 }); b(dx, y - .32, dz + .12, .40, .02, .16, { ...DK, r: .006 }); b(dx, y - .34, dz - .03, .04, .40, .04, SS); };
      const pipes = (y, dz, n, w) => { for (let i = 0; i < n; i++) { const R = .03 + r() * .05, px = (r() - .5) * w, h = .3 + r() * .7; cy(px, y, dz + (r() - .5) * .5, R, h, r() < .7 ? SS : { c: r() < .5 ? [.20, .34, .16] : [.58, .44, .08], ro: .35 }); } };
      if (type === 0) {               // cluster tool: load ports, transfer hub, chambers around it
        b(0, 0, .95, 2.3, 2.15, .85, W); b(.0, 1.12, 1.385, 2.0, .72, .02, { k: 7, s }); ports(-.56, 3, 1.38); b(0, 2.15, .95, 2.2, .22, .8, { c: [.50, .51, .53], k: 3 }); tower(1.0, 2.37, 1.2); screen(1.38, 1.35, 1.40);
        b(0, 0, -.55, 1.5, .72, 1.6, { ...DK, k: 3 }); CC.add([x, F + 1.0, z - .6 * f], [.86, .24, .86], { r: .03, ...SS }); cy(0, 1.24, -.6, .60, .05, { c: [.62, .63, .65], m: .9, ro: .22, k: 6 });
        for (let i = 0; i < 5; i++) { const an = Math.PI * (.02 + i * .24), dx = Math.cos(an) * 1.36, dz = -.6 - Math.sin(an) * 1.36, q = r() < .5; cy(dx, 0, dz, .34, .8, { ...DK, k: 3 }); cy(dx, .8, dz, .43, .36, SS); cy(dx, 1.16, dz, .40, .10, { c: q ? [.70, .71, .73] : [.12, .13, .15], m: .4, ro: .25 }); cy(dx, 1.26, dz, .22, .28, { c: q ? [.12, .13, .15] : [.62, .63, .65], m: .3, ro: .3 }); b(dx + .2, 1.26, dz, .16, .24, .22, { c: [.50, .15, .05], ro: .35 }); cy(dx - .16, 1.26, dz + .1, .028, .75, SS); b(dx, 1.0, dz, .95, .05, .05, SS); }
        b(-1.05, 0, -2.45, .8, 2.1, .7, { ...W, s: s * .7 }); b(.15, 0, -2.45, 1.2, 1.8, .7, { ...W, s: s * .5 }); pipes(1.8, -2.4, 6, 2.2);
      } else if (type === 1) {        // exposure tool: one long quiet shell
        const w = 3.3; b(0, 0, -.35, w, 2.55, 3.3, { ...W, c: [.60, .61, .625], r: .09 }); b(0, .06, 1.42, w * .94, 2.3, .35, { c: [.16, .24, .36], ro: .22, r: .10 }); b(-.55, .95, 1.60, 1.3, .8, .03, { k: 7, s }); b(1.0, .3, 1.60, .72, 1.75, .03, { ...DK, r: .01 }); screen(1.0, 1.5, 1.66); ports(-1.3, 2, 1.55); b(0, 2.55, -.6, w * .8, .32, 2.2, { c: [.46, .47, .49], k: 3, r: .04 }); for (const q of [-.9, .1, 1]) { CC.add([x + q * f, F + 3.05, z - .8 * f], [.17, .22, .17], { r: .02, ...SS }); } b(0, 2.86, -1.7, w * .7, .28, .3, SS); tower(1.5, 2.55, 1.0);
      } else if (type === 2) {        // vertical furnaces
        for (let i = -1; i <= 1; i++) { b(i * 1.06, 0, -.4, .98, 3.0, 2.5, { ...W, s: s + i * .13, r: .03 }); b(i * 1.06, 1.0, .86, .66, .9, .03, { k: 7, s: s + i * .2 }); b(i * 1.06, .28, .86, .7, .5, .03, { ...DK, k: 3 }); cy(i * 1.06, 3.0, -.7, .26, .5, SS); cy(i * 1.06 + .3, 3.0, -.1, .06, .7, SS); } screen(1.72, 1.35, .72); tower(-1.4, 3.0, .6);
      } else if (type === 3) {        // wet bench: a row of lit baths behind glass
        const w = 4.5; b(0, 0, -.25, w, .86, 1.7, W); b(0, .86, -.75, w, 1.45, .7, { ...W, s: s * .8 }); b(0, 1.0, .34, w * .96, 1.05, .04, { k: 7, s }); b(0, 2.05, -.2, w, .26, 1.55, { ...W, s: s * .4 }); for (let i = 0; i < 6; i++) b(-w / 2 + .5 + i * .7, .86, .05, .5, .10, .5, SS); b(0, 2.31, -.5, w * .8, .34, .5, SS); for (const q of [-1.4, 0, 1.4]) cy(q, 2.6, -.5, .15, .7, SS); tower(2.1, 2.31, .4); screen(-2.0, 1.45, .42);
      } else {                        // metrology and pumps
        b(0, 0, -.1, 1.5, 1.05, 1.7, W); b(0, 1.05, -.35, 1.4, .8, 1.1, { ...W, s: s * .6, r: .06 }); b(0, 1.18, .215, .8, .5, .03, { k: 7, s }); screen(.45, 1.45, .62); ports(-.35, 1, .75); cy(-.5, 1.85, -.4, .10, .5, SS); tower(.6, 1.85, .1); for (let i = 0; i < 3; i++) { cy(-1.15, .08 + i * .02, -.6 + i * .55, .16, .5, { c: [.10, .20, .42], ro: .4, m: .3 }); b(-1.15, 0, -.6 + i * .55, .4, .08, .4, DK); }
      }
      return [3.7, 3.7, 3.7, 4.9, 2.6][type];
    };
    for (const [z, f] of [[-5.7, 1], [5.7, -1], [-9.9, -1], [9.9, 1], [-19.2, 1], [19.2, -1], [-23.6, -1], [23.6, 1], [-32.5, 1], [32.5, -1]]) { const amber = z > 9; let x = -43 + r() * 2; while (x < 43) { const q = r(), t = amber ? (q < .62 ? 1 : q < .8 ? 4 : 0) : q < .46 ? 0 : q < .56 ? 1 : q < .72 ? 2 : q < .88 ? 3 : 4, w = [3.7, 3.7, 3.7, 4.9, 2.6][t]; if (!(Math.abs(z) < 6 && Math.abs(x + w / 2) < 3.6)) tool(x + w / 2, z, f, t); x += w + .25 + r() * .5; } }
    const T = Bf; for (const z of [-25.9, -14.9, -14.1, -3.6, 14.1, 14.9, 26.4]) { for (const s of [-.17, .17]) T.add([0, F + 3.95, z + s], [46, .05, .035], { r: .01, c: [.55, .57, .60], m: .8, ro: .3 }); for (let x = -45; x < 46; x += 3.1) { T.add([x, F + 4.06, z], [.03, .05, .26], { r: .01, c: [.6, .6, .62], m: .6 }); } }
    this.cars = []; for (let i = 0; i < 40; i++) this.cars.push([r() * 90, [-25.9, -14.9, -14.1, -3.6, 14.1, 14.9, 26.4][i % 7], (i % 2 ? 1 : -1) * (1.2 + r() * .9), r() < .75]);
    D.add([0, 0, 0], [1, 1, 1]);
    // inspection station that holds the wafer
    const W = { c: [.58, .59, .60], k: 1, ro: .26 }; S.add([0, F + .38, 0], [1.05, .38, .82], { r: .05, ...W, s: .31 }); for (const s of [-1, 1]) for (const q of [-1, 1]) H.add([s * .85, F + .03, q * .62], [.06, .03, .06], { r: .006, c: [.1, .1, .11], m: .5 });
    S.add([0, F + .81, 0], [.92, .06, .70], { r: .02, c: [.040, .042, .047], ro: .07 }); S.add([0, F + .895, 0], [.27, .030, .27], { r: .012, c: [.12, .125, .135], m: .7, ro: .24 }); H.add([0, F + .955, 0], [.110, .030, .110], { r: .004, c: [.45, .455, .47], m: .95, ro: .18 }); H.add([0, -.017, 0], [.144, .014, .144], { r: .003, c: [.10, .105, .115], m: .3, ro: .22 });
    for (const s of [-1, 1]) { S.add([s * .70, F + .90, 0], [.05, .035, .62], { r: .01, ...SS }); S.add([s * .70, F + .945, 0], [.018, .012, .60], { r: .005, c: [.75, .76, .78], m: 1, ro: .12 }); S.add([s * .70, F + 1.05, -.42], [.06, .20, .07], { r: .015, ...W }); }
    S.add([0, F + 1.27, -.42], [.78, .075, .085], { r: .02, ...W, k: 0 }); S.add([.20, F + 1.20, -.36], [.085, .15, .10], { r: .02, c: [.085, .09, .105], ro: .18 }); H.add([.20, F + 1.02, -.33], [.040, .045, .040], { r: .005, c: [.62, .64, .67], m: 1, ro: .12 }); H.add([.20, F + .972, -.33], [.050, .006, .050], { r: .002, c: [.95, .97, 1], g: 1.6 }); S.add([.20, F + 1.40, -.38], [.035, .06, .05], { r: .01, c: [.12, .25, .5], ro: .3 });
    S.add([1.55, F + .55, .1], [.35, .55, .5], { r: .04, ...W, s: .83 }); S.add([1.55, F + 1.35, .02], [.27, .18, .016], { r: .01, k: 8, s: .4, yaw: .35 }); S.add([1.55, F + 1.14, -.02], [.025, .06, .02], { r: .01, ...SS }); S.add([1.60, F + 1.115, .30], [.20, .012, .08], { r: .006, c: [.07, .075, .085], ro: .5, yaw: .35 });
    H.add([.98, F + .93, .42], [.07, .10, .07], { r: .01, ...SS }); H.add([.98, F + 1.05, .42], [.055, .02, .055], { r: .005, c: [.12, .13, .15] }); S.add([.86, F + 1.085, .36], [.15, .016, .035], { r: .014, yaw: -.45, ...SS }); S.add([.68, F + 1.105, .37], [.12, .012, .03], { r: .010, yaw: .65, ...SS }); S.add([.565, F + 1.108, .44], [.05, .005, .045], { r: .003, yaw: .65, c: [.80, .80, .78], ro: .25 });
    this.hands = new Hands(); this.movers = new Movers(); this.movers.load().catch(e => console.warn(e)); this.people = new People(); this.people.load().catch(e => console.warn(e)); this.crew = new Crew(spots, F, this.hands, this.movers); this.p2 = new Batch(roundedBoxGeo(2)).add([0, 0, 0], [1, 1, 1]);
    // a carrier cart beside the station
    S.add([-2.7, F + .78, -1.5], [.32, .02, .45], { r: .012, ...SS }); S.add([-2.7, F + .30, -1.5], [.32, .02, .45], { r: .012, ...SS }); for (const a of [-1, 1]) for (const b of [-1, 1]) { H.add([-2.7 + a * .29, F + .47, -1.5 + b * .42], [.014, .40, .014], { r: .004, ...SS }); H.add([-2.7 + a * .29, F + .05, -1.5 + b * .42], [.045, .02, .045], { r: .01, c: [.08, .08, .09] }); } for (const [d, q] of [[-.22, [.58, .22, .04]], [.2, [.09, .19, .38]]]) S.add([-2.7, F + .97, -1.5 + d], [.185, .16, .17], { r: .05, c: q, ro: .10 });
    const G = new Batch(B.geo); G.add([0, F - .05, 0], [90, .05, 80], { r: .001, k: 9 });
    this.b = [S, H, B, C, Bf, Cf].map(q => q.build()); this.g = G.build(); this.d = D.build(); this.p2.build(); this.F = F; this.p = new Program(BOXV, ROOM_F); this.hp = new Program(HANDV, ROOM_F.replace('flat in vec4 vC,vM;', 'in vec4 vC;flat in vec4 vM;')); return [this.p, this.hp, this.hands.depth];
  },
  prep() { this.h ||= heightMap(this.b, 0, 0, 24, this.F, 2048); },
  draw(c, f) {
    const a = new Float32Array(this.cars.length * 48), F = this.F, y0 = rot(); let j = 0;
    for (const [o, z, v, load] of this.cars) { const x = ((o + v * f.t) % 90 + 90) % 90 - 45, put = q => { a.set(q, j); j += 16; }; put([x, F + 3.74, z, .05, .34, .12, .23, y0, .62, .63, .65, .1, .25, 0, 0, 0]); put([x, F + 3.60, z, .02, .10, .10, .10, y0, .15, .16, .18, .5, .3, 0, 0, 0]); put(load ? [x, F + 3.36, z, .05, .19, .165, .18, y0, .58, .22, .04, 0, .10, 0, 0, 0] : [x, F + 3.52, z, .02, .13, .03, .12, y0, .3, .3, .32, .6, .3, 0, 0, 0]); }
    this.d.mesh.update(a); this.p2.mesh.update(this.crew.update(f.t)); const all = [...this.b, this.d, this.p2], who = this.people, vh = gl.getParameter(gl.VIEWPORT)[3]; who.move(this.crew.pose, F, c.uCam, vh / 2 / f.tan[1], c.uVP); gl.enable(gl.DEPTH_TEST);
    // mirror image under the glossy floor, then the floor itself lets part of it through
    if (f.L < 1.5) { const M = [1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1, 0, 0, 2 * F, 0, 1], q = c.uCam; gl.enable(gl.CULL_FACE); gl.cullFace(gl.FRONT); this.p.use({ ...c, ...ROOM, ...this.h, uVP: new Float32Array(mul4(c.uVP, M)), uCam: [q[0], 2 * F - q[1], q[2]], uRefl: 1 }); for (const b of all) b.draw(); who.use({ ...c, ...ROOM, ...this.h, uVP: new Float32Array(mul4(c.uVP, M)), uCam: [q[0], 2 * F - q[1], q[2]], uRefl: 1 }); who.draw(1); gl.cullFace(gl.BACK); gl.clear(gl.DEPTH_BUFFER_BIT); }
    gl.enable(gl.CULL_FACE); prepass({ ...c, uSink: 0 }, [...all, this.hands]); gl.colorMask(false, false, false, false); who.use(c, 1); who.draw(); gl.colorMask(true, true, true, true); this.p.use({ ...c, ...ROOM, ...this.h, uRefl: 0, uMen: this.crew.at, TB: who.bone }); gl.enable(gl.BLEND); this.g.draw(); gl.disable(gl.BLEND); for (const b of all) b.draw(); this.hp.use({ ...c, ...ROOM, ...this.h, uRefl: 0, uMen: this.crew.at, TB: who.bone }); this.hands.draw(); who.use({ ...c, ...ROOM, ...this.h, uRefl: 0 }); who.draw(); gl.disable(gl.CULL_FACE);
  },
};
