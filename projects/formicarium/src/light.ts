// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  LinearFilter,
  Mesh,
  NoColorSpace,
  NormalBlending,
  OrthographicCamera,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector4,
  WebGLRenderTarget,
  type WebGLRenderer,
} from 'three'
import type { Library } from './library'
import { BOTTOM, HEIGHT, LEFT, WIDTH } from './world'

// Ground contacts are written into two small atlases in the coordinates
// of the nest. Even the moving penumbrae wrap onto the rough ground.
export class Shadows {
  private scene = new Scene()
  private camera = new OrthographicCamera(-1, 1, 1, -1, 0, 2)
  private geo = new InstancedBufferGeometry()
  private attributes = new InstancedBufferAttribute(new Float32Array(4 * 3200), 4)
  private style = new InstancedBufferAttribute(new Float32Array(3 * 3200), 3)
  readonly viewport = new Vector4(-96, -49, 1 / 192, 1 / 88)
  private material = new ShaderMaterial({
    uniforms: { rect: { value: this.viewport } },
    vertexShader: `
      attribute vec4 blob;
      attribute vec3 style;
      uniform vec4 rect;
      varying float stretch;
      varying vec2 coord;
      varying float opacity;
      void main(){
        float c=cos(style.x),s=sin(style.x);
        coord=position.xy;
        stretch=style.z;
        opacity=style.y;
        vec2 p=blob.xy+mat2(c,s,-s,c)*(coord*blob.zw);
        gl_Position=vec4((p-rect.xy)*rect.zw*2.-1.,0.,1.);
      }`,
    fragmentShader: `
      varying vec2 coord;
      varying float opacity;
      varying float stretch;
      void main(){
        float dx=max(0.,abs(coord.x)-stretch)/(1.-stretch);
        float v=max(0.,1.-dx*dx-coord.y*coord.y);
        gl_FragColor=vec4(0.,0.,0.,opacity*v*v);
      }`,
    depthWrite: false,
    depthTest: false,
    transparent: true,
    blending: NormalBlending,
  })
  private target = new WebGLRenderTarget(1344, 616, { depthBuffer: false, minFilter: LinearFilter })
  private context = document.createElement('canvas').getContext('2d')!
  readonly staticMap: CanvasTexture
  readonly movingMap = this.target.texture
  constructor() {
    const c = this.context
    c.canvas.width = 2304
    c.canvas.height = 1056
    c.fillStyle = 'white'
    c.fillRect(0, 0, c.canvas.width, c.canvas.height)
    c.setTransform(12, 0, 0, 12, -LEFT * 12, -BOTTOM * 12)
    this.staticMap = new CanvasTexture(c.canvas)
    this.staticMap.flipY = false
    this.staticMap.colorSpace = NoColorSpace
    this.geo.setAttribute(
      'position',
      new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3),
    )
    this.geo.setIndex([0, 1, 2, 0, 2, 3])
    this.geo.setAttribute('blob', this.attributes)
    this.geo.setAttribute('style', this.style)
    this.geo.instanceCount = 0
    const mesh = new Mesh(this.geo, this.material)
    mesh.frustumCulled = false
    this.scene.add(mesh)
  }
  mark(x: number, y: number, a: number, b: number, angle: number, opacity: number) {
    const c = this.context
    c.save()
    c.translate(x, y)
    c.rotate(angle)
    c.scale(a, b)
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 1)
    g.addColorStop(0, 'rgba(0,0,0,1)')
    g.addColorStop(0.44, 'rgba(0,0,0,.62)')
    g.addColorStop(1, 'rgba(0,0,0,0)')
    c.globalAlpha = opacity
    c.fillStyle = g
    c.fillRect(-1, -1, 2, 2)
    c.restore()
  }
  drop(x: number, y: number, a: number, b: number, angle: number, strength: number, stretch = 0) {
    const slot = this.geo.instanceCount++
    this.attributes.setXYZW(slot, x, y, a, b)
    this.style.setXYZ(slot, angle, strength, stretch)
  }
  draw(renderer: WebGLRenderer) {
    this.attributes.needsUpdate = this.style.needsUpdate = true
    renderer.setRenderTarget(this.target)
    renderer.setClearColor(0xffffff)
    renderer.render(this.scene, this.camera)
    renderer.setRenderTarget(null)
    this.geo.instanceCount = 0
  }
  dispose() {
    this.geo.dispose()
    this.material.dispose()
    this.target.dispose()
    this.staticMap.dispose()
  }
}

