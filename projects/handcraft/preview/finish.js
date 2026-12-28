import * as T from 'three'
const { lerp, clamp } = T.MathUtils
function random(seed = 89) {
  let i = seed
  return () => {
    i = (Math.imul(1664525, i) + 1013904223) | 0
    return (i >>> 0) / 4294967296
  }
}
let noiseMap
function noise() {
  if (noiseMap) return noiseMap
  const size = 512,
    r = random(137),
    pix = new Uint8Array(size * size * 4)
  const layers = [4, 8, 16, 32, 64, 128, 256, 512].map((n) => ({
    n,
    a: Float32Array.from({ length: n * n }, () => r())
  }))
  function sample(level, x, y) {
    const { n, a } = layers[level],
      i = (x * n) / size,
      j = (y * n) / size,
      u = Math.floor(i),
      v = Math.floor(j),
      xn = (u + 1) % n,
      yn = (v + 1) % n,
      dx = i - u,
      dy = j - v
    return lerp(lerp(a[v * n + u], a[v * n + xn], dx), lerp(a[yn * n + u], a[yn * n + xn], dx), dy)
  }
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      const k = (j * size + i) * 4
      let p = 0
      for (let l = 0; l < 7; l++) p += sample(l, i, j) * [0.29, 0.235, 0.17, 0.12, 0.085, 0.064, 0.036][l]
      pix[k] = clamp((p - 0.5) * 445 + 128, 0, 255)
      pix[k + 1] = clamp((0.73 * sample(6, i, j) + 0.27 * sample(5, i, j) - 0.475) * 358 + 117, 0, 255)
      pix[k + 2] = Math.round(255 * r())
      pix[k + 3] = 255
    }
  noiseMap = new T.DataTexture(pix, size, size, T.RGBAFormat)
  Object.assign(noiseMap, {
    wrapS: T.RepeatWrapping,
    wrapT: T.RepeatWrapping,
    minFilter: T.LinearMipMapLinearFilter,
    magFilter: T.LinearFilter,
    generateMipmaps: true,
    needsUpdate: true
  })
  return noiseMap
}
const done = new WeakSet()
const leather = [0.127, 0.27, 0.39, 0.185, 0.234, 0.092, 0.164]
const stone = [0.116, 0.245, 0.61, 0.27, 0.166, 0.143, 0.061]
const rubber = [0.112, 0.191, 0.306, 0.127, 0.148, 0.086, 0.089]
const satin = [0.135, 0.072, 0.23, 0.16, 0.11, 0.043, 0.06],
  grip = [0.107, 0.21, 0.52, 0.32, 0.17, 0.086, 0.13],
  steel = [0.163, 0.24, 0.32, 0.21, 0.246, 0.043, 0.72],
  paint = [0.202, 0.18, 0.34, 0.14, 0.147, 0.038, 0.28]
