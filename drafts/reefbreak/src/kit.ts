// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three'
import { canvasMap, dice, geometryOf } from './detail.ts'
import { tau } from './swell.ts'

export function raceKit() {
  const mark = canvasMap(384, 420, ctx => {
    ctx.fillStyle = 'white'
    ctx.translate(192, 210)
    ctx.transform(1,0,-.14,1,0,0)
    ctx.textAlign = 'center'
    ctx.font = '1000 286px Helvetica Neue, Arial Black, sans-serif'
    ctx.fillText('07', 0, 92, 319)
    ctx.font = '900 42px Helvetica Neue, sans-serif'
    ctx.fillText('R E E F', 0, -130)
    ctx.fillRect(-58,126,116,7)
  })
  const mat = new T.MeshStandardMaterial({roughness: .47})
  mat.onBeforeCompile = shader => {
    shader.uniforms.bib = { value: mark }
    shader.vertexShader = 'varying vec3 rest;\n' + shader.vertexShader
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nrest = position;')
    shader.fragmentShader = 'uniform sampler2D bib; varying vec3 rest;\n' + shader.fragmentShader
      .replace('#include <color_fragment>', `
        float x=abs(rest.x), y=rest.y, z=rest.z;
        float sleeve=x*.78-y*.625+1.06;
        float grain=fract(sin(dot(floor(rest*890.),vec3(12.9,78.2,19.4)))*43758.);
        vec3 cloth=vec3(.009,.019,.029);
        vec3 bone=vec3(.97,.898,.702);
        vec3 skin=vec3(.403,.136,.056);
        vec3 fabric=skin;
        float hem=.637+.083*(x-.12)+.011*sin(z*22.);
        bool pants=y>hem&&y<1.058&&x<.31;
        bool rash=y>=1.055&&y<1.542&&sleeve<.569;
        if(pants){
          fabric=cloth;
          float stripe=y-hem;
          if(stripe<.013 || abs(y-1.04)<.007)fabric*=.29;
          if(rest.x>.0&&stripe<.091){
            if(stripe>.042&&stripe<.063) fabric=bone;
            if(stripe>.073) fabric=vec3(.96,.195,.012);
          }
          fabric+=vec3(.009,.016,.019)*smoothstep(.155,.211,x);
          fabric*=.86+.14*sin(114.*y+.8*sin(z*94.)+1.3*cos(x*67.));
        }else if(rash) {
          fabric=vec3(.846,.042,.009);
          float line=sleeve-.431;
          if(x>.203&&line>-.032){
            fabric=vec3(1.,.226,.014);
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
        }else {
          if(y>1.546){
            if(y<1.636&&z<.142)fabric*=.71;
            if(y>1.69&&y<1.706&&x>.012&&x<.055&&z>.124)fabric*=.34;
            if(y>1.608&&y<1.62&&z>.147)fabric*=vec3(.66,.45,.46);
            if(y>1.675+.62*(z-.045)&&z<.134)fabric=vec3(.018,.0075,.003);
          }
          if(rest.x<-.447&&z>.154&&z<.196) fabric=cloth;
        }
        diffuseColor.rgb=fabric*(.96+.08*grain);
      `)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = (pants||rash) ? .53 : .32;')
  }
  return mat
}

// Wet locks swept back from the hairline. Their taper, hue and length vary.
export function headDetails() {
  const head = new T.Group()
  const rng = dice(77)
  const vertices: number[] = [], colors: number[] = [], indices: number[] = []
  const span = 7, radial = 5
  for (let lock = 0; lock < 392; lock++) {
    const a = rng()*tau, top = rng(), curve = rng()*1.25, fling = rng()*.48
    const maxAngle = 1.71 - .506*Math.cos(a) - .085*Math.cos(2*a)
    const start = top*maxAngle
    const breadth = .003 + .009*rng(), run = .58+.48*rng(), random = rng()
    const radiance = new T.Color(random > .93 ? 0x7b4521 : random>.65 ? 0x412316 : 0x271810)
    radiance.multiplyScalar(.6+rng()*.65)
    const offset = vertices.length/3
    for(let j=0;j<=span;j++){
      const u=j/span, angle = start + u*run*(.4-.7*Math.cos(a))
      const x = Math.sin(a+fling*u)*Math.sin(angle)
      const z = Math.cos(a+fling*u)*Math.sin(angle)
      const lift = .011 + Math.sin(u*3.12)*.018 + .009*Math.cos(a*9+u)
      const cx = x*(.08+lift) + .009*Math.sin(a*7.81+curve*u*4)+u*.004
      const cy = .057+Math.cos(angle)*(.104+lift) - .041*u*u + .013*curve*u
      const cz = -.004+z*(.113+lift) - .061*u
      const r = breadth*(1.09-u**1.8)
      for(let k=0;k<radial;k++){
        const v=k/radial*tau
        vertices.push(cx+r*Math.cos(v),cy+.92*r*Math.sin(v),cz+r*.27*Math.cos(v))
        colors.push(radiance.r,radiance.g,radiance.b)
        if(j===span)continue
        const i=offset+j*radial+k,n=offset+j*radial+(k+1)%radial
        indices.push(i,n,i+radial,n,n+radial,i+radial)
      }
    }
  }
  const material=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.48})
  head.add(new T.Mesh(geometryOf(vertices,indices,colors),material))
  const scalp = new T.Mesh(new T.SphereGeometry(1,24,16),new T.MeshStandardMaterial({color:0x22140c,roughness:.46}))
  scalp.scale.set(.084,.088,.103)
  scalp.rotation.x=.27
  scalp.position.set(0,.082,-.018)
  head.add(scalp)
  for(const side of [-1,1]){
    const eye = new T.Mesh(new T.SphereGeometry(.012,16,10),new T.MeshStandardMaterial({color:0x998572}))
    eye.position.set(.032*side,.031,.088)
    head.add(eye)
    const iris = new T.Mesh(new T.SphereGeometry(.006,12,9),new T.MeshStandardMaterial({color:0x1d1311,roughness:.18}))
    iris.position.copy(eye.position)
    iris.position.z+=.009
    head.add(iris)
  }
  return head
}
