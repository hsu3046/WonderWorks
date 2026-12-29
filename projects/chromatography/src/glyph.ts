// SPDX-License-Identifier: GPL-3.0-only · © 2026 AIB Inc.
// Browser adaptation of Han Seung Woo's handwriting-kit (bitmap and stroke stages).
export type Sample={x:number;y:number;r:number};
export type Glyph={advance:number;paths:Sample[][]};
const em=240,side=360,origin=60,baseline=260;
const around=[-side,1-side,1,side+1,side,side-1,-1,-side-1];

// Zhang–Suen thinning. Delete each pass simultaneously to preserve connectivity.
function skeleton(mask:Uint8Array,pixels:number[]){
  const remove:number[]=[];
  let changed=true;
  while(changed){
    changed=false;
    for(const second of [false,true]){
      for(const i of pixels){
        if(!mask[i])continue;
        let edges=0,count=0,prev=mask[i+around[7]];
        for(const offset of around){
          const bit=mask[i+offset];
          if(bit&&!prev)edges++;
          count+=bit;prev=bit;
        }
        if(edges!==1||count<2||count>6)continue;
        const n=mask[i-side],s=mask[i+side],e=mask[i+1],w=mask[i-1];
        if(second?(n&&w&&(e||s)):(s&&e&&(n||w)))continue;
        remove.push(i);
      }
      for(const i of remove)mask[i]=0;
      if(remove.length)changed=true;
      remove.length=0;
    }
  }
}

// Two chamfer passes on the original silhouette measure local pen pressure.
function radii(pixels:number[]){
  const d=new Float32Array(side*side);
  for(const i of pixels)d[i]=1+Math.min(d[i-1],d[i-side],.414+d[i-side-1],.414+d[i-side+1]);
  for(let k=pixels.length-1;k>=0;k--){
    const i=pixels[k];
    d[i]=Math.min(d[i],1+d[i+1],1+d[i+side],1.414+d[i+side-1],1.414+d[i+side+1]);
  }
  return d;
}

function trace(mask:Uint8Array,pixels:number[]){
  const graph=new Map<number,Set<number>>();
  for(const i of pixels){
    if(!mask[i])continue;
    const neighbors=new Set<number>();
    around.forEach((offset,k)=>{
      // Diagonal shortcuts across corners would create spurious junctions.
      if(k%2&&(mask[i+around[k-1]]||mask[i+around[(k+1)%8]]))return;
      if(mask[i+offset])neighbors.add(i+offset);
    });
    graph.set(i,neighbors);
  }
  const paths:number[][]=[];
  const delta=(a:number,b:number)=>[a%side-b%side,Math.floor(a/side)-Math.floor(b/side)];
  // Start at loose ends. At a crossing, follow the most continuous tangent.
  function walk(start:number){
    const path=[start];
    let i=start;
    while(graph.get(i)!.size){
      const neighbors=graph.get(i)!;
      let next=neighbors.values().next().value!;
      if(neighbors.size>1&&path.length>1){
        const [dx,dy]=delta(i,path[Math.max(0,path.length-12)]);
        let best=-Infinity;
        for(const candidate of neighbors){
          let prev=i,end=candidate;
          for(let k=0;k<12&&graph.get(end)!.size===2;k++){
            const step=[...graph.get(end)!].find(n=>n!==prev)!;
            prev=end;end=step;
          }
          const [x,y]=delta(end,i),score=(x*dx+y*dy)/(Math.hypot(x,y)||1);
          if(score>best){best=score;next=candidate}
        }
      }
      neighbors.delete(next);graph.get(next)!.delete(i);
      path.push(next);i=next;
      if(i===start)break;
    }
    paths.push(path);
  }
  const endpoints=new Set([...graph].filter(([,n])=>n.size<=1).map(([i])=>i));
  for(const i of endpoints)if(graph.get(i)!.size||!around.some(o=>mask[i+o]))walk(i);
  for(const [i,n] of graph)while(n.size)walk(i);
  return paths.filter(p=>p.length>=14||endpoints.has(p[0])&&endpoints.has(p[p.length-1])||p.length>5&&p[0]===p.at(-1));
}

function smooth(path:number[],d:Float32Array){
  let points=path.filter((_,i)=>i%3===0||i===path.length-1)
    .map(i=>({x:i%side-origin,y:Math.floor(i/side)-baseline,r:d[i]}));
  for(let k=0;k<6;k++)points=points.map((v,i,a)=>{
    if(!i||i===a.length-1)return v;
    const mean=(key:keyof Sample)=>(a[i-1][key]+2*v[key]+a[i+1][key])/4;
    return {x:mean('x'),y:mean('y'),r:mean('r')};
  });
  return points.filter((_,i)=>i%2===0||i===points.length-1);
}

// Estimate Korean initial, vowel and final groups. Other scripts use spatial order.
function order(c:string,paths:Sample[][]){
  const all=paths.flat(),xs=all.map(p=>p.x),ys=all.map(p=>p.y);
  const left=Math.min(...xs),top=Math.min(...ys);
  const w=Math.max(...xs)-left||1,h=Math.max(...ys)-top||1;
  const code=c.charCodeAt(0)-0xac00,v=Math.floor(code%588/28);
  const score=(p:Sample)=>(p.y-top)/h+.6*(p.x-left)/w;
  return paths.map(path=>{
    if(score(path[0])>score(path.at(-1)!))path.reverse();
    const cx=(path.reduce((a,p)=>a+p.x,0)/path.length-left)/w;
    const cy=(path.reduce((a,p)=>a+p.y,0)/path.length-top)/h;
    let group=0;
    if(code>=0&&code<11172){
      const final=code%28!==0;
      if(final&&cy>.64)group=3;
      else if([8,12,13,17,18].includes(v))group=Number(cy>(final?.31:.5));
      else if([9,10,11,14,15,16,19].includes(v))group=cx>.66?2:Number(cy>(final?.32:.52));
      else group=Number(cx>.6);
    }
    const first=path[0];
    return {path,key:group*10+(/[a-zA-Z]/.test(c)?(first.x-left)/w+cy*.25:score(first))};
  }).sort((a,b)=>a.key-b.key).map(s=>s.path);
}

export function extract(c:string,family:string):Glyph{
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=side;
  const ctx=canvas.getContext('2d')!;
  ctx.font=em+'px '+family;
  const advance=ctx.measureText(c).width;
  if(!c.trim())return {advance,paths:[]};
  ctx.fillText(c,origin,baseline);
  const data=ctx.getImageData(0,0,side,side).data;
  const mask=new Uint8Array(side*side),pixels:number[]=[];
  for(let i=side;i<mask.length-side;i++)if(i%side&&i%side<side-1&&data[4*i+3]>120){
    pixels.push(i);mask[i]=1;
  }
  const d=radii(pixels);
  skeleton(mask,pixels);
  const paths=trace(mask,pixels).map(p=>smooth(p,d));
  if(!paths.length)throw Error('No pen path for '+c);
  return {advance,paths:order(c,paths)};
}
