// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Each stone has a girdle, two offset rows of crown facets and a pavilion.
// The fragment shader uses the actual facet planes plus the round normal
// for a polished edge. Local UVs describe a point *inside* the inclusion.
import {Float32BufferAttribute,type BufferGeometry} from 'three';
import {Batch,V,type Tint} from './model';
import {TAU} from './land';

export function jewel(b:Batch,p:V,r:V,colour:Tint,sides:number,pear=0,twist=0){
  const steps=[
    [.0001,-1,0],[.61,-.57,.5],[.952,-.17,0],[1,-.036,0],
    [.994,.075,0],[.85,.46,.5],[.57,.78,0],[.36,.875,.5],[.0001,.95,.5],
  ];
  for(let j=0;j<steps.length;j++){
    const [radius,z,turn]=steps[j];
    for(let i=0;i<=sides;i++){
      const a=TAU*(i+turn)/sides+twist;
      const y=Math.cos(a)*radius;
      const x=Math.sin(a)*radius*(1.+pear*y);
      const n=new V(x/r.x,(y-pear*x*x)/r.y,z/r.z).normalize();
      const v=new V(x,y,z*(1+pear*.54*y)).multiply(r).add(p);
      const k=b.length;
      b.point(v,n,x,y,colour);
      if(i&&j)b.quad(k-sides-2,k-sides-1,k,k-1);
    }
  }
}

// The eight raised leaves of the star. Shoulders come to a distinct edge
// beneath the golden rail. Long facets continue right out to the ray tips.
export function ray(b:Batch,angle:number,length:number,index:number){
  const axis=new V(Math.sin(angle),Math.cos(angle),0),side=new V(axis.y,-axis.x,0);
  const profile=[[.049,.014],[.18,.044],[.318,.087],[.395,.108],
    [.415,.107],[.549,.085],[.86,.028],[1.013,.012],[1.103,.0004]];
  const ring=[[0,1],[.24,.891],[.67,.442],[.93,.32],[1,.1],[.977,-.12],[.48,-.57],
    [0,-.73],[-.48,-.57],[-.977,-.12],[-1,.1],[-.93,.32],[-.67,.442],[-.24,.891],[0,1]];
  for(let j=0;j<profile.length;j++){
    const [d,w]=profile[j];
    for(let i=0;i<ring.length;i++){
      const [s,h]=ring[i],f=1-.042*Math.sin(8*d+3.73*index+s);
      const p=axis.clone().multiplyScalar(d).addScaledVector(side,s*w*f);
      p.z=h*w*1.11+.034*Math.sin(Math.PI*d/1.1);
      const n=side.clone().multiplyScalar(s).addScaledVector(axis,.12*(d-.39));
      n.z=h;
      const k=b.length;
      b.point(p.multiplyScalar(length),n.normalize(),s,d,[3,.96+.05*Math.cos(index*4.73),1]);
      if(i&&j)b.quad(k-ring.length-1,k-ring.length,k,k-1);
    }
  }
}

// A five-lobed, recessed rowan calyx sits in the skin. Vary the direction
// of each berry instead of pasting a black spot on the front of a sphere.
export function rowan(b:Batch,p:V,r:number,angle:number,tilt:number,tone:number){
  const n=new V(Math.sin(angle)*.62,tilt,.81).normalize();
  const side=n.clone().cross(new V(0,1,0)).normalize(),up=side.clone().cross(n);
  const bottom=p.clone().addScaledVector(n,r*.92);
  b.ellipsoid(p,new V(1,1.075,.98).multiplyScalar(r),[4,tone,0],15,11,
    v=>1.-.13*Math.exp(-47.*(1.-n.dot(v)))+.025*Math.sin(v.x*6+angle)*Math.cos(v.y*5+tilt));
  b.ellipsoid(bottom,new V(.205,.206,.197).multiplyScalar(r),[0,.22,0],6,4);
  for(let i=0;i<5;i++){
    const a=i*TAU/5+angle;
    const thorn=side.clone().multiplyScalar(Math.cos(a)).addScaledVector(up,Math.sin(a));
    const q=bottom.clone().addScaledVector(n,.127*r).addScaledVector(thorn,.09*r);
    b.branch([q,q.clone().addScaledVector(thorn,.216*r).addScaledVector(n,r*.049)],
      .101*r,.009*r,[0,.32,0],4);
  }
}

// A local height field in the plane of the carving. Occlusion follows the
// swinging piece, including contacts too small for the valley's shadow map.
// This is built once for the two hero meshes, independent of screen size.
export function recesses(g:BufferGeometry,radius:number,originY:number){
  const p=g.getAttribute('position'),n=g.getAttribute('normal');
  const light=new Float32Array(p.count);
  const scale=89/radius,width=256,height=340,cx=128,cy=196;
  const plane=new Float32Array(width*height);plane.fill(-1e4);
  for(let i=0;i<p.count;i++){
    const x=Math.round(cx+scale*p.getX(i)),y=Math.round(cy+scale*(p.getY(i)-originY));
    if(y<0||y>=height||x<0||x>=width)continue;
    const k=x+y*width;
    plane[k]=Math.max(plane[k],p.getZ(i)*scale);
  }
  const rays=Array.from({length:12},(_,i)=>{
    const r=[2.2,4.3,7.6][i%3],a=i*TAU/12+.27;
    return [Math.round(r*Math.cos(a)),Math.round(r*Math.sin(a))];
  });
  for(let i=0;i<p.count;i++){
    const x=Math.round(cx+scale*p.getX(i)),y=Math.round(cy+scale*(p.getY(i)-originY)),z=scale*p.getZ(i);
    light[i]=1;
    if(x<9||x>=width-9||y<9||y>=height-9)continue;
    const k=x+y*width;
    const nx=n.getX(i),ny=n.getY(i),nz=Math.max(.25,n.getZ(i));
    let block=0;
    for(const [dx,dy] of rays){
      const d=k+dx+width*dy;
      const dz=Math.max(plane[d],plane[d-1],plane[d+1],plane[d+width],plane[d-width])-z;
      const lift=nx*dx+ny*dy+nz*(dz-.92);
      if(lift>.07)block+=lift/Math.sqrt(dx*dx+dy*dy+dz*dz);
    }
    const cover=Math.min(1,Math.max(0,(plane[k]-z-.89)*.21));
    light[i]=Math.max(.134,1-block*.099-cover*.38);
  }
  g.setAttribute('shelter',new Float32BufferAttribute(light,1));
  return g;
}
