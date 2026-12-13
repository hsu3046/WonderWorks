// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { storefront } from './storefront';
import { garden } from './garden';
import { exteriorLights } from './optics';
import { streetEnd, westTower } from './plan';
import { pavement, skyColour, streetscape } from './street';
import { black, bronze, day, emitter, led, lit, paint, red, seed, surface, trim } from './materials';
import {
  box,
  boxes,
  cards,
  contact,
  cylinder,
  ground,
  group,
  half,
  label,
  mesh,
  panel,
  pi,
  rods,
  sign,
  v,
} from './model';

const pearl = surface(
  'Pearl sequin scrim',
  `
  // Height in metres. Long trowel marks break into small, angular flakes.
  // Project the profile onto the jamb depth on the two return faces.
  vec2 q=vec2(p.x+N.x*p.z,p.y);
  vec2 dx=dFdx(q),dy=dFdy(q);
  float pixel=max(length(dx),length(dy));
  float detail=1.-smoothstep(.006,.027,pixel);
  vec2 paper=mat2(.87,.49,-.49,.87)*q;
  vec2 warp=texture2D(grain,q*9.5/512.).rg-.5;
  vec2 uvw=paper+warp*.035;
  float stroke=n(uvw*vec2(10.2,21.7))*.53+n(uvw*vec2(28.4,15.))*.32;
  float chip=n(mat2(.52,.85,-.85,.52)*uvw*47.);
  float lift=smoothstep(.314,.589,stroke+.146*(chip-.4));
  float lip=soft(stroke+.072*chip-.511,.051);
  float flecks=rough(paper*118.);
  float h=.0022*lift+.00182*lip+.0015*stroke+.0016*chip+.00086*flecks;
  // Convert the pair of screen-space derivatives back into surface slopes.
  float det=dx.x*dy.y-dx.y*dy.x;
  vec2 grad=(dFdx(h)*vec2(dy.y,-dy.x)+dFdy(h)*vec2(-dx.y,dx.x))*sign(det)/max(abs(det),1.e-10);
  vec3 bump=normalize(vec3(-grad,1.));
  float r=field(q*1.3)-.5;
  float gx=rough(paper*34.5);
  vec3 halfVec=normalize(vec3(.18,.62,.81)+vec3(V.x+V.z*N.x,V.y,abs(dot(V,N))));
  float shine=pow(sat(dot(bump,halfVec)),108.);
  float spark=pow(sat(dot(bump,normalize(vec3(-.36,-.32,1.)))),74.);
  float facets=.33*(bump.y+.52*bump.x)+.044*(lift-.5)+.041*(chip-.5);
  float distant=.143*gx+.117*rough(q*15.)+.052*rough(q*6.);
  float grainy=mix(distant,facets+.13*flecks+.084*rough(q*310.),detail);
  float dots=(shine+.48*spark)*(.405+.595*lip)*detail;
  dots+=pow(max(0.,2.*gx),5.)*(1.-detail);
  // Modulate only reflective facets. The underlying pearl texture stays fixed.
  float drift=sin(1.08*t+dot(q,vec2(2.1,.62))+3.8*gx);
  dots*=1.+(.15*drift+.054*cos(1.92*t-1.65*q.y+11.*r))*(1.-.65*day);
  float drop=max(0.,11.21-p.y);
  float strength=exp(-drop*.68);
  float lamps=soft(mod(q.x+.71,1.42)-.71,.275+.116*drop);
  // Each ground strip is 0.59 m apart. Keep the doorways free of upward spill.
  float strip=soft(mod(q.x+19.72+.295,.59)-.295,.202+.124*p.y);
  float opening=smoothstep(-.41,.75,min(abs(p.x+5.)-4.4,abs(p.x-14.5)-3.5));
  float uplight=exp(-p.y*1.03)*(.85+.145*strip)*opening;
  vec3 c=rgb(133.,118.,115.)+(.057*r+.014*cos(p.x*1.21))*vec3(.84,.9,1.);
  c+=vec3(.047,.062,.102)*soft(q.x+3.,11.)*soft(q.y-6.,4.2);
  float focus=soft(drop-.658,.514)*lamps;
  c+=strength*(.41+.36*lamps)*vec3(1.12,.96,.78)+focus*vec3(.256,.234,.197);
  c+=uplight*vec3(.84,.70,.68);
  c+=vec3(.121,.099,.114)*exp(-p.y*.33)*opening;
  float letters=soft(max(0.,abs(q.x-14.5)-2.48),.48)*soft(q.y-4.65,.41);
  c+=vec3(.045,.086,.175)*letters;
  c+=vec3(.22,.105,.072)*pool(q-vec2(-15.,9.63),vec2(2.35,1.56));
  vec3 daylight=mix(rgb(158.,162.,172.),rgb(217.,222.,226.),smoothstep(-11.,5.,-p.x*.64+p.y*.85+r));
  daylight+=.048*cos(1.03*p.x)+.15*uplight;
  c=mix(c,daylight,day);
  c+=(grainy+.059*r+.57*dots)*(1.-strength*.25);
  c*=.73+.27*smoothstep(0.,.23,p.y);
  float shadow=soft(max(0.,abs(p.x+5.125)-1.79),.115)*soft(p.y-2.014,.295);
  c*=1.-.34*shadow-.29*abs(N.x);
  c+=vec3(.105,.074,.041)*soft(abs(p.x+5.125)-1.68,.31)*soft(p.y-1.48,.65)*(1.-day);
  return c;
`,
  0xe2dcd6,
);

