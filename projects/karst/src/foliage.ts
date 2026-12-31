// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {
  BufferGeometry, DoubleSide, Float32BufferAttribute, GLSL3, Group, Mesh, ShaderMaterial, Vector3,
} from 'three';
import type {Library} from './assets';
import type {Light} from './world';
import {random} from './route';
import light from './light.glsl?raw';
import vertex from './foliage.vert.glsl?raw';
import fragment from './foliage.frag.glsl?raw';

type Tile = readonly [number,number,number];
const leaves = {
  frond: [2,0,2], broad: [1,1,1], small: [3,1,1], thin: [2,1,1],
  fern: [0,3,1], fern2:[2,2,1], bush:[3,2,1], vine:[2,3,1], grass:[3,3,1],
} as const;
const tau = Math.PI*2;

/** In the shared atlas a fern leaf runs left-to-right. Its axis follows a
 * curved rib. The two sides meet at an angle, catching light on one face. */
class Seedbed {
  private p: number[] = [];
  private uv: number[] = [];
  private shade: number[] = [];
  private f: number[] = [];
  readonly rnd: () => number;
  constructor(seed:number){ this.rnd = random(seed); }
  private point(x:number,y:number,z:number,tile: Tile|null,u:number,v:number,tone:number,sway:number) {
    this.p.push(x,y,z);
    if(tile) {
      const [col,row,w] = tile;
      this.uv.push((col+.009+(w-.018)*u)*.25, 1-(row+.009+.982*v)*.25);
    } else this.uv.push(-1,-1);
    this.shade.push(tone,sway);
  }
  private pair(a:number,b:number,c:number,d:number) {
    this.f.push(a,b,c,c,b,d);
  }
  fern(x:number,y:number,z:number,scale:number) {
    const count = 6+Math.floor(this.rnd()*5);
    for(let k=0;k<count;k++){
      const a = k*2.39996 + this.rnd()*.5;
      const height = .62+this.rnd()*.6;
      const length = scale*(.64+this.rnd()*.55);
      const width = .17+this.rnd()*.12;
      const turn = this.rnd()-.5;
      const shade = .57+this.rnd()*.56;
      const segments = length > .6 ? 7 : 4;
      for(let i=0; i<=segments; i++){
        const t = i/segments;
        const angle = a+turn*t;
        const px = x+length*t*Math.cos(angle);
        const pz = z+length*t*Math.sin(angle);
        const h = y+length*(t*height-t*t*.83);
        const j = this.p.length/3;
        for(let side=-1; side<=1; side++){
          const off = width*side*length;
          this.point(px+Math.sin(angle)*off,h-.29*Math.abs(off)+off*turn,pz-Math.cos(angle)*off,
            leaves.frond,t,(side+1)/2,shade*(.29+.71*t),t);
        }
        if(i) for(let b=0;b<2;b++) this.pair(j+b-3,j+b-2,j+b,j+b+1);
      }
    }
  }
  tuft(x:number,y:number,z:number,tile:Tile,size:number,shade:number) {
    const phase = this.rnd()*tau;
    for(let i=0;i<3;i++) {
      const a = phase+i*1.047;
      const dx = Math.cos(a)*size, dz = Math.sin(a)*size, h = size*(.78+.34*this.rnd());
      const j = this.p.length/3;
      for(let k=0;k<=2;k++){
        const t=k*.5;
        for(let m=0;m<2;m++) {
          const bend = .22*t*t;
          this.point(x+dx*(m-.5)+dz*bend, y+h*t, z+dz*(m-.5)-dx*bend, tile,m,1-t,
            shade*(.26+.86*t),t);
        }
        if(k) this.pair(j+2*k-2,j+2*k-1,j+2*k,j+2*k+1);
      }
    }
  }
  vine(x:number,y:number,z:number,a:number,length:number,width:number,shade:number) {
    const dx = Math.cos(a)*width, dz=Math.sin(a)*width;
    for(let i=0;i<=5;i++) {
      const t=i/5, j=this.p.length/3, bend=.057*Math.sin(6*t);
      for(let m=0;m<2;m++) this.point(x+dx*(m-.5)+dz*bend,y-length*t,z+dz*(m-.5)-dx*bend,leaves.vine,
        m,t,shade*(.55+t*.45),t);
      if(i) this.pair(j-2,j-1,j,j+1);
    }
  }
  root(x:number,y:number,z:number,length:number,width:number) {
    const a = this.rnd()*tau;
    const seg = Math.ceil(length*4), sides = 4;
    for(let i=0;i<=seg;i++){
      const t=i/seg, j=this.p.length/3, r=width*(1.-t*.92);
      const d=length*.008*(Math.sin(12*t+a)+.31*Math.sin(37*t-a));
      const px=x+d, py=y-t*length, pz=z+.04*Math.cos(t*14-a);
      for(let k=0;k<sides;k++) {
        const u=k*tau/sides;
        this.point(px+Math.cos(u)*r,py,pz+Math.sin(u)*r,null,0,0,.46+.09*Math.cos(u),t);
        if(i) {
          const b=j+k,c=j+(k+1)%sides;
          this.pair(b-sides,c-sides,b,c);
        }
      }
    }
  }
  mesh(material:ShaderMaterial) {
    const geo = new BufferGeometry();
    geo.setAttribute('position',new Float32BufferAttribute(this.p,3));
    geo.setAttribute('uv',new Float32BufferAttribute(this.uv,2));
    geo.setAttribute('tint',new Float32BufferAttribute(this.shade,2));
    geo.setIndex(this.f);
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    return new Mesh(geo,material);
  }
}

