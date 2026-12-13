// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import type { Mesh } from './forest.ts'
import common from './shaders/common.glsl?raw'
export type GL = WebGL2RenderingContext
function requireObject<T>(v: T | null): T {
  if (!v) throw Error('The graphics device could not allocate a resource.')
  return v
}
export function allocate(gl: GL) {
  const owned: Array<() => void> = []
  function program(vs: string, fs: string, flags = '') {
    const program = requireObject(gl.createProgram())
    owned.push(() => gl.deleteProgram(program))
    const shaders = [vs, fs].map((text, i) => {
      const s = requireObject(gl.createShader(i ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER))
      gl.shaderSource(s, '#version 300 es\n' + flags + common + '\n' + text)
      gl.compileShader(s)
      gl.attachShader(program, s)
      gl.deleteShader(s)
      return s
    })
    gl.linkProgram(program)
    const slots = new Map<string, WebGLUniformLocation | null>()
    function slot(name: string) {
      if (!slots.has(name)) slots.set(name, gl.getUniformLocation(program, name))
      return slots.get(name) ?? null
    }
    function bind() {
      gl.useProgram(program)
    }
    function check() {
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        throw Error(shaders.map((s) => gl.getShaderInfoLog(s)).join('\n') + gl.getProgramInfoLog(program))
      }
      bind()
      for (const [k, unit] of [
        'pattern',
        'coast',
        'shadow',
        'mirrorView',
        'source',
        'leaves',
        'banks',
        'relief',
        'canopyMap',
        'canopyTile',
      ].entries())
        gl.uniform1i(slot(unit), k)
    }
    return { bind, slot, check }
  }
  function texture() {
    const t = requireObject(gl.createTexture())
    owned.push(() => gl.deleteTexture(t))
    gl.bindTexture(gl.TEXTURE_2D, t)
    for (const name of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
      gl.texParameteri(gl.TEXTURE_2D, name, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    return t
  }
  function field(bytes: Uint8Array, size: number, tiled = false) {
    const t = texture()
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, size, size, 0, gl.RGBA, gl.UNSIGNED_BYTE, bytes)
    if (tiled) {
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
      for (const name of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
        gl.texParameteri(gl.TEXTURE_2D, name, gl.REPEAT)
      gl.generateMipmap(gl.TEXTURE_2D)
    }
    return t
  }
  function canopy({ pixels, size }: { pixels: Uint8Array; size: number }, tile: boolean) {
    const t = texture()
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, size, size, 0, gl.RG, gl.UNSIGNED_BYTE, pixels)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    if (tile) {
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT)
    }
    gl.generateMipmap(gl.TEXTURE_2D)
    return t
  }
  function volume(unit: number, { data, size, depth }: { data: Uint8Array; size: number; depth: number }) {
    const t = requireObject(gl.createTexture())
    owned.push(() => gl.deleteTexture(t))
    gl.activeTexture(gl.TEXTURE0 + unit)
    gl.bindTexture(gl.TEXTURE_3D, t)
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_R, gl.CLAMP_TO_EDGE)
    gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA8, size, size, depth, 0, gl.RGBA, gl.UNSIGNED_BYTE, data)
    gl.activeTexture(gl.TEXTURE0)
  }
  function target(depthOnly = false) {
    const fb = requireObject(gl.createFramebuffer()),
      tex = texture()
    const depth = depthOnly ? null : requireObject(gl.createRenderbuffer())
    owned.push(() => {
      gl.deleteFramebuffer(fb)
      gl.deleteRenderbuffer(depth)
    })
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb)
    if (depthOnly) {
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL)
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, tex, 0)
      gl.drawBuffers([gl.NONE])
      gl.readBuffer(gl.NONE)
    } else {
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0)
      gl.bindRenderbuffer(gl.RENDERBUFFER, depth)
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth)
    }
    let width = 0,
      height = 0
    function resize(w: number, h: number) {
      if (w === width && h === height) return
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb)
      gl.bindTexture(gl.TEXTURE_2D, tex)
      if (depthOnly)
        gl.texImage2D(
          gl.TEXTURE_2D,
          0,
          gl.DEPTH_COMPONENT24,
          w,
          h,
          0,
          gl.DEPTH_COMPONENT,
          gl.UNSIGNED_INT,
          null,
        )
      else {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
        gl.bindRenderbuffer(gl.RENDERBUFFER, depth)
        gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h)
      }
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE)
        throw Error('Unable to create a render target.')
      width = w
      height = h
    }
    return {
      tex,
      resize,
      begin() {
        gl.bindFramebuffer(gl.FRAMEBUFFER, fb)
        gl.viewport(0, 0, width, height)
        gl.clear(gl.DEPTH_BUFFER_BIT)
      },
    }
  }
  function buffer(target: number, data: Float32Array | Uint32Array) {
    const b = requireObject(gl.createBuffer())
    owned.push(() => gl.deleteBuffer(b))
    gl.bindBuffer(target, b)
    gl.bufferData(target, data, gl.STATIC_DRAW)
    return b
  }
  function geometry(mesh: Mesh) {
    return {
      v: buffer(gl.ARRAY_BUFFER, mesh.vertices),
      e: buffer(gl.ELEMENT_ARRAY_BUFFER, mesh.indices),
      count: mesh.indices.length,
    }
  }
  function vertexArray(geo: ReturnType<typeof geometry>, instances?: Float32Array) {
    const vao = requireObject(gl.createVertexArray())
    owned.push(() => gl.deleteVertexArray(vao))
    gl.bindVertexArray(vao)
    gl.bindBuffer(gl.ARRAY_BUFFER, geo.v)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, geo.e)
    for (let i = 0; i < (instances ? 4 : 2); i++) {
      if (i === 2 && instances) buffer(gl.ARRAY_BUFFER, instances)
      gl.enableVertexAttribArray(i)
      gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, (i % 2) * 16)
      if (i >= 2) gl.vertexAttribDivisor(i, 1)
    }
    gl.bindVertexArray(null)
    const count = instances ? instances.length / 8 : 1
    return () => {
      gl.bindVertexArray(vao)
      gl.drawElementsInstanced(gl.TRIANGLES, geo.count, gl.UNSIGNED_INT, 0, count)
    }
  }
  function bindTexture(index: number, t: WebGLTexture | null) {
    gl.activeTexture(gl.TEXTURE0 + index)
    gl.bindTexture(gl.TEXTURE_2D, t)
  }
  return {
    program,
    field,
    canopy,
    volume,
    target,
    geometry,
    vertexArray,
    bindTexture,
    dispose() {
      while (owned.length) owned.pop()?.()
    },
  }
}