const asphalt = surface(
  'Aggregate asphalt',
  `
  ${pavement}
  vec2 q=p.xz;
  float grainy=.19*rough(q*183.)+.083*rough(q*65.)+.083*(field(q*3.)-.5);
  float spill=exp(-.43*abs(p.z))*(.85+.147*sin(p.x*1.46+.33));
  float sodium=pool(vec2(mod(p.x+1.,20.)-10.,p.z-8.9),vec2(4.3,3.75));
  vec3 c=rgb(64.,58.,60.)+spill*vec3(.44,.31,.24);
  c+=.042*field(q*.57)+vec3(.13,.093,.06)*sodium;
  c+=vec3(.161,.136,.105)*pool(q-vec2(14.5,2.),vec2(3.4,4.82));
  c+=vec3(.19,.06,.03)*pool(q-vec2(-22.,4.),vec2(5.,5.));
  c=mix(c,rgb(142.,141.,139.)+.1*spill,day)+grainy;
  float joint=abs(p.z-4.1+rough(q*7.)*.044);
  float width=max(.004,fwidth(p.z));
  c*=1.-.38*(1.-smoothstep(.013-width,.013+width,joint))*min(1.,.013/width);
  return mix(c,roadTone,fade);
`,
  0x625856,
);

const office = surface(
  'Glass curtain wall',
  `
  vec2 q=vec2(p.x+p.z,p.y)/vec2(1.24,1.92);
  vec2 k=floor(q);
  float edge=min(min(fract(q.x),1.-fract(q.x)),min(fract(q.y),1.-fract(q.y)));
  vec2 ref=reflect(-V,N).xy;
  float shade=field(ref*3.+p.y*.051)+hash(k)*.19-.16;
  vec3 c=mix(rgb(11.,19.,35.),rgb(28.,72.,129.),shade+.1*ref.x);
  if(hash(floor(q*vec2(.25,1.)))>.92){
    c=mix(rgb(73.,61.,41.),rgb(225.,182.,119.),hash(k))*(.4+.6*smoothstep(.16,.8,fract(q.y)));
    if(fract(q.y)>.89)c*=.46;
  }
  c=mix(c,mix(rgb(13.,61.,96.),rgb(129.,198.,236.),shade+.27),day);
  c*=.53+.47*smoothstep(.005,.025,edge);
  c*=.68+.32*smoothstep(0.,19.,p.y);
  return c;
`,
  0x193257,
);
const masonry = surface(
  'Brick and lintel',
  `
  vec2 q=vec2(p.x+p.z,p.y)/vec2(.29,.101);
  q.x+=.5*mod(floor(q.y),2.);
  float b=hash(floor(q));
  float mortar=smoothstep(.84,1.,abs(fract(q.y)-.5)*2.)+.4*step(.956,fract(q.x));
  vec3 c=mix(rgb(43.,40.,44.),rgb(183.,178.,173.),day);
  if(p.z<0.&&p.x < -19.8)c+=.24*soft(p.z,.91)+.21*soft(p.y-10.,3.);
  return c+(.051*b-.03)+mortar*.034+rough(q*10.)*.09;
`,
  0xb3b0aa,
);