function kind(m) {
  const k = m.name.toLowerCase()
  if (k === 'paper') return [0.073, 0.057, 0.23, 0.16, 0.11, 0.043, 0.05]
  if (k === 'leather') return leather
  if (k === 'stone') return stone
  if (k === 'rubber') return rubber
  if (/porcelain|frost/.test(k)) return satin
  if (/lining|crease|sole/.test(k)) return grip
  if (/titanium|bronze/.test(k) || m.metalness > 0.5) return steel
  return paint
}
const vertex = `
 vec3 gripPos=position;
 vec3 gripN=normal;
 #ifdef USE_INSTANCING
    gripPos=(instanceMatrix*vec4(position,1.)).xyz;
    gripN=mat3(instanceMatrix)*normal;
 #endif
 vec3 scaleM=vec3(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz),length(modelMatrix[2].xyz));
 #ifdef PROP_CONTACT
 vSurface=(modelMatrix*vec4(gripPos,1.)).xyz;
 #endif
 vGrain=gripPos*scaleM;
 vContour=normalize(gripN);
`
const shared = `
 varying vec3 vGrain,vContour;
 #ifdef PROP_CONTACT
 varying vec3 vSurface;
 #endif
`
const fragment = `
 uniform sampler2D uWeave;
 uniform vec4 uBand;
 uniform vec3 uWear;
 #ifdef WRITING_SURFACE
 uniform vec3 uNib;
 #endif
 #ifdef PROP_CONTACT
 uniform vec4 uPads[10];
 #endif

 vec3 layeredGrain(vec3 pt,vec3 w){
   return texture2D(uWeave,pt.yz).rgb*w.x
         +texture2D(uWeave,pt.zx).rgb*w.y
         +texture2D(uWeave,pt.xy).rgb*w.z;
 }
`
const shade = `
 vec3 gn=abs(vContour);
 gn*=gn;gn*=gn;gn/=max(.0001,gn.x+gn.y+gn.z);
 vec3 surf=vGrain/uBand.x;
 vec3 dust=layeredGrain(surf,gn)-.5;
 vec3 spun=layeredGrain(surf*vec3(.28,2.47,1.46)+vec3(.38,.27,.53),gn)-.5;
 float nap=dot(dust,uBand.yzw)+dot(spun,vec3(.085,.17,.11))*uWear.z;
 float stain=smoothstep(.163,.417,-dust.r*.96+spun.r*.64+spun.g*.1);
 float grainRelief=dust.g+.16*dust.b+spun.g*.31*uWear.z;
 diffuseColor.rgb*=vec3(1.+nap)*mix(vec3(1.),vec3(.89,.66,.43),stain*uWear.z);
 diffuseColor.rgb+=vec3(.048,.03,.014)*uWear.z*stain;
 float worn=clamp((dust.r*.39+dust.g*.74+spun.g*.57)*uWear.x+stain*uWear.z*.136,-.24,.25);
 #ifdef PROP_CONTACT
 float contact=0.;
 for(int i=0;i<10;i++){
   vec3 dist=vSurface-uPads[i].xyz;
   float force=uPads[i].w;
   float shade=1.-smoothstep(.000018,.000316+.00012*force,dot(dist,dist));
   contact=max(contact,shade*shade*(.31+.28*force));
 }
 diffuseColor.rgb*=1.-contact;
 worn+=.15*contact;
 #endif
 #ifdef WRITING_SURFACE
 vec2 dPen=(vGrain.xy-uNib.xy)*1000.;
 float radiusSq=dot(dPen,dPen);
 float hollow=exp(-.92*radiusSq);
 float dent=exp(-.19*radiusSq);
 vec3 pulp=texture2D(uWeave,vGrain.xy*vec2(23.,3.6)).rgb-.5;
 float width=max(fwidth(vGrain.y),.00012);
 float ruling=abs(mod(vGrain.y+.0145+.009,.018)-.009);
 float lines=1.-smoothstep(.00004,width,ruling);
 float margin=1.-smoothstep(.00007,max(fwidth(vGrain.x),.00012),abs(vGrain.x+.051));
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.39,.45,.46),.48*lines);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.71,.23,.10),.59*margin);
 diffuseColor.rgb*=1.+.13*pulp.g+.057*pulp.b+.04*pulp.r;
 diffuseColor.rgb*=1.-uNib.z*(.36*hollow+.083*dent);
 grainRelief+=pulp.g*.42-uNib.z*2.4*dent;
 #endif
 #ifdef RUBBER
 vec2 tread=vec2(atan(vGrain.z,vGrain.x)*6.3661977,vGrain.y*290.);
 vec2 ridges=vec2(tread.x+tread.y,tread.x-tread.y);
 float crisp=1.-smoothstep(.28,.95,length(fwidth(ridges)));
 vec2 knots=smoothstep(vec2(.025),vec2(.15),abs(fract(ridges)-.5));
 float diamond=(knots.x*knots.y-.683)*crisp;
 diffuseColor.rgb*=1.+diamond*.54;
 grainRelief+=diamond*2.6;
 worn-=diamond*.08;
 #endif
 #ifdef LEATHER
 vec3 pebble=layeredGrain(surf*.47,gn);
 float grain=smoothstep(.18,.72,pebble.g);
 float cell=grain-.55;
 grainRelief+=cell*1.75;
 diffuseColor.rgb*=1.+cell*.225;
 worn-=cell*.12;
 #endif
 #ifdef STONE
 float grit=layeredGrain(surf*1.49,gn).b-.5;
 float chalk=smoothstep(.061,.461,dust.r*.67+spun.g*.32+grit*.20);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.88,.68,.45),chalk*.23);
 grainRelief+=.87*grit;
 worn+=chalk*.119;
 #endif
`
const bump = `
 vec3 gx=dFdx(-vViewPosition),gy=dFdy(-vViewPosition);
 vec3 across=cross(gy,normal),along=cross(normal,gx);
 float det=dot(gx,across);
 float fall=1.-smoothstep(.00032,.0017,max(length(gx),length(gy)));
 vec3 tilt=across*dFdx(grainRelief)+along*dFdy(grainRelief);
 normal=normalize(normal-sign(det)*fall*uWear.y*tilt*(.00033/max(abs(det),.000000032)));`
