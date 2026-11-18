// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {Vector3} from 'three';

const side=75,diagonal=side/Math.sqrt(2);
const flat=[[0,0],[side,0],[side,side],[0,side],[-side,side],[-side,0],[-side,-side],[0,-side],[side,-side]];
const sectors=Array.from({length:8},(_,i)=>[0,i+1,(i+1)%8+1]);
const smooth=(t:number)=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};

/** Eight connected rigid sectors. Close the two side pockets with a stagger so
 * their interior walls never cross. The remaining corner is the intersection
 * of the two midpoint-distance spheres, on the non-penetrating branch.
 * No intermediate position keys, cuts, or independently floating faces. */
export function squareBasePositions(uv:readonly (readonly number[])[],progress:number):Vector3[]{
 const t=Math.max(0,Math.min(1,progress)),delay=.35;
 const a=Math.PI*smooth(t/(1-delay)),b=Math.PI*smooth((t-delay)/(1-delay));
 const O=new Vector3(),E=new Vector3(side,0,0),N=new Vector3(0,side,0);
 const W=new Vector3(-side*Math.cos(a),0,side*Math.sin(a));
 const S=new Vector3(0,-side*Math.cos(b),side*Math.sin(b));
 const dot=Math.max(0,W.dot(S)/(side*side));
 const normal=W.clone().cross(S).normalize();
 const SW=W.clone().add(S).divideScalar(1+dot).addScaledVector(normal,-side*Math.sqrt(2*dot/(1+dot)));
 const folded=[O,E,E.clone().add(N),N,N.clone().add(W),W,SW,S,S.clone().add(E)];
 const zAxis=new Vector3(0,0,1),xAxis=new Vector3(1,0,0),turn=smooth((t-.7)/.3);
 return uv.map(([x,y])=>{
  for(const [i,j,k]of sectors){
   const p=flat[i!]!,q=flat[j!]!,r=flat[k!]!;
   const determinant=(q[1]!-r[1]!)*(p[0]!-r[0]!)+(r[0]!-q[0]!)*(p[1]!-r[1]!);
   const u=((q[1]!-r[1]!)*(x!-r[0]!)+(r[0]!-q[0]!)*(y!-r[1]!))/determinant;
   const v=((r[1]!-p[1]!)*(x!-r[0]!)+(p[0]!-r[0]!)*(y!-r[1]!))/determinant;
   if(u>=-1e-8&&v>=-1e-8&&u+v<=1+1e-8){
    const point=folded[i!]!.clone().multiplyScalar(u).addScaledVector(folded[j!]!,v).addScaledVector(folded[k!]!,1-u-v);
    // Whole-sheet orientation only, matching the next lesson's material coordinates.
    point.applyAxisAngle(xAxis,Math.PI*turn).applyAxisAngle(zAxis,-Math.PI/4*turn);point.y+=diagonal*turn;return point;
   }
  }
  throw Error('종이 바깥의 접기 좌표입니다.');
 });
}
