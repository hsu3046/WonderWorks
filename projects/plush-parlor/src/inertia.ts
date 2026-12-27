// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { Matrix4, Quaternion } from 'three';
import type { Part } from './prizes.ts';

interface Pocket {
  centre:number[];
  weight:number;
  local:number[][];
}
type Matrix=number[][];
const square=(diagonal=0):Matrix=>[[diagonal,0,0],[0,diagonal,0],[0,0,diagonal]];
const vector=([x,y,z]:number[])=>({x,y,z});

// Diagonalise the symmetric inertia tensor. Columns of axes are the local principal
// directions. A sequence of plane rotations keeps them orthonormal and right handed.
function principal(tensor:Matrix) {
  const axes=square(1);
  for(let pass=0;pass<10;pass++){
    let done=true;
    for(const [i,j] of [[0,1],[0,2],[1,2]]){
      const a=tensor[i][i],b=tensor[j][j],cross=tensor[i][j];
      if(Math.abs(cross)<1e-14)continue;
      done=false;
      const theta=.5*Math.atan2(2*cross,b-a),s=Math.sin(theta),c=Math.cos(theta);
      tensor[i][i]=c*c*a+s*s*b-2*s*c*cross;
      tensor[j][j]=s*s*a+c*c*b+2*s*c*cross;
      tensor[i][j]=tensor[j][i]=0;
      for(let k=0;k<3;k++){
        if(k!==i&&k!==j){
          const x=tensor[k][i],y=tensor[k][j];
          tensor[k][i]=tensor[i][k]=c*x-s*y;
          tensor[k][j]=tensor[j][k]=s*x+c*y;
        }
        const x=axes[k][i],y=axes[k][j];
        axes[k][i]=c*x-s*y;axes[k][j]=s*x+c*y;
      }
    }
    if(done)break;
  }
  const [x,y,z]=axes;
  const basis=new Matrix4().set(x[0],x[1],x[2],0,y[0],y[1],y[2],0,z[0],z[1],z[2],0,0,0,0,1);
  const rotation=new Quaternion().setFromRotationMatrix(basis).normalize();
  return {moments:vector([tensor[0][0],tensor[1][1],tensor[2][2]]),rotation};
}

function compound(pockets:Pocket[]) {
  const mass=pockets.reduce((a,b)=>a+b.weight,0);
  const centre=[0,1,2].map(i=>pockets.reduce((s,p)=>s+p.weight*p.centre[i],0)/mass);
  const tensor=square();
  // Parallel-axis theorem about the common centre. Do this once in double precision.
  for(const p of pockets){
    const r=p.centre.map((x,i)=>x-centre[i]);
    const d2=r[0]**2+r[1]**2+r[2]**2;
    for(let i=0;i<3;i++)for(let j=0;j<3;j++){
      tensor[i][j]+=p.local[i][j]+p.weight*((i===j?d2:0)-r[i]*r[j]);
    }
  }
  return {mass,centre:vector(centre),...principal(tensor)};
}

// An ellipsoidal pocket carries the whole fill. The compressed collision hull is smaller.
export function fillingInertia(parts:Part[],mass:number,scale:number) {
  const total=parts.reduce((sum,p)=>sum+p[6],0),k=scale*.001;
  return compound(parts.map(([x,y,z,rx,ry,rz,w])=>{
    const centre=[x*k,y*k,z*k],weight=mass*w/total,local=square();
    const radii=[rx*k,ry*k,rz*k];
    for(let i=0;i<3;i++)local[i][i]=weight*(radii[(i+1)%3]**2+radii[(i+2)%3]**2)/5;
    return {centre,weight,local};
  }));
}

export function armInertia(links:ReadonlyArray<readonly number[]>,hinge:number,side:number,scale:number) {
  return compound(links.map(([a,b,c,d,w,h])=>{
    const centre=[((a+c)*.5-hinge)*side*scale,(b+d)*.5*scale,0];
    const weight=.025*scale**2,length=Math.hypot(c-a,d-b);
    const u=side*(c-a)/length,v=(d-b)/length,k=weight*scale**2/12;
    const ix=k*(w*w+h*h),iy=k*(length*length+h*h),local=square();
    local[0][0]=ix*u*u+iy*v*v;local[1][1]=ix*v*v+iy*u*u;
    local[0][1]=local[1][0]=(ix-iy)*u*v;
    local[2][2]=k*(length*length+w*w);
    return {centre,weight,local};
  }));
}