function coat(m, prop, pads) {
  if (!m?.isMeshStandardMaterial || done.has(m) || m.transparent) return
  done.add(m)

  const spec = kind(m)
  const band = new T.Vector4(...spec.slice(0, 4)),
    wear = new T.Vector3(...spec.slice(4))

  const kindFlag = m.userData.nib
    ? 'WRITING_SURFACE'
    : spec === leather
      ? 'LEATHER'
      : spec === stone
        ? 'STONE'
        : spec === rubber
          ? 'RUBBER'
          : null
  if (kindFlag) m.defines[kindFlag] = 1
  if (prop) m.defines.PROP_CONTACT = 1
  m.customProgramCacheKey = () => [kindFlag, prop].join('-')
  m.onBeforeCompile = (s) => {
    if (m.userData.nib) s.uniforms.uNib = { value: m.userData.nib }
    if (prop) s.uniforms.uPads = { value: pads }
    Object.assign(s.uniforms, { uWeave: { value: noise() }, uBand: { value: band }, uWear: { value: wear } })
    s.vertexShader =
      shared + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + vertex)
    s.fragmentShader =
      shared +
      fragment +
      s.fragmentShader
        .replace('#include <color_fragment>', '#include <color_fragment>\n' + shade)
        .replace(
          '#include <roughnessmap_fragment>',
          '#include <roughnessmap_fragment>\n roughnessFactor=clamp(roughnessFactor+worn,.135,1.);'
        )
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + bump)
  }
  m.needsUpdate = true
}
export function surfaceFinish(studio, actors) {
  const pads = Array.from({ length: 10 }, () => new T.Vector4(10, 10, 10, 0))
  const skin = new Set()
  for (const a of Object.values(actors)) {
    for (const mesh of a.shell.children) skin.add(mesh.material)
  }
  return () => {
    let i = 0
    for (const a of Object.values(actors)) {
      if (!a.shell.visible) continue
      for (const joint of a.tips) {
        const pad = pads[i++]
        pad.set(0.012, 0, a.side === 'r' ? -0.0035 : 0.0035, 1).applyMatrix4(joint.matrixWorld)
        pad.w = joint.userData.pressure ?? 0
      }
    }
    while (i < pads.length) pads[i++].set(10, 10, 10, 0)
    studio.traverseVisible((o) => {
      if (!o.isMesh || o.userData.marking) return
      const prop = !o.isSkinnedMesh && !skin.has(o.material)
      if (Array.isArray(o.material)) for (const m of o.material) coat(m, prop, pads)
      else coat(o.material, prop, pads)
    })
  }
}
