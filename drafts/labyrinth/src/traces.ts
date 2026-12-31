// SPDX-License-Identifier: GPL-3.0-only
import {
  BufferAttribute, BufferGeometry, DoubleSide, Euler, DynamicDrawUsage, IcosahedronGeometry, InstancedBufferAttribute,
  InstancedMesh, Matrix4, Mesh, PlaneGeometry, Scene, ShaderMaterial, CanvasTexture,
  type Texture, type Vector2, Vector3,
} from 'three'
import { DecalGeometry } from 'three/addons/geometries/DecalGeometry.js'
import { stoneMesh } from './stonefaces.ts'
import { DX, DZ, ascent, elevation, threadHeight, random, type Point, type Pose } from './maze.ts'
import { type Game, type Mark, type Drop } from './game.ts'
import { visibleCrumbs } from './visibility.ts'
import type { Maps } from './maps'
import { TAU } from './mason'
import { crumbsFor, type Crumb } from './crumbs.ts'

function bread() {
  // One chipped flake, instanced with individual size, colour and flight.
  const geometry=new IcosahedronGeometry(1,0)
  const p=geometry.attributes.position
  for(let j=0;j<p.count;j++) {
    const x=p.getX(j), y=p.getY(j), z=p.getZ(j)
    const k=1+.17*Math.sin(x*11.7+y*8.1+z*4.6)
    p.setXYZ(j,x*k+.15*y,Math.max(0,y*k+.7),z*k-.18*x)
  }
  geometry.computeVertexNormals()
  const material=new ShaderMaterial({
    uniforms:{clock:{value:0}},
    vertexShader:/* glsl */`
      attribute vec4 flight;
      uniform float clock;
      varying vec3 tint, local;
      varying float veil;
      void main() {
        vec3 center=instanceMatrix[3].xyz;
        float seed=fract(dot(instanceMatrix[0].xz,vec2(634.3,924.7)));
        float roll=fract(seed*37.93);
        float duration=sqrt(.204*max(.944,1.216+flight.w))+.067;
        float age=max(0.,clock-flight.z);
        float landing=duration+(roll-.5)*.104;
        float t=min(age/landing,1.);
        float settle=clamp((age-landing)/(.094+.13*seed),0.,1.);
        float bounce=4.*settle*(1.-settle)*(.012+.045*roll);
        float slide=(1.-pow(1.-t,1.22))*(.972+.028*settle);
        float spin=(1.-t)*(.5+roll)*7.+(1.-settle)*1.3;
        vec3 flake=position;
        flake.xy=mat2(cos(spin),sin(spin),-sin(spin),cos(spin))*flake.xy;
        vec3 world=center+mat3(instanceMatrix)*flake;
        world.xz+=flight.xy*(1.-slide);
        world.y+=(1.-t)*(1.216+flight.w+4.905*landing*landing*t)+bounce;
        vec3 n=normalize(mat3(instanceMatrix)*normal);
        float crumb=smoothstep(.07,.73,seed+.24*n.y);
        vec3 bread=mix(vec3(.53,.19,.038),vec3(1.,.756,.41),crumb);
        float ao=mix(.38,1.,smoothstep(.0,.95,position.y+bounce*38.));
        tint=bread*(.60+.33*max(.0,dot(n,vec3(.36,.86,.45)))+.07*roll)*ao;
        veil=smoothstep(4.,18.,distance(cameraPosition,world));
        local=position*5.+seed*45.;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader:/* glsl */`
      varying vec3 tint,local;
      varying float veil;
      void main(){
        float grain=fract(52.982*fract(dot(floor(local),vec3(.06711,.005837,.067481))));
        vec3 bread=tint*(.73+.19*smoothstep(.06,.22,grain)+.14*grain);
        gl_FragColor=vec4(mix(bread,vec3(.03,.045,.059),veil),1.);
      }`,
  })
  return {geometry,material}
}

// Separate pigment channels let a mark appear in the same order as a hand
// laying down its strokes. Each row is a different freehand rendition.
const styles=6, tile=256
type Trace=(t:number)=>[number,number]
export function chalkPatterns() {
  const rng = random(518)
  const canvas = document.createElement('canvas')
  canvas.width=tile*4; canvas.height=tile*styles
  const c=canvas.getContext('2d',{willReadFrequently:true})!
  c.fillStyle='#000'
  c.fillRect(0,0,canvas.width,canvas.height)
  c.globalCompositeOperation='lighter'
  c.lineCap=c.lineJoin='round'
  const roll=(a:number,b:number)=>a+(b-a)*rng()
  function stroke(channel:number, line:Trace, radius:number) {
    const phi=rng()*TAU
    c.fillStyle=c.strokeStyle=['#f00','#0f0','#00f'][channel]
    // A flat piece of chalk catches the surface grain unevenly. Dragging
    // back along one edge leaves a second, fainter, slightly offset stroke.
    const at=(t:number,offset:number,along=0):[number,number]=>{
      const [x,y]=line(t), [xx,yy]=line(t+.001)
      const angle=Math.atan2(yy-y,xx-x)
      const pressure=.79+.185*Math.cos(6*t+phi)+.113*Math.sin(19*t-phi)
      const wobble=1.31*Math.sin(t*11+phi)+.46*Math.cos(26*t+.73)
      const side=pressure*offset+wobble
      return [x+along*Math.cos(angle)-side*Math.sin(angle),y+along*Math.sin(angle)+side*Math.cos(angle)]
    }
    for(let pass=0;pass<54;pass++) {
      const back=pass>=47
      const offset=back ? roll(.75,1.58)*radius:roll(-1,1)*radius
      const start=roll(-.012,.033), end=roll(.94,1.02)
      c.lineWidth=roll(.64,2.64)
      c.globalAlpha=back?roll(.041,.144):roll(.11,.35)
      c.beginPath()
      for(let j=0;j<=32;j++) {
        const t=start+(end-start)*j/32
        const [x,y]=at(t,offset+roll(-1,1),roll(-1.7,1.7))
        if(rng()<.048) c.moveTo(x,y)
        else c.lineTo(x,y)
      }
      c.stroke()
    }
    for(let i=0;i<1340;i++) {
      const [x,y]=at(rng(),roll(-1,1)*radius*(1+2.1*rng()**3),roll(-6,6))
      c.globalAlpha=roll(.065,.75)
      c.fillRect(x,y,roll(.65,2.5),roll(.6,2.5))
    }
  }
  for(let variant=0;variant<styles;variant++) {
    c.setTransform(1,0,0,1,0,variant*tile)
    const a=roll(39,58),b=roll(195,217)
    stroke(0,t=>[a+153*t+3.1*Math.sin(5*t),41+174*t],9)
    stroke(1,t=>[b-164*t,56+152*t-9*Math.sin(4.7*t)],8)
    for(const dir of [1,-1]) {
      const x=dir===1?1:2
      c.setTransform(dir,0,0,1,(dir===1?x:x+1)*tile,variant*tile)
      const tx=roll(210,220), ty=roll(107,137)
      const y0=ty+roll(-17,23), arch=(variant%2?-1:1)*roll(6,14)
      const upper=roll(47,85), lower=upper+(variant%2?-1:1)*roll(12,28)
      const top=roll(40,65), bottom=roll(188,216)
      const end=roll(-8,4), gap=roll(-5,6)
      stroke(0,t=>[33+(tx-33+end)*t,y0+(ty-y0)*t+arch*Math.sin(Math.PI*t)+2.8*Math.sin(6*t)],roll(6.9,9.2))
      stroke(1,t=>[tx-upper*(1-t)+4*Math.sin(3.2*t),top+(ty-top+gap)*t+6.8*Math.sin(Math.PI*t)],roll(6.3,9.7))
      stroke(2,t=>[tx+gap-lower*t+6.2*Math.sin(t*3.4),ty+(bottom-ty)*t-5.7*Math.sin(3.6*t)],roll(6.4,9.4))
    }
    c.setTransform(1,0,0,1,3*tile,variant*tile)
    const tilt=roll(-.21,.24)
    stroke(0,t=>[127+91*Math.sin(tilt+t*6.47)+4*Math.sin(t*18),129-85*Math.cos(tilt+t*6.47)+2*Math.sin(t*13)],9.5)
  }
  const image=c.getImageData(0,0,canvas.width,canvas.height)
  for(let i=0;i<image.data.length;i+=4) {
    if(!image.data[i]&&!image.data[i+1]&&!image.data[i+2]) continue
    const grain=rng()<.085 ? rng()*.42 : roll(.67,1.12)
    for(let k=0;k<3;k++) image.data[i+k]*=grain
  }
  c.putImageData(image,0,0)
  return new CanvasTexture(canvas)
}

function chalk(wall: Texture,stamp:Texture,cracks:Texture,noise:Texture) {
  const geometry = new PlaneGeometry(.614,.614)
  const material = new ShaderMaterial({
    uniforms:{clock:{value:0},stamp:{value:stamp},wall:{value:wall},cracks:{value:cracks},noise:{value:noise}},
    transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-3,
    vertexShader:/* glsl */`
      attribute vec4 mark;
      varying vec2 vUv,stone,pen,wallXY;
      varying float age,glyph,rub;
      uniform float clock;
      void main() {
        rub=mark.x<0.?1.:0.;
        float id=rub>0.?-mark.x-1.:mark.x;
        glyph=mod(id,4.);
        float row=floor(id*.25);
        vUv=vec2((uv.x+glyph)*.25,1.-(1.-uv.y+row)/${styles}.);
        pen=vec2(uv.x,1.-uv.y);
        stone=mark.zw+(uv-.5)*(.614/3.72);
        age=clamp((clock-mark.y)*2.94,0.,1.);
        vec4 p=instanceMatrix*vec4(position,1.);
        wallXY=vec2(p.x+.713*p.z,p.y-.692*p.z+.31*p.x);
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader:/* glsl */`
      varying vec2 vUv,stone,pen,wallXY;
      varying float age,glyph,rub;
      uniform sampler2D stamp,wall,cracks,noise;
      void main(){
        vec3 pigment=texture2D(stamp,vUv).rgb;
        vec3 rock=texture2D(wall,stone).rgb;
        vec2 q=texture2D(noise,wallXY*.278).gb;
        float cut=texture2D(cracks,wallXY*.219+.016*(q-.5)).r;
        vec3 lay;
        if(glyph<.5) lay=vec3(pen.y*.44,.46+pen.y*.44,0.);
        else if(glyph<2.5){
          float x=glyph<1.5 ? pen.x:1.-pen.x;
          lay=vec3(x*.49,.454+pen.y*.39,.466+pen.y*.51);
        }else lay=vec3(.455+.1448*atan(pen.x-.5,.5-pen.y));
        vec3 stroke=pigment*(1.-smoothstep(vec3(age-.052),vec3(age),lay));
        float trace=max(max(stroke.r,stroke.g),stroke.b);
        float pressure=smoothstep(.26,.605,rock.b)*rock.r;
        float chalk=(.44+.56*pressure)*(.92+.14*q.x)*(1.-.86*cut);
        if(rub>.5) {
          // A palm drags the original strokes sideways, leaving streaks of
          // powder and a little more pigment in the rough parts of the stone.
          float line=pen.y+.095*pen.x+.031*sin(5.*pen.x)+.027*(q.x-.5);
          float ridges=texture2D(noise,vec2(pen.x*.085,line*1.53)).b;
          float drag=.79+.32*sin(34.*line)+.22*ridges;
          vec2 sweep=vec2(.039,.0038)*drag;
          float dust=0.;
          for(int j=-3;j<=7;j++){
            float i=float(j);
            vec2 d=sweep*i;
            d.y+=.017*sin(3.1*d.x+line*4.)*abs(i)*.16;
            vec2 local=clamp(pen-d,.012,.988);
            vec3 grain=texture2D(stamp,vUv+(local-pen)*vec2(.25,-1./${styles}.)).rgb;
            dust+=max(grain.r,max(grain.g,grain.b))*(1.-abs(i)*.095);
          }
          float raw=max(max(pigment.r,pigment.g),pigment.b);
          float edge=smoothstep(.0,.105,min(min(pen.x,1.-pen.x),min(pen.y,1.-pen.y)));
          float residue=raw*(.046+.104*(1.-pressure))+.054*dust*edge;
          float wipe=smoothstep(-.19,.13,age*1.45-.22-pen.x+.095*sin(line*9.)+.082*ridges);
          trace=mix(raw,residue*clamp(.13+1.38*ridges+.28*sin(line*81.),.1,1.4),wipe);
        }
        gl_FragColor=vec4(vec3(.815,.875,.87)*chalk,trace*(.68+.32*pressure));
      }`,
  })
  return {geometry,material}
}

// A cut leaves two independent loose ends. The last few centimetres can
// settle as new samples arrive. Older strands stay in the same vertex buffer.
function yarn(scene:Scene, gate:Pose, viewport:{value:Vector2}) {
  let capacity=0, count=0, strand=0, origin=0, sampled=-1, standing=false
  const offsets: number[]=[]
  const width=7
  const material=new ShaderMaterial({
    side:DoubleSide,transparent:true,depthWrite:false,
    uniforms:{viewport},
    vertexShader:`
      varying vec2 fiber;
      varying float dist;
      uniform vec2 viewport;
      attribute vec2 tangentXZ;
      void main(){
        fiber=uv;
        dist=distance(cameraPosition,position);
        vec4 v=viewMatrix*vec4(position,1.);
        vec4 clip=projectionMatrix*v;
        // The real strand is 9 mm across. Only at subpixel sizes, keep a
        // single screen pixel along the projected tangent to avoid sparkle.
        vec3 dv=mat3(viewMatrix)*vec3(tangentXZ.x,0.,tangentXZ.y);
        vec2 dir=dv.xy*clip.w+v.xy*dv.z;
        vec2 perp=vec2(dir.y,-dir.x)/max(.0001,length(dir));
        vec3 edge=mat3(viewMatrix)*vec3(-tangentXZ.y,0.,tangentXZ.x);
        vec2 projected=edge.xy+v.xy*edge.z/max(.1,clip.w);
        float halfPx=.00455*projectionMatrix[1][1]*viewport.y*.5*abs(dot(projected,perp))/max(.1,clip.w);
        clip.xy+=perp*(uv.y*max(0.,.76-halfPx)*2.*clip.w)/viewport;
        gl_Position=clip;
      }`,
    fragmentShader:`
      varying vec2 fiber;
      varying float dist;
      void main(){
        float edge=abs(fiber.y);
        float face=max(0.,1.-edge*edge);
        float pitch=fiber.x*359.+fiber.y*4.57;
        float thread=.54+.46*cos(pitch);
        float grain=fract(sin(dot(fiber,vec2(54.11,2.17)))*67133.734);
        float detail=1.-smoothstep(1.,6.,dist);
        float band=mix(.57,thread,detail);
        float sheen=pow(max(0.,1.-abs(fiber.y-.28)),4.);
        float twist=(.17+.69*face)*(.654+.46*band)+grain*.061*detail;
        vec3 core=vec3(.989,.033,.016)*twist;
        core+=vec3(.34,.102,.044)*sheen*(.27+band);
        float blur=clamp(.47*fwidth(fiber.y),.1,.79);
        float opacity=1.-smoothstep(1.-blur,1.+blur,edge);
        vec3 color=mix(vec3(.004,.001,.0),core,opacity);
        float alpha=mix(.42*(1.-smoothstep(.9,1.73,edge)),1.,opacity);
        gl_FragColor=vec4(mix(color,vec3(.058,.042,.043),smoothstep(6.,19.,dist)),alpha);
      }`,
  })
  material.forceSinglePass=true
  const line=new Mesh(new BufferGeometry(),material)
  line.layers.set(1)
  line.frustumCulled=false
  line.visible=false
  scene.add(line)
  function reserve(total:number) {
    if(total<=capacity) return
    capacity=Math.max(512,capacity*2,total)
    const geometry=new BufferGeometry()
    for(const [key,components] of [['position',3],['uv',2],['tangentXZ',2]] as const) {
      const data=new Float32Array(width*components*capacity)
      if(line.geometry.hasAttribute(key)) data.set(line.geometry.attributes[key].array)
      geometry.setAttribute(key,new BufferAttribute(data,components).setUsage(DynamicDrawUsage))
    }
    const index=new Uint32Array((capacity-1)*(width-1)*6)
    let k=0
    for(let i=0;i<capacity-1;i++) for(let j=0;j<width-1;j++) {
      const v=i*width+j
      index[k++]=v;index[k++]=v+width;index[k++]=v+1
      index[k++]=v+1;index[k++]=v+width;index[k++]=v+width+1
    }
    geometry.setIndex(new BufferAttribute(index,1))
    line.geometry.dispose()
    line.geometry=geometry
  }
  // A low-pass filter approximates the radius around a bend. A little
  // untensioned fibre spills left and right of the footsteps.
  function sample(path:Point[], i:number):Point {
    const n=path.length-1
    const p=(k:number)=>path[Math.max(0,Math.min(n,k))]
    if(i<=0||i>=n) return p(i)
    if(!Number.isInteger(i)) {
      const a=sample(path,Math.floor(i)),b=sample(path,Math.ceil(i)),t=i-Math.floor(i)
      return {x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t}
    }
    const a=p(i-2),b=p(i-1),c=p(i),d=p(i+1),e=p(i+2)
    return {x:(a.x+4*b.x+6*c.x+4*d.x+e.x)/16,z:(a.z+4*b.z+6*c.z+4*d.z+e.z)/16}
  }
  function stitch(path:Point[],i:number,pinched:boolean) {
    reserve(count+1)
    const a=sample(path,i-1),p=sample(path,i),b=sample(path,i+1)
    let dx=b.x-a.x, dz=b.z-a.z
    const l=Math.hypot(dx,dz)||1
    dx/=l;dz/=l
    const {position,uv,tangentXZ}=line.geometry.attributes
    const t=i+strand*2.17
    const slack=.057*Math.sin(t*.48)+.024*Math.sin(t*.83)+.018*Math.sin(t*.21+2.1)
    const y=.0021+.00072*Math.sin(.92*t)
    const radius=.00455+.00039*Math.sin(t*1.942)
    for(let j=0;j<width;j++) {
      const off=count*width+j
      const q=[-1.73,-1,-.62,0,.62,1,1.73][j]
      const u=slack+(pinched?0:q*radius)
      const h=pinched?0:radius*Math.sqrt(Math.max(0,1-q*q))*.78
      const x=p.x-dz*u,z=p.z+dx*u
      const floor=threadHeight(gate,{x,z})
      position.setXYZ(off,x,y+h+floor,z)
      uv.setXY(off,t*.153,q)
      tangentXZ.setXY(off,pinched?0:dx,pinched?0:dz)
    }
    count++
  }
  let wound=0
  return (g:Game)=>{
    if(wound!==g.wound) {
      wound=g.wound
      strand=count=origin=0
      standing=line.visible=false
      sampled=-1
    }
    if(strand>=g.trails.length) return
    if(g.threading && g.trails.length===strand+1 && sampled===g.trails[strand].length && standing) return
    const first=sampled>5 ? offsets[sampled-5] : origin
    for(;strand<g.trails.length;strand++) {
      const path=g.trails[strand]
      standing=g.threading && strand===g.trails.length-1
      if(path.length>=2) {
        const from=Math.max(0,sampled-5)
        count=from?offsets[from]:origin
        reserve(origin+path.length+2)
        if(!from) stitch(path,0,true)
        for(let i=from;i<path.length;i++) {
          offsets[i]=count
          // Only stair segments need extra vertices. Keep the old path in
          // the same buffer while the last few samples settle into place.
          if(i && (ascent(gate,path[i])>0 || ascent(gate,path[i-1])>0))
            for(let j=1;j<8;j++) stitch(path,i-1+j/8,false)
          stitch(path,i,false)
        }
        stitch(path,path.length-1,true)
      }
      if(standing) {sampled=path.length;break}
      origin=count
      sampled=-1
    }
    line.visible=count>2
    if(!line.visible) return
    line.geometry.setDrawRange(0,(count-1)*(width-1)*6)
    for(const attr of Object.values(line.geometry.attributes)) {
      if(attr instanceof BufferAttribute) attr.addUpdateRange(first*width*attr.itemSize,(count-first)*width*attr.itemSize)
      attr.needsUpdate=true
    }
  }
}

export function traces(scene: Scene, game: Game,maps:Maps,viewport:{value:Vector2},markedStone:Set<string>) {
  const crumbs = bread(), ink = chalk(maps.wall.properties,maps.stamp,maps.cracks,maps.noise), thread = yarn(scene, game.plan.gate,viewport)
  function pool(buffers: {geometry:BufferGeometry;material:ShaderMaterial}, key: string, width: number) {
    let mesh: InstancedMesh
    function allocate(n:number) {
      if(mesh && n<=mesh.instanceMatrix.count) return mesh
      if(mesh) {
        scene.remove(mesh)
        mesh.dispose()
        mesh.geometry.dispose()
      }
      const cap = Math.max(32,n*2)
      const {geometry,material} = buffers
      geometry.setAttribute(key,new InstancedBufferAttribute(new Float32Array(cap*width),width))
      mesh = new InstancedMesh(geometry,material,cap)
      mesh.count = 0
      mesh.visible = false
      mesh.frustumCulled = false
      scene.add(mesh)
      return mesh
    }
    allocate(0)
    return (n:number)=>{
      const object = allocate(n)
      object.count = n
      object.visible = n>0
      object.instanceMatrix.needsUpdate = true
      const attribute = object.geometry.attributes[key]
      attribute.needsUpdate = true
      return {object,attribute}
    }
  }
  const flakes = pool(crumbs,'flight',4)
  const layouts=new WeakMap<Drop,Crumb[]>()
  const scale=new Vector3()
  const marks = pool(ink,'mark',4)
  const temp = new Matrix4()
  function anchor(m:Mark) {
    const w = game.plan.pieces.find(p=>p.kind==='wall' && p.dir===m.dir &&
      Math.abs((p.x-m.x)*DX[m.dir]+(p.z-m.z)*DZ[m.dir])<.04 &&
      Math.abs((m.z-p.z)*DX[m.dir]-(m.x-p.x)*DZ[m.dir])<p.span/2)
    if(!w) return [0,0]
    return [((m.z-w.z)*DX[m.dir]-(m.x-w.x)*DZ[m.dir]+w.span/2)/3.72+w.variant*.243,(m.y+.009)/3.72]
  }
  let lastPile:Drop|undefined, placed:Drop[]=[]
  let bx=Infinity,bz=Infinity
  function scatter() {
    const newest=game.drops.at(-1)
    const many=game.drops.length>8
    if(newest===lastPile && (!many || (game.x-bx)**2+(game.z-bz)**2<.04)) return
    lastPile=newest
    bx=game.x;bz=game.z
    const nearby=many ? visibleCrumbs(game.plan,game,game.drops) : game.drops.slice()
    if(nearby.length===placed.length && nearby.every((p,i)=>p===placed[i])) return
    placed=nearby
    const groups=placed.map(drop=>{
      let pieces=layouts.get(drop)
      if(!pieces) {
        pieces=crumbsFor(game.plan,drop)
        layouts.set(drop,pieces)
      }
      return pieces
    })
    const a=flakes(groups.reduce((sum,parts)=>sum+parts.length,0))
    let index=0
    placed.forEach((p,i)=>{
      const y=elevation(game.plan.gate,p,false)
      const dy=elevation(game.plan.gate,p.from)-y
      for(const part of groups[i]) {
        temp.makeRotationY(part.angle).scale(scale.set(part.width,part.height,part.depth))
        a.object.setMatrixAt(index,temp.setPosition(part.x,y+.001,part.z))
        a.attribute.setXYZW(index,p.from.x-part.x,p.from.z-part.z,p.time,dy)
        index++
      }
    })
  }
  // Flat walls share a single batch. On a pillar, clip to the actual
  // weathered triangles so the chalk follows the grooves and stone joints.
  const decals=new Map<number,InstancedMesh>()
  function pillarInk(m:Mark,id:number) {
    let mesh=decals.get(m.hand)
    if(!mesh) {
      const pillar=m.pillar!
      markedStone.add(pillar.kind)
      const width=pillar.kind==='post' ? .51 : pillar.kind==='column' ? .444 : .365
      const geo=new DecalGeometry(stoneMesh(pillar),new Vector3(m.x,m.y,m.z),
        new Euler(0,-m.angle!,0),new Vector3(width,width,.31))
      geo.setAttribute('mark',new InstancedBufferAttribute(new Float32Array(4),4))
      mesh=new InstancedMesh(geo,ink.material,1)
      decals.set(m.hand,mesh)
      scene.add(mesh)
    }
    const data=mesh.geometry.attributes.mark
    data.setXYZW(0,id,m.time,(m.x+m.z)/3.72,m.y/3.72)
    data.needsUpdate=true
  }
  let revision=-1, count=-1
  function update() {
    thread(game)
    scatter()
    crumbs.material.uniforms.clock.value = ink.material.uniforms.clock.value = game.time
    if(revision===game.inscriptions && count===game.marks.length) return
    revision=game.inscriptions
    count=game.marks.length
    const all=[...game.marks,...game.smudges]
    const retained=new Set(all.filter(m=>m.pillar).map(m=>m.hand))
    for(const [hand,mesh] of decals) if(!retained.has(hand)) {
      scene.remove(mesh)
      mesh.geometry.dispose()
      mesh.dispose()
      decals.delete(hand)
    }
    const b=marks(all.length-retained.size)
    let i=0
    all.forEach((m,k)=>{
      const index=m.glyph+4*(m.hand%styles)
      const id=k<game.marks.length?index:-1-index
      if(m.pillar) return pillarInk(m,id)
      b.object.setMatrixAt(i,temp.makeRotationY(-m.dir*Math.PI/2).setPosition(
        m.x-.007*DX[m.dir],m.y,m.z-.007*DZ[m.dir]))
      const [u,v] = anchor(m)
      b.attribute.setXYZW(i++,id,m.time,u,v)
    })
  }
  return { update }
}
