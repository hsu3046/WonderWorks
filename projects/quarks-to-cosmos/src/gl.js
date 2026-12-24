// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Small WebGL2 toolkit: programs, meshes, textures, targets, matrices.
export let gl = null, halfFloat = false, maxSamples = 0, par = null;

export function initGL(canvas) {
  gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  halfFloat = !!gl.getExtension('EXT_color_buffer_float') || !!gl.getExtension('EXT_color_buffer_half_float');
  par = gl.getExtension('KHR_parallel_shader_compile');
  maxSamples = gl.getParameter(gl.MAX_SAMPLES);
  if (halfFloat) {
    const s = gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES);
    maxSamples = s && s.length ? Math.min(maxSamples, s[0]) : 0;
  }
  return gl;
}

const HEAD = `#version 300 es
precision highp float;precision highp int;precision highp sampler2D;precision highp sampler3D;
uniform mat4 uVP;uniform vec3 uCam;uniform float uT,uL,uPx;uniform vec2 uRes;
`;
export class Program {
  constructor(vs, fs) {
    const mk = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, HEAD + src); gl.compileShader(s); return s; };
    this.v = mk(gl.VERTEX_SHADER, vs); this.f = mk(gl.FRAGMENT_SHADER, fs);
    this.p = gl.createProgram(); gl.attachShader(this.p, this.v); gl.attachShader(this.p, this.f);
    ATTR.forEach((n, i) => gl.bindAttribLocation(this.p, i, n));
    gl.linkProgram(this.p); this.u = null;
  }
  get ready() { return !!this.u || !par || gl.getProgramParameter(this.p, par.COMPLETION_STATUS_KHR); }
  use(o) {
    gl.useProgram(this.p);
    if (!this.u) {
      if (!gl.getProgramParameter(this.p, gl.LINK_STATUS))
        throw new Error('shader: ' + (gl.getShaderInfoLog(this.v) || '') + (gl.getShaderInfoLog(this.f) || '') + (gl.getProgramInfoLog(this.p) || ''));
      this.u = {}; const n = gl.getProgramParameter(this.p, gl.ACTIVE_UNIFORMS); let unit = 0;
      for (let i = 0; i < n; i++) {
        const a = gl.getActiveUniform(this.p, i), name = a.name.replace('[0]', ''), loc = gl.getUniformLocation(this.p, a.name);
        const tex = [gl.SAMPLER_2D, gl.SAMPLER_3D, gl.SAMPLER_2D_ARRAY, gl.UNSIGNED_INT_SAMPLER_2D].includes(a.type);
        this.u[name] = { loc, type: a.type, unit: tex ? unit : 0, n: a.size };
        if (tex) { gl.uniform1i(loc, unit); unit++; }
      }
    }
    if (o) this.set(o); return this;
  }
  set(o) {
    for (const k in o) {
      const u = this.u[k], v = o[k]; if (!u || v == null) continue;
      switch (u.type) {
        case gl.FLOAT: u.n > 1 ? gl.uniform1fv(u.loc, v) : gl.uniform1f(u.loc, v); break;
        case gl.FLOAT_VEC2: gl.uniform2fv(u.loc, v); break;
        case gl.FLOAT_VEC3: gl.uniform3fv(u.loc, v); break;
        case gl.FLOAT_VEC4: gl.uniform4fv(u.loc, v); break;
        case gl.INT: gl.uniform1i(u.loc, v); break;
        case gl.INT_VEC2: gl.uniform2iv(u.loc, v); break;
        case gl.FLOAT_MAT4: gl.uniformMatrix4fv(u.loc, false, v); break;
        case gl.FLOAT_MAT3: gl.uniformMatrix3fv(u.loc, false, v); break;
        case gl.SAMPLER_2D_ARRAY: gl.activeTexture(gl.TEXTURE0 + u.unit); gl.bindTexture(gl.TEXTURE_2D_ARRAY, v); break;
        case gl.UNSIGNED_INT_SAMPLER_2D: case gl.SAMPLER_2D: gl.activeTexture(gl.TEXTURE0 + u.unit); gl.bindTexture(gl.TEXTURE_2D, v); break;
        case gl.SAMPLER_3D: gl.activeTexture(gl.TEXTURE0 + u.unit); gl.bindTexture(gl.TEXTURE_3D, v); break;
      }
    }
    return this;
  }
}

// attribute slots shared by every program
const ATTR = ['aP', 'aN', 'aC', 'i0', 'i1', 'i2', 'i3', 'i4'];

