// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. https://www.aib.vote
// Small tiling pictures computed at load time. They replace about 9 MB of downloaded rock and soil scans.
import * as T from 'three';
import {random} from './landscape.ts';

function tile(data:Uint8Array<ArrayBuffer>,size:number):T.DataTexture{
  const map=new T.DataTexture(data,size,size);map.wrapS=map.wrapT=T.RepeatWrapping;map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;map.generateMipmaps=true;map.anisotropy=8;map.needsUpdate=true;return map;
}
/** Value noise that repeats after `cells` steps. */
function lattice(seed:number,cells:number){
  const rng=random(seed),v=Float32Array.from({length:cells*cells},()=>rng());
  return (x:number,y:number)=>{
    const fx=x*cells,fy=y*cells,ix=Math.floor(fx),iy=Math.floor(fy);let u=fx-ix,w=fy-iy;u=u*u*(3-2*u);w=w*w*(3-2*w);
    const x0=ix%cells,x1=(ix+1)%cells,y0=iy%cells*cells,y1=(iy+1)%cells*cells;
    const a=v[y0+x0]!,b=v[y0+x1]!,c=v[y1+x0]!,d=v[y1+x1]!;return a+(b-a)*u+(c-a)*w+(a-b-c+d)*u*w;
  };
}
/** Red: soft clouds. Green: fine grain. Blue: broad clouds. Alpha: thin bright veins, for light on water. */
export function grainTexture(size=256):T.DataTexture{
  const soft=[lattice(3,6),lattice(4,13),lattice(5,29)],fine=[lattice(6,31),lattice(7,67)],broad=[lattice(8,3),lattice(9,7)],vein=[lattice(10,7),lattice(11,15)];
  const data=new Uint8Array(size*size*4);
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const x=i/size,y=j/size,k=(j*size+i)*4;
    const ridge=(1-Math.abs(vein[0]!(x,y)*2-1))*.62+(1-Math.abs(vein[1]!(x,y)*2-1))*.38;
    data[k]=255*(soft[0]!(x,y)*.55+soft[1]!(x,y)*.30+soft[2]!(x,y)*.15);
    data[k+1]=255*(fine[0]!(x,y)*.5+fine[1]!(x,y)*.5);
    data[k+2]=255*(broad[0]!(x,y)*.65+broad[1]!(x,y)*.35);
    data[k+3]=255*T.MathUtils.clamp((ridge-.55)/.42,0,1)**2;
  }
  return tile(data,size);
}
/** Rounded slabs of sandstone. Red and green tilt the surface, blue darkens the joints, alpha varies each slab. */
export function slabTexture(size=512,across=4,up=3):T.DataTexture{
  const rng=random(4417),cells=Array.from({length:across*up},(_,k)=>{const row=Math.floor(k/across);return {x:(k%across+.5+(rng()-.5)*.62+(row%2)*.5)/across,y:(row+.5+(rng()-.5)*.70)/up,tone:rng(),grow:rng()*.30};});
  const warp=[lattice(21,5),lattice(22,5),lattice(23,17),lattice(24,17)],data=new Uint8Array(size*size*4),height=new Float32Array(size*size),tone=new Float32Array(size*size),joint=new Float32Array(size*size);
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const x=i/size,y=j/size,wx=x+(warp[0]!(x,y)-.5)*.17+(warp[2]!(x,y)-.5)*.016,wy=y+(warp[1]!(x,y)-.5)*.15+(warp[3]!(x,y)-.5)*.016;
    let first=9,second=9,id=0;
    for(let c=0;c<cells.length;c++){const cell=cells[c]!;
      let dx=wx-cell.x;dx-=Math.round(dx);let dy=wy-cell.y;dy-=Math.round(dy);
      // A cubic norm gives broad blocks with soft corners instead of cones.
      const ax=Math.abs(dx*across),ay=Math.abs(dy*up),d=Math.cbrt(ax*ax*ax+ay*ay*ay)-cell.grow;
      if(d<first){second=first;first=d;id=c;}else if(d<second)second=d;
    }
    const k=j*size+i,edge=second-first,gap=T.MathUtils.clamp(edge*1.35,0,1);
    height[k]=Math.sqrt(1-(1-gap)*(1-gap));joint[k]=T.MathUtils.smoothstep(edge,.0,.17);tone[k]=cells[id]!.tone;
  }
  const at=(i:number,j:number)=>height[(j+size)%size*size+(i+size)%size]!;
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const k=j*size+i,sx=(at(i+2,j)-at(i-2,j))*7,sy=(at(i,j+2)-at(i,j-2))*7,l=Math.hypot(sx,sy,1);
    data[k*4]=127.5-sx/l*127.5;data[k*4+1]=127.5-sy/l*127.5;data[k*4+2]=joint[k]!*255;data[k*4+3]=tone[k]!*255;
  }
  return tile(data,size);
}
/** Leaf clusters for crowns, drawn once: four sprays in one picture, grey so that each tree brings its own colour. */
export function leafTexture(size=512):T.CanvasTexture{
  const canvas=document.createElement('canvas');canvas.width=canvas.height=size;const c=canvas.getContext('2d')!,rng=random(88),half=size/2;
  for(let spray=0;spray<4;spray++){
    const ox=(spray%2+.5)*half,oy=(Math.floor(spray/2)+.5)*half;
    for(let i=0;i<78;i++){
      // Outer leaves first, so that the cluster has a dense, well lit middle.
      const layer=1-i/78,a=rng()*Math.PI*2,r=half*(.06+.36*Math.sqrt(layer)*(.55+rng()*.45)),x=ox+Math.cos(a)*r,y=oy+Math.sin(a)*r*.88,l=half*(.085+rng()*.05);
      const light=Math.round(118+(1-layer)*82+rng()*46-(y-oy)/half*48);
      c.save();c.translate(x,y);c.rotate(a+(rng()-.5)*1.5);c.scale(l,l*(.50+rng()*.16));
      c.fillStyle=`rgb(${light},${light},${light})`;c.beginPath();c.moveTo(-1,0);c.bezierCurveTo(-.4,-1.05,.55,-.9,1.1,0);c.bezierCurveTo(.55,.9,-.4,1.05,-1,0);c.fill();
      c.strokeStyle=`rgba(255,255,255,.22)`;c.lineWidth=.10;c.beginPath();c.moveTo(-.85,0);c.lineTo(.9,0);c.stroke();c.restore();
    }
  }
  // Opaque colour under the transparent edge keeps far mip levels free of dark fringes.
  const image=c.getImageData(0,0,size,size),d=image.data;for(let k=0;k<d.length;k+=4)if(d[k+3]!<8){d[k]=d[k+1]=d[k+2]=165;d[k+3]=1;}c.putImageData(image,0,0);
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;return map;
}
/** Short downward brush strokes that make smooth fir tiers read as needles. */
export function needleTexture(size=128):T.DataTexture{
  const rng=random(61),value=new Float32Array(size*size).fill(.62);
  for(let n=0;n<520;n++){
    let x=rng()*size;const y=rng()*size,length=9+rng()*20,lean=(rng()-.5)*.55,tone=rng()<.45?.30+rng()*.2:.78+rng()*.3,w=.8+rng()*1.3;
    for(let s=0;s<length;s++){x+=lean;for(let q=-2;q<=2;q++){const k=(Math.floor(y+s)%size)*size+(Math.floor(x+q)%size+size)%size,mix=Math.max(0,1-Math.abs(q)/w)*(1-s/length*.6)*.8;value[k]=value[k]!*(1-mix)+tone*mix;}}
  }
  const data=new Uint8Array(size*size*4);for(let k=0;k<value.length;k++){const v=T.MathUtils.clamp(value[k]!,0,1)*255;data.set([v,v,v,255],k*4);}
  return tile(data,size);
}
