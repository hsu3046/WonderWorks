// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import type {Vector3} from 'three';

// SpaceTrack Report 3 §6 and Vallado et al., AIAA 2006-6753 Rev 3.
// Near-Earth branch, WGS-72, TEME position only. Time in minutes, lengths
// internally in equatorial radii. This module never extrapolates deep-space GPs.
const R=6378.135,ke=60*Math.sqrt(398600.8/R**3);
const J2=.001082616,J3=-.00000253881,J4=-.00000165597;
const tau=Math.PI*2,rad=tau/360;
const {cos,sin,sqrt,abs}=Math;
export type GP={inclination:number,node:number,e:number,perigee:number,anomaly:number,motion:number,bstar:number};
export type Propagator=(minutes:number,position:Vector3)=>boolean;
export const dragLimit=7*1440;

export function nearEarth(gp:GP):Propagator|undefined{
  const {e,bstar}=gp;
  const inc=gp.inclination*rad,omega=gp.perigee*rad,M=gp.anomaly*rad,ascending=gp.node*rad;
  const motion=gp.motion*tau/1440;
  if(!(motion>0&&e>=0&&e<1))return;
  const c=cos(inc),s=sin(inc),c2=c*c,c4=c2*c2,s2=s*s,oblateness=3*c2-1;
  const b2=1-e*e,b=sqrt(b2);
  // Undo the Kozai mean-motion convention before applying the zonal terms.
  const measured=(ke/motion)**(2/3);
  const correction=.75*J2*oblateness/(b*b2);
  const delta=correction/measured**2;
  const adjusted=measured*(1-delta/3-delta**2-134/81*delta**3);
  const n=motion/(1+correction/adjusted**2);
  if(tau/n>=225)return;
  const a=(ke/n)**(2/3),height=(a*(1-e)-1)*R;
  const atmosphere=Math.min(78,Math.max(20,height-78));
  const boundary=1+atmosphere/R,inv=1/(a-boundary);
  const eta=a*e*inv,h=eta*eta,g=eta*e,psi=abs(1-h);
  if(!(psi>0&&a>0))return;
  const base=((120-atmosphere)*inv/R)**4;
  const density=base/psi**3.5;
  const C1=bstar*n*density*(a*(1+1.5*h+g*(4+h))+.375*J2*inv*oblateness*(8+24*h+3*h*h)/psi);
  const C3=e>1e-4?-2*base*inv*J3/J2*n*s/e:0;
  const lat=-3*oblateness*(1+1.5*h-g*(2+.5*h))+.75*s2*(2*h-g*(1+h))*cos(2*omega);
  const C4=2*n*density*a*b2*(eta*(2+.5*h)+e*(.5+2*h)-J2*inv*lat/(a*psi));
  const C5=2*density*a*b2*(1+2.75*(h+g)+g*h);
  const higher=height>=220;
  const D2=4*a*inv*C1**2,D3=4/3*a*inv**2*(17*a+boundary)*C1**3;
  const D4=2/3*a*a*inv**3*(221*a+31*boundary)*C1**4;
  const L3=D2+2*C1**2,L4=(3*D3+12*C1*D2+10*C1**3)/4;
  const L5=(3*D4+12*C1*D3+6*D2*D2+30*C1*C1*D2+15*C1**4)/5;
  const p2=1/(a*b2)**2;
  const z1=1.5*J2*n*p2,z2=.5*z1*J2*p2,z4=-15/32*J4*n*p2*p2;
  const dM=n+z1*b*oblateness/2+z2*b*(13-78*c2+137*c4)/16;
  const dw=z1*(5*c2-1)/2+z2*(7-114*c2+395*c4)/16+z4*(3-36*c2+49*c4);
  const dNode=c*(-z1+z2*(4-19*c2)/2+2*z4*(3-7*c2));
  const nodeDrag=-3.5*b2*z1*c*C1;
  const wDrag=bstar*C3*cos(omega),mDrag=e>1e-4?-2/3*base*bstar/g:0;
  const initial=(1+eta*cos(M))**3,sineM=sin(M);
  const ay=-.5*J3/J2*s;
  const longPeriod=.5*ay*(3+5*c)/Math.max(1+c,1.5e-12);
  return (t,out)=>{
    // A bounded drag interval prevents old snapshots from implying decades of
    // atmospheric decay. Outside this window the orbit is illustrative.
    const u=Math.max(-dragLimit,Math.min(dragLimit,t));
    const mean=M+dM*t;
    const node=ascending+dNode*t+nodeDrag*u*u;
    let E=e-bstar*C4*u,scale=1-C1*u,advance=1.5*C1*u*u,w=omega+dw*t;
    if(higher){
      const drag=wDrag*u+mDrag*((1+eta*cos(M+dM*u))**3-initial);
      w-=drag;
      E-=bstar*C5*(sin(M+dM*u+drag)-sineM);
      scale-=u*u*(D2+u*(D3+u*D4));
      advance+=u**3*(L3+u*(L4+u*L5));
    }
    if(E>=1||E<-.001||scale<=0)return false;
    E=Math.max(.000001,E);
    const semimajor=a*scale*scale;
    const invP=1/(semimajor*(1-E*E));
    const ax=E*cos(w),by=E*sin(w)+ay*invP;
    const L=(mean+omega+dw*t+n*advance+longPeriod*invP*ax)%tau;
    let arg=L;
    for(let i=0;i<10;i++){
      const x=cos(arg),y=sin(arg);
      const change=(L-arg+ax*y-by*x)/(1-ax*x-by*y);
      arg+=Math.max(-.95,Math.min(.95,change));
      if(abs(change)<1e-12)break;
    }
    const x=cos(arg),y=sin(arg),el2=ax*ax+by*by;
    const p=semimajor*(1-el2);
    if(!(p>0))return false;
    const root=sqrt(1-el2),f=(ax*y-by*x)/(1+root);
    const latitude=Math.atan2(y-by-ax*f,x-ax+by*f);
    const sx=sin(2*latitude),cx=cos(2*latitude);
    const short=J2/(2*p*p);
    const distance=semimajor*(1-ax*x-by*y)*(1-1.5*root*short*oblateness)+.5*short*p*s2*cx;
    if(!(distance>=1))return false;
    const phase=latitude-.25*short*(7*c2-1)*sx;
    const O=node+1.5*short*c*sx,I=inc+1.5*short*c*s*cx;
    const along=cos(phase),across=sin(phase)*cos(I),C=cos(O),S=sin(O);
    out.set(C*along-S*across,S*along+C*across,sin(phase)*sin(I)).multiplyScalar(distance*R);
    return true;
  };
}
