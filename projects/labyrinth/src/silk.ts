// SPDX-License-Identifier: GPL-3.0-only
import {
  Box3, BufferGeometry, CanvasTexture, DoubleSide, DynamicDrawUsage, Float32BufferAttribute, Mesh, Scene, ShaderMaterial,
  type Frustum, type Texture, type Vector3,
} from 'three'
import { CLEAR, DX, DZ, offset, random, type Plan } from './maze.ts'

type XY = [number,number]
type XYZ = [number,number,number]

// Warp and weft are drawn once, then each patch is draped between its own
// anchors in the world. The fly lines around a torn edge catch the most light.
export function spiderSilk() {
  const n = 768, rng = random(1478)
  const cloth = document.createElement('canvas')
  cloth.width = cloth.height = n
  const c = cloth.getContext('2d')!
  c.strokeStyle = c.fillStyle = '#fff'
  const core: XY = [.167,.182]
  const edge = (u:number): XY => [(1-u)**2+.31*u*(1-u), u*u+.43*u*(1-u)]
  function tie(a: XY,b: XY,w:number,bow:number,alpha:number) {
    c.globalAlpha = alpha
    c.lineWidth = w
    c.beginPath()
    c.moveTo(a[0]*n,a[1]*n)
    const x = (a[0]+b[0])*.5+bow*(rng()-.62), y = (a[1]+b[1])*.5+bow
    c.quadraticCurveTo(x*n,y*n,b[0]*n,b[1]*n)
    c.stroke()
    for(let i=0;i<2;i++) {
      const t = rng(), t1 = 1-t
      c.fillRect((a[0]*t1*t1+2*t1*t*x+b[0]*t*t)*n,(a[1]*t1*t1+2*t1*t*y+b[1]*t*t)*n,1+rng()*2,1+rng()*2)
    }
  }
  for(let j=0;j<5;j++) {
    let last = edge(0)
    for(let i=1;i<=13;i++) {
      const p = edge(i/13)
      p[0] += rng()*.036
      p[1] += rng()*.024
      tie(last,p,1.13+rng()*1.38,.035*rng(),.68)
      last = p
    }
  }
  const points: XY[] = []
  for(let i=0;i<10;i++) points.push([i*.087+rng()*.063,0])
  for(let i=0;i<17;i++) points.push(edge((i+rng()*.53)/17))
  for(let i=0;i<9;i++) points.push([0,.96-i*.105-rng()*.057])
  for(const b of points) {
    tie(core,b,1.9,.014,.97)
    tie([core[0]+.058*rng(),core[1]+.042*rng()],b,.96,.049*rng(),.73)
  }
  for(let d=1;d<=15;d++) {
    let last: XY | undefined
    for(let j=0;j<=points.length;j++) {
      const b=points[j%points.length], t=(d+rng()*.91)/16
      const a: XY = [core[0]*(1-t)+b[0]*t,core[1]*(1-t)+b[1]*t]
      if(last && rng()>.17) tie(last,a,.81+rng()*1.24,.024*rng(),.69+rng()*.3)
      last=a
    }
  }
  for(let i=0;i<540;i++) {
    const a = edge(rng()), b = edge(rng())
    const t = rng(), u = rng()*.83
    tie([a[0]*t,a[1]*t],[b[0]*u,b[1]*u],.55+rng()*.95,.102*rng(),.124+rng()*.34)
  }
  for(let i=0;i<18;i++) {
    const a = edge(rng())
    const b: XY = [a[0]*(.83+rng()*.21),a[1]+.15+rng()*.28]
    tie(a,b,1+rng()*1.21,.065*rng(),.61)
    if(i%3===1) tie(b,edge(rng()),.93,.036,.72)
  }
  return new CanvasTexture(cloth)
}