export function lighting(lib: Library, shadows: Shadows) {
  return {
    movingRect: { value: shadows.viewport },
    relief: { value: lib.textures.relief },
    supportMap: { value: lib.textures.support },
    ambientMap: { value: lib.textures.ambient },
    environment: { value: lib.textures.garden },
    trees: { value: lib.textures.forest },
    staticMap: { value: shadows.staticMap },
    movingMap: { value: shadows.movingMap },
    screenSize: { value: new Vector2() },
    clockTime: { value: 0 },
    antEye: { value: 0 },
    humanZoom: { value: 1 },
    brightness: { value: 1 },
    extent: { value: new Vector2(WIDTH, HEIGHT) },
  }
}
export type Light = ReturnType<typeof lighting>
export const common = `
  uniform vec2 screenSize;
  uniform float antEye,clockTime,humanZoom,brightness;
  uniform sampler2D relief,environment,staticMap,movingMap,supportMap;
  uniform vec2 extent;
  uniform vec4 movingRect;
  float movingShade(vec2 point){
    vec2 st=(point-movingRect.xy)*movingRect.zw;
    return any(greaterThan(abs(st-.5),vec2(.499)))?1.:texture2D(movingMap,st).r;
  }
  const vec3 beam=vec3(-.467,.713,.523);
  vec2 fieldUV(vec2 p){return (p+vec2(96.,49.))/extent;}
  vec2 centreUV(vec2 p){return (fieldUV(p)*extent*8.+.5)/(extent*8.+1.);}
  float hash21(vec2 p) {
    vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
    p3+=dot(p3,p3.yzx+33.33);
    return fract((p3.x+p3.y)*p3.z);
  }
  float noise(vec2 p) {
    vec2 a=floor(p),b=fract(p);
    b=b*b*(3.-2.*b);
    return mix(mix(hash21(a),hash21(a+vec2(1,0)),b.x),
               mix(hash21(a+vec2(0,1)),hash21(a+vec2(1)),b.x),b.y);
  }
  float leafShadow(vec2 xy) {
    vec2 p=xy+vec2(1.,-.7)*sin(clockTime*.28+xy.y*.11)*.5;
    float leaf=noise(p*vec2(.052,.097))*.55+noise(p*vec2(.105,.17))*.3+noise(p*.31)*.15;
    return mix(.80,1.06,smoothstep(.28,.69,leaf));
  }
  float lightAt(vec3 p) {
    float h=texture2D(relief,centreUV(p.xy)).b;
    return mix(h,1.,smoothstep(-2.,.6,p.z));
  }
  float fogAmount(vec3 p) {
    float d=length(cameraPosition-p);
    return antEye*(1.-exp(-.00089*d*d));
  }
  vec3 finish(vec3 rgb,vec3 p) {
    vec2 q=gl_FragCoord.xy/screenSize-.5;
    float lens=1.035-.44*dot(q,q)-.115*smoothstep(.74,1.,abs(q.y)*2.);
    vec3 c=mix(rgb,vec3(.168,.089,.042),fogAmount(p));
    return clamp(c*brightness*lens,0.,1.)+(hash21(gl_FragCoord.xy)-.5)*.011;
  }
`

/** Geometry bounds used to align the bottom surface of centred specimens. */
export function dimensions(geo: BufferGeometry) {
  if (!geo.boundingBox) geo.computeBoundingBox()
  const { max, min } = geo.boundingBox!
  return { length: max.x - min.x, width: max.y - min.y, height: max.z - min.z }
}
