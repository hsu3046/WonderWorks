// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {Mesh, amber, asphalt, bark, earth, lake, steel, stone, type Batch, type V} from './forest.ts';
import {bridge, circuit, covered, gallery, groundAt, highPass, marina, maxOffset, meadow, offset, onBridge, pastures, place, roadAt} from './lake.ts';

const oxide=11, concrete=12, lamp=13, arrow=14, roof=15, ivory=16, sail=17, pasture=18;
const height=([x,y,z]:V,h:number):V=>[x,y+h,z];
const at=(s:number,x:number,h:number)=>offset(roadAt(s),x,h);
function batch(mesh:Mesh,casts=true):Batch{
  return {vertices:new Float32Array(mesh.vertices),indices:new Uint32Array(mesh.indices),
    instances:Float32Array.of(0,0,0,1,1,0,1,0),fine:false,far:Infinity,radius:0,casts};
}

// Extrude in road coordinates so even long guard rails follow the grade.
function beam(m:Mesh,s:number,t:number,x:number,w:number,y:number,h:number,kind:number,tint=1,endY=y){
  const a=roadAt(s),b=roadAt(t);
  const ring=(p:typeof a,v:number)=>[offset(p,x-w/2,v),offset(p,x+w/2,v),offset(p,x+w/2,v+h),offset(p,x-w/2,v+h)];
  const u=ring(a,y),v=ring(b,endY);
  for(let i=0;i<4;i++){
    const j=(i+1)%4;
    m.quad(u[j],u[i],v[i],v[j],kind,tint,0,0,i%2?h:w,t-s);
  }
  m.quad(u[0],u[1],u[2],u[3],kind,tint);
  m.quad(v[3],v[2],v[1],v[0],kind,tint);
}

function pavement(m:Mesh,start:number,end:number){
  const widths=[0,3.85,4.2,4.65,5.3,6,7,8,9,11,14,18,24,32,41,52];
  let p=roadAt(start);
  for(let s=start;s<end;s++){
    const t=Math.min(s+1,end),q=roadAt(t);
    const deck=onBridge((s+t)*.5);
    for(const side of [-1,1]){
      const cross=(a:typeof p,d:number,w:number)=>groundAt(a,side*Math.min(w,maxOffset(a,side)),d);
      let a=cross(p,s,0),d=cross(q,t,0);
      for(let i=1;i<(deck?3:widths.length);i++){
        if(widths[i-1]>=Math.max(maxOffset(p,side),maxOffset(q,side)))break;
        const x=side*widths[i-1],y=side*widths[i];
        const b=cross(p,s,widths[i]),c=cross(q,t,widths[i]);
        const kind=i===1?asphalt:deck?concrete:meadow(s)>.07?pasture:earth;
        const tint=kind===pasture?meadow(s):1;
        if(side===1)m.quad(a,b,c,d,kind,tint,x,s,y,t);
        else m.quad(b,a,d,c,kind,tint,y,s,x,t);
        a=b;d=c;
      }
    }
    p=q;
  }
}
function rails(m:Mesh){
  for(let s=0;s+4<circuit;s+=4){
    const p=roadAt(s);
    if(onBridge(s)||covered(s))continue;
    const fence=meadow(s)>.35;
    for(const side of [-1,1]){
      const outer=p.curvature*side<-.008;
      if(!fence&&!outer&&(side>0||s<62||s>circuit-95||Math.abs(s-marina)<58))continue;
      if(fence&&side<0)continue;
      const x=side*(fence?5.1:4.33);
      const a=place(x,s),b=place(x,s+4);
      m.tube(height(a,-.36),height(a,fence?1.16:.81),.088,.082,6,.63,fence?bark:steel);
      if(fence){
        for(const y of [.45,.94])m.tube(height(a,y),height(b,y),.076,.076,5,1.54,bark);
      }else{
        for(let j=0;j<4;j++){
          const edge=(d:number,k:number)=>at(d,x-side*(.115+.041*(k%2)),.43+.071*k);
          m.quad(edge(s,j),edge(s,j+1),edge(s+4,j+1),edge(s+4,j),steel);
        }
        m.quad(at(s-.096,x-.065,.62),at(s-.096,x+.065,.62),at(s-.096,x+.065,.71),at(s-.096,x-.065,.71),amber);
      }
      if(outer&&s%16===0&&Math.abs(p.curvature)>.011){
        const edge=side*4.83;
        m.tube(at(s,edge,-.73),at(s,edge,1.91),.042,.042,6,.7,steel);
        const corner=(dx:number,y:number)=>offset(p,edge+dx,y,-.09+side*.22*dx);
        m.quad(corner(-.38,1.1),corner(.38,1.1),corner(.38,2.05),corner(-.38,2.05),arrow,-side);
      }
    }
  }
}

