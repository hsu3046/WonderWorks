// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {
  AlwaysDepth,
  DepthTexture,
  Matrix4,
  Mesh,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  Vector2,
  WebGLRenderer,
  WebGLRenderTarget,
  type PerspectiveCamera,
} from 'three'
import { compile, samplesFor, settled } from '../runtime/quality'
import { Lens } from './lens'
import { GalleryCulling } from './culling'
import { Workers } from './workers'
import { Shadows, lighting, common } from './light'
import { landscape } from './land'
import { Contents } from './specimens'
import { habitat } from './habitat'
import { casework } from './acrylic'
import { Feelers } from './feelers'
import type { Observer } from './view'
import type { Terrain } from './world'
import type { Library } from './library'
import type { Colony } from './colony'

/** The relief, mineral inclusions and rigid food only change with the camera.
 * Keep both colour and depth so a walking leg still disappears behind a seed.
 * Contact shadows are applied in world coordinates to the reconstructed floor.
 */
function groundPass(light: ReturnType<typeof lighting>, image: WebGLRenderTarget, inverse: Matrix4) {
  const g = new Mesh(
    new PlaneGeometry(2, 2),
    new ShaderMaterial({
      uniforms: {
        ...light,
        photo: { value: image.texture },
        reliefDepth: { value: image.depthTexture },
        toWorld: { value: inverse },
      },
      vertexShader: `
      varying vec2 coord;
      void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}
    `,
      fragmentShader:
        common +
        `
      varying vec2 coord;
      uniform sampler2D photo, reliefDepth;
      uniform mat4 toWorld;
      void main(){
        float depth=texture2D(reliefDepth,coord).r;
        vec4 h=toWorld*vec4(vec3(coord,depth)*2.-1.,1.);
        vec3 p=h.xyz/h.w;
        vec3 c=texture2D(photo,coord).rgb;
        float inside=(1.-smoothstep(-1.81,-.86,p.z))*(1.-step(.999999,depth));
        float shadow=movingShade(p.xy);
        float band=(sin(dot(p.xy,vec2(.096,.053))+clockTime*.367)+sin(dot(p.xy,vec2(.2,-.12))-clockTime*.413));
        c*=1.+(.019*band-.83*(1.-shadow))*inside;
        gl_FragColor=vec4(c,1.);
        gl_FragDepth=depth;
      }
    `,
      depthTest: true,
      depthFunc: AlwaysDepth,
      depthWrite: true,
    }),
  )
  g.frustumCulled = false
  g.renderOrder = -500
  return g
}

export class Painter {
  readonly renderer: WebGLRenderer
  readonly software: boolean
  private readonly still = new Scene()
  private readonly live = new Scene()
  private readonly shadows = new Shadows()
  private readonly background: WebGLRenderTarget
  private readonly matrix = new Matrix4()
  private readonly recorded = new Matrix4()
  private readonly inverse = new Matrix4()
  private readonly size = new Vector2()
  private light: ReturnType<typeof lighting>
  private lens: Lens
  private ants: Workers
  readonly content: Contents
  private habitat: ReturnType<typeof habitat>
  private land: ReturnType<typeof landscape>
  private plate: ReturnType<typeof casework>
  private feelers: Feelers
  private dirty = true
  private maxRatio = 1
  private pixels = 1
  private frames = 0
  private slow = 0
  private fast = 0
  private previous = 0
  private transit = false
  private tracking = false
  private library: Library
  private nativeSamples = 0
  private scatter: GalleryCulling
  stats = { frames: 0, backdrops: 0, triangles: 0, live: 0, draws: 0, width: 0, height: 0 }

