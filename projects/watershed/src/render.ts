// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { allocate, type GL } from './gpu.ts'
import { incoming, sample, shotAt, worlds, type V3, type Region } from './flight.ts'
import { canopyImages } from './canopy.ts'
import { cloudVolume } from './clouds.ts'
import { makeGround, sunlight } from './terrain.ts'
import { models, scatter } from './forest.ts'
import { leaves, surfaceField, textureField } from './textures.ts'
import landVertex from './shaders/land.vert?raw'
import landFragment from './shaders/land.frag?raw'
import cutout from './shaders/cutout.glsl?raw'
import screen from './shaders/screen.vert?raw'
import waterFrag from './shaders/water.frag?raw'
import sky from './shaders/sky.glsl?raw'
import lens from './shaders/finish.frag?raw'
import flock from './shaders/birds.vert?raw'

const unit = ([x, y, z]: V3): V3 => {
  const length = Math.hypot(x, y, z)
  return [x / length, y / length, z / length]
}
function lightProjection(region: Region, sun: V3) {
  const [x, y, z] = region === 3 ? unit([sun[0], sun[1], 0.246]) : sun
  const [u, v] = unit([y, -x, 0])
  const [a, b, c, r] = [
    [0, -73, 18, 215],
    [900, 1010, 530, 3600],
    [0, 0, 12, 178],
    [0, 860, 100, 3250],
  ][region]
  const matrix = new Float32Array(16)
  const axis = (k: number, dx: number, dy: number, dz: number) => {
    matrix[k] = dx / r
    matrix[k + 4] = dy / r
    matrix[k + 8] = dz / r
    matrix[k + 12] = -(a * dx + b * dy + c * dz) / r
  }
  axis(0, u, v, 0)
  axis(1, -v * z, u * z, x * v - y * u)
  axis(2, -x * 0.55, -y * 0.55, -z * 0.55)
  matrix[15] = 1
  return matrix
}
export type View = { yaw: number; tilt: number; zoom: number }
export async function createRenderer(gl: GL, start: number, progress: (ratio: number) => void) {
  const gpu = allocate(gl)
  const next = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
  try {
    const land = gpu.program(landVertex, cutout + landFragment)
    const sunPass = gpu.program(landVertex, cutout + 'void main(){fringe();}', '#define SUN\n')
    const atmosphere = gpu.program(
      screen,
      sky + 'in vec2 ndc;out vec4 color;void main(){color=vec4(sky(ray(ndc)),1.);}',
    )
    const water = gpu.program(screen, sky + waterFrag)
    const finish = gpu.program(screen, lens)
    const birds = gpu.program(flock, 'out vec4 color;void main(){color=vec4(.141,.113,.104,1.);}')
    const geometry = models().map((m) => gpu.geometry(m))
    gpu.volume(6, cloudVolume())
    const { data, size } = textureField()
    const texture = gpu.field(data, size, true)
    const foliage = gpu.field(leaves(), 256, true)
    const surface = surfaceField()
    const relief = gpu.field(surface.data, surface.size, true)
    gpu.bindTexture(7, relief)
    gpu.bindTexture(5, foliage)
    gpu.bindTexture(0, null)
    const screenBuffer = gpu.target(),
      reflection = gpu.target()
    const programs = [land, sunPass, atmosphere, water, finish, birds]
    for (const p of programs) p.check()
    const cap = Math.min(
      2048,
      gl.getParameter(gl.MAX_TEXTURE_SIZE),
      gl.getParameter(gl.MAX_RENDERBUFFER_SIZE),
    )
    gl.depthFunc(gl.LEQUAL)
    gl.enable(gl.DEPTH_TEST)
    function location(region: Region) {
      const ground = makeGround(region)
      const sun = unit(sunlight[region])
      const matrix = lightProjection(region, sun)
      const drawTerrain = gpu.vertexArray(gpu.geometry(ground))
      const groups = scatter(ground)
      const images = canopyImages(ground, groups)
      const canopy = images ? gpu.canopy(images.cover, false) : null
      const grove = images ? gpu.canopy(images.detail, true) : null
      const instances = groups
        .sort((a, b) => a.kind - b.kind)
        .map(({ values, ...bounds }) => ({
          ...bounds,
          draw: gpu.vertexArray(geometry[bounds.kind - 1], new Float32Array(values)),
        }))
      const chart = gpu.field(ground.chart, ground.n)
      const shade = gpu.target(true)
      shade.resize(cap, cap)
      shade.begin()
      gpu.bindTexture(0, texture)
      sunPass.bind()
      const type = sunPass.slot('kind')
      gl.uniformMatrix4fv(sunPass.slot('sunProject'), false, matrix)
      gl.uniform1i(type, 0)
      drawTerrain()
      for (const group of instances) {
        gl.uniform1i(type, group.kind)
        group.draw()
      }
      gl.bindVertexArray(null)
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      return {
        sun,
        matrix,
        drawTerrain,
        instances,
        canopy,
        grove,
        chart,
        shade,
        survey: new Float32Array([ground.cx, ground.cy, 1 / ground.span, 0.5 / ground.n]),
      }
    }
    const maps = new Map<Region, ReturnType<typeof location>>()
    const first = worlds[shotAt(start)]
    // Prepare the maps once, never on a cut or while the time slider is moving.
    for (const id of new Set<Region>([first, 0, 2, 3, 1])) {
      progress((maps.size + 0.22) / 4)
      await next()
      if (gl.isContextLost()) throw Error('Graphics context lost during setup')
      maps.set(id, location(id))
    }
    progress(1)
    await next()
    function drawShot(shot: number, time: number, look: View, weight: number) {
      const region = worlds[shot],
        world = maps.get(region)!
      const width = gl.drawingBufferWidth,
        height = gl.drawingBufferHeight
      const camera = sample(time, look.yaw, look.tilt, look.zoom, shot)
      const { eye, right, up, forward, lens } = camera
      const aspect = width / height
      const portraitLimit = region === 0 ? 0.85 : 1.12
      const sx = Math.min(1, Math.sqrt((aspect * 9) / 16), portraitLimit * aspect) / lens,
        sy = sx / aspect
      const reflects = region === 1 || region === 3
      screenBuffer.resize(width, height)
      if (reflects) reflection.resize(Math.ceil(width * 0.46), Math.ceil(height * 0.46))
      gpu.bindTexture(5, foliage)
      gpu.bindTexture(0, texture)
      gpu.bindTexture(8, world.canopy)
      gpu.bindTexture(9, world.grove)
      gpu.bindTexture(1, world.chart)
      gpu.bindTexture(2, world.shade.tex)
      gpu.bindTexture(3, null)
      gpu.bindTexture(4, null)
      function set(p: typeof land) {
        p.bind()
        gl.uniform1i(p.slot('region'), region)
        gl.uniform1f(p.slot('clock'), time)
        gl.uniform2f(p.slot('field'), sx, sy)
        gl.uniform3fv(p.slot('eye'), eye)
        gl.uniform3fv(p.slot('upAxis'), up)
        gl.uniform3fv(p.slot('rightAxis'), right)
        gl.uniform3fv(p.slot('forwardAxis'), forward)
        gl.uniform3fv(p.slot('sunlight'), world.sun)
        gl.uniformMatrix4fv(p.slot('sunProject'), false, world.matrix)
        gl.uniform4fv(p.slot('survey'), world.survey)
      }
      function triangle() {
        gl.bindVertexArray(null)
        gl.drawArrays(gl.TRIANGLES, 0, 3)
      }
      function scenery(reflected: boolean) {
        set(land)
        // The shader finishes the transition before CPU batch rejection.
        const reach = reflected ? 1550 : 2660
        gl.uniform1f(land.slot('reach'), reach)
        const type = land.slot('kind')
        gl.uniform1i(type, 0)
        world.drawTerrain()
        let active = 0
        for (const b of world.instances) {
          const x = b.x - eye[0],
            y = b.y - eye[1],
            z = b.z - eye[2]
          const d = x * forward[0] + y * forward[1] + z * forward[2]
          if (d < -b.r || x * x + y * y + z * z > (reach + b.r) ** 2) continue
          if (Math.abs(x * right[0] + y * right[1] + z * right[2]) > sx * d + b.r * Math.sqrt(1 + sx * sx))
            continue
          if (Math.abs(x * up[0] + y * up[1] + z * up[2]) > sy * d + b.r * Math.sqrt(1 + sy * sy)) continue
          if (active !== b.kind) {
            active = b.kind
            gl.uniform1i(type, active)
          }
          b.draw()
        }
        if (shot === 6 && time > 32.3) {
          set(birds)
          gl.bindVertexArray(null)
          gl.drawArraysInstanced(gl.TRIANGLES, 0, 48, 8)
        }
      }
      function flip() {
        eye[2] *= -1
        forward[2] *= -1
        right[2] *= -1
        up[2] *= -1
      }
      gl.enable(gl.DEPTH_TEST)
      if (reflects) {
        reflection.begin()
        flip()
        scenery(true)
        set(atmosphere)
        triangle()
        flip()
      }
      screenBuffer.begin()
      scenery(false)
      gpu.bindTexture(3, reflects ? reflection.tex : null)
      set(water)
      triangle()
      gl.disable(gl.DEPTH_TEST)
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      gl.viewport(0, 0, width, height)
      set(finish)
      gl.uniform2f(finish.slot('pixel'), 1 / width, 1 / height)
      gpu.bindTexture(4, screenBuffer.tex)
      // Blend only the finished image. Depth, water and reflection passes
      // reuse the same targets and never see the previous camera's pixels.
      if (weight < 1) {
        gl.enable(gl.BLEND)
        gl.blendColor(0, 0, 0, weight)
        gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA)
      }
      triangle()
      if (weight < 1) gl.disable(gl.BLEND)
    }
    function draw(time: number, look: View, previous?: { time: number; look: View; weight: number }) {
      if (previous) draw(previous.time, previous.look)
      const shot = shotAt(time)
      drawShot(shot, time, look, previous?.weight ?? 1)
      const next = incoming(time, shot)
      if (next) drawShot(next.shot, next.time, look, next.weight)
    }
    return { draw, dispose: gpu.dispose }
  } catch (error) {
    gpu.dispose()
    throw error
  }
}
