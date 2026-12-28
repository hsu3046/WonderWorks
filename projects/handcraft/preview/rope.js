import { T, v } from './studio.js'
import { s, load, wave, add, cos, exp, abs, max } from './contact.js'
function braided(o, turns) {
  o.userData.marking = true
  const geom = o.geometry
  const pinch = new T.BufferAttribute(new Float32Array(geom.attributes.position.count), 1)
  geom.setAttribute('cinch', pinch)
  const mat = o.material
  mat.onBeforeCompile = (p) => {
    p.uniforms.repeats = { value: turns }
    p.vertexShader =
      'attribute float cinch; varying float pressure; varying vec2 lay;\n' +
      p.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n lay=uv; pressure=cinch;')
    p.fragmentShader =
      `varying float pressure; varying vec2 lay;
  uniform float repeats;
  vec3 braid(vec2 at){
    float a=at.x*16.+at.y*repeats;
    float b=at.x*16.-at.y*repeats;
    vec2 c=vec2(a,b);
    vec2 arc=fract(c)-.5;
    vec2 light=sqrt(max(vec2(0.),1.-arc*arc*4.));
    float side=mod(floor(a)+floor(b),2.);
    float twist=mix(b,a,side);
    float roll=mix(light.y,light.x,side);
    float relief=.61+.4*roll;
    float edge=abs(fract(twist)-.5);
    float track=mod(floor(twist),8.);
    vec3 flax=vec3(.47,.069,.019);
    if(track<1.)flax=vec3(.9,.64,.32);
    if(track>6.)flax=vec3(.205,.026,.009);
    float fiber=cos(37.699*twist+sin(32.*at.x+at.y*149.))*.09;
    float aa=smoothstep(.24,1.08,max(fwidth(a),fwidth(b)));
    vec3 threads=flax*(relief+fiber*(1.-smoothstep(.03,.13,fwidth(twist))))*(.72+.28*smoothstep(.0,.21,.5-edge));
    return mix(threads,vec3(.416,.105,.045),aa)*(1.-pressure*.46);
  }\n` +
      p.fragmentShader.replace(
        '#include <color_fragment>',
        '#include <color_fragment>\n diffuseColor.rgb=braid(lay);'
      )
  }
  return pinch
}
export function strain(f) {
  return 6.8 * load(f, 52, 76, 101, 124) + 2.3 * wave(f, 70, 12) - 1.5 * wave(f, 119, 9)
}
export function singleRope(parent, r) {
  const body = add(parent, new T.CylinderGeometry(r, r, 812, 48, 160, true), 0xc16336, 0.04, 0.83)
  const pinch = braided(body, 202)
  const pos = body.geometry.attributes.position,
    base = pos.array.slice()
  const n = 49
  return (f, style) => {
    const grip =
      style === 'Line'
        ? load(f, 36, 60, 113, 133)
        : load(f, 47, 64, 150, 169) * (1 - 0.8 * load(f, 90, 102, 119, 131))
    const travel = style === 'Feed' ? 28 * s(f, 91, 122) - 14 : 0
    for (let j = 0; j < pos.count; j += n) {
      const y = base[j * 3 + 1],
        depth = grip * (1 - s(abs(y + travel), 33, 65))
      const deflection = style === 'Line' ? 1.6 * grip + strain(f) : 1.9 * grip
      const scale = 1.017 + 0.041 * (1 - depth),
        bow = (1 - s(abs(y + travel), 42, 240)) * deflection
      for (let k = j; k < j + n; k++) {
        pinch.setX(k, depth)
        pos.setXYZ(k, base[k * 3] * scale + bow, y, base[k * 3 + 2] * scale)
      }
    }
    pinch.needsUpdate = pos.needsUpdate = true
    body.position.x = -(style === 'Line' ? 1.6 * grip + strain(f) : 1.9 * grip)
    body.frustumCulled = false
    body.geometry.computeVertexNormals()
  }
}
export function doubleRope(g) {
  const geom = new T.CylinderGeometry(1, 1, 0.996, 64, 218, true)
  const o = add(g, geom, 0xc16336, 0.04, 0.83)
  const pinch = braided(o, 182)
  const pos = geom.attributes.position,
    base = pos.array.slice()
  const n = 65,
    normal = geom.attributes.normal
  let center, radius
  function pullLine(f, solo) {
    const a = s(f, 19, 30) * (1 - s(f, 57, 70))
    const b = s(f, 100, 111) * (1 - s(f, 137, 151))
    const pull = 0.014 * s(f, -6, 20) + 0.048 * s(f, 72, 100) + 0.041 * s(f, 151, 181)
    const yR = -0.061 + pull - 0.102 * s(f, 27, 58),
      yL = 0.068 + pull - 0.102 * s(f, 108, 139)
    const loadR = solo === 1 ? 0 : (1 - a) * (0.52 + 0.48 * b + 0.43 * s(f, 66, 78) * (1 - s(f, 85, 99)))
    const loadL = solo === 0 ? 0 : (1 - b) * (0.49 + 0.51 * a + 0.39 * s(f, 146, 158))
    const drift = -0.0051 - 0.0018 * wave(f, 69) - 0.0018 * wave(f, 150)
    const dip = (v, at) => exp(-((v - at) ** 2) / 0.042)
    center = (y) =>
      0.105 + drift + 0.014 * (y * y) + 0.018 * abs(y) - 0.0072 * (loadR * dip(y, yR) + loadL * dip(y, yL))
    const soften = (y, at, own) => own * (1 - s(abs(y - at), 0.046, 0.067))
    radius = (y) =>
      0.01629 -
      0.00112 *
        max(solo === 1 ? 0 : soften(y, yR, 1 - 0.28 * a), solo === 0 ? 0 : soften(y, yL, 1 - 0.28 * b))
    for (let j = 0; j < pos.count; j += n) {
      const y = base[j * 3 + 1] + pull
      const x = center(y),
        r = radius(y),
        slope = (center(y + 0.002) - center(y - 0.002)) / 0.004
      const ao = (p, k) =>
        (0.82 + 0.18 * k) * (1 - s(abs(y - p), 0.026, 0.061)) * (0.76 + 0.24 * cos(297 * (y - p)))
      const depth = max(solo === 1 ? 0 : ao(yR, 1 - a), solo === 0 ? 0 : ao(yL, 1 - b))
      for (let k = j; k < j + n; k++) {
        pinch.setX(k, depth)
        pos.setXYZ(k, x + base[k * 3] * r, y, -0.043 + base[k * 3 + 2] * r)
        normal.setXYZ(k, base[k * 3], -slope * base[k * 3], base[k * 3 + 2])
      }
    }
    normal.needsUpdate = pos.needsUpdate = pinch.needsUpdate = true
    o.frustumCulled = false
    return [
      [yR, a, loadR],
      [yL, b, loadL]
    ].map(([y, open, weight]) => {
      const slope = (center(y + 0.044) - center(y - 0.044)) / 0.088
      return { point: v(center(y), y, -0.043), open, weight, slope }
    })
  }
  return { pullLine, clearance: (p) => (Math.hypot(p.x - center(p.y), p.z + 0.043) - radius(p.y)) * 1e3 }
}
