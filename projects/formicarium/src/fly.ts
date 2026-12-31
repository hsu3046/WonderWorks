// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import type { BufferGeometry } from 'three'

// The membrane and the thorax share vertices in the imported mesh. Extract
// the thin sheet by its two elevations, retaining all original vertex IDs
// so the body still addresses the same precomputed occlusion samples.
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
    const part = sheet && x < 0.151 && y > shoulder ? wing : solid
    part.push(...triangle)
  }
  if (!wing.length) throw Error('Housefly membrane could not be located')
  const membrane = source.clone()
  membrane.setIndex(wing)
  const body = source.clone()
  body.setIndex(solid)
  return { membrane, body }
}

export const flyWing = `
  float vein(float delta,float r,float blur){
    return 1.-smoothstep(max(0.,r-blur*.43),r+blur*.54,abs(delta));
  }
  // Branching longitudinal veins and cross-veins in specimen coordinates.
  vec4 film(vec3 point,vec3 source,float gloss,vec3 reflection){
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
    return vec4(mix(membrane,vec3(.245,.144,.063)+.104*speck,lines),.34+.33*rim+.52*lines);
  }
`