function campaign() {
  const art = paint(896, 1536, (c) => {
    const backdrop = c.createLinearGradient(0, 40, 784, 1536);
    const stops = [
      '#21100f',
      '#a27b69',
      '#ab8a79',
      '#d5b9b1',
      '#aba6bf',
      '#b4a9c3',
      '#594651',
      '#221820',
      '#473c43',
    ];
    stops.forEach((s, i) => backdrop.addColorStop([0, 0.23, 0.34, 0.361, 0.41, 0.62, 0.667, 0.82, 1][i], s));
    c.fillStyle = backdrop;
    c.fillRect(0, 0, 896, 1536);
    for (let i = 0; i < 4; i++) {
      const x = 120 + i * 216;
      const spot = c.createRadialGradient(x, -10, 5, x, 18, 172);
      spot.addColorStop(0, '#fff8ddeb');
      spot.addColorStop(1, '#ffbf7600');
      c.fillStyle = spot;
      c.fillRect(0, 0, 896, 230);
    }
    c.textAlign = 'center';
    c.save();
    c.translate(453, 771);
    c.rotate(-0.51);
    const metal = c.createLinearGradient(-124, 0, 124, 0);
    [
      '#261b26',
      '#fcf3ef',
      '#55404d',
      '#ffeef2',
      '#281c27',
      '#514955',
      '#f8f2f2',
      '#3a2634',
      '#faefee',
      '#221728',
    ].forEach((s, i) => metal.addColorStop(i / 9, s));
    c.shadowColor = '#231527ef';
    c.shadowOffsetX = -74;
    c.shadowOffsetY = 54;
    c.shadowBlur = 6;
    c.beginPath();
    c.arc(0, -63, 92, pi, 2 * pi);
    c.lineTo(92, 8);
    c.moveTo(-92, -63);
    c.lineTo(-92, 8);
    c.strokeStyle = metal;
    c.lineWidth = 28;
    c.stroke();
    const body = c.createLinearGradient(-139, 0, 140, 22);
    ['#1f1625', '#efdad7', '#985d47', '#ffe0c9', '#c99f99', '#f4d1bd', '#664448', '#fae4db', '#35242a'].forEach(
      (s, i) => body.addColorStop(i / 8, s),
    );
    c.fillStyle = body;
    c.beginPath();
    c.roundRect(-136, -30, 272, 205, [9, 9, 91, 91]);
    c.fill();
    c.shadowColor = 'transparent';
    c.lineWidth = 7;
    c.stroke();
    c.textAlign = 'center';
    c.font = '62px Times New Roman';
    c.fillStyle = '#672426';
    c.fillText('SK-II', 0, 55);
    c.font = '14px Arial';
    c.fillText('PITERA™ SERUM', 0, 84);
    c.restore();
    c.fillStyle = '#fff7ef';
    c.font = '27px Arial';
    c.letterSpacing = '22px';
    c.fillText('POP-UP STORE', 452, 253);
    c.font = 'bold 64px Arial';
    c.letterSpacing = '1px';
    c.fillText('LOCK IN YOUTH', 448, 342);
    c.font = 'italic 40px Times New Roman';
    c.fillText('09.04 Fri  -  09.06 Sun', 448, 1344);
    c.font = '26px Arial';
    c.fillText('11:00 - 20:00', 448, 1398);
  });
  return new T.MeshBasicMaterial({ map: art });
}

