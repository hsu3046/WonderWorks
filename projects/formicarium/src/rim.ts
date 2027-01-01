// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {
  BufferGeometry,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Mesh,
  ShaderMaterial,
  TorusGeometry,
} from 'three'
import { common, type Light } from './light'

const vertex = `
  varying vec3 pos,n;
  void main(){
    pos=(modelMatrix*vec4(position,1.)).xyz;
    n=mat3(modelMatrix)*normal;
    gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
  }
`
const side =
  common +
  `
  varying vec3 pos,n;
  uniform float inset;
  void main(){
    vec3 normal=normalize(n);
    vec3 eye=normalize(cameraPosition-pos);
    float grazing=pow(1.-abs(dot(normal,eye)),2.);
    vec3 r=reflect(-eye,normal);
    vec3 garden=textureLod(environment,vec2(.5+atan(r.z,r.x)*.15915,.5-.32*r.y),2.8).rgb;
    float depth=pos.z+15.2;
    float aa=min(.47,fwidth(depth)*.55);
    // Two thin front and rear sheets are bonded to the spacer.
    float seam=min(abs(depth-1.47),abs(depth-14.85));
    float cut=1.-smoothstep(.02,.095+aa,seam);
    float edge=min(depth,16.63-depth);
    float polish=1.-smoothstep(.041,.175+aa,edge);
    float score=.5+.5*sin(149.*depth+4.*sin(pos.x*.27+pos.y*.19));
    float scratch=.15*(1.-smoothstep(.008,.06,aa))*(score-.5);
    float band=.54+.21*sin(depth*.53+.53*r.x)+.15*cos(1.7*depth-r.y);
    vec3 shade=mix(vec3(.042,.095,.086),vec3(.341,.522,.54),band*.77);
    shade+=.27*garden+.165*grazing+.1*scratch;
    shade=mix(shade,vec3(.031,.046,.045),.69*cut);
    shade+=vec3(.425,.539,.535)*polish;
    float reflection=.31*pow(max(0.,r.y*.86-r.z*.5),12.);
    shade+=reflection+.029*hash21(floor(pos.xy*225.+depth*217.));
    float alpha=.24+grazing*.24+.32*cut+.45*polish-.12*inset;
    // Two flush gauze inserts in the narrow top edge. The polished front
    // sheet stays clear. Filter the woven threads as the lid foreshortens.
    if(inset<.5 && normal.y>.998 && eye.y>0.){
      vec2 at=vec2(abs(pos.x)-67.,pos.z+6.8);
      vec2 ends=vec2(max(0.,abs(at.x)-9.6),at.y);
      float edgeDist=length(ends)-1.72;
      float blur=max(.005,.52*fwidth(edgeDist));
      float frame=1.-smoothstep(.19-blur,.19+blur,edgeDist);
      float opening=1.-smoothstep(-.10-blur,-.10+blur,edgeDist);
      vec2 grid=vec2(at.x+at.y,at.x-at.y)*4.2;
      vec2 freq=fwidth(grid);
      vec2 wire=.5+.5*cos(6.283185*grid)*(1.-smoothstep(.20,.96,freq));
      float thread=max(wire.x,wire.y);
      float sun=clamp(.6+.4*cos(pos.x*.28+r.x*4.),0.,1.);
      vec3 rim=mix(vec3(.133,.16,.157),vec3(.685,.719,.704),sun*(.77+.23*sign(at.y)));
      vec3 screen=mix(vec3(.058,.077,.066),vec3(.39,.42,.386),thread*thread)*(.66+.42*sun)+.063*garden;
      screen*=.66+.34*smoothstep(.12,.75,-edgeDist);
      float visible=frame*smoothstep(0.,.048,eye.y);
      shade=mix(shade,mix(rim,screen,opening),visible);
      alpha=mix(alpha,.96,visible);
    }
    gl_FragColor=vec4(shade,min(1.,alpha));
  }
`
const metal =
  common +
  `
  varying vec3 pos,n;
  void main(){
    vec3 normal=normalize(n);
    vec3 eye=normalize(cameraPosition-pos);
    float u=atan(normal.y,normal.x);
    float p=pos.z*2.32-u*.159155;
    float thread=sin(6.28318*p)*(1.-smoothstep(.09,.63,fwidth(p)));
    float bright=.5+.5*sin(3.*u+.13*thread);
    float bar=.24*pow(.5+.5*cos(6.*u+.16),9.);
    vec3 c=mix(vec3(.047,.059,.059),vec3(.52,.558,.558),.53*bright+.25*bar);
    c+=bar+.143*thread+.04*hash21(pos.xz*228.);
    c*=.59+.32*abs(dot(normal,eye));
    if(pos.z< -14.37)c=c*1.32+vec3(.123,.163,.16)*abs(normal.z);
    gl_FragColor=vec4(c,1.);
  }
`

// Side walls follow the same rounded profile as the engraved front panel.
function rail(inset: number) {
  const positions: number[] = [],
    faces: number[] = [],
    normals: number[] = []
  const r = 4.05 - inset
  for (let i = 0; i < 4; i++) {
    const u = i === 1 || i === 2 ? -1 : 1,
      v = i >= 2 ? -1 : 1
    for (let k = 0; k <= 26; k++) {
      const angle = (i + k / 26) * Math.PI * 0.5
      const c = Math.cos(angle),
        s = Math.sin(angle)
      for (const z of [-15.2, 1.43]) {
        positions.push(u * (99.2 - 4.05) + r * c, v * (51.85 - 4.05) + r * s, z)
        normals.push(c, s, 0)
      }
    }
  }
  const count = positions.length / 3
  for (let i = 0; i < count; i += 2) {
    const j = (i + 2) % count
    faces.push(i, j, i + 1, i + 1, j, j + 1)
  }
  const rail = new BufferGeometry()
  rail.setIndex(faces)
  rail.setAttribute('position', new Float32BufferAttribute(positions, 3))
  rail.setAttribute('normal', new Float32BufferAttribute(normals, 3))
  return rail
}

export function spacers(light: Light) {
  const group = new Group()
  for (const inset of [0, 2.87]) {
    const material = new ShaderMaterial({
      uniforms: { ...light, inset: { value: inset ? 1 : 0 } },
      vertexShader: vertex,
      fragmentShader: side,
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      forceSinglePass: true,
    })
    const wall = new Mesh(rail(inset), material)
    wall.renderOrder = inset ? 2 : 3
    group.add(wall)
  }
  const barrel = new CylinderGeometry(1.51, 1.51, 16.57, 48, 1, true)
  const washer = new TorusGeometry(1.937, 0.291, 14, 44)
  const stop = new CylinderGeometry(1.95, 1.955, 0.42, 6)
  const steel = new ShaderMaterial({ uniforms: light, vertexShader: vertex, fragmentShader: metal })
  for (const x of [-92.6, 92.6])
    for (const y of [-45.3, 45.3]) {
      const fastener = new Mesh(barrel, steel)
      fastener.rotation.x = Math.PI * 0.5
      fastener.position.set(x, y, -6.89)
      const ring = new Mesh(washer, steel)
      const nut = new Mesh(stop, steel)
      ring.position.set(x, y, -14.84)
      nut.rotation.x = Math.PI * 0.5
      nut.position.set(x, y, -14.66)
      group.add(fastener, ring, nut)
    }
  return group
}