export class Mesh {
  // verts: {aP:[size,Float32Array],...}; inst: Float32Array laid out as consecutive vec4s i0,i1,...
  constructor(verts, index, inst, per) {
    this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao);
    for (const k in verts) {
      const b = gl.createBuffer(), i = ATTR.indexOf(k); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, verts[k][1], gl.STATIC_DRAW);
      gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, verts[k][0], gl.FLOAT, false, 0, 0); this.n = verts[k][1].length / verts[k][0];
    }
    if (index) { const b = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW); this.idx = index instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT; this.n = index.length; }
    if (inst) {
      this.per = per; this.buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.buf); gl.bufferData(gl.ARRAY_BUFFER, inst, gl.STATIC_DRAW); this.count = inst.length / (4 * per);
      for (let j = 0; j < per; j++) { const i = 3 + j; gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, per * 16, j * 16); gl.vertexAttribDivisor(i, 1); }
    }
    gl.bindVertexArray(null);
  }
  update(inst) { gl.bindBuffer(gl.ARRAY_BUFFER, this.buf); gl.bufferData(gl.ARRAY_BUFFER, inst, gl.DYNAMIC_DRAW); this.count = inst.length / (4 * this.per); }
  draw(mode = gl.TRIANGLES, count = this.count) {
    gl.bindVertexArray(this.vao);
    if (this.per) this.idx ? gl.drawElementsInstanced(mode, this.n, this.idx, 0, count) : gl.drawArraysInstanced(mode, 0, this.n, count);
    else this.idx ? gl.drawElements(mode, this.n, this.idx, 0) : gl.drawArrays(mode, 0, this.n);
  }
}

let tri = null;
export function fullscreen() { if (!tri) tri = new Mesh({ aP: [2, new Float32Array([-1, -1, 3, -1, -1, 3])] }); tri.draw(); }
export const FSV = `in vec2 aP;out vec2 vUv;void main(){vUv=aP*.5+.5;gl_Position=vec4(aP,0.,1.);}`;

export function tex2D(w, h, ifmt, fmt, type, data, o = {}) {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, ifmt, w, h, 0, fmt, type, data);
  const f = o.filter || gl.LINEAR, wr = o.wrap || gl.CLAMP_TO_EDGE;
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, o.mip ? gl.LINEAR_MIPMAP_LINEAR : f); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wr); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, o.wrapT || wr);
  if (o.mip) gl.generateMipmap(gl.TEXTURE_2D);
  return t;
}
export async function loadTex(url, o = {}) {
  const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status);
  const blob = await r.blob(); let img;
  try { img = await createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); } catch (e) { img = await createImageBitmap(blob); }
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
  o.gray ? gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, img) : gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, img);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, o.repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(an.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
  img.close && img.close(); return t;
}

export function target(w, h, o = {}) {
  const f16 = halfFloat && !o.byte, ifmt = f16 ? (o.r16 ? gl.R16F : gl.RGBA16F) : gl.RGBA8;
  const t = tex2D(w, h, ifmt, f16 && o.r16 ? gl.RED : gl.RGBA, f16 ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, null);
  const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
  let d = null; if (o.depth) { d = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d); }
  return { fb, t, w, h, free() { gl.deleteFramebuffer(fb); gl.deleteTexture(t); d && gl.deleteRenderbuffer(d); } };
}
export function msaaTarget(w, h, n) {
  const fb = gl.createFramebuffer(), c = gl.createRenderbuffer(), d = gl.createRenderbuffer(), f = halfFloat ? gl.RGBA16F : gl.RGBA8;
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  gl.bindRenderbuffer(gl.RENDERBUFFER, c); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, f, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, c);
  gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d);
  return { fb, w, h, free() { gl.deleteFramebuffer(fb); gl.deleteRenderbuffer(c); gl.deleteRenderbuffer(d); } };
}

