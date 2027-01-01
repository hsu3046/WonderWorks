// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { Float32BufferAttribute, Vector3, type BufferGeometry } from 'three'

// The membrane and the thorax share vertices in the imported mesh. Extract
// the thin sheet by its two elevations, retaining all original vertex IDs
// so the body still addresses the same precomputed occlusion samples.
// The wing is a closed slab. It thickens toward the hinge, where the
// underside drops away from the plane of the upper face.
const a = new Vector3(),
  b = new Vector3(),
  c = new Vector3()
export function separateWings(source: BufferGeometry) {
  const p = source.getAttribute('position'),
    index = source.index!
  const wing: number[] = [],
    solid: number[] = []
  for (let j = 0; j < index.count; j += 3) {
    const triangle = [index.getX(j), index.getX(j + 1), index.getX(j + 2)]
    const x = triangle.reduce((v, i) => v + p.getX(i), 0) / 3
    const y = Math.abs(triangle.reduce((v, i) => v + p.getY(i), 0) / 3)
    const shoulder = x < -0.08 ? 0.067 : 0.099 + 0.32 * x
    const sheet = triangle.every((i) => Math.abs(p.getZ(i) - 0.1854) < 0.0097)
    a.fromBufferAttribute(p, triangle[0])
    b.fromBufferAttribute(p, triangle[1]).sub(a)
    c.fromBufferAttribute(p, triangle[2]).sub(a)
    const facing = b.cross(c).normalize().z,
      down = facing < -0.5
    const slab = triangle.every((i) => p.getZ(i) > 0.15 && p.getZ(i) < 0.1951)
    // The crease behind the thorax lies at the same height as the wing.
    const crease = x > -0.105 && y < 0.09
    const upper = sheet && x < 0.151
    const under = slab && x < 0.125 && (down || y > 0.185)
    // Upright facets beside the thorax are the socket, not the film.
    const socket = Math.abs(facing) < 0.6 && y < shoulder + 0.03
    const part = y > shoulder && !crease && !socket && (upper || under) ? wing : solid
    part.push(...triangle)
  }
  if (!wing.length) throw Error('Housefly membrane could not be located')
  const membrane = source.clone()
  // Front layers first. The film writes depth, so the facets of the joint
  // below it do not show through as dark splinters.
  const height = (n: number) => p.getZ(wing[n]) + p.getZ(wing[n + 1]) + p.getZ(wing[n + 2])
  const order = Array.from({ length: wing.length / 3 }, (_, n) => n * 3).sort((m, n) => height(n) - height(m))
  membrane.setIndex(order.flatMap((n) => wing.slice(n, n + 3)))
  const body = source.clone()
  body.setIndex(solid)
  // 1 along the weld to the thorax, fading over a short strip. The film takes
  // on the colour of the cuticle there, so the irregular triangles of the
  // seam do not show.
  const key = (i: number) => [p.getX(i), p.getY(i), p.getZ(i)].map((v) => v.toFixed(5)).join()
  const inside = new Set(solid.map(key)),
    film = [...new Set(wing)]
  const weld = film.filter((i) => inside.has(key(i)))
  const hinge = new Float32Array(p.count)
  for (const i of film) {
    a.fromBufferAttribute(p, i)
    let near = 1
    for (const j of weld) near = Math.min(near, a.distanceTo(b.fromBufferAttribute(p, j)))
    hinge[i] = Math.max(0, 1 - near / 0.034)
  }
  membrane.setAttribute('hinge', new Float32BufferAttribute(hinge, 1))
  return { membrane, body }
}

export const flyWing = `
  float vein(float delta,float r,float blur){
    return 1.-smoothstep(max(0.,r-blur*.43),r+blur*.54,abs(delta));
  }
  // Branching longitudinal veins and cross-veins in specimen coordinates.
  vec4 film(vec3 point,vec3 source,float gloss,vec3 reflection,float root){
    float u=.115-point.x;
    float y=abs(point.y);
    float a=.165+u*.67-.066*smoothstep(.29,.54,u);
    float b=.159+u*.385+.022*smoothstep(.24,.49,u);
    float c=.151+.193*u+.057*smoothstep(.38,.59,u);
    float d=.137+.056*u+.024*smoothstep(.32,.55,u);
    float e=.13-.24*u;
    float blur=clamp(fwidth(y)+.45*fwidth(u),.0001,.006);
    float lines=vein(y-a,.0026,blur);
    lines+=vein(y-b,.0022,blur);
    lines+=vein(y-c,.0024,blur);
    lines+=vein(y-d,.0015,blur);
    lines+=vein(y-e,.0015,blur);
    if(y>b&&y<a)lines+=vein(u-.311+(y-b)*.36,.0015,blur);
    if(y>c&&y<b)lines+=vein(u-.444-(y-c)*.53,.0016,blur);
    if(y>d&&y<c)lines+=vein(u-.252-(y-d)*.29,.0014,blur);
    if(y>e&&y<d)lines+=vein(u-.19+(y-e)*.36,.0012,blur);
    lines+=vein(y-mix(a,b,.51),.0014,blur)*smoothstep(.22,.31,u);
    lines=min(1.,lines)*(.95-.36*smoothstep(.002,.01,blur));
    float rim=1.-smoothstep(.36,.88,abs(gloss));
    float speck=noise(point.xy*214.);
    vec3 membrane=mix(vec3(.8,.805,.71),source,.43);
    membrane+=sin(vec3(0.,2.,4.)+gloss*13.+y*22.+speck*.6)*.076;
    membrane+=.39*pow(max(0.,reflection.z),7.);
    vec3 tone=mix(membrane,vec3(.245,.144,.063)+.104*speck,lines);
    float opacity=.34+.33*rim+.52*lines;
    float base=smoothstep(.1,.7,root);
    return vec4(mix(tone,source*(.5+.3*max(0.,reflection.z))+.03*speck,base),mix(opacity,1.,base));
  }
`