export function flora(lib: Library, sky: Light) {
  const group = new Group();
  const material = new ShaderMaterial({
    uniforms: {...sky, tLeaf:{value:lib.leaf}, uRim:{value:new Vector3(-5.35,21,-32)}},
    glslVersion:GLSL3, vertexShader:light+'\n'+vertex, fragmentShader:light+'\n'+fragment, side:DoubleSide,
  });
  const beach = new Seedbed(713);
  const fan = new Seedbed(841), vines = new Seedbed(315);
  const {roots,ferns} = lib.passage.survey;
  for(const [x,s,y,r] of ferns){
    const b=s<12?beach:fan;
    const near = s < 15;
    const size = r*(near?.53:.79);
    const k = b.rnd();
    if(k < (near?.44:.12)) b.fern(x,y-.028,-s,size);
    else if (k < .93) {
      const choices = [leaves.fern,leaves.fern2,leaves.bush,leaves.grass,leaves.broad,leaves.fern];
      b.tuft(x,y-.055,-s,choices[Math.floor(b.rnd()*choices.length)],size, .59+.62*b.rnd());
    } else if (y>1.6) {
      b.vine(x,y+.12,-s,b.rnd()*tau,Math.min(y,1.36*size),1.05*size,.82);
    }
  }
  const rnd=vines.rnd;
  for(const [x,s,y] of roots) {
    const a=Math.atan2(32-s,x+5.35)+Math.PI/2;
    const length=1.2+rnd()**2*9.6;
    if (rnd()<.42) vines.vine(x,y+.38,-s,a,length*.54,1.1+rnd()*1.3,.92);
    for(let i=0;i<3;i++) {
      const dx = (rnd()-.5)*.43, dz=(rnd()-.5)*.43;
      vines.root(x+dx,y+.58,-s+dz,length*(.72+rnd()*.61),.016+rnd()*.038);
    }
    // Spill outside vegetation over the rim. Sunlight silhouettes the outer leaves.
    vines.tuft(x,y+.06,-s, rnd()<.53?leaves.thin:leaves.small, 2.3+3.2*rnd(),1.18);
    if(rnd()<.55) vines.fern(x,y,-s,1.2+rnd()*1.6);
  }
  for(const b of [beach,fan,vines]) group.add(b.mesh(material));
  return group;
}
