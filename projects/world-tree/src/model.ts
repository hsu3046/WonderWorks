// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {BufferGeometry, Float32BufferAttribute, Vector3 as V, CatmullRomCurve3, Mesh, DoubleSide,
  ShaderMaterial, type IUniform, type Object3D} from 'three';
import {TAU, mix} from './land';
import type {Piece} from './detail';

export {V};
export const up = new V(0,1,0);
export const polar = (angle: number, r = 1, y = 0) => new V(Math.sin(angle)*r,y,Math.cos(angle)*r);
export const offset = (p: V, a: number, r: number, y = 0) => p.clone().add(polar(a,r,y));
export const spline = (path: V[], segments: number) => new CatmullRomCurve3(path).getPoints(segments);
export type Tint = readonly [number,number,number];
export type Width = (t: number, a: number) => number;
export type Uniforms = Record<string,IUniform>;

// Custom sweeps share one draw per surface. The two ends of a UV seam have equal normals.
export class Batch {
  readonly shapes:Piece[]=[];
  constructor(private readonly partition=false){}
  private readonly p: number[] = [];
  private readonly n: number[] = [];
  private readonly uv: number[] = [];
  private readonly data: number[] = [];
  private readonly index: number[] = [];
  get length() { return this.p.length/3; }
  point(p: V, normal: V, u: number, v: number, data: Tint) {
    this.p.push(p.x,p.y,p.z);
    this.n.push(normal.x,normal.y,normal.z);
    this.uv.push(u,v);
    this.data.push(data[0],data[1],data[2]);
  }
  quad(a: number, b: number, c: number, d: number) {
    this.index.push(a,b,c,c,d,a);
  }
  // Parallel transport avoids the twist a Frenet frame would put into a root at an inflection.
  tube(path: V[], radius: Width, tint: Tint, sides = 7, repeat = 1, lengthUV = 1, flatten = 1) {
    if(this.partition)this.shapes.push({start:this.index.length,first:this.length,cols:sides,rows:path.length-1});
    let side = new V(1,0,0), distance = 0;
    const tangent = new V(), normal = new V(), pt = new V(), axis = new V();
    for (let j=0; j<path.length; j++) {
      const t = j/(path.length-1);
      const centre = path[j];
      tangent.subVectors(path[Math.min(path.length-1,j+1)],path[Math.max(j-1,0)]).normalize();
      if (Math.abs(tangent.dot(side)) > .995) side = new V(0,0,1);
      axis.crossVectors(tangent,side).normalize();
      side.crossVectors(axis,tangent).normalize();
      if (j) distance += centre.distanceTo(path[j-1]);
      for (let i=0;i<=sides;i++) {
        const u=i/sides, a=u*TAU;
        normal.copy(side).multiplyScalar(Math.cos(a)).addScaledVector(axis,Math.sin(a));
        const r = radius(t,a);
        pt.copy(centre).addScaledVector(normal,r);
        pt.y = mix(centre.y,pt.y,flatten);
        const k = this.length;
        this.point(pt,normal,u*repeat,distance*lengthUV,tint);
        if (j&&i) this.quad(k-sides-2,k-sides-1,k,k-1);
      }
    }
  }
  branch(path: V[], base: number, tip: number, tint: Tint, sides = 6) {
    this.tube(path,t=>mix(base,tip,t),tint,sides,Math.max(.38,Math.round(base*1.9)),.27);
  }
  // An optional warp cuts crags into the ellipsoid. For stones we rebuild normals after the warp.
  ellipsoid(centre: V, radii: V, tint: Tint, sides=8, rings=6, warp?: (n: V)=>number) {
    if(this.partition)this.shapes.push({start:this.index.length,first:this.length,cols:sides,rows:rings});
    const normal=new V(), point=new V(), n=new V();
    for(let j=0;j<=rings;j++) {
      const v=j/rings, phi=(v-.5)*Math.PI;
      for(let i=0;i<=sides;i++) {
        const u=i/sides, a=TAU*u;
        n.set(Math.sin(a)*Math.cos(phi),Math.sin(phi),Math.cos(a)*Math.cos(phi));
        point.copy(n).multiply(radii).multiplyScalar(warp?.(n) ?? 1).add(centre);
        normal.copy(n).divide(radii).normalize();
        const k=this.length;
        this.point(point,normal,u,v,tint);
        if(i&&j) this.quad(k-sides-2,k-sides-1,k,k-1);
      }
    }
  }
  geometry(rebuild = false) {
    const g = new BufferGeometry();
    g.setAttribute('position',new Float32BufferAttribute(this.p,3));
    g.setAttribute('normal',new Float32BufferAttribute(this.n,3));
    g.setAttribute('uv',new Float32BufferAttribute(this.uv,2));
    g.setAttribute('tint',new Float32BufferAttribute(this.data,3));
    g.setIndex(this.index);
    if(rebuild) g.computeVertexNormals();
    return g;
  }
}

export function surface(parent: Object3D, name: string, geometry: BufferGeometry, uniforms: Uniforms,
  vertexShader: string, fragmentShader: string) {
  const mat=new ShaderMaterial({uniforms,vertexShader,fragmentShader,side:DoubleSide});
  const mesh=new Mesh(geometry,mat);
  mesh.name=name;
  parent.add(mesh);
  return mesh;
}
