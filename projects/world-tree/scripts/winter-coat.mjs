// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Smooth lighting over a tuft, including adjacent pieces separated by a UV seam.
// This is an offline edit of the indexed mesh. Keep the individual tips in silhouette.
const smooth=(a,b,x)=>{
  const u=Math.max(0,Math.min(1,(x-a)/(b-a)));return u*u*(3-2*u);
};
function socket(pos,normal,i){
  const sign=Math.sign(pos[i]),x=Math.abs(pos[i])-.100,y=pos[i+1]-.197,z=pos[i+2]+.371;
  const r=Math.hypot(x,y,z);
  if(r>=.041)return;
  // Project onto the local tangent of the skull. A shallow convex cornea
  // sits between the two lids, instead of the two pointed cones of the scan.
  const u=.54*x+.841665*z,h=.841665*x-.54*z;
  const weight=1-smooth(.020,.041,r);
  const dome=Math.exp(-((u/.017)**2+(y/.014)**2));
  const bowl=-.0026-.195*u-.093*y-6.1*u*u-3.7*y*y;
  const shift=weight*(bowl+.005*dome-h);
  pos[i]+=sign*shift*.841665;pos[i+2]-=shift*.54;
  const du=.195+12.2*u+.01*dome*u/.017**2;
  const slope=.093+7.4*y+.01*dome*y/.014**2;
  const n=[sign*(.841665+.54*du),slope,-.54+.841665*du];
  const inv=1/Math.hypot(...n);
  for(let k=0;k<3;k++)normal[i+k]+=weight*(n[k]*inv-normal[i+k]);
}

export function winterCoat(kind,pos,normal,index){
  const deer=kind==='stag',squirrel=kind==='squirrel';
  if(!deer&&!squirrel)return;
  const scale=deer?127:1;
  const vectors=Float32Array.from(normal,v=>v/scale);
  const size=deer?.028:.021;
  const bins=new Map(),area=new Float32Array(pos.length/3);
  const key=(x,y,z)=>Math.floor(x/size)+128*Math.floor(y/size)+16384*Math.floor(z/size);
  for(let i=0;i<pos.length;i+=3){
    if(squirrel)socket(pos,vectors,i);
    const bin=key(pos[i],pos[i+1],pos[i+2]);
    if(!bins.has(bin))bins.set(bin,[]);
    bins.get(bin).push(i);
  }
  for(let i=0;i<index.length;i+=3){
    const a=index[i]*3,b=index[i+1]*3,c=index[i+2]*3;
    const x=pos[b]-pos[a],y=pos[b+1]-pos[a+1],z=pos[b+2]-pos[a+2];
    const u=pos[c]-pos[a],v=pos[c+1]-pos[a+1],w=pos[c+2]-pos[a+2];
    const mass=Math.hypot(y*w-z*v,z*u-x*w,x*v-y*u)**.8;
    area[a/3]+=mass;area[b/3]+=mass;area[c/3]+=mass;
  }
  for(let i=0;i<pos.length;i+=3){
    const x=pos[i],y=pos[i+1],z=pos[i+2];
    const blend=deer?.946*smooth(.24,.35,y)*(1-smooth(.524,.625,y)):
      .92*smooth(-.102,.086,z);
    let a=vectors[i],b=vectors[i+1],c=vectors[i+2];
    if(blend>.001){
      const bin=key(x,y,z);
      let tx=0,ty=0,tz=0;
      for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++)for(let dz=-1;dz<=1;dz++){
        const group=bins.get(bin+dx+128*dy+16384*dz);
        if(!group)continue;
        for(const j of group){
          const d2=((pos[j]-x)**2+(pos[j+1]-y)**2+(pos[j+2]-z)**2)/(size*size);
          if(d2>=1)continue;
          const weight=area[j/3]*(1-d2)**2;
          tx+=vectors[j]*weight;ty+=vectors[j+1]*weight;tz+=vectors[j+2]*weight;
        }
      }
      const len=Math.hypot(tx,ty,tz);
      if(len>1e-9){
        a+=blend*(tx/len-a);b+=blend*(ty/len-b);c+=blend*(tz/len-c);
      }
    }
    const s=scale/(Math.hypot(a,b,c)||1),q=n=>deer?Math.round(n*s):n*s;
    normal[i]=q(a);normal[i+1]=q(b);normal[i+2]=q(c);
  }
}
