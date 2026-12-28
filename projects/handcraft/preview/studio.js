import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
export { T }
export const v = (...a) => new T.Vector3(...a)
export const parse = (raw) => new GLTFLoader().parseAsync(raw, '')
function reflectors(r) {
  const box = new T.Scene(),
    pm = new T.PMREMGenerator(r)
  box.background = new T.Color(0.052, 0.065, 0.078)
  function panel(rgb, strength, x, y, z, w, h, roll = 0) {
    const m = new T.MeshBasicMaterial({ color: new T.Color(rgb).multiplyScalar(strength), toneMapped: false })
    const card = new T.Mesh(new T.PlaneGeometry(w, h), m)
    card.position.set(x, y, z)
    card.lookAt(0, 0, 0)
    card.rotateZ(roll)
    box.add(card)
  }
  panel(0xfff2da, 5.4, -2, 4, 1, 3, 4, 0.2)
  panel(0xf6fbff, 5, 1, 3, -4, 5, 1.3, -0.3)
  panel(0x9fd5ff, 8, -3, 1, -3, 1, 5)
  panel(0xfffffc, 4.4, 4, 2, 4, 2, 6)
  panel(0xffbf83, 4.1, 4, -1, -2, 1, 6)
  panel(0xa3bfda, 1.9, -3, -2, 4, 5, 1.2)
  const env = pm.fromScene(box, 0.026, 0.1, 20)
  pm.dispose()
  box.children.forEach((o) => {
    o.geometry.dispose()
    o.material.dispose()
  })
  return env
}