function neighborhood(g: T.Group, lights: ReturnType<typeof exteriorLights>, outdoor: T.Material) {
  const rng = seed(792);
  const facade = boxes(office),
    ribs = boxes(black),
    floors = boxes(masonry);
  function tower(x: number, z: number, w: number, h: number, d: number, ribbon = false) {
    facade.put(x, h / 2, z, w, h, d);
    const n = Math.floor(h / 3.6);
    for (let i = 0; i <= n; i++) {
      const y = (h * i) / n;
      if (ribbon) floors.put(x + 0.38 * Math.sin(y * 0.42), y, z, w + 1.14, 1.64, d + 1.14);
      else ribs.put(x, y, z, w + 0.084, 0.134, d + 0.084);
    }
    if (!ribbon) {
      // Keep the returns inside the footprint so no mullion covers a whole pane.
      for (let xx = -w / 2 + 0.08; xx < w / 2; xx += 5) ribs.put(x + xx, h / 2, z, 0.09, h, d + 0.15);
      for (let zz = -d / 2 + 0.08; zz < d / 2; zz += 5) ribs.put(x, h / 2, z + zz, w + 0.15, h, 0.09);
    }
    floors.put(x, h + 0.72, z - 2, w * 0.61, 1.55, d * 0.58);
  }
  tower(-38.5, -13.24, 17, 38, 16, true);
  tower(westTower.x, westTower.z, westTower.width, 47, westTower.depth);
  tower(27, -20, 11, 22, 17);
  tower(44, -12.74, 13, 17, 16);
  tower(3, -51, 22, 38, 14);
  tower(-17, -51, 15, 35, 17);
  for (let i = -3; i < 4; i++) tower(i * 18, 28 + rng() * 5, 14, 14 + 18 * rng(), 15, i % 2 === 0);
  // Keep the view down the street clear to the photographic horizon.
  [facade, ribs, floors].forEach((b) => b.finish(g));
  ground(g, asphalt, 0, -0.121, 0, 226, 140);
  box(g, masonry, 0, -0.084, 1.01, 40, 0.14, 2.02);
  box(g, trim, 0, -0.074, 2, 40, 0.15, 0.17);
  const paving = surface(
    'Sidewalk',
    `
    ${pavement}
    // Filter each joint over its own footprint. A shallow angle must not
    // turn a narrow bed joint into a row of black dots.
    vec2 q=p.xz*vec2(2.,3.);
    vec2 fw=max(fwidth(q),vec2(.0001));
    q.x+=mod(floor(q.y),2.)*.5;
    vec2 cell=floor(q);
    vec2 d=.5-abs(fract(q)-.5);
    vec2 joint=1.-smoothstep(vec2(.006,.009)-fw*.52,vec2(.011,.015)+fw*.52,d);
    joint*=min(vec2(1.),vec2(.017,.024)/fw);
    float line=max(joint.x,joint.y);
    float bevel=.069*soft(d.x-.022,.011)*sign(.5-fract(q.x))+.058*soft(d.y-.03,.02)*sign(.5-fract(q.y));
    bevel*=1.-smoothstep(.025,.088,max(fw.x,fw.y));
    float light=max(0.,1.-abs(p.z)*.5)*(.26+.073*sin(p.x*3.))*(1.-.78*day);
    vec3 c=mix(rgb(103.,92.,83.),rgb(184.,180.,174.),day)+.08*(hash(cell)-.5)+mineral(p.xz)+.082*rough(q*95.);
    if(p.z<2.1) {
      float opening=1.-smoothstep(4.17,4.61,abs(p.x+5.));
      light*=1.-.66*opening;
      c+=vec3(.266,.192,.138)*soft(p.z-.24,.66)*(soft(p.x+4.025,.62)+soft(p.x+6.225,.62))*(1.-day);
      c*=1.-.45*exp(-abs(p.z)*9.);
    }
    c+=vec3(.14,.11,.073)*soft(mod(p.x+1.,20.)-10.,3.71)*soft(p.z-10.55,2.42)*(1.-day);
    float shop=soft(p.z-15.94,1.9)*(.59+.38*sin(p.x*.934));
    c+=vec3(.272,.16,.059)*shop*(1.-day);
    return mix((c+light+bevel)*(1.-.49*line),walkTone,fade);
  `,
    0xa8a5a2,
  );
  ground(g, paving, 0, -0.009, 1, 40, 1.89);
  ground(g, paving, 0, -0.031, 13.27, streetEnd * 2, 6.04);
  box(g, trim, 0, -0.094, 10.2, streetEnd * 2, 0.129, 0.17);
  const stripe = cards(lit(0xa58b5d));
  for (let i = -20; i <= 20; i++) {
    for (const z of [2.57, 9.76]) if (i !== -5) stripe.put(i * 4, -0.116, z, 2.9, 0.09, 1, -half);
  }
  stripe.finish(g);
  const paint = lit(0xa8a49e);
  for (let i = 0; i < 7; i++) ground(g, paint, -23, -0.113, 1.1 + i * 0.81, 2.92, 0.37);
  const lamps = rods(black, 10);
  for (let i = -4; i <= 3; i++) {
    const x = 20 * i + 9;
    lamps.put(x, 3.35, 11, 0.071, 6.8, 0.071);
    lamps.rod(v(x, 6.72, 11), v(x, 7.3, 9.36), 0.059);
    box(g, outdoor, x, 7.28, 9.21, 0.29, 0.079, 0.54);
    lights.street(x, 7.28, 9.21);
    contact(g, x, -0.031, 11, 1.4, 0.86);
  }
  lamps.finish(g);
  // Keep the edge of the street quiet in front of the campaign wall.
  const drains = boxes(lit(0x2a2222));
  for (let i = 0; i < 36; i++) drains.put(6.41 + i * 0.066, -0.112, 10.031, 0.027, 0.014, 0.26);
  drains.finish(g);
  const planter = group(g, 'Street trees', -14.5, -0.02, 12.67);
  for (const x of [-9, 1, 11]) {
    box(planter, masonry, x, 0.312, 0, 3.06, 0.66, 1.37);
    const tree = garden(planter, x, 0.63, 0, 2.73, 1, 4.38 + Math.sin(x) * 0.69, 985 + x, 1.19);
    tree.traverse((o) => {
      if (o instanceof T.InstancedMesh && o.material instanceof T.MeshStandardMaterial) {
        o.material = o.material.clone();
        o.material.color.multiplyScalar(0.126);
      }
    });
    contact(planter, x, 0, 0, 6.41, 3.26);
  }
  for (const x of [-39, -32, 31, 39]) {
    garden(g, x, -0.08, 0.58, 2.62, 2, 5.76, 381 + x, 1.08);
    contact(g, x, -0.009, 0.58, 4.95, 2.97);
  }
}

