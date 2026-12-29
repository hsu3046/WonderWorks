// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { clamp, tau } from './dimensions.ts';

// The first coordinate is distance aft of the lip, not distance from the centre.
// Body sections are taken normal to the spine, in metres at 8.8 m total length.
export const whaleLength = 8.8;
type Point = [number,number,number];
type Section = [number,number,number,number];
const sections:Section[] = [
  // station, half-beam, upper and lower ordinates
  [0,.582,.125,-.007],[.037,.64,.166,-.072],[.12,.697,.216,-.151],
  [.32,.752,.281,-.256],[.58,.795,.347,-.376],[.94,.802,.434,-.479],
  [1.34,.784,.527,-.563],[1.79,.768,.62,-.647],[2.29,.759,.677,-.72],
  [2.81,.73,.701,-.737],[3.33,.672,.68,-.67],[3.82,.61,.657,-.589],
  [4.41,.532,.615,-.476],[5.02,.454,.523,-.377],[5.67,.365,.405,-.286],
  [6.16,.287,.322,-.231],[6.64,.206,.242,-.171],[7.05,.157,.182,-.131],
  [7.32,.113,.144,-.102],[7.48,.074,.116,-.084],[7.67,.006,.008,-.001],
];

function profile(rows:Section[], distance:number) {
  let j=0;
  while(j<rows.length-2 && distance>rows[j+1][0]) j++;
  const p=rows[Math.max(0,j-1)],a=rows[j],b=rows[j+1],q=rows[Math.min(rows.length-1,j+2)];
  const d=b[0]-a[0], t=clamp((distance-a[0])/d,0,1), f=t*t*(3-2*t);
  const v=(i:number)=>a[i]*(1-f)+b[i]*f+
    ((b[i]-p[i])/(b[0]-p[0])*(1-t)-(q[i]-a[i])/(q[0]-a[0])*t)*t*(1-t)*d;
  return [v(1),v(2),v(3)] as Point;
}
const gauss=(d:number)=>Math.exp(-d*d);
const smooth=(x:number,a:number,b:number)=>T.MathUtils.smoothstep(x,a,b);

