// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three'
import { canvasMap, dice, geometryOf } from './detail.ts'
import { tau } from './swell.ts'

export type SkinMaps = {map:T.Texture, normalMap:T.Texture}

export function raceKit(skin:SkinMaps, number=7) {
  const mark = canvasMap(384, 420, ctx => {
    ctx.fillStyle = 'white'
    ctx.translate(192, 210)
    ctx.transform(1,0,-.14,1,0,0)
    ctx.textAlign = 'center'
    ctx.font = '1000 286px Helvetica Neue, Arial Black, sans-serif'
    ctx.fillText(String(number).padStart(2,'0'), 0, 92, 319)
    ctx.font = '900 42px Helvetica Neue, sans-serif'
    ctx.fillText('R E E F', 0, -130)
    ctx.fillRect(-58,126,116,7)
  })
  const brow = canvasMap(384,128,ctx=>{
    const random=dice(number)
    ctx.strokeStyle='rgba(26,13,7,.66)'
    ctx.lineCap='round'
    for(let i=0;i<620;i++){
      const t=random(), x=24+307*t
      const y=90-27*Math.sin(t*2.85)+19*t**5+(random()-.5)*(49-35*t)
      ctx.lineWidth=.75+random()*2.35
      ctx.beginPath()
      ctx.moveTo(x,y)
      ctx.quadraticCurveTo(x+9,y-10,x+14+random()*28,y+44*t-30)
      ctx.stroke()
    }
  })
  const mat = new T.MeshStandardMaterial({...skin,normalScale:new T.Vector2(.6,.6),roughness:.47})
  mat.onBeforeCompile = shader => {
    shader.uniforms.brow={value:brow}
    shader.uniforms.tan={value:number===7?new T.Color(1.15,.98,.87):number===21?new T.Color(.67,.54,.48):new T.Color(1.38,1.29,1.18)}
    shader.uniforms.shirt={value:number===7?new T.Color(.846,.042,.009):new T.Color(number===21?0xffde0a:0xd21786)}
    shader.uniforms.trim={value:new T.Color(number===7?0xfb7717:number===21?0x191e35:0x48ffe1)}
    shader.uniforms.bib = { value: mark }
    shader.vertexShader = 'varying vec3 rest;\n' + shader.vertexShader
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nrest = position;')
    shader.fragmentShader = 'uniform sampler2D bib, brow; uniform vec3 shirt, trim, tan; varying vec3 rest;\n' + shader.fragmentShader
      .replace('#include <color_fragment>', `
        float x=abs(rest.x), y=rest.y, z=rest.z;
        float sleeve=x*.78-y*.625+1.06;
        float grain=fract(sin(dot(floor(rest*890.),vec3(12.9,78.2,19.4)))*43758.);
        vec3 cloth=vec3(.009,.019,.029);
        vec3 bone=vec3(.97,.898,.702);
        vec3 fabric=diffuseColor.rgb*tan;
        if(y>1.703&&y<1.725&&z>.12){
          vec2 uv=vec2((x-.007)/.054,(y-1.703)/.022);
          fabric=mix(fabric,vec3(.014,.006,.003),texture2D(brow,uv).a);
        }
        float hem=.637+.083*(x-.12)+.011*sin(z*22.);
        bool pants=y>hem&&y<1.058&&x<.31;
        bool rash=y>=1.055&&y<1.542&&sleeve<.569;
        if(pants){
          fabric=cloth;
          float stripe=y-hem;
          if(stripe<.013 || abs(y-1.04)<.007)fabric*=.29;
          if(rest.x>.0&&stripe<.091){
            if(stripe>.042&&stripe<.063) fabric=bone;
            if(stripe>.073) fabric=trim;
          }
          fabric+=vec3(.009,.016,.019)*smoothstep(.155,.211,x);
          fabric*=.86+.14*sin(114.*y+.8*sin(z*94.)+1.3*cos(x*67.));
        }else if(rash) {
          fabric=shirt;
          float line=sleeve-.431;
          if(x>.203&&line>-.032){
            fabric=trim;
            if(line>.046) fabric=cloth*.9;
            if(abs(line-.078)<.013) fabric=bone;
          }
          if(y>1.516-.19*max(z,.0))fabric=cloth;
          if(x>.127&&x<.219&&y<1.323)fabric*=.65;
          if(y<1.086)fabric*=.55;
          if(y>1.06&&y<1.21)fabric*=.88+.12*sin(y*177.+sin(x*45.)*1.1+6.*z);
          if(z<-.022&&x<.14&&y>1.173&&y<1.484){
            vec2 uv=vec2(.5-rest.x/.273,(y-1.173)/.311);
            fabric=mix(fabric,bone,textureLod(bib,clamp(uv,.003,.997),1.).a);
          }
          if(z>.083&&rest.x>.024&&rest.x<.118&&y>1.316&&y<1.393){
            if(length(vec2(rest.x-.071,y-1.353))<.029)fabric=bone;
          }
        }
        bool wrist=rest.x<-.447&&z>.154&&z<.196;
        if(wrist)fabric=cloth;
        bool covered=pants||rash||wrist;
        diffuseColor.rgb=covered ? fabric*(.96+.08*grain) : fabric;
      `)
      .replace('#include <normal_fragment_maps>', `
        vec3 clothNormal=normal;
        #include <normal_fragment_maps>
        if(covered) normal=clothNormal;
      `)
      .replace('#include <roughnessmap_fragment>', `
        #include <roughnessmap_fragment>
        roughnessFactor = covered ? .53 : .38;
      `)
  }
  return mat
}