function composite(r) {
  const screen = new T.Scene(),
    cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const image = new T.WebGLRenderTarget(1, 1, {
    samples: Math.min(4, r.capabilities.maxSamples),
    type: T.HalfFloatType
  })
  image.depthTexture = new T.DepthTexture(1, 1)
  const u = {
    rgb: { value: image.texture },
    depthTex: { value: image.depthTexture },
    lens: { value: new T.Vector4() },
    resolution: { value: new T.Vector2() },
    aotune: { value: 1 }
  }
  const mat = new T.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: u,
    vertexShader: `varying vec2 tex;
    void main(){tex=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `varying vec2 tex;
    uniform sampler2D rgb, depthTex;
    uniform vec4 lens;
    uniform vec2 resolution;
    uniform float aotune;
    float depthAt(vec2 uv){
      return lens.x*lens.y/(lens.y-texture2D(depthTex,uv).r*(lens.y-lens.x));
    }
    vec3 pointAt(vec2 uv){
      return vec3((uv*2.-1.)*lens.zw,-1.)*depthAt(uv);
    }
    float hash(vec2 pos){
      return fract(52.982*fract(dot(pos,vec2(.06711,.005837))));
    }
    float contact(vec3 p,vec3 n,float noise){
      if(-p.z>lens.y*.999)return 1.;
      vec2 r=.021/(-p.z*lens.zw);
      vec2 dir=vec2(cos(noise),sin(noise));
      float occl=0.;
      for(int i=0;i<15;i++){
        dir=mat2(-.737,.675,-.675,-.737)*dir;
        float d=(float(i)+1.3)/16.;
        vec3 v=pointAt(tex+dir*r*d*d*.5)-p;
        float l=max(.000008,length(v));
        occl+=max(0.,dot(n,v)/l-.079)*(1.-smoothstep(.002,.023,l));
      }
      return clamp(1.-occl*(.126*aotune),.41,1.);
    }
    void main(){
      vec3 p=pointAt(tex);
      vec3 n=normalize(cross(dFdx(p),dFdy(p)));
      float noise=hash(gl_FragCoord.xy);
      float amount=contact(p,n,noise*6.283);
      vec4 raw=texture2D(rgb,tex);
      vec2 x=tex-vec2(.47,.515);
      vec3 bg=mix(vec3(.0044,.0056,.0076),vec3(.047,.059,.075),exp(-5.7*dot(x,x))*.86);
      bg+=vec3(.0038,.0025,.0014)*max(.0,tex.x-.23);
      vec3 col=raw.rgb*amount+bg*(1.-raw.a);
      gl_FragColor=vec4(col,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      gl_FragColor.rgb+=(noise-.5)*.007;
    }`
  })
  screen.add(new T.Mesh(new T.PlaneGeometry(2, 2), mat))
  return {
    size(w, h) {
      image.setSize(w, h)
      u.resolution.value.set(w, h)
    },
    draw(s, c) {
      const half = Math.tan((c.fov * Math.PI) / 360)
      u.lens.value.set(c.near, c.far, half * c.aspect, half)
      r.setRenderTarget(image)
      r.render(s, c)
      r.setRenderTarget(null)
      r.render(screen, cam)
    }
  }
}
export function createStage(canvas, { shadows = 1536 } = {}) {
  const r = new T.WebGLRenderer({
    canvas,
    alpha: true,
    powerPreference: 'high-performance',
    antialias: false
  })
  r.toneMapping = T.ACESFilmicToneMapping
  r.toneMappingExposure = 1.04
  r.setClearColor(0, 0)
  r.shadowMap.enabled = true
  r.shadowMap.type = T.PCFShadowMap
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(28, 1, 0.005, 3)
  const env = reflectors(r)
  scene.environment = env.texture
  scene.environmentIntensity = 0.53
  const post = composite(r)
  const lights = []
  for (const [color, intensity, pos, depth] of [
    [0xffead8, 2.35, [-0.37, 0.64, 0.38], true],
    [0xbce1ff, 3.45, [0.18, 0.29, -0.62], true],
    [0xfbb385, 1.52, [0.48, -0.33, 0.04], false],
    [0xdbe8fc, 0.51, [-0.21, -0.26, 0.4], false]
  ]) {
    const l = new T.DirectionalLight(color, intensity)
    l.position.fromArray(pos)
    scene.add(l, l.target)
    if (depth) {
      l.castShadow = true
      l.shadow.mapSize.setScalar(shadows)
      l.shadow.bias = -0.000041
      l.shadow.normalBias = 0.000176
      l.shadow.radius = 3.6
      Object.assign(l.shadow.camera, {
        near: 0.2,
        far: 1.2,
        left: -0.238,
        right: 0.238,
        top: 0.238,
        bottom: -0.238
      })
      l.shadow.camera.updateProjectionMatrix()
    }
    lights.push(l)
  }
  const studio = new T.Group()
  scene.add(studio)
  function resize(w, h) {
    r.setSize(w, h, false)
    post.size(w, h)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
  }
  function frame({
    azimuth = 0.32,
    pitch = 0.32,
    roll = 0.22,
    span = 0.365,
    focus = [0.046, 0, -0.019]
  } = {}) {
    const c = Math.cos(pitch),
      sn = Math.sin(pitch)
    const h = span / Math.min(1.45, camera.aspect),
      d = h / (2 * Math.tan((camera.fov * Math.PI) / 360))
    camera.position
      .set(Math.sin(azimuth) * c, sn, Math.cos(azimuth) * c)
      .multiplyScalar(d)
      .add(v(...focus))
    camera.up.set(0, 1, 0)
    camera.lookAt(...focus)
    camera.rotateZ(-roll)
    camera.near = Math.max(0.006, d - 0.31)
    camera.far = d + 0.54
    camera.updateProjectionMatrix()
    post.draw(scene, camera)
  }
  return { scene, camera, r, studio, frame, resize }
}
export function prepare(root) {
  root.traverse((m) => {
    if (!m.isMesh) return
    m.castShadow = m.receiveShadow = true
    m.frustumCulled = false
  })
  return root
}
export function sideOnly(gl, side) {
  const root = gl.scene
  const other = side === 'r' ? 'l' : 'r'
  const wrist = root.getObjectByName('hand_' + side)
  const rest = wrist.getWorldPosition(v())
  root.getObjectByName('Shell_' + other)?.traverse((o) => {
    o.visible = false
  })
  root.getObjectByName('Shell_' + side)?.traverse((o) => {
    o.visible = true
  })
  root.position.sub(rest)
  return prepare(root)
}