// A tied arch with paired box ribs, vertical hangers and overhead X bracing.
function crossing(m:Mesh){
  const rise=(d:number)=>17*(1-(d/64)**2);
  for(let d=-66;d<66;d+=2){
    const s=bridge+d;
    beam(m,s,s+2,0,9.6,-.87,.78,concrete);
    for(const side of [-1,1]){
      const x=side*4.62;
      beam(m,s,s+2,side*4.36,.69,-.14,.35,concrete);
      beam(m,s,s+2,x,.49,-1.08,1.52,oxide);
      if(d>=-64&&d<64)beam(m,s,s+2,x,.58,rise(d),.74,oxide,1,rise(d+2));
      if(d%4===0&&Math.abs(d)<64)m.tube(at(s,x,.4),at(s,x,rise(d)),.055,.055,8,.63,steel);
      for(const h of [.48,.84,1.09])beam(m,s,s+2,side*4.16,.083,h,.073,oxide,.86);
      beam(m,s,s+.104,side*4.16,.119,.19,.98,oxide);
      if(d%8===0&&Math.abs(d)<=48){
        beam(m,s-.19,s+.19,0,9.54,rise(d)+.12,.48,oxide);
        if(d<48)m.tube(at(s,x,rise(d)+.26),at(s+8,-x,rise(d+8)+.26),.096,.096,6,.86,oxide);
      }
    }
  }
  for(const d of [-64,64]){
    beam(m,bridge+d-1,bridge+d+1,0,10,-9,8.1,concrete);
    for(const side of [-1,1]){
      const s=bridge+d;
      beam(m,s-.55,s+.55,side*4.72,1.06,-1,3.24,concrete);
      beam(m,s-.62,s+.62,side*4.72,1.23,2.24,.18,roof);
      beam(m,s-.26,s+.26,side*4.72,.52,2.42,.69,lamp);
      beam(m,s-.37,s+.37,side*4.72,.74,3.11,.14,roof);
    }
  }
}

// Open avalanche shelter. The west wall is cut into the hillside. Low sun
// breaks through the lake-facing colonnade in the mirror on the descent.
function shelter(m:Mesh){
  for(let i=0;i<17;i++){
    const s=gallery-51+i*6;
    for(let j=0;j<6;j+=2){
      const a=s+j;
      beam(m,a,a+2,0,11.68,5.33,.8,concrete);
      beam(m,a,a+2,4.97,1.15,-1,6.42,concrete,.75);
      beam(m,a,a+2,-4.95,1.11,-1,1.62,concrete);
      beam(m,a,a+2,-5.47,.51,4.74,.67,concrete);
      for(const x of [2.74,3.02])m.tube(at(a,x,5.15),at(a+2,x,5.15),.068,.068,6,.58,steel);
    }
    beam(m,s,s+.79,-4.99,.89,.61,4.81,concrete);
    beam(m,s,s+.8,0,10.3,4.89,.63,concrete,.96);
    for(const x of [-4.95,4.95])m.tube(at(s+.4,x,3.51),at(s+.4,x*.65,5.18),.34,.34,6,.91,concrete);
    beam(m,s+2.14,s+3.86,1.65,.49,5.06,.29,roof);
    beam(m,s+2.22,s+3.78,1.65,.35,5.04,.06,lamp);
    beam(m,s+.84,s+.9,-4.48,.08,.38,.42,amber);
  }
}