// ---- math (plain arrays, doubles until upload)
export const V = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s], dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len: a => Math.hypot(a[0], a[1], a[2]), norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
};
export function mul4(a, b) { const o = new Float64Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; }
export function persp(fy, asp, n, f) { const t = 1 / Math.tan(fy / 2); return [t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]; }
export function view(pos, r, u, b) { return [r[0], u[0], b[0], 0, r[1], u[1], b[1], 0, r[2], u[2], b[2], 0, -V.dot(r, pos), -V.dot(u, pos), -V.dot(b, pos), 1]; }
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const mix = (a, b, t) => a + (b - a) * t;
export function rng(seed) { let s = seed >>> 0; return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// heading and tilt packed into one float for instances: whole part = heading in 1/1024 turns, fraction = tilt
export const rot = (yaw = 0, tilt = 0) => (((Math.round(yaw / (2 * Math.PI) * 1024) + 512) % 1024) + 1024) % 1024 + .5 + clamp(tilt, -1.55, 1.55) / Math.PI * .98;

// ---- shared geometry
export function roundedBoxGeo(k) {           // corner arcs with k steps to 45 degrees; aP = corner sign, aN = normal
  const P = [], N = [], I = [], a = [];
  for (let i = 0; i <= k; i++) a.push([-1, -45 + 45 * i / k]); for (let i = 0; i <= k; i++) a.push([1, 45 * i / k]);
  const m = a.length, T = Math.PI / 180;
  for (let f = 0; f < 6; f++) {
    const ax = f >> 1, sg = f & 1 ? 1 : -1, u = (ax + 1) % 3, v = (ax + 2) % 3, base = P.length / 3;
    for (const [sv, av] of a) for (const [su, au] of a) {
      const n = [0, 0, 0], s = [0, 0, 0]; n[ax] = sg; n[u] = Math.tan(au * T); n[v] = Math.tan(av * T);
      s[ax] = sg; s[u] = su; s[v] = sv; P.push(...s); N.push(...V.norm(n));
    }
    for (let j = 0; j < m - 1; j++) for (let i = 0; i < m - 1; i++) { const q = base + j * m + i, t = [q, q + 1, q + m + 1, q, q + m + 1, q + m]; I.push(...(sg > 0 ? t : t.reverse())); }
  }
  wind(P, N, I);
  return [{ aP: [3, new Float32Array(P)], aN: [3, new Float32Array(N)] }, new Uint16Array(I)];
}
function wind(P, N, I) {                    // make every triangle face along its normals
  const q = i => [0, 1, 2].map(c => P[i * 3 + c] * .8 + N[i * 3 + c] * .2);
  for (let t = 0; t < I.length; t += 3) { const a = q(I[t]), b = q(I[t + 1]), c = q(I[t + 2]), n = V.cross(V.sub(b, a), V.sub(c, a)), k = I[t] * 3; if (n[0] * N[k] + n[1] * N[k + 1] + n[2] * N[k + 2] < 0) { const x = I[t + 1]; I[t + 1] = I[t + 2]; I[t + 2] = x; } }
}
export function cylinderGeo(seg) {           // unit cylinder about y with a bevelled rim, same instance layout as the box
  const P = [], N = [], I = [];
  const ring = (r, y, nr, ny) => { const b = P.length / 3; for (let i = 0; i <= seg; i++) { const t = i / seg * Math.PI * 2; P.push(Math.cos(t) * r, y, Math.sin(t) * r); N.push(Math.cos(t) * nr, ny, Math.sin(t) * nr); } return b; };
  const strip = (a, b) => { for (let i = 0; i < seg; i++) I.push(a + i, b + i, b + i + 1, a + i, b + i + 1, a + i + 1); };
  strip(ring(1, -1, 1, 0), ring(1, 1, 1, 0)); strip(ring(1, 1, 1, 0), ring(1, 1, .7071, .7071)); strip(ring(1, 1, .7071, .7071), ring(1, 1, 0, 1)); strip(ring(1, 1, 0, 1), ring(0, 1, 0, 1)); strip(ring(1, -1, 0, -1), ring(0, -1, 0, -1));
  wind(P, N, I);
  return [{ aP: [3, new Float32Array(P)], aN: [3, new Float32Array(N)] }, new Uint16Array(I)];
}
export function plainBoxGeo() {              // 12 triangles, for distant parts (give those instances radius 0)
  const P = [], N = [], I = []; for (let f = 0; f < 6; f++) { const ax = f >> 1, sg = f & 1 ? 1 : -1, u = (ax + 1) % 3, v = (ax + 2) % 3, b = P.length / 3; for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const p = [0, 0, 0], n = [0, 0, 0]; p[ax] = sg; p[u] = a; p[v] = c; n[ax] = sg; P.push(...p); N.push(...n); } I.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  wind(P, N, I); return [{ aP: [3, new Float32Array(P)], aN: [3, new Float32Array(N)] }, new Uint16Array(I)];
}
export function blobGeo() {                  // 32 triangles, for tree crowns
  const D = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], T = [[0, 2, 4], [4, 2, 1], [1, 2, 5], [5, 2, 0], [0, 4, 3], [4, 1, 3], [1, 5, 3], [5, 0, 3]], N = [], I = []; const add = v => N.push(...V.norm(v)) / 3 - 1, mid = (a, b) => V.add(a, b);
  for (const t of T) { const [a, b, c] = t.map(i => D[i]), i = [a, b, c, mid(a, b), mid(b, c), mid(c, a)].map(add); I.push(i[0], i[3], i[5], i[3], i[1], i[4], i[5], i[4], i[2], i[3], i[4], i[5]); }
  const P = N.map((v, i) => i % 3 === 1 ? Math.sign(Math.round(v * 9)) : 0); wind(P, N, I); return [{ aP: [3, new Float32Array(P)], aN: [3, new Float32Array(N)] }, new Uint16Array(I)];
}
export const quadGeo = () => [{ aP: [2, new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1])] }, new Uint16Array([0, 1, 2, 0, 2, 3])];