// Exporters can unwrap each closed section independently and omit the attached fish.
interface MeshOptions {
  section?:(rows:number,cols:number)=>void;
  remoras?:boolean;
}
export function whaleGeometry(juvenile=false,options?:MeshOptions) {
  const points:number[]=[],indices:number[]=[],info:number[]=[];
  // Each strip is closed in the circumferential direction to keep the lighting continuous.
  function strip(rows:number,cols:number,shape:(a:number,b:number)=>[Point,Point],flip=false){
    options?.section?.(rows,cols);
    const base=points.length/3;
    for(let j=0;j<=rows;j++)for(let k=0;k<cols;k++){
      const [p,uvw]=shape(j/rows,tau*k/cols);
      points.push(...p); info.push(...uvw);
      if(!j)continue;
      const u=base+(j-1)*cols+k,v=base+(j-1)*cols+(k+1)%cols;
      if(flip) indices.push(u,v,u+cols,v,v+cols,u+cols);
      else indices.push(u,u+cols,v,v,u+cols,v+cols);
    }
  }
  // The broad snout gradually changes from a flattened superellipse to a round section.
  // Three lateral keels and five branchial slits are sculpted into the side of the trunk.
  strip(194,104,(a,t)=>{
    const s=7.67*(.52*a+.48*a*a);
    const [width,up,down]=profile(sections,s);
    const exponent=.73+.27*smooth(s,.43,2.76);
    const power=(v:number)=>Math.sign(v)*Math.pow(Math.abs(v),exponent);
    const vertical=power(Math.sin(t)), across=power(Math.cos(t));
    const head=1-smooth(s,.025,.88);
    const side=Math.abs(across);
    const y=(up+down)*.5+vertical*(up-down)*.5-.051*head*side*side;
    const lip=.17*head*Math.pow(side,3);
    const keel=smooth(s,1.91,2.94)*(1-smooth(s,6.85,7.43));
    let relief=keel*(.019*gauss((vertical-.79)/.061)+.034*gauss((vertical-.45)/.063)
      +.044*gauss((vertical-.08)/.066))*(1-.66*smooth(s,4.76,7.37));
    let groove=0;
    for(let i=0;i<5;i++) {
      const h=1-.047*i;
      const u=(vertical+.07)/h;
      const x=s-(1.36+.183*i+.22*u*u-.075*u);
      const mask=(1-smooth(Math.abs(u),.46,.765))*smooth(side,.48,.84);
      relief+=mask*(.022*gauss((x+.058)/.053)-.022*gauss(x/.033));
      groove=Math.max(groove,mask*gauss(x/.033));
    }
    const z=(width+relief)*across;
    const ridge=Math.max(0,relief)*keel;
    return [[s+lip,y,z],[0,vertical,groove-ridge*3.8]];
  });
  // A recessed mouth, not a painted stripe across the head.
  strip(9,104,(a,t)=>{
    const c=Math.cos(t), v=Math.sin(t);
    const b=Math.pow(Math.abs(c),.73)*Math.sign(c)*(1-a);
    return [[-.002+.17*Math.abs(b)**3+.186*a,.059-.051*b*b+.066*Math.sign(v)*Math.abs(v)**.73*(1-a),.582*b],[1,0,0]];
  },true);

  // Upright foils. Slices run from the embedded root to a narrow, swept tip.
  // Each section carries real chord and thickness, including the fork in the tail.
  function upright(profileRows:Section[], sign:number, kind:number) {
    strip(28,26,(a,t)=>{
      const h=T.MathUtils.lerp(profileRows[0][0],profileRows.at(-1)![0],a);
      const [lead,trail,radius]=profile(profileRows,h);
      const u=.5+.5*Math.cos(t);
      const z=radius*Math.sin(t)*(1.22-.6*u);
      return [[lead+(trail-lead)*u,h*sign,z],[kind,a,u]];
    },sign<0);
  }
  upright([[.43,3.78,5.00,.085],[.61,3.93,4.96,.128],[.73,4.09,4.87,.118],
    [1.04,4.29,4.75,.078],[1.255,4.47,4.69,.042],[1.294,4.566,4.582,.002]],1,2);
  upright([[.226,5.91,6.61,.042],[.32,6.06,6.52,.049],[.495,6.33,6.47,.023],[.512,6.405,6.415,.002]],1,2);
  upright([[.11,5.98,6.60,.037],[.213,6.06,6.52,.046],[.344,6.27,6.45,.029],[.38,6.37,6.39,.002]],-1,3);
  upright([[0,7.17,7.645,.114],[.16,7.245,7.72,.103],[.49,7.46,7.986,.088],[.84,7.79,8.17,.066],
    [1.13,8.13,8.391,.047],[1.36,8.511,8.65,.026],[1.47,8.764,8.8,.006],[1.477,8.79,8.8,.001]],1,4);
  upright([[0,7.17,7.645,.114],[.17,7.28,7.715,.096],[.39,7.39,7.86,.063],
    [.65,7.64,8.00,.041],[.765,7.88,8.059,.026],[.787,8.024,8.037,.004]],-1,4);
  // Paired fins. The lateral component of the pectoral exceeds a metre on each side.
  for(const sign of [-1,1]) {
    function wing(rows:Section[],kind:number) {
      strip(32,24,(a,t)=>{
        const z=T.MathUtils.lerp(rows[0][0],rows.at(-1)![0],a);
        const [lead,trail,thick]=profile(rows,z);
        const u=.5+.5*Math.cos(t);
        const y=kind===5?-.231-.485*a-.237*a*a+.073*u:-.288-.174*a;
        return [[lead+(trail-lead)*u,y+thick*Math.sin(t)*(1.25-.67*u),z*sign],[kind,a,u]];
      },sign>0);
    }
    wing([[.41,2.06,3.45,.09],[.749,2.24,3.237,.148],[1.02,2.51,3.22,.125],
      [1.41,2.82,3.48,.103],[1.76,3.31,3.922,.068],[1.897,3.795,4.059,.024],
      [1.905,3.962,4.012,.006]],5);
    wing([[.195,4.57,5.628,.056],[.385,4.64,5.398,.081],[.568,4.864,5.394,.06],
      [.759,5.07,5.45,.036],[.832,5.287,5.319,.004]],6);
    function oval(c:Point,rad:Point,kind:number) {
      strip(12,18,(u,a)=>{
        const h=Math.PI*(u-.5),w=Math.cos(h);
        return [[c[0]+Math.sin(h)*rad[0],c[1]+w*Math.cos(a)*rad[1],c[2]+w*Math.sin(a)*rad[2]],[kind,0,0]];
      },true);
    }
    // Four continuous bands follow the curvature of the cheek. The visible
    // globe is about 65 mm wide. Its pupil points a little down and forward.
    function orbit(kind:number,r0:number,r1:number,z0:number,z1:number) {
      strip(6,32,(u,t)=>{
        const c=Math.cos(t),s=Math.sin(t),r=r0+(r1-r0)*u;
        const x=.51+.033*r*c-.007*(1-r*.65);
        const y=-.006+.024*r*s-.004*(1-r*.65)+.003*r*c;
        let a=x,z=0;
        for(let j=0;j<5;j++){
          const [width,up,down]=profile(sections,a);
          const exp=.73+.27*smooth(a,.43,2.76),head=1-smooth(a,.025,.88);
          const v=(y-(up+down)*.5+.051*head)/((up-down)*.5);
          const edge=(1-Math.abs(v)**(2/exp))**(exp*.5);
          z=width*edge;
          a=x-.17*head*edge**3;
        }
        const height=z0+(z1-z0)*u+(kind===7?.0055:.0006)*Math.sin(Math.PI*u);
        return [[x,y,(z+height)*sign],[kind,r,s*r]];
      },sign>0);
    }
    orbit(7,1.78,1,-.004,.003);
    orbit(8,1,.58,.003,.011);
    orbit(9,.58,.43,.011,.013);
    orbit(10,.43,0,.013,.015);
    oval([5.33,-.316,.266*sign],[.36,.046,.054],3);
  }
  // Remoras attach with a flat dorsal disc. Their own spines follow the host
  // at the shoulder while the narrow tail is free to swim.
  function remora(x:number,z:number,length:number,beneath:boolean){
    const [beam,upper,lower]=profile(sections,x+.12*length);
    const lift=beneath?-1:1;
    const y=(beneath?lower:upper)*Math.sqrt(1-(z/beam)**2)+lift*.063*length;
    const angle=lift*(.06+x*.016);
    const at=(u:number,v:number,w:number):[Point,Point]=>[
      [x+length*u,y+length*(lift*v+angle*u),z+w*length],[11,u,v]
    ];
    const outline:Section[]=[
      [0,.022,.031,.028],[.053,.069,.055,.051],[.21,.076,.064,.079],
      [.4,.054,.061,.065],[.68,.036,.046,.039],[.81,.012,.019,.017],
      [.91,.009,.05,.042],[.988,.004,.081,.069]
    ];
    strip(23,12,(u,t)=>{
      const [w,h,b]=profile(outline,.988*u);
      const vertical=Math.sin(t),tail=smooth(u,.85,.97);
      return at(u-.045*tail*Math.cos(t)**2,(vertical>0?h:b)*vertical,w*Math.cos(t));
    },beneath);
    for(const side of [-1,1]){
      strip(8,8,(u,t)=>at(.226+.17*u+.06*Math.cos(t)*(1-u),
        -.008+u*.071+.017*Math.sin(t)*(1-u),side*(.04+.127*u)),(side>0)!==beneath);
      strip(10,8,(u,t)=>at(.62+.194*Math.cos(t)*(1-u)+u*.16,
        side*(.021+.077*u),Math.sin(t)*.016*(1-u)),(side<0)!==beneath);
    }
  }
  if(options?.remoras!==false) {
    if(juvenile)remora(2.42,.16,.60,false);
    else {
      remora(1.68,-.18,.62,false);
      remora(2.04,.26,.49,false);
      remora(3.22,-.16,.55,true);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
  geo.setAttribute('pattern',new T.Float32BufferAttribute(info,3));
  geo.setIndex(indices);geo.computeVertexNormals();
  return geo;
}
