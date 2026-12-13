// SPDX-License-Identifier: GPL-3.0-only
// © 2026 AIB Inc. https://www.aib.vote
import * as T from 'three';

export const rings=128,sides=80;
const smooth=T.MathUtils.smoothstep;
const bump=(x:number)=>Math.exp(-x*x);
const slate=new T.Color('#324854'),belly=new T.Color('#b5c8c9');
function surface(p:number[],colors:number[],steps:number,around:number){
 const g=new T.BufferGeometry(),indices:number[]=[];
 for(let j=0;j<steps;j++)for(let i=0;i<around;i++){
  const a=j*around+i,b=j*around+(i+1)%around;
  indices.push(a,a+around,b,b,a+around,b+around);
 }
 g.setAttribute('position',new T.Float32BufferAttribute(p,3));
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 g.setIndex(indices);g.computeVertexNormals();return g;
}

// The folds, ridge, dorsal fin and paired nostrils all deform with the same skin.
export function whaleGeometry(){
 // Each station gives the half-beam, vertical radius and position along the spine.
 const sections=[[.19,.11,-4.05],[.28,.31,-3.4],[.52,.60,-2.3],[.76,.78,-1.5],[.92,.86,-.4],
  [.94,.89,.6],[.89,.82,1.6],[.84,.64,2.25],[.62,.40,2.9],[.31,.235,3.32],[0,0,3.47]];
 const curve=new T.CatmullRomCurve3(sections.map(([x,y,z])=>new T.Vector3(x,y,z)));
 const p:number[]=[],colors:number[]=[],col=new T.Color();
 for(let j=0;j<=rings;j++){
  const {x:w,y:h,z}=curve.getPoint(j/rings);
  const head=smooth(z,1.4,2.85),stock=1-smooth(z,-3.8,-1.9);
  for(let i=0;i<sides;i++){
   const a=i/sides*Math.PI*2,v=Math.cos(a),lateral=Math.sin(a);
   const x=w*lateral*(1-.27*stock*v*v);
   const chin=smooth(z,.25,2.4)*smooth(-v,.04,.48);
   const pleat=chin*Math.cos(a*32);
   let y=h*v-.045-.075*head+.014*pleat;
   let nostril=0;
   if(v>0){
    const ridge=bump(x/(.13+.13*stock));
    y+=ridge*(.083*bump((z+1.64)/.65)+.048*stock);
    const fin=bump((z+1.83)/(z< -1.83?.125:.28))*bump(x/.067);
    y+=.24*fin;
    // Flatten the rostrum and break up the lip and midline with rows of tubercles.
    y-=head*.12*v*v;
    y+=head*(.025+.034*Math.pow(.5+.5*Math.sin(z*25+Math.abs(x)*7),4))*
      (bump(x/.07)+bump((Math.abs(lateral)-.83)/.13));
    y+=.052*bump(x/.23)*bump((z-1.66)/.29);
    nostril=bump((Math.abs(x)-.073)/.046)*bump((z-1.68)/.11);
    y-=.024*nostril;
   }
   p.push(x,y,z);
   const boundary=.18+.07*Math.sin(z*4)+.03*Math.cos(z*13);
   const mottling=.19*Math.sin(22*x+6*z)*Math.sin(34*z+7*v)+.08*Math.sin(z*7-a*8);
   col.copy(slate).lerp(belly,smooth(-v,boundary,.83)).multiplyScalar((.9+mottling+.06*pleat)*(1-.85*nostril));
   const fleck=Math.sin(j*77.31+Math.cos(a*43)*17.31+z*157.65);
   const patch=smooth(Math.sin(z*4+a*3)+.6*Math.cos(a*8-z*7),.24,1.5);
   col.lerp(belly,patch*(.035+.18*smooth(fleck,.91,1))*(1-nostril));
   colors.push(col.r,col.g,col.b);
  }
 }
 return surface(p,colors,rings,sides);
}

// Swept tips, a shallow central notch and a scalloped trailing edge.
export const halfSpan=1.88;
export function flukeEdge(u:number,target:T.Vector3){
 const t=Math.abs(u);
 const edge=-.53-.38*(1-Math.exp(-14*t))+.115*Math.sin(t*Math.PI)-.13*t**4
  +.009*Math.sin(44*t+u*3)*Math.sin(t*Math.PI);
 return target.set(u*halfSpan,.08*t-.10*Math.sin(Math.PI*t)+.055*t**4,edge);
}
export function whaleFlukes(){
 const p:number[]=[],colors:number[]=[],edge=new T.Vector3(),col=new T.Color();
 for(let j=0;j<=128;j++){
  const u=j/64-1,t=Math.abs(u);
  flukeEdge(u,edge);
  const chord=(1-t**2.1)*(1.05+.18*bump(t/.22)+.10*Math.sin(t*5));
  for(let i=0;i<24;i++){
   const a=i*Math.PI/12,f=.5+.5*Math.cos(a);
   const thickness=(.095+.10*bump(t/.19))*(1-t*t);
   p.push(edge.x,edge.y+thickness*Math.sin(a)+.07*Math.sin(f*Math.PI)*chord,edge.z+chord*f);
   const pale=smooth(-Math.sin(a),.07,.64)*smooth(t,.06,.48)*(1-smooth(t,.76,1));
   col.copy(slate).lerp(belly,pale*(.56+.18*Math.cos(u*33+f*5))+.1*(1-smooth(f,0,.08)));
   colors.push(col.r,col.g,col.b);
  }
 }
 return surface(p,colors,128,24);
}

export function whaleFin(side:number){
 const p:number[]=[],colors:number[]=[],col=new T.Color();
 for(let j=0;j<=64;j++){
  const t=j/64,x=.74+1.69*t+.20*Math.sin(Math.PI*t);
  const z=-.85*t-1.12*t*t;
  const chord=(.24+.12*Math.sin(Math.PI*t))*Math.sqrt(1-t**4);
  for(let i=0;i<20;i++){
   const a=side*i*Math.PI/10,leading=Math.cos(a);
   const knobs=.058*Math.pow(.5+.5*Math.cos(t*53),3)*smooth(leading,.25,1);
   p.push(side*x,.10*Math.sin(t*5)+Math.sin(a)*chord*.31,z+chord*(leading+knobs*4));
   col.copy(slate).lerp(belly,smooth(t,.08,.46)*(.66+.16*leading+.12*Math.sin(t*38+a)));
   colors.push(col.r,col.g,col.b);
  }
 }
 return surface(p,colors,64,20);
}
