// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {BufferGeometry,DoubleSide,Float32BufferAttribute,Mesh,ShaderMaterial} from 'three'
import common from '../skyline/light.glsl?raw'
import type {Lighting} from '../light'
import {random,tau} from './kit'

// Compressed landscape beyond the city. Several overlapping ridges rise
// north and east of the plain. The coastal side has a much lower profile.
export function hills(lights:Lighting){
  const rng=random(563781),grid=Float32Array.from({length:65536},()=>rng())
  const sample=(x:number,z:number)=>grid[(x&255)+((z&255)<<8)]
  const smooth=(x:number)=>x*x*(3-2*x)
  function noise(x:number,z:number){
    const a=Math.floor(x),b=Math.floor(z),s=smooth(x-a),t=smooth(z-b)
    return (1-t)*((1-s)*sample(a,b)+s*sample(a+1,b))+t*((1-s)*sample(a,b+1)+s*sample(a+1,b+1))
  }
  function ridge(x:number,z:number){
    return .47*noise(x,z)+.274*noise(1.9*x+z*.26,2.1*z)+.154*noise(x*4,z*4)+.061*noise(x*8,z*8)+.041*noise(x*21,z*21)
  }
  const segments=864,rows=61,pos:number[]=[],ix:number[]=[]
  for(let j=0;j<=rows;j++){
    const r=360+(j/rows)**1.125*2260
    for(let i=0;i<segments;i++){
      const a=tau*i/segments,u=Math.sin(a),v=Math.cos(a),x=r*u,z=r*v
      const north=.5+.5*(.69*u-.724*v)
      const k=.417+.813*north
      const m=ridge(x*.00417,z*.00417),h=ridge(x*.00127,z*.00127)
      const range=(at:number,spread:number)=>Math.exp(-(((r-at-(m-.5)*307)/spread)**2))
      const peak=.36+.75*h+.47*(m-.5)
      const altitude=(range(785,133)*22+range(1340,217)*76+range(1935,166)*140+range(2401,233)*218)*k
      const height=j===0?-.36:1.3+8.4*m+peak*altitude+Math.min(1,(r-360)/630)*(h-.5)*34
      pos.push(x-44,height,z-25)
      if(j>0){
        const l=j*segments+i,next=j*segments+(i+1)%segments
        ix.push(l,next,l-segments,next,next-segments,l-segments)
      }
    }
  }
  const g=new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(pos,3))
  g.setIndex(ix);g.computeVertexNormals()
  const material=new ShaderMaterial({
    uniforms:lights.fields,side:DoubleSide,
    vertexShader:`varying vec3 land,n;
    void main(){
      land=position;n=normal;
      gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
    }`,
    fragmentShader:common+`
    varying vec3 land,n;
    void main(){
      float depth=distance(cameraPosition,land);
      vec3 up=normalize(n)*sign(n.y);
      float light=clamp(dot(up,sun),0.,1.);
      vec2 uv=land.xz;
      float patchwork=fbm(uv*.019);
      float season=fbm(uv*.008);
      float forest=fbm(uv*.209);
      vec3 col=mix(vec3(.182,.253,.143),vec3(.522,.525,.213),patchwork);
      vec2 rect=mat2(.961,.279,-.279,.961)*uv*vec2(.017,.042);
      float fields=noise(floor(rect));
      float plain=1.-smoothstep(2.,40.,land.y);
      vec3 harvest=mix(vec3(.31,.363,.235),vec3(.707,.564,.363),fields);
      harvest=mix(harvest,vec3(.69,.628,.543),smoothstep(.48,.75,season)*smoothstep(.48,.68,forest));
      col=mix(col,harvest,plain*.77);
      col=mix(col,vec3(.225,.285,.298),smoothstep(26.,133.,land.y)*.7);
      col*=vec3(.42,.51,.61)+light*vec3(.82,.67,.483);
      col*=.82+.34*forest+.242*(season-.5);
      float haze=1.-exp(-.00097*depth);
      vec3 fog=mix(vec3(.769,.796,.793),vec3(.677,.765,.831),smoothstep(.0,108.,land.y));
      col*=mix(vec3(1.),vec3(1.076,.87,.82),amber);
      fog=mix(fog,vec3(.951,.771,.672),.64*amber);
      col=mix(col,fog,haze*.926);
      vec2 edge=gl_FragCoord.xy/pixels-.5;
      gl_FragColor=vec4(col*(1.-.108*dot(edge,edge))+dither()*.008,1.);
    }`
  })
  const field=new Mesh(g,material)
  field.renderOrder=9
  return field
}
