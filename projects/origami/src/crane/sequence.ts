// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import type {Operation} from './lesson.ts';
type Point=[number,number,number];

/** The source flattens opposite edge midpoints onto each other. A crane
 * needs adjacent midpoints together, so the two halves of each leg lie on
 * the same side. Reflect one packet across its already shared centre seam.
 * After the second petal we can narrow that face immediately by addressing
 * the opposite material corners in the source narrowing operations. */
function orient(op:Operation,opposite=false):Operation{
 const uv=op.uv.map(([u,v]):[number,number]=>opposite?[-u,-v]:[u,v]);
 const position=([x,y,z]:Point,i:number):Point=>[op.uv[i]![0]+op.uv[i]![1]>0?-x:x,y,z];
 const reflected=op.kind==='hinge'&&op.movingFaces!.every(fi=>
  op.faces[fi]!.every(i=>op.uv[i]![0]+op.uv[i]![1]>=-1e-7));
 const axis=op.axisMm;
 return {...op,uv,
  startPositionsMm:op.startPositionsMm?.map(position),
  keys:op.keys?.map(key=>({...key,positionsMm:key.positionsMm.map(position)})),
  axisMm:reflected&&axis?[[-axis[0][0],axis[0][1],0],[-axis[1][0],axis[1][1],0]]:axis,
  angleDeg:reflected?-op.angleDeg!:op.angleDeg};
}

// Use a whole-sheet turn only after the corrected packets have been placed.
// Reflecting a trajectory halfway through a turn would separate its seams.
function turn(op:Operation):Operation{
 const first=op.keys![0]!,last=op.keys!.at(-1)!;
 return {id:op.id,kind:'rigid',uv:op.uv,faces:op.faces,durationMs:3000,
  startPositionsMm:first.positionsMm,axisMm:[[0,0,0],[0,1,0]],angleDeg:180,
  startLayerHint:first.layerHint,endLayerHint:last.layerHint};
}

/** Keep both side flaps folded while creasing the cap. These hinges share
 * the same triangulation and only meet at stationary crease endpoints. */
function kite(folds:Operation[]):Operation[]{
 let positions=folds[0]!.startPositionsMm!,hint=folds[0]!.startLayerHint!;
 return folds.map((op,index)=>{
  // Its matching unfold starts exactly where this isolated hinge ends.
  const partner=folds[folds.length-1-index]!;
  const startPositionsMm=positions,startLayerHint=hint;
  const ranks=[...hint.ranks];
  positions=positions.slice();
  for(const fi of op.movingFaces!){
   ranks[fi]=op.endLayerHint!.ranks[fi]!;
   for(const i of op.faces[fi]!)positions[i]=partner.startPositionsMm![i]!;
  }
  hint={axis:[0,0,1],ranks};
  return {...op,startPositionsMm,startLayerHint,endLayerHint:hint};
 });
}

/** On the second face only the short cap is free. The long point
 * behind it is already complete and stays upright throughout. */
function secondSide(left:Operation,right:Operation,cap:Operation,uncap:Operation,
                    openRight:Operation,openLeft:Operation):Operation[]{
 // The centre of the sheet is the only free vertex of the short cap.
 const centre=left.uv.findIndex(([u,v])=>u===0&&v===0);
 const capStep=(op:Operation,id:string):Operation=>{
  const startPositionsMm=left.startPositionsMm!.slice();
  startPositionsMm[centre]=op.startPositionsMm![centre]!;
  const base=left.startLayerHint!;
  const folded={...base,ranks:base.ranks.map((r,i)=>op.movingFaces!.includes(i)?8-r:r)};
  return {...op,id,startPositionsMm,startLayerHint:op===cap?base:folded,endLayerHint:op===cap?folded:base};
 };
 return kite([left,right,capStep(cap,'back-cap'),capStep(uncap,'lift-cap'),openRight,openLeft]);
}

// The source data turns the bird over before narrowing. We stay on
// the second petal, so keep its packet in front until the next turn.
// Preserve the order of the moving layers within each packet.
function narrowing(op:Operation,front:1|-1,after:1|-1=front):Operation{
 const sides=op.faces.map(face=>Math.sign(face.reduce((sum,i)=>sum+op.uv[i]![0]+op.uv[i]![1],0)));
 function ordered(hint:NonNullable<Operation['startLayerHint']>,side:number){
  return {...hint,ranks:hint.ranks.map((rank,i)=>rank+side*sides[i]!*10)};
 }
 return {...op,startLayerHint:ordered(op.startLayerHint!,front),endLayerHint:ordered(op.endLayerHint!,after)};
}

export function createSequence(source:Operation[]){
 const read=(n:number)=>orient(source[n-1]!,n>=27);
 const diamond:Operation={id:'diamond',kind:'rigid',durationMs:3000,
  uv:source[10]!.uv,faces:source[10]!.faces,startPositionsMm:source[10]!.keys![0]!.positionsMm,
  axisMm:[[0,0,0],[0,0,1]],angleDeg:-45};
 const operations=[...source.slice(0,10),diamond,source[11]!,
  ...kite([13,15,17,18,16,14].map(read)),read(19),turn(read(20)),
  ...secondSide(read(21),read(23),read(17),read(18),read(24),read(22)),read(25),
  narrowing(read(27),-1),narrowing(read(28),-1),narrowing(turn(read(29)),-1,1),
  narrowing(read(30),1),narrowing(read(31),1)];
 const last=read(32);
 return {operations,end:{...last,startPositionsMm:last.keys![0]!.positionsMm}};
}
