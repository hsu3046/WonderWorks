// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { material, mesh, oval, random, rod, point, tex } from '../shared/studio';

// Paint in dorsal coordinates, so the paired markings follow the curved abdomen.
function cuticle(abdomen: boolean, amber: boolean) {
  const rand = random(amber ? 809 : 311);
  const map = tex(512, 512, ctx => {
    const pixels = ctx.createImageData(512, 512);
    for (let j=0; j<512; j++) for (let i=0; i<512; i++) {
      const x = i/256-1, y = 1-j/256;
      const grain = rand()-.5;
      const a = Math.abs(x + .008*Math.sin(y*36));
      const ripple = Math.sin(31*x+12*y)*Math.sin(24*y-9*x)*.04 + .02*Math.sin(60*y+20*a) + grain*.065;
      const edge = amber
        ? .40 + .13*y + .079*Math.sin(16*y-.35) + ripple
        : .46 + .12*y + .095*Math.sin(17*y-1) + ripple;
      const fleck = (a-.23)**2 + ((y-.42)*1.6)**2 < .007 + ripple*.06 ||
        a < .045+ripple && y>.12 && y<.69 ||
        (a-.115)**2 + ((y-.32)*1.9)**2 < .008+ripple*.06;
      const chevron = Math.cos((amber ? 23 : 26)*(y+(amber ? .54 : .45)*a)+ripple*5);
      let value = .33 + ripple + grain*.21;
      if(abdomen){
        value += a<edge ? -.105+.085*chevron : .105;
        if(Math.abs(a-edge)<(amber?.035:.059) || (y<.11 && a<edge && chevron>.86))value+=.26;
        // Both share the pale dorsal cross. The smaller spider has a broken stripe and paired spots.
        if(fleck && !(amber && y>.47 && y<.54))value+=.56;
        if(Math.abs(a-edge-.13)<(amber?.05:.034) && chevron>(amber?.33:.58))value+=.48;
        if(amber)value+=.074+.075*Math.sin(y*4+.3);
      } else {
        value += .14*Math.cos(25*(y-.7*a))*(1-a) + (a>.64 || a<.09 ? .17 : 0);
        value *= 1-.58*Math.exp(-16*(x*x+(y+.12)**2));
      }
      const k=4*(j*512+i);
      const pearl=Math.max(0,value-.57);
      pixels.data[k]=value*(amber?252:196)+pearl*97;
      pixels.data[k+1]=value*(amber?157:181)+pearl*132;
      pixels.data[k+2]=value*(amber?77:160)+pearl*157;
      pixels.data[k+3]=255;
    }
    ctx.putImageData(pixels,0,0);
  });
  return new T.MeshStandardMaterial({map, bumpMap:map, bumpScale:.001, roughness:abdomen?.83:.57});
}

export function spiderBody(group:T.Group, amber:boolean) {
  const rand=random(amber?84:45);
  const bristles:number[]=[];
  const shell=material(amber?'#572e17':'#322822',.61);
  for(const abdomen of [true,false]){
    const geo=new T.SphereGeometry(1,80,56);
    const pos=geo.getAttribute('position'), uv=geo.getAttribute('uv');
    const girth=abdomen ? (amber ? .86 : 1.045) : 1;
    const centre=abdomen?point(0,-.034,.028):point(0,.015,.022);
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
      const width=abdomen ? .031*(1+.21*y+.06*Math.cos(6*y)) : .021*(1-.17*y-.11*Math.cos(4*y));
      const pits=abdomen ? Math.exp(-95*((Math.abs(x)-.39)**2+(Math.abs(y-.09)-.23)**2)) : 0;
      pos.setXYZ(i,x*width*girth,y*(abdomen ? (amber?.041:.038) : .024),z*(abdomen?.026:.015)*Math.sqrt(girth)*(1-.12*pits+.09*y));
      uv.setXY(i,.5+.49*x,.5+.49*y);
    }
    geo.computeVertexNormals();
    mesh(group,geo,cuticle(abdomen,amber),centre.x,centre.y,centre.z);
    const normal=geo.getAttribute('normal');
    for(let i=0;i<pos.count;i++){
      if(rand()>.27)continue;
      const root=new T.Vector3().fromBufferAttribute(pos,i).add(centre);
      const tip=new T.Vector3().fromBufferAttribute(normal,i).multiplyScalar(.00045+rand()*.0011).add(root);
      tip.y-=.0007+rand()*.0013;
      bristles.push(...root.toArray(),...tip.toArray());
    }
  }
  const hairs=new T.BufferGeometry();
  hairs.setAttribute('position',new T.Float32BufferAttribute(bristles,3));
  group.add(new T.LineSegments(hairs,new T.LineBasicMaterial({color:amber?0xd5a66b:0xcfc6af,transparent:true,opacity:.28,depthWrite:false})));
  const eyes=material('#100d0a',.13);
  for(const side of [-1,1]){
    for(const [x,y,z] of [[.0034,.035,.030],[.004,.031,.033],[.011,.031,.028],[.012,.028,.029]] as const)
      oval(group,eyes,side*x,y,z,.00185,.0019,.0017);
    oval(group,shell,side*.004,.038,.02,.004,.006,.005);
    const bend=point(side*.016,.039,.021);
    rod(group,shell,point(side*.01,.027,.021),bend,.0026,.0019);
    rod(group,shell,bend,point(side*.011,.048,.016),.002,.001);
  }
  const bands=tex(64,256,ctx=>{
    for(let y=0;y<256;y++)for(let x=0;x<64;x++){
      const t=y/256+.012*Math.sin(x*.2)+.02*rand();
      const pale=amber
        ? (t>.14&&t<.22)||(t>.53&&t<.62)||(t>.78&&t<.83)
        : (t>.11&&t<.25)||(t>.55&&t<.69)||(t>.79&&t<.86);
      const value=(pale ? 168 : amber ? 94 : 56)*(rand()*.52+.72);
      ctx.fillStyle='rgb('+value+','+value*(amber?.61:.84)+','+value*(amber?.30:.68)+')';
      ctx.fillRect(x,y,1,1);
    }
  });
  return new T.MeshStandardMaterial({map:bands,bumpMap:bands,bumpScale:.00035,roughness:.64});
}
