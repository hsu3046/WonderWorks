// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. (https://www.aib.vote)
import {mix,smooth} from './land.ts';

// In the squirrel mesh the top of the cone is higher than the chin. In
// front of the arms the surfaces are disjoint, even though their bounding
// boxes overlap. Join the indexed triangles across duplicated UV seams.
function findGrip(points:Int16Array,index:Uint16Array){
  const parents=new Uint16Array(points.length/3);
  const seams=new Map<number,number>();
  let tip=0;
  for(let i=0;i<parents.length;i++){
    const x=points[3*i],y=points[3*i+1],z=points[3*i+2];
    if(z>=-.3*65534)continue;
    const key=(x*65536+y)*65536+z;
    const id=i+1; // zero labels the uncut part of the body
    parents[i]=seams.get(key)??id;
    seams.set(key,id);
    if(z<points[3*tip+2])tip=i;
  }
  function root(id:number){
    let r=id;
    while(r!==parents[r-1])r=parents[r-1];
    while(id!==r){
      const next=parents[id-1];parents[id-1]=r;id=next;
    }
    return r;
  }
  function connect(a:number,b:number){
    if(parents[a]&&parents[b])parents[root(parents[b])-1]=root(parents[a]);
  }
  for(let i=0;i<index.length;i+=3){
    const a=index[i],b=index[i+1],c=index[i+2];
    connect(a,b);connect(b,c);connect(c,a);
  }
  if(!parents[tip])throw Error('Squirrel cone landmark is missing');
  const cone=root(parents[tip]);
  return (i:number)=>parents[i]!==0&&root(parents[i])===cone;
}

// Red rotates with the skull. Green follows the cone and paws. These two
// bytes per vertex are shared by all instances and computed only at load.
export function faceWeights(name:'hare'|'squirrel',points:Int16Array,index:Uint16Array){
  const weights=new Uint8Array(points.length/3*2);
  const holds=name==='squirrel'?findGrip(points,index):undefined;
  for(let i=0;i<points.length/3;i++){
    const x=points[3*i]/65534,y=points[3*i+1]/65534,z=points[3*i+2]/65534;
    if(holds){
      const forward=-z;
      const neck=smooth(.027,.181,forward)*smooth(-.026,.105,y+.17*(forward-.222));
      const front=smooth(.300,.347,forward);
      const cone=holds(i);
      const face=mix(neck,cone?0:1,front);
      const arm=smooth(.203,.355,forward)*smooth(-.237,-.135,y)*(1-smooth(-.01,.060,y));
      const hand=mix(arm,cone?1:0,front);
      weights[2*i]=Math.round(255*face);
      weights[2*i+1]=Math.round(255*hand);
    }else{
      // The muzzle sits below the eyes, overlapping the upper breast in
      // elevation. Bind it from its forward extent in the skull frame.
      const f=.352274*x+.935897*z;
      const throat=smooth(-.12,.081,y+.235*(f-.266))*smooth(-.016,.182,f+.126*y);
      const chin=smooth(.289,.396,f)*smooth(-.142,-.047,y);
      weights[2*i]=Math.round(255*Math.max(chin,throat));
    }
  }
  return weights;
}