// Local structures use a level floor even where the road banks.
function cottage(m:Mesh,s:number,x:number,base:number,width:number,length:number){
  const p=roadAt(s),w=width/2,l=length/2;
  const pos=(u:number,y:number,v:number)=>offset(p,x+u,base-p.y+y,v);
  const front=-Math.sign(x);
  for(const sign of [-1,1]){
    const end=sign*l;
    m.quad(pos(-w,-.54,end),pos(w,-.54,end),pos(w,3.3,end),pos(-w,3.3,end),oxide,.69);
    m.quad(pos(-w,3.3,end),pos(0,5.63,end),pos(w,3.3,end),pos(w,3.3,end),bark,1.6);
    m.quad(pos(w*sign,-.54,-l),pos(w*sign,-.54,l),pos(w*sign,3.3,l),pos(w*sign,3.3,-l),bark,1.52);
    const eave=(w+.55)*sign;
    m.quad(pos(eave,3,-l-.6),pos(eave,3,l+.6),pos(0,5.66,l+.6),pos(0,5.66,-l-.6),roof);
    for(const v of [-l-.6,l+.6])m.tube(pos(eave,3,v),pos(0,5.66,v),.109,.109,5,.94,ivory);
    for(let v=-l;v<=l;v+=1.5){
      m.tube(pos(w*sign,-6,v),pos(w*sign,3.32,v),.12,.12,6,.82,bark);
    }
    for(let j=0;j<2;j++){
      const face=(v:number,y:number)=>pos((w+.04)*sign,y,v);
      const v=sign*2.2+(j-.5)*.76;
      m.quad(face(v-.32,1.2),face(v+.32,1.2),face(v+.32,2.56),face(v-.32,2.56),lamp,.64);
    }
  }
  m.tube(pos(front,2.9,1),pos(front,6.12,1),.38,.38,4,.66,concrete);
}
function shoreline(m:Mesh){
  // Lantern Point is visible on the way home as well as at departure.
  const p=roadAt(32);
  const axis=(y:number)=>offset(p,-29,y-p.y);
  m.tube(axis(-6),axis(.23),11,5.7,13,1.16,stone);
  m.tube(axis(-.04),axis(.54),4.92,4.61,16,1.2,concrete);
  for(const [lo,hi,kind] of [[.54,4,ivory],[4,6.6,oxide],[6.6,9.5,ivory]]){
    m.tube(axis(lo),axis(hi),2.19-.078*lo,2.19-.078*hi,18,1.28,kind);
  }
  m.tube(axis(9.5),axis(9.96),2.12,2.18,16,1,roof);
  m.tube(axis(9.96),axis(11.68),1.18,1.18,12,1.32,lamp);
  const ring=(i:number,r:number,h:number)=>offset(p,-29+r*Math.sin(i*Math.PI/6),h-p.y,r*Math.cos(i*Math.PI/6));
  for(let i=0;i<12;i++){
    m.tube(ring(i,1.18,9.9),ring(i,1.18,11.7),.07,.07,4,1,roof);
    m.tube(ring(i,2,9.9),ring(i,2,10.61),.042,.042,4,1,roof);
    m.tube(ring(i,2,10.61),ring(i+1,2,10.61),.05,.05,4,1,roof);
  }
  m.tube(axis(11.68),axis(12.92),1.74,.18,16,1,oxide);
  m.tube(axis(12.92),axis(14.01),.089,.026,6,1,roof);
  for(const s of [marina-37,marina+2,marina+38]){
    cottage(m,s,-17,-1.22,7,10);
    for(let i=0;i<54;i++){
      const x=-4.16-i*.31,h=roadAt(s).y;
      beam(m,s-1,s+1,x,.307,-.19-h-(h+1)*Math.min(1,i/32),.15,bark,1.3);
      if(i%9===0)for(const side of [-1,1]){
        const anchor=at(s+side,x,-h-4.5);
        m.tube(anchor,height(anchor,4.76),.13,.13,7,1,bark);
      }
    }
  }
  for(const [s,x] of [[88,-62],[335,-58],[marina-8,-48],[marina+21,-71],[marina+60,-39]]){
    const p=roadAt(s);
    const boat=(u:number,y:number,v:number)=>offset(p,x+u,-3.13-p.y+y,v);
    for(const side of [-1,1]){
      m.quad(boat(0,0,-3),boat(side*1.3,.89,-2.4),boat(side*1.12,.84,2),boat(0,0,4),ivory);
      m.quad(boat(0,0,4),boat(side*1.12,.84,2),boat(0,1.12,4),boat(0,1.12,4),ivory);
    }
    m.tube(boat(0,.12,0),boat(0,9.2,0),.063,.038,6,.93,steel);
    m.quad(boat(0,1.25,0),boat(1,1.51,-3.51),boat(.1,8.26,-.31),boat(0,8.91,0),sail);
    m.quad(boat(0,1.09,3.85),boat(.51,1.42,.51),boat(0,7.79,.18),boat(0,7.79,.18),sail,.76);
  }
  for(const s of [pastures-72,pastures+47]){
    cottage(m,s,19,place(19,s)[1]-.23,9,13);
  }
}
// A small timber lookout at the crown of the pass. Set the deck on
// piers below the line of sight so the lake remains visible through it.
function lookout(m:Mesh){
  const p=roadAt(highPass+37);
  const pos=(x:number,h:number,z:number)=>offset(p,-8.25+x,h,z);
  const log=(a:V,b:V,r:number,tint=1)=>m.tube(a,b,r,r,6,tint,bark);
  for(let i=-20;i<20;i++){
    const z=i*.26;
    m.quad(pos(-3,-.43,z),pos(3,-.43,z),pos(3,-.43,z+.25),pos(-3,-.43,z+.25),bark,i%3===0?.84:1.21);
    m.quad(pos(-3,-.75,z),pos(-3,-.43,z),pos(-3,-.43,z+.25),pos(-3,-.75,z+.25),bark,.8);
  }
  for(const x of [-2.8,2.8]){
    for(const z of [-5,-2.4,0,2.4,5]){
      log(pos(x,-14,z),pos(x,.67,z),.135);
      if(z!==0)log(pos(x,-3,z),pos(x,-.48,z-Math.sign(z)*2.3),.089);
    }
    for(const h of [.18,.59])log(pos(x,h,-5),pos(x,h,5),.079);
  }
  for(const side of [-1,1]){
    for(const h of [.18,.59])log(pos(-2.8,h,5*side),pos(2.8,h,5*side),.079);
    for(const z of [-2.55,2.55]){
      log(pos(side*2.14,-.44,z),pos(side*2.14,2.37,z),.154);
      log(pos(side*2.14,1.38,z),pos(side*.99,2.32,z),.079);
      log(pos(side*2.14,1.38,z),pos(side*2.14,2.32,z*.61),.089);
      log(pos(side*2.6,2.27,z),pos(0,3.91,z),.098);
      log(pos(-2.67,2.27,z),pos(2.67,2.27,z),.126);
    }
    const eave=side*2.98;
    m.quad(pos(eave,2.12,-3.41),pos(0,3.92,-3.41),pos(0,3.92,3.41),pos(eave,2.12,3.41),roof);
    log(pos(eave,2.12,-3.41),pos(eave,2.12,3.41),.141);
    for(const z of [-3.42,3.42])log(pos(eave,2.12,z),pos(0,3.93,z),.127,1.35);
    for(const x of [-.98,.98]){
      log(pos(x,-.39,side*1.01),pos(x,.72,side*1.01),.093);
    }
    for(const h of [.16,.54,.69])log(pos(-1.31,h,side*1.01),pos(1.31,h,side*1.01),.082,1.62);
  }
  log(pos(0,3.92,-3.52),pos(0,3.92,3.52),.16);
}
export function valley(){
  const batches:Batch[]=[];
  const water=new Mesh();
  water.quad([-2000,-3,-2000],[1600,-3,-2000],[1600,-3,2000],[-2000,-3,2000],lake);
  batches.push(batch(water,false));
  const features=new Mesh();
  crossing(features);shelter(features);shoreline(features);lookout(features);rails(features);
  batches.push(batch(features));
  for(let start=0;start<circuit;start+=128){
    const mesh=new Mesh();
    const end=Math.min(circuit,start+128);
    pavement(mesh,start,end);
    batches.push({...batch(mesh),section:[start,end] as const});
  }
  return batches;
}
