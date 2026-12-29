// SPDX-License-Identifier: GPL-3.0-only © 2026 AIB Inc.
import * as T from 'three';

// All measurements below are in mm, relative to the animated neck or waist.
// Store the same square-root pigment values as the geometry in palace.bin.
const {sin, cos, PI, exp, abs, min, max} = Math;
const bell = x => exp(-x*x);
const tint = (c, k) => c.map(v => v*k);
const ink = [26,26,30];

class Cloth {
  xyz = [];
  rgb = [];
  indices = [];
  ring(n, point, previous) {
    const start = this.xyz.length / 3;
    for (let i=0; i<n; i++) {
      const [x,y,z,c] = point(i*2*PI/n, i);
      this.xyz.push(x*.001,y*.001,z*.001);
      this.rgb.push(...c);
      if (previous !== undefined) {
        const j = (i+1)%n;
        this.indices.push(previous+i,previous+j,start+i, start+i,previous+j,start+j);
      }
    }
    return start;
  }
  loft(rows, n, point) {
    let last;
    rows.forEach((row, i) => { last = this.ring(n, t => point(row,t,i), last); });
  }
  bands(rows,c,n=36) {
    this.loft(rows,n,([z,w,d,y,k=1],t) => [w*cos(t),y+d*sin(t),z,tint(c,k)]);
  }
  finish() {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.xyz,3));
    g.setAttribute('color', new T.Uint8BufferAttribute(this.rgb,3,true));
    g.setIndex(this.indices);
    g.computeVertexNormals();
    return g;
  }
}

// A close-fitting band, two stepped lobes and gently swept gauze wings.
export function samo(head) {
  const g = head.geometry;
  // Fit at the temples. The outermost vertices include the ears.
  const pos = g.attributes.position;
  let temple = 0;
  for (let i=0; i<pos.count; i++) {
    if (pos.getZ(i)>.14) temple=Math.max(temple,Math.abs(pos.getX(i))*1000);
  }
  // Vertex 9 is the glabella on the shared landmark layout. Leave the
  // eyebrows free while seating the band lower at the temples and nape.
  const brow = pos.getZ(9)*1000;
  const forehead = pos.getY(9)*1000;
  const offset = forehead-111;
  const w = temple+12;
  const cap = new Cloth();
  cap.bands([
    [165,40,58,6,.35],[159,60,76,6,.45],[158,78,98,6,.58],[159,w,109,6,.65],[164,w+1,111,6,.88],
    [178,w,111,6,.96],[197,w-2,107,6],[216,w-5,101,5],
    [230,w-10,92,4],[239,w-17,80,4],[244,w-28,63,4],[246,0,0,4]
  ],ink,48);
  cap.bands([
    [182,w-14,60,-33,.74],[202,w-7,68,-35,.8],[228,w-6,70,-36],[257,w-9,67,-38],
    [274,w-15,60,-40],[284,w-25,49,-41],[289,w-40,35,-42],[291,0,0,-42]
  ],[30,30,34],48);
  for (const z of [162,179]) {
    cap.bands([[z-2,w,110,6],[z-1,w+2,112,6],[z+1,w+2,112,6],[z+2,w,110,6]],ink);
  }
  cap.bands([[164,w+1,111,6],[166,w+2,112,6],[176,w+1,112,6],[179,w,111,6]], [17,17,21]);
  for (const s of [-1,1]) {
    const wing = [[60,0],[79,6],[99,6],[116,10],[139,16],[162,20],
      [180,20],[193,17],[203,11],[207,5],[208,0]];
    cap.loft(wing,16,([x,h],a) => {
      const u = (x-60)/148;
      const edge = Math.abs(sin(a));
      return [s*x,-58-71*u+(h ? 3+3*(1-u) : 0)*cos(a),
        186+22*u+9*u*u+h*sin(a),tint(ink,edge>.9 ? .68 : 1.16)];
    });
  }
  const fitted = cap.finish();
  // Pitch about the front rim. The band reaches the hair even on the heads
  // with a high forehead or a flatter occiput.
  fitted.rotateX(.072);
  fitted.translate(0,(offset+12)*.001,(brow+13-166)*.001);
  return fitted;
}