// A continuous cap follows the temples, ears and nape. Each lock starts
// under it, lifts away from the head and trails back with a tapered tip.
export function headDetails(locks=392) {
  const head = new T.Group()
  const rng = dice(77)
  const vertices: number[] = [], colors: number[] = [], indices: number[] = []
  const span = 8, radial = 5
  function hairline(a:number){
    return 1.77-.65*Math.cos(a)-.04*Math.cos(3*a)+.019*Math.sin(8*a)+.012*Math.cos(17*a)
  }
  function point(a:number,theta:number){
    return new T.Vector3(Math.sin(a)*Math.sin(theta),Math.cos(theta),Math.cos(a)*Math.sin(theta))
  }
  const radii=new T.Vector3(.083,.115,.117), center=new T.Vector3(0,.055,-.003)
  const cap=new T.SphereGeometry(1,64,18)
  const positions=cap.attributes.position
  for(let i=0;i<positions.count;i++){
    const a=(i%65)*tau/64
    const p=point(a,hairline(a)*Math.floor(i/65)/18).multiply(radii).add(center)
    positions.setXYZ(i,p.x,p.y,p.z)
  }
  cap.computeVertexNormals()
  head.add(new T.Mesh(cap,new T.MeshStandardMaterial({color:0x281810,roughness:.52})))
  for(let lock=0;lock<locks;lock++){
    const a=rng()*tau, start=hairline(a)*(1-rng()**2)
    const root=point(a,start)
    const breadth=.001+.0042*rng(), run=.52+.63*rng(), bend=.19+.33*rng()
    const lift=.004+.009*rng(), random=rng()
    const radiance=new T.Color(random>.91?0x58321e:random>.65?0x412316:0x291910)
    radiance.multiplyScalar(.62+rng()*.63)
    const axis=new T.Vector3(-1,bend,-.33+.2*Math.sin(a*3)).normalize()
    const offset=vertices.length/3
    for(let j=0;j<=span;j++){
      const u=j/span
      const n=root.clone().applyAxisAngle(axis,run*u)
      const p=n.clone().multiply(radii).add(center)
      p.addScaledVector(n,-.004+lift*Math.sin(u*2.65)+.003*u)
      p.y-=.026*u**3
      p.z-=.015*u*u
      const across=new T.Vector3().crossVectors(n,axis).cross(n).normalize()
      const r=breadth*(1.05-u**2)*Math.min(1,.27+2*u)
      for(let k=0;k<radial;k++){
        const v=k/radial*tau
        const q=p.clone().addScaledVector(across,r*Math.cos(v)).addScaledVector(n,r*.55*Math.sin(v))
        vertices.push(q.x,q.y,q.z)
        colors.push(radiance.r,radiance.g,radiance.b)
        if(j===span)continue
        const i=offset+j*radial+k,next=offset+j*radial+(k+1)%radial
        indices.push(i,next,i+radial,next,next+radial,i+radial)
      }
    }
  }
  const material=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.43})
  head.add(new T.Mesh(geometryOf(vertices,indices,colors),material))

  // Keep iris and pupil on the eyeball, behind the lids of the skinned mesh.
  const eyes=new T.MeshStandardMaterial({roughness:.23})
  eyes.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 gaze;\n'+shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ngaze=position;')
    shader.fragmentShader='varying vec3 gaze;\n'+shader.fragmentShader.replace('#include <color_fragment>', `
      vec2 p=(gaze.xy-vec2(0.,.00055))/.00565;
      float d=length(p);
      float rays=sin(49.*atan(p.y,p.x)+sin(d*7.));
      vec3 iris=vec3(.076,.032,.011)*(.94+.17*rays);
      iris*=1.-.83*smoothstep(.72,.98,d);
      iris=mix(vec3(.002),iris,smoothstep(.4,.5,d));
      diffuseColor.rgb=mix(iris,vec3(.48,.41,.35),smoothstep(.94,1.03,d));
      diffuseColor.rgb+=.65*(1.-smoothstep(.044,.15,length(p-vec2(.27,.16))));
    `)
  }
  const globe=new T.SphereGeometry(.0138,32,20)
  for(const side of [-1,1]){
    const eye=new T.Mesh(globe,eyes)
    eye.position.set(.031*side,.0434,.083)
    head.add(eye)
  }
  return head
}