export function cobwebs(scene: Scene, plan: Plan, silk: Texture) {
  const pos: number[]=[], uv: number[]=[], tint: number[]=[], indices: number[]=[]
  const patches:{box:Box3;start:number;visible:boolean}[]=[]
  const rng = random(plan.seed ^ 0xb8cfa)
  function patch(a: XYZ, cross: XYZ, down: XYZ, color:XYZ, w: number) {
    const start = pos.length/3, n = 6, first=indices.length
    for(let j=0;j<=n;++j) for(let i=0;i<=n;++i) {
      const u=i/n, v=j/n
      const bow = Math.sin(Math.PI*u)*Math.sin(Math.PI*v)
      for(let k=0;k<3;k++) {
        pos.push(a[k] + cross[k]*u + down[k]*v - bow*(k===1?.155:k===2?.103:.036))
      }
      uv.push(u,1-v)
      tint.push(...color,w*(.85+rng()*.23))
      if(i>0 && j>0) {
        const q = start+(n+1)*j+i
        indices.push(q-n-2,q-n-1,q,q,q-1,q-n-2)
      }
    }
    patches.push({start:first,box:new Box3().setFromArray(pos.slice(start*3)),visible:true})
  }
  const warm:XYZ=[.81,.594,.38], cool:XYZ=[.4,.803,.798], grey:XYZ=[.373,.474,.522]
  patch([-1.79,3.91,.573],[1.22,-.51,.009],[-.173,-1.944,.182],warm,.87)
  patch([-2.74,3.923,.63],[1.016,-.17,.128],[.091,-1.35,.252],warm,.52)
  patch([1.387,3.37,.411],[-1.26,-.044,.056],[.04,-1.73,.134],cool,.77)
  patch([2.784,1.187,2.312],[-.043,.085,-1.585],[-.487,-1.183,.19],cool,.58)
  patch([-2.77,1.4,2.736],[.294,-.13,.683],[.238,-1.03,.032],warm,.64)
  for(const p of plan.pieces) {
    if (p.room===plan.entry) continue
    const s = rng()<.5?1:-1, d = p.dir
    const arm = (side:number,y:number,front:number):XYZ =>
      [-DZ[d]*side+DX[d]*front,y,DX[d]*side+DZ[d]*front]
    if (p.kind==='wall' && rng()<.44) {
      const a = offset(p,d,-.109,s*(CLEAR-.047))
      patch([a.x,3.641,a.z],arm(-s*(.68+1.56*rng()),-.011,-.16),arm(-s*.08,-.81-rng()*1.43,-.34),grey,.55+rng()*.31)
    }
    if (p.kind==='arch' && rng()<.72) {
      const a = offset(p,d,-.243,s*1.411)
      patch([a.x,3.414,a.z],arm(-s*(.81+.79*rng()),-.024,-.19),arm(-s*.064,-1.43-rng()*.48,-.22),grey,.55+rng()*.34)
    }
    if(p.kind==='urn' && rng()<.61) {
      const a = offset(p,d,.475,-.27)
      patch([a.x,1.36,a.z],arm(.383,-.184,-.42),arm(-.38,-1.371,-.126),grey,.78)
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position',new Float32BufferAttribute(pos,3))
  geometry.setAttribute('uv',new Float32BufferAttribute(uv,2))
  geometry.setAttribute('tint',new Float32BufferAttribute(tint,4))
  geometry.setIndex(indices)
  const material = new ShaderMaterial({
    side:DoubleSide,transparent:true,depthWrite:false,
    uniforms:{silk:{value:silk}},
    vertexShader:`
      attribute vec4 tint;
      varying vec4 color;
      varying vec2 st;
      void main(){
        st=uv;
        color=tint;
        color.a *= 1.-smoothstep(5.,14.,distance(cameraPosition,position));
        gl_Position = projectionMatrix*viewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader:`
      varying vec4 color;
      varying vec2 st;
      uniform sampler2D silk;
      void main(){
        float f = texture2D(silk,st).a;
        gl_FragColor = vec4(color.rgb,.87*color.a*f);
      }`,
  })
  material.forceSinglePass = true
  const web=new Mesh(geometry,material)
  web.frustumCulled=false
  scene.add(web)
  // Only the visible triangle ranges change. Keep the original drape,
  // random tints and the order of overlapping translucent strands.
  const index=geometry.index!.setUsage(DynamicDrawUsage)
  const all=index.array.slice()
  return (eye:Vector3,view:Frustum)=>{
    let dirty=false
    for(const p of patches) {
      const show=view.intersectsBox(p.box) && p.box.distanceToPoint(eye)<14
      dirty ||= p.visible!==show
      p.visible=show
    }
    if(!dirty) return
    let count=0
    for(let i=0;i<patches.length;i++) {
      const p=patches[i]
      if(!p.visible) continue
      const end=patches[i+1]?.start??all.length
      index.array.set(all.subarray(p.start,end),count)
      count+=end-p.start
    }
    web.visible=count>0
    if(!count) return
    geometry.setDrawRange(0,count)
    index.clearUpdateRanges()
    index.addUpdateRange(0,count)
    index.needsUpdate=true
  }
}