function tunic(g, dye, width, depth, seed) {
  // The sleeve seam drops from the neck. Folds deepen beside the rigid
  // embroidery, with a little excess silk caught above the sash.
  const rows = [[-54,173,116],[-4,183,130],[41,186,131],[53,202,145],[62,210,151],
    [76,209,151],[88,201,143],[102,204,147],[120,208,149],[146,210,150],
    [179,213,151],[219,216,151],[265,221,150],[309,228,147],[340,235,144],
    [365,232,139],[382,222,134],[395,209,129],[405,193,124],[415,174,119],[429,141,110],
    [443,114,102],[452,96,94],[456,77,74]];
  g.loft(rows,72,([z,w,d],t) => {
    const x=cos(t), y=sin(t), side=Math.abs(x);
    const fullness = bell((z-104)/68);
    const a=t+.12*sin(z*.016+seed)+.0014*(z-305)*x;
    const fold=(5.3*sin(13*a+seed)+2.7*cos(22*a)) * (.13+.87*side)
      + fullness*6*sin(.086*z+5*x+seed);
    const seam = y<0 && side<.04 ? 1 : 0;
    const fall = bell((z-379)/52) * sin(15*side+z*.058+seed);
    const shade = 1 + .014*fold + .058*fall - .14*seam - .1*bell((z-450)/16);
    const px = x*(w*width+fold);
    const py = y*(d*depth+fold+5*fall-seam*2);
    const panel = min(1,max(0,(146-abs(px))/31)) * min(1,max(0,(z-88)/32),max(0,(402-z)/37));
    const underlay = Math.sign(y)*depth*(160-23*(px/116)**2);
    return [px,py+(underlay-py)*panel,
      z+fullness*6*sin(5*t+seed)+Math.max(0,z-338)*.036*x*sin(seed),tint(dye,shade)];
  });
  g.bands([[425,115,109,5],[431,116,110,7],[444,109,106,8],[458,100,100,12],
    [462,98,99,13],[465,94,95,13]],tint(dye,.78));
  g.bands([[458,100,101,12],[461,100,101,12],[463,97,99,12]],tint(dye,1.22));
  g.bands([[458,96,94,13,.82],[469,90,87,15],[481,77,75,15],[483,72,70,15],[482,60,55,14,.76]], [212,204,182]);
}

function sleeve(g, dye, side, width, lift, seed) {
  // Shoulder to elbow to cuff. The upper and lower contours follow different
  // arcs so the underside hangs freely as the forearm crosses the body.
  const rows = [
    // x, y, top, hem, half breadth, turn
    [122,0,425,240,87,0],[152,2,420,216,98,0],[188,3,405,178,108,.04],
    [215,6,389,135,111,.18],[233,12,366,93,115,.41],[247,22,338,52,116,.66],
    [259,35,302,14,113,.91],[267,62,268,-23,108,1.19],[267,97,250,-53,104,1.46],
    [258,141,241,-77,101,1.67],[244,179,240,-89,94,1.89],[220,213,246,-96,88,2.17],
    [191,243,253,-96,82,2.42],[160,265,263,-90,78,2.64],[130,279,270,-83,76,2.84],
    [98,291,277,-71,75,3.01],[73,297,284,-56,73,3.1],[62,300,286,-49,72,PI],
    [58,300,285,-47,71,PI],[58,300,279,-41,65,PI],[70,300,270,-39,60,PI]
  ];
  g.loft(rows,40,([x,y,top,hem,w,angle],t,i) => {
    const u=i/17, h=sin(t), v=cos(t);
    const f=(5.4*cos(7*t+3*u+seed)+3.5*cos(11*t-5*u)+3.3*sin(5*t+9*u+seed))*(.45+.55*abs(v));
    const lap = [1,.76,1.22,.56,.36][i-16] ?? 1;
    const pleats = 5.3*cos(21*u+3*h+seed)*bell((i-13)/4.6);
    const radius=w+f+pleats-20*bell((i-8)/3.2);
    const rise=side*16*min(1,u*u);
    const fall=16*bell((i-10)/4);
    const outward = x*(1+(width-1)*(1-u)) + radius*v*sin(angle);
    return [side*(outward-15*bell((i-9)/3.2)-19*max(0,-h)*u), y+radius*v*cos(angle),
      (top+hem)*.5 + ((top-hem)*.5+f)*h + lift*min(1,u) + rise + fall + 4*sin(seed)*(1-u),
      tint(dye, lap*(1+.018*f+.021*pleats-.13*bell((i-3)/1.1)))];
  });
}

