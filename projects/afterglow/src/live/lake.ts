// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {clamp, smooth} from './route.ts';

export type Point = [number,number,number];
// Survey stakes (east, height above the inlet, north), in metres. A periodic
// cubic B-spline keeps the tangent and curvature continuous through every turn.
const stakes:Point[]=[
  [0,0,0],[14,.5,88],[-12,1.4,168],[-12,2,245],[-12,2,320],[-12,1.5,395],
  [-45,2,478],[-154,4,490],[-218,7,439],[-300,11,450],[-369,14,548],
  [-478,20,535],[-506,25,445],[-440,30,378],[-461,32,295],[-553,33,293],
  [-653,29,377],[-733,26,315],[-714,22,195],[-633,18,132],[-626,16,30],
  [-700,13,-56],[-695,12,-141],[-616,8,-207],[-548,5,-298],[-429,2,-316],
  [-356,1,-251],[-302,0,-180],[-212,1,-197],[-150,2,-292],[-55,3,-318],
  [41,3,-262],[56,2,-174],[-5,.6,-93],
];
const count=stakes.length;
function sample(k:number):Point{
  const i=Math.floor(k),t=k-i,r=1-t;
  const a=stakes[(i+count-1)%count],b=stakes[i%count],c=stakes[(i+1)%count],d=stakes[(i+2)%count];
  const axis=(j:number)=>(r**3*a[j]+(4-6*t*t+3*t**3)*b[j]+(4-6*r*r+3*r**3)*c[j]+t**3*d[j])/6;
  return [axis(0),axis(1),axis(2)];
}

// Invert arc length once. Neither speed nor the advance of road markings
// depends on the spacing of the stakes. Store horizontal distance for Frenet motion.
const steps=128;
const lengths=[0];
let previous=sample(0);
for(let i=1;i<=steps*count;i++){
  const p=sample(i/steps);
  lengths.push(lengths[i-1]+Math.hypot(p[0]-previous[0],p[2]-previous[2]));
  previous=p;
}
export const circuit=lengths[steps*count];
export const departure=circuit-56;
export const wrap=(s:number)=>s-circuit*Math.floor(s/circuit);
export function centreAt(s:number){
  const d=wrap(s);
  let a=0,b=steps*count;
  while(b-a>1){
    const mid=(a+b)>>1;
    if(lengths[mid]<d)a=mid;else b=mid;
  }
  return sample((a+(d-lengths[a])/(lengths[b]-lengths[a]))/steps);
}
export function roadAt(s:number){
  const [x,y,z]=centreAt(s);
  const a=centreAt(s-1),b=centreAt(s+1);
  const yaw=Math.atan2(b[0]-a[0],b[2]-a[2]);
  const right=Math.cos(yaw),forward=Math.sin(yaw);
  const curvature=(b[0]+a[0]-2*x)*right-(b[2]+a[2]-2*z)*forward;
  const slope=.5*(b[1]-a[1]);
  return {x,y,z,right,forward,yaw,curvature,slope};
}
export type Section=ReturnType<typeof roadAt>;
export function offset(p:Section,x:number,h=0,ahead=0):Point{
  return [p.x+x*p.right+ahead*p.forward,p.y+h,p.z-x*p.forward+ahead*p.right];
}
export const bridge=Math.round(lengths[steps*3]);
export const pastures=Math.round(lengths[steps*22]);
export const gallery=Math.round(lengths[steps*18]);
export const highPass=Math.round(lengths[steps*14]);
export const marina=Math.round(lengths[steps*27]);
export const onBridge=(s:number)=>Math.abs(s-bridge)<66;
export const covered=(s:number)=>Math.abs(s-gallery)<51;
export const interval=(s:number,start:number,end:number,fade=45)=>smooth(start-fade,start,s)*(1-smooth(end,end+fade,s));
export const meadow=(s:number)=>interval(s,pastures-140,pastures+155,85);
export const outlook=(s:number)=>interval(s,highPass-96,highPass+94,46);
export const upland=(s:number)=>interval(s,highPass-440,highPass+255,110);
export function roadHeight(x:number){
  return -.017*Math.min(Math.abs(x),4);
}
export function groundAt(p:Section,x:number,s:number):Point{
  const k=Math.max(0,Math.abs(x)-4.1);
  if(!k)return offset(p,x,roadHeight(x));
  const [east,,north]=offset(p,x);
  const rough=Math.sin(east*.52+north*.23)*Math.cos(north*.41)+.32*Math.sin(east*1.87-north*.79)+.12*Math.sin(east*4+north*2);
  const hill=.32+.11*Math.sin(north*.053+east*.023)+.09*Math.sin(north*.117+east*.07);
  const field=meadow(s);
  const bank=x>0 ? k*(hill*(1-field)+field*.057)+rough*(.73-.59*field)
    : -k*(.44+.12*Math.cos(north*.05))+.41*rough+upland(s)*k*.61-outlook(s)*k*(.88+.24*smooth(5,15,k));
  // Lower the banks gradually towards the bridge abutments. A linear cut
  // would expose a wall of bare hillside in the view across the water.
  const cut=interval(s,bridge-66,bridge+66,x>0?56:26);
  const inlet=-(p.y+4)*smooth(.07,12,k)-.19*k;
  const terrain=roadHeight(x)+smooth(0,2.6,k)*bank*(1-cut)+inlet*cut;
  // Round the headlands into the water before the mesh ends.
  const coast=x>0?interval(s,bridge-110,bridge+138,70):interval(s,highPass-340,highPass+340,75);
  const headland=coast*smooth(16,50,Math.abs(x)+1.5*Math.sin(north*.31));
  return offset(p,x,terrain*(1-headland)-(p.y+5)*headland);
}
export const place=(x:number,s:number)=>groundAt(roadAt(s),x,s);
export function locationName(s:number){
  if(s<bridge-135||s>circuit-128)return 'Lantern Point';
  if(s<bridge+132)return 'Narrows Bridge';
  if(s<highPass-438)return 'Birchwater Bay';
  if(s<highPass+286)return 'Cedar Pass';
  if(s<pastures-240)return 'Stone Gallery';
  if(s<pastures+272)return 'Foxglove Meadow';
  if(s<marina+173)return 'Stillwater Wharf';
  return 'South Shore';
}
export const maxOffset=(p:Section,side:number)=>clamp(.8/Math.max(.001,p.curvature*side),18,52);