  constructor(canvas: HTMLCanvasElement, lib: Library, terrain: Terrain, colony: Colony) {
    this.library = lib
    const renderer = (this.renderer = new WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    }))
    const gl = renderer.getContext() as WebGL2RenderingContext
    const info = gl.getExtension('WEBGL_debug_renderer_info')
    this.software =
      !!info && /swiftshader|llvmpipe|software|softpipe/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL))
    if (this.software) for (const t of Object.values(lib.textures)) t.anisotropy = 1
    this.nativeSamples = gl.getContextAttributes()?.antialias ? samplesFor(renderer, 'RGBA8') : 0
    const light = (this.light = lighting(lib, this.shadows))
    this.lens = new Lens(light)
    this.land = landscape(lib, terrain, light)
    this.content = new Contents(lib, terrain, light)
    this.habitat = habitat(lib, terrain, light, this.shadows)
    this.scatter = new GalleryCulling(this.habitat.group)
    this.plate = casework(light)
    this.ants = new Workers(lib, terrain, light, this.shadows, colony)
    for (const [cargo, group] of Object.entries(this.ants.parcels)) {
      this.content.register(cargo === 'pearl' ? 'egg' : cargo, group)
    }
    this.feelers = new Feelers(light, terrain, colony, this.shadows)
    this.background = new WebGLRenderTarget(1, 1, { depthTexture: new DepthTexture(1, 1), samples: 0 })
    this.still.add(
      this.land.sky,
      this.land.land,
      this.land.roof,
      this.land.surface,
      this.content.group,
      this.habitat.group,
      this.plate,
    )
    this.live.add(
      groundPass(light, this.background, this.inverse),
      this.ants.root,
      this.feelers.group,
      this.content.moving,
      this.habitat.crown,
    )
  }
  get resolution() {
    return this.pixels
  }
  resize(w: number, h: number, ratio?: number) {
    const mobile = w <= 700 || matchMedia('(pointer:coarse)').matches
    this.maxRatio =
      ratio ??
      Math.min(devicePixelRatio, mobile ? 2.25 : 1.75, Math.sqrt((mobile ? 1750000 : 3180000) / w / h))
    this.transit = this.tracking = false
    this.pixels = this.maxRatio
    this.background.samples = mobile || this.pixels > 1.46 ? 0 : this.nativeSamples
    this.scaleViewport(w, h)
    this.frames = this.fast = this.slow = 0
  }
  private scaleViewport(w: number, h: number) {
    this.renderer.setDrawingBufferSize(w, h, this.pixels)
    this.renderer.getDrawingBufferSize(this.size)
    this.stats.width = this.size.x
    this.stats.height = this.size.y
    this.background.setSize(this.size.x, this.size.y)
    this.lens.resize(this.size.x, this.size.y, this.background.samples)
    this.light.screenSize.value.copy(this.size)
    this.dirty = true
  }
  /** Prefer changing resolution over changing the simulation tick. */
  adapt(t: number, eye: Observer, paused: boolean) {
    if (this.software) {
      // With no GPU, a moving macro view would otherwise run the costly
      // depth-of-field pass on a new background every frame. Preserve the
      // articulated ant itself, and restore full resolution on pause.
      const follow = !!eye.follow && !eye.follow.queen && !paused
      const moving = eye.moving || follow
      if (moving !== this.transit || follow !== this.tracking) {
        this.transit = moving
        this.tracking = follow
        const area = follow ? 252000 : 108000
        this.pixels = moving
          ? Math.min(this.maxRatio, Math.sqrt(area / (eye.width * eye.height)))
          : this.maxRatio
        this.scaleViewport(eye.width, eye.height)
      }
      return
    }
    const ms = t - this.previous
    this.previous = t
    if (ms <= 0 || ms > 5000) return
    this.slow += Number(ms > 32)
    this.fast += Number(ms < 19)
    if (++this.frames < 54) return
    const was = this.pixels
    if (this.slow >= 28) this.pixels = Math.max(0.58 * this.maxRatio, this.pixels * 0.85)
    else if (this.fast >= 46) this.pixels = Math.min(this.maxRatio, this.pixels * 1.062)
    if (this.pixels !== was) this.scaleViewport(eye.width, eye.height)
    this.frames = this.fast = this.slow = 0
  }
  private subjects(eye: Observer, time: number) {
    this.light.clockTime.value = time
    this.light.humanZoom.value = eye.scale
    this.light.antEye.value = eye.ant ? 1 : 0
    this.plate.visible = !eye.ant
    this.land.roof.visible = eye.ant
    this.land.land.visible = !eye.ant
    this.land.surface.visible = this.habitat.fibres.visible = !eye.ant || eye.pawn.y > 11
    if (eye.ant) {
      const pos = eye.camera.position
      for (const tile of this.land.roof.children) {
        const centre = (tile as Mesh).geometry.boundingSphere!.center
        tile.visible = pos.distanceToSquared(centre) < 36 * 36
      }
    }
    this.habitat.turf.visible = !eye.ant && eye.scale > 2.36
    this.content.detail(eye.camera.position, eye.ant, eye.scale, this.transit)
    this.habitat.crown.visible = !eye.ant || eye.pawn.y > 13
    this.ants.draw(time, eye.camera, eye.ant, this.transit && !this.tracking)
    this.feelers.draw(eye, time)
    const cx = eye.ant ? eye.pawn.x : eye.current.x
    const cy = eye.ant ? eye.pawn.y : eye.current.y
    const w = eye.ant ? 66 : Math.min(202, eye.viewHeight * eye.camera.aspect * 1.24 + 11)
    const h = eye.ant ? 58 : Math.min(102, eye.viewHeight * 1.16 + 10)
    this.shadows.viewport.set(cx - w * 0.5, cy - h * 0.5, 1 / w, 1 / h)
    this.shadows.draw(this.renderer)
  }
  private bake(camera: PerspectiveCamera) {
    this.matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    if (!this.dirty && this.matrix.equals(this.recorded)) return
    this.dirty = false
    this.recorded.copy(this.matrix)
    this.inverse.copy(this.matrix).invert()
    this.scatter.select(camera, !!this.light.antEye.value)
    const r = this.renderer
    r.setRenderTarget(this.background)
    r.render(this.still, camera)
    r.setRenderTarget(null)
    this.stats.backdrops++
    this.stats.triangles = r.info.render.triangles
  }
  async prepare(eye: Observer, time: number) {
    const r = this.renderer
    for (const t of Object.values(this.library.textures)) r.initTexture(t)
    this.subjects(eye, time)
    await compile(r, this.still, eye.camera, this.background)
    await compile(r, this.live, eye.camera)
    await compile(r, this.lens.scene, eye.camera)
    this.bake(eye.camera)
    this.expose(eye)
    await settled(r.getContext() as WebGL2RenderingContext)
  }
  private expose(eye: Observer) {
    if ((eye.ant || eye.scale > 3.5) && !this.transit)
      return this.lens.expose(this.renderer, this.live, eye.camera)
    this.renderer.render(this.live, eye.camera)
    return this.renderer.info.render
  }
  photo(eye: Observer, time: number) {
    if (this.pixels !== this.maxRatio || this.transit) {
      this.transit = this.tracking = false
      this.pixels = this.maxRatio
      this.scaleViewport(eye.width, eye.height)
    }
    this.draw(eye, time)
  }
  draw(eye: Observer, time: number) {
    this.subjects(eye, time)
    this.bake(eye.camera)
    const info = this.expose(eye)
    this.stats.frames++
    this.stats.draws = info.calls
    this.stats.live = info.triangles
  }
}