// Sections perpendicular to the local X axis. Taper each phalanx at its
// joint and roll the fingertips around the edge of the tablet.
function grip(g, side, lift, tablet) {
  const skin = [178,124,94];
  const z = 242 + lift + side*(tablet ? 31 : 19);
  const base = 229 + lift + side*19;
  function profile(rows, pigment, n=12) {
    g.loft(rows,n,([x,y,h,w,d,k=1],t) =>
      [side*x,y+w*cos(t),z+h+d*sin(t),tint(pigment,k)]);
  }
  const wrist=base-z;
  profile([[72,300,wrist,34,32],[61,303,wrist,36,33],[53,305,wrist,35,33],
    [48,308,wrist,33,32],[47,308,wrist,30,30,.93],[48,309,wrist,23,21,.54]], [211,200,172],24);
  // The bridge attendants clasp their hands, one slightly ahead of the other.
  const clasp = tablet ? 0 : 13*side;
  profile([[73,304,wrist,23,24,.68],[53,309,wrist,26,26,.88],
    [42,318,wrist*.53,28,31],[34,323+clasp*.64,wrist*.18,26,33],
    [24,326+clasp,0,23,32],[16,326+clasp,0,17,29],[9,326+clasp,0,0,0]],skin,20);
  for (let i=0; i<4; i++) {
    const h=22-i*14.5, r=8.7-.58*i, tip=[-13,-17,-14,-8][i];
    const y=tablet ? 341+.1*(z+h-lift-240) : 338+clasp;
    const row=[
      [40,322,h+wrist*.42,0,0],[36,334,h+wrist*.19,r,r],
      [29,y,h,r*1.18,r*1.05],[23,y+5,h-1,r,r],[17,y+7,h-1,r*.91,r*.93],
      [10,y+8,h-2,r,r,.96],[5,y+8,h-2,r*.93,r*.91],
      [tip+5,y+7,h-3,r*.84,r*.88],[tip+2,y+6,h-4,r*.63,r*.68],[tip,y+4,h-4,0,0]
    ];
    // Turn each finger slightly towards the palm.
    const curl=(i-1.5)*1.8 - side*2;
    for (const p of row) p[2]+=curl*(1-p[0]/40);
    profile(row,skin,10);
    // Subtle, flush nail beds with a rounded free edge.
    const nail=h-3+curl*(1-(tip+5)/40);
    profile([[tip+11,y+13,nail,0,0],[tip+9,y+13,nail,1,r*.46],
      [tip+4,y+12,nail,1,r*.50],[tip+2,y+10,nail-1,.6,r*.31],
      [tip+1,y+9,nail-1,0,0]], [188,140,118],8);
  }
  profile([[48,307,wrist+11,0,0],[42,315,wrist+16,14,15],
    [35,319,14+wrist*.4,14,14],[28,324,21,12,12],
    [20,326+clasp,25,10,10],[14,326+clasp,28,9,9],[8,325+clasp,29,7,7],[5,324+clasp,29,0,0]],skin);
}

function tablet(g, lift) {
  // Thin curved ivory hu, with a softened lip and a broad, flat face.
  const ivory=[220,204,165];
  const rows=[[170,12,2],[181,14,5],[260,16,5],[352,18,5],[416,19,5],
    [423,17,4],[427,10,3],[428,0,0]];
  const flat=x=>Math.sign(x)*Math.pow(Math.abs(x),.43);
  g.loft(rows,20,([h,w,d],t) =>
    [w*flat(cos(t)),330+.1*(h-240)+d*flat(sin(t)),h+lift,ivory]);
}

// Keep the embroidered patches, metal fittings, belt and neck from the
// original. Use their actual measurements so each official retains his build.
export function dress(body, labels, id) {
  const {position, color} = body.attributes;
  const indices = body.index.array;
  const robe = labels.findIndex(n=>n.startsWith('Danryeong'));
  const skin = labels.findIndex(n=>n.startsWith('Skin, hair'));
  const patch = labels.findIndex(n=>n.includes('badge'));
  const retained = [];
  // Sash bands in figures.tunic relative to the 970 mm animation pivot.
  const beltLevels = new Set([-14,-13,-7,41,47]);
  const onBelt = i => beltLevels.has(Math.round(position.getZ(i)*1000));
  let belt=0, chest=0, low=Infinity, high=-Infinity, hasTablet=false, dye;
  for (const group of body.groups) {
    const slot = group.materialIndex;
    const first=retained.length;
    for (let i=group.start; i<group.start+group.count; i+=3) {
      const a=indices[i], b=indices[i+1], c=indices[i+2];
      const x=position.getX(a)*1000, y=position.getY(a)*1000, z=position.getZ(a)*1000;
      if (slot===robe) {
        if (z>180 && Math.abs(y)<180 && Math.abs(x)<235 && !dye)
          dye=Array.from(color.array.subarray(3*a,3*a+3));
        // Isolate the sash below the tunic's rolled waist.
        if (!onBelt(a) || !onBelt(b) || !onBelt(c)) continue;
        belt=Math.max(belt,Math.abs(x));
      }
      if (slot===skin && y>200) {
        if (color.array[3*a]>190) hasTablet=true;
        else {low=Math.min(low,z);high=Math.max(high,z);}
        continue;
      }
      if (slot===patch) chest=Math.max(chest,Math.abs(y));
      retained.push(a,b,c);
    }
    group.start=first;
    group.count=retained.length-first;
  }
  body.setIndex(retained);
  const width=belt/201, depth=chest/163, lift=(low+high)*.5-255;
  const cloth = new Cloth();
  tunic(cloth,dye,width,depth,id);
  for (const s of [-1,1]) sleeve(cloth,dye,s,width,lift,id+s);
  const silkCount = cloth.indices.length;
  for (const s of [-1,1]) grip(cloth,s,lift,hasTablet);
  if (hasTablet) tablet(cloth,lift);
  const g=cloth.finish();
  g.addGroup(0,silkCount,robe);
  g.addGroup(silkCount,cloth.indices.length-silkCount,skin);
  return g;
}