export function exterior(root: T.Scene, maps: T.Texture[]) {
  const g = group(root, '01  Seongsu · evening street');
  const sky = surface(
    'Twilight',
    `
    return ${skyColour};
  `,
    0x153f7b,
  );
  const dome = mesh(g, new T.SphereGeometry(148, 36, 22), sky);
  dome.userData.omit = true;
  const lights = exteriorLights();
  const outdoor = emitter('Street and facade', 0xffe3bb, 4.8);
  const context = group(g, 'Street context');
  neighborhood(context, lights, outdoor);
  streetscape(context, maps);
  const building = group(g, 'Pearl facade');
  box(building, masonry, -4.5, 7.35, -3.54, 30.94, 7.32, 6.92);
  box(building, masonry, 14.5, 7.35, -3.54, 7.1, 7.32, 6.92);
  box(building, masonry, 19, 5.5, -3.54, 2, 11, 6.92);
  box(building, masonry, -19.93, 5.5, -3.54, 0.14, 11, 6.92);
  box(building, masonry, -4.52, 1.85, -6.94, 30.96, 3.7, 0.21);
  box(building, masonry, -4.52, 1.85, -1, 30.96, 3.7, 0.21);
  box(building, masonry, -4.52, 1.85, -3.5, 30.96, 3.7, 4.87);
  box(building, black, 0, 11.01, -3.52, 40.14, 0.09, 7.17);
  box(building, masonry, 19.975, 5.5, -3.55, 0.048, 11, 7.06);
  box(building, masonry, 20.99, 1.14, -0.14, 2, 2.28, 0.13);
  const wrap = (a: number, b: number, bottom = 0, top = 11) =>
    panel(building, pearl, (a + b) / 2, (bottom + top) / 2, 0, b - a, top - bottom);
  wrap(-20, 20, 3.68);
  wrap(-20, -9.4, 0, 3.68);
  wrap(-9.4, -0.6, 2, 3.68);
  wrap(-0.6, 11, 0, 3.68);
  wrap(18, 20, 0, 3.68);
  const prepareEntry = storefront(root, building, context, dome, pearl);
  const poster = campaign();
  panel(building, poster, -20.012, 6.46, -2.94, 5.82, 8.93, -half);
  box(building, black, -20.008, 6.46, -2.94, 0.006, 8.99, 5.87);
  for (const x of [11, 18]) {
    box(building, bronze, x, 1.83, -0.12, 0.18, 3.66, 0.45);
    for (let i = 0; i < 6; i++)
      box(building, trim, x + (x === 11 ? 1 : -1) * 0.102, 1.74, -0.21 - i * 0.12, 0.13, 3.48, 0.063);
    box(building, masonry, x, 1.81, -3.59, 0.19, 3.63, 6.71);
  }
  box(building, bronze, 14.5, 3.55, -0.17, 7.01, 0.31, 0.52);
  const returnWall = surface(
    'Tunnel wash',
    `
    float light= .44 + .41*pow(abs(cos(p.z*1.24)),4.)*smoothstep(0.,3.42,p.y);
    vec2 q=vec2(p.z*1.16,p.y*1.84);
    return vec3(.76,.69,.61)*light+.054*rough(q*72.)-.089*(1.-smoothstep(0.,.006,fract(q.y)));
  `,
    0xb4a99c,
  );
  for (const x of [11.103, 17.897]) panel(building, returnWall, x, 1.771, -3.54, 6.82, 3.54, half);
  box(building, black, 14.5, 3.53, -3.6, 7, 0.14, 6.9);
  panel(building, poster, 11.108, 1.69, -4.29, 2.27, 3.4, half);
  for (const z of [-1.1, -3.7, -5.8]) {
    for (const x of [11.87, 17.13]) cylinder(building, led, x, 3.444, z, 0.087, 0.036);
    box(building, bronze, 14.5, 3.42, z, 7, 0.13, 0.1);
  }
  const emboss = lit(0x785e59);
  sign(building, emboss, -14.977, 9.232, 0.008, 1.18).scale.z = 0.056;
  sign(building, red, -15, 9.32, 0.062, 1.18);
  for (const x of [-15.68, -14.32]) box(building, trim, x, 10.45, 0.145, 0.027, 1.53, 0.034);
  label(building, 'LOCK IN YOUTH', 14.5, 4.58, 0.038, 5.62, 0.73, 0, '#635453');
  const title = label(building, 'LOCK IN YOUTH', 14.5, 4.66, 0.097, 5.62, 0.73, 0, '#c2d7ff');
  const letters = emitter('White neon', 0xffffff, 2.53);
  letters.map = letters.emissiveMap = (title.material as T.MeshBasicMaterial).map;
  letters.transparent = true;
  letters.depthWrite = false;
  title.material = letters;
  const arms = boxes(black),
    bulbs = boxes(outdoor);
  for (const x of Array.from({ length: 29 }, (_, i) => (i - 14) * 1.42)) {
    arms.put(x, 11.22, 0.39, 0.035, 0.042, 1.21);
    arms.put(x, 11.13, -0.16, 0.035, 0.22, 0.046);
    lights.roof(x, 1.017);
  }
  for (let i = 0; i < 4; i++) {
    arms.put(-20.48, 11.22, -0.69 - 1.51 * i, 1.11, 0.045, 0.038);
    lights.roof(-21.03, -0.69 - 1.51 * i, true);
  }
  for (let x = -19.72; x < 19.94; x += 0.59)
    if ((x < -9.4 || x > -0.6) && (x < 11 || x > 18)) {
      arms.put(x, 0.052, 0.16, 0.55, 0.083, 0.11);
      bulbs.put(x, 0.098, 0.15, 0.527, 0.03, 0.069);
    }
  arms.finish(building);
  bulbs.finish(building);
  const setNight = lights.finish(building);
  return {
    street: g,
    prepareEntry,
    updateExterior: () => {
      const night = day.value < 0.5;
      setNight(night);
      outdoor.emissiveIntensity = night ? 4.8 : 0.52;
      letters.emissiveIntensity = night ? 2.53 : 1.24;
    },
  };
}
