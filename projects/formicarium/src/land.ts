// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  Sphere,
  Vector3,
} from 'three'
import { LEFT, RIGHT, BOTTOM, TOP, W, ppm, Terrain } from './world'
import { common, type Light } from './light'
import type { Library } from './library'

const soilVertex = `
  varying vec3 surface;
  varying vec3 slope;
  varying float cap;
  attribute float edge;
  uniform float ceiling;
  void main(){
    vec3 p=position;
    cap=edge;
    slope=normal;
    if(ceiling>.5){
      float f=-p.z-1.89;
      float rough=.137*sin(position.x*2.3+position.y*.54)+.089*cos(position.y*3.65+position.x*.74);
      float thick=.283+.22*cos(position.x*.776+position.y*.43)+rough;
      float factor=smoothstep(-.3,1.94,f);
      p.z=-1.89+f*.657-factor*thick;
      slope=vec3(slope.xy-vec2(.21*cos(position.x*2.3+position.y*.54),-.29*sin(position.y*3.65+position.x*.74))*factor,-slope.z*1.51);
    }
    surface=p;
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
  }
`

const soilFragment =
  common +
  `
  varying vec3 surface,slope;
  varying float cap;
  uniform sampler2D grains,grainN,mud,mudN,sand,sandN;
  uniform float ceiling;
  vec3 projections(sampler2D tex,vec3 p,vec3 w) {
    return texture2D(tex,p.xy).rgb*w.z + texture2D(tex,p.zy).rgb*w.x
      +texture2D(tex,p.xz).rgb*w.y;
  }
  vec3 bump(sampler2D tex,vec3 p,vec3 w,vec3 n) {
    vec3 a=texture2D(tex,p.xy).rgb*2.-1.;
    vec3 b=texture2D(tex,p.zy).rgb*2.-1.;
    vec3 c=texture2D(tex,p.xz).rgb*2.-1.;
    a.z*=sign(n.z);b.z*=sign(n.x);c.z*=sign(n.y);
    return a*w.z + b.zyx*w.x + c.xzy*w.y;
  }
  void main() {
    vec3 p=surface;
    vec2 st=fieldUV(p.xy);
    vec3 scan=texture2D(relief,centreUV(p.xy)).rgb;
    vec3 n=normalize(slope);
    vec3 w=abs(n);w*=w;w*=w;w/=dot(w,vec3(1.));
    float d=scan.g*16.-4.;
    if(ceiling>.5 && (d<-.3)) discard;
    float fine=noise(p.xy*1.37+p.z*.38);
    float coarse=noise(p.xy*vec2(.064,.24)+p.z*.12);
    float warp=.9*sin(p.x*.09+.2)+.41*sin(p.x*.23);
    float layer=p.y+warp+coarse*1.95+.23*fine+.47*sin(.055*p.x+.45*p.y);
    float humus=smoothstep(18.5,34.,layer);
    vec3 a=p*.021+vec3(.16,.2,.0);
    vec3 g=projections(grains,a,w);
    vec3 b=projections(mud,p*.011+vec3(.125,.083,.13),w);
    vec3 s=texture2D(sand,p.xy*.033+p.z*.022).rgb;
    float cave=mix(smoothstep(.13,1.28,d),smoothstep(-.63,1.72,d),antEye);
    float blend=.41+.4*coarse;
    float strata=noise(vec2(p.x*.07,layer*.57)+fine*.032);
    float macroBed=noise(vec2(p.x*.037,layer*.096));
    float mottling=noise(p.xy*.52+p.z*.15);
    float gritMask=smoothstep(.035,.78,coarse*.53+macroBed*.41+.32*strata-.24*humus);
    vec3 matrix=mix(b,g,.38*gritMask);
    vec3 bed=matrix*(.72+.21*macroBed+.119*coarse+.11*strata+.11*fine);
    bed*=vec3(1.,1.013,1.078);
    bed*=1.+.16*smoothstep(.66,.93,strata)*smoothstep(.38,.72,coarse);
    bed*=mix(vec3(1.04,1.05,1.09),vec3(.48,.51,.44),humus);
    float ochre=smoothstep(-24.,-17.,layer)-smoothstep(-10.,4.,layer);
    float sandbank=smoothstep(2.,6.,layer)-smoothstep(11.,19.,layer);
    bed*=mix(vec3(.8,.72,.68),vec3(1.1,1.,1.),ochre*.7+sandbank*.6+gritMask*.31);
    bed*=mix(1.,.68,smoothstep(29.,43.,-p.y));
    bed*=mix(vec3(.67,.61,.6),vec3(1.24,1.18,1.19),s.r+.28*mottling);
    vec3 passage=mix(g,b,.16+.14*coarse);
    passage*=mix(vec3(.94,.844,.86),vec3(1.24,1.22,1.26),s);
    passage*=.97+.16*fine+.14*coarse;
    bed=pow(bed,vec3(.9,.914,.94))*vec3(.748,.79,.79);
    // The packed earth against the plate is dark and damp. Floor grains
    // in the polished open galleries are finer, with a warmer diffuse return.
    float rim=1.-smoothstep(.08,.91,abs(d-.31));
    bed*=mix(vec3(.764,.786,.813),vec3(1.),max(antEye,cap));
    passage*=mix(vec3(1.066,1.104,1.096),vec3(1.,1.037,1.08),antEye);
    vec3 pigment=mix(bed,passage,cave);
    pigment*=1.-cap*.29;
    vec3 detail=bump(grainN,a,w,n);
    vec3 chunk=texture2D(mudN,p.xy*.011+vec2(.125,.083)).xyz*2.-1.;
    vec3 grit=texture2D(sandN,p.xy*.25+p.z*.1).xyz*2.-1.;
    float macro=max(antEye,smoothstep(1.2,4.,humanZoom));
    vec3 fineN=bump(mudN,p*.118+vec3(.53,.17,.06),w,n);
    vec3 nn=normalize(n*.95+detail*.47+vec3((chunk.xy*.57*blend+grit.xy*.34)*w.z,0.)+macro*.45*(fineN-n));
    // Use a second scale from the gravel scan in the first few millimetres
    // of vision. Following the surface projections keeps it on vertical walls.
    if(antEye>.5){
      float detail=1.-smoothstep(2.,7.,length(cameraPosition-p));
      vec3 micro=projections(grains,p*.395+vec3(.75,.08,.28),w);
      vec3 ridge=bump(grainN,p*.395+vec3(.75,.08,.28),w,n);
      float fineSand=noise((p.xy+p.z*vec2(.44,.87))*84.);
      pigment*=1.+detail*(clamp(micro.g-.44,-.21,.25)*.61+.112*(fineSand-.5));
      nn=normalize(nn+.4*detail*(ridge-n));
    }
    float diff=dot(beam,nn);
    float sky=mix(scan.b,1.,cap);
    float key=max(0.,diff*.85+.15);
    float shade=leafShadow(p.xy);
    vec3 light=vec3(.49,.474,.47)*(.58+sky*.45)+vec3(.98,.958,.93)*key*(.21+sky*.77);
    float edgeAO=mix(.67,1.,smoothstep(0.,2.1,d));
    light*=mix(1.,mix(.76,1.06,sky)*edgeAO,cave);
    light*=mix(1.,.72,antEye);
    if(antEye>.5){
      float junction=smoothstep(.12,1.64,d);
      light=mix(vec3(.33,.302,.283)*(.78+.26*fine+.19*coarse),light,junction);
    }
    light*=mix(1.,1.06,smoothstep(-45.,10.,p.y));
    light*=mix(shade,1.,cave*.53);
    light*=1.-(1.-antEye)*.193*rim*(1.-.64*key);
    light*=1.-(1.-antEye)*.058*smoothstep(.82,1.,abs(p.x)/96.);
    vec3 eye=cameraPosition-p;
    vec3 ray=normalize(eye);
    if(antEye>0.) {
      float pool=1./(1.+.022*dot(eye,eye));
      float spot=.18+.82*max(dot(nn,ray),0.);
      light+=antEye*vec3(.39,.325,.252)*pool*spot;
      light+=antEye*vec3(.14,.105,.087)*(.44+max(0.,dot(nn,normalize(beam+vec3(0.,0.,1.)))));
      if(ceiling>.5) light*=.91+sky*.21;
      float opening=min(min(abs(p.x+66.),abs(p.x+9.)),abs(p.x-69.));
      float spill=smoothstep(21.,34.,p.y)*(1.-smoothstep(2.5,6.9,opening));
      light+=vec3(.87,.91,.63)*spill*(.34+.9*max(0.,nn.y)+.29*fine);
    }
    float shadows=texture2D(staticMap,st).r;
    shadows*=pow(texture2D(supportMap,centreUV(p.xy)).g,1.8);
    shadows=mix(1.,shadows,smoothstep(.02,.54,n.z)*(1.-cap));
    vec3 color=pigment*light*(.19+.81*shadows);
    color+=vec3(.068,.046,.023)*cave*(1.-antEye)*(.35+.65*fine)*shadows;
    // At ground level resolve individual mineral grains.
    vec3 macroColor=projections(mud,p*.118+vec3(.53,.17,.06),w);
    color*=mix(vec3(1.),vec3(.51)+macroColor*vec3(1.07,1.36,1.84),.25+.51*macro);
    if(ceiling>.5){
      float glass=smoothstep(1.66,4.78,d+fine*.58+coarse*.79);
      vec3 reflection=textureLod(environment,vec2(.32,.53)+ray.xy*.12,4.1).rgb;
      float haze=.56*noise(p.xy*.132)+.23*noise(p.xy*.49)+.21*fine;
      vec3 topsoil=mix(b*.4,reflection*vec3(.82,.64,.5)+vec3(.19,.12,.07),smoothstep(.25,.74,haze));
      topsoil*=.75+.56*macroColor;
      color=mix(color,topsoil,glass*.72);
    }
    if(antEye>.01) {
      vec3 chips=projections(grains,p*.249+vec3(.29,.06,.45),w);
      color*=vec3(.59,.6,.62)+chips*vec3(.73,.93,1.12);
      vec3 flakes=smoothstep(vec3(.77),vec3(.89),chips.rgb);
      color+=.11*flakes*max(0.,dot(nn,beam))*(.51+.49*sky);
      color*=.88+.136*smoothstep(-1.72,2.,p.z+4.);
    }
    float h=pow(max(0.,dot(nn,normalize(ray+beam))),32.);
    color+=vec3(.117,.099,.081)*h*sky*shadows;
    gl_FragColor=vec4(finish(color,p),1.);
  }
`

// Relief chunks are culled separately at ant height. Across a shared
// edge every other sample of the source scan is always retained.
function patch(field: Terrain, x0: number, y0: number, width: number, height: number) {
  const step = 0.25
  const nx = Math.round(width / step),
    ny = Math.round(height / step)
  const points: number[] = [],
    normals: number[] = [],
    edges: number[] = [],
    faces: number[] = []
  const ids = new Int32Array((nx + 1) * (ny + 1)).fill(-1)
  function put(i: number, j: number) {
    const key = i + j * (nx + 1)
    if (ids[key] >= 0) return ids[key]
    const x = x0 + i * step,
      y = Math.min(y0 + j * step, field.top(x))
    const z = field.height(x, y),
      index = points.length / 3
    points.push(x, y, z)
    const u = field.height(x - 0.19, y) - field.height(x + 0.19, y)
    const v = field.height(x, y - 0.19) - field.height(x, y + 0.19)
    const l = Math.hypot(u, v, 0.38)
    normals.push(u / l, v / l, 0.38 / l)
    edges.push(0)
    ids[key] = index
    return index
  }
  for (let j = 0; j < ny; j += 4)
    for (let i = 0; i < nx; i += 4) {
      const x = x0 + (i + 2) * step,
        y = y0 + (j + 2) * step
      if (y > field.top(x) + 1.5) continue
      const d = field.clearance(x, y)
      if ((d > -1.85 && d < 2.55) || y > 30) {
        for (let v = j; v < j + 4; v++)
          for (let u = i; u < i + 4; u++) {
            const a = put(u, v),
              b = put(u + 1, v),
              c = put(u + 1, v + 1),
              e = put(u, v + 1)
            faces.push(a, b, c, a, c, e)
          }
      } else {
        // Flat ground can use a fan, preserving all fine boundary vertices.
        const p = put(i + 2, j + 2)
        for (let k = 0; k < 4; k++)
          faces.push(
            p,
            put(i + k, j),
            put(i + k + 1, j),
            p,
            put(i + 4, j + k),
            put(i + 4, j + k + 1),
            p,
            put(i + 4 - k, j + 4),
            put(i + 3 - k, j + 4),
            p,
            put(i, j + 4 - k),
            put(i, j + 3 - k),
          )
      }
    }
  const top = build(points, normals, edges, faces)
  // The front face of the packed soil can never be seen through the
  // tunnel ceiling. Share the position buffers, with tighter index lists
  // and culling bounds for the two internal faces.
  const caves = Array.from({ length: 16 }, () => [] as number[])
  for (let k = 0; k < faces.length; k += 3) {
    const a = 3 * faces[k],
      b = 3 * faces[k + 1],
      c = 3 * faces[k + 2]
    if (Math.max(-points[a + 2], -points[b + 2], -points[c + 2]) < 0.94) continue
    const x = (points[a] + points[b] + points[c]) / 3 - x0
    const y = (points[a + 1] + points[b + 1] + points[c + 1]) / 3 - y0
    const i = Math.min(3, Math.max(0, Math.floor((x * 4) / width)))
    const j = Math.min(3, Math.max(0, Math.floor((y * 4) / height)))
    caves[i + j * 4].push(faces[k], faces[k + 1], faces[k + 2])
  }
  const tiles: BufferGeometry[] = []
  for (let k = 0; k < 16; k++) {
    if (!caves[k].length) continue
    const g = new BufferGeometry()
    for (const [name, attr] of Object.entries(top.attributes)) g.setAttribute(name, attr)
    g.setIndex(caves[k])
    g.boundingSphere = new Sphere(
      new Vector3(x0 + (((k % 4) + 0.5) * width) / 4, y0 + ((Math.floor(k / 4) + 0.5) * height) / 4, -3),
      5.73,
    )
    tiles.push(g)
  }
  return { top, tiles }
}
function build(p: number[], n: number[], e: number[], i: number[]) {
  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(p, 3))
  geo.setAttribute('normal', new Float32BufferAttribute(n, 3))
  geo.setAttribute('edge', new Float32BufferAttribute(e, 1))
  geo.setIndex(i)
  geo.computeBoundingSphere()
  return geo
}

/** Rolled top edge of the earth and the ground plane behind the exits. */
function crown(field: Terrain) {
  const points: number[] = [],
    indices: number[] = [],
    edge: number[] = []
  const nx = (W - 1) / 2
  for (let j = 0; j <= 24; j++)
    for (let i = 0; i <= nx; i++) {
      const x = LEFT + (i * 2) / ppm,
        t = j / 24
      const y =
        field.top(x) + t * (0.38 + Math.sin(x * 0.38 + t * 7) * 0.35 + Math.sin(x * 3 + t * 6.4) * 0.11)
      const f = field.height(x, field.top(x))
      points.push(x, y, f * (1 - t) - t * 15)
      edge.push(t)
      if (i > 0 && j > 0) {
        const c = j * (nx + 1) + i,
          b = c - nx - 1
        indices.push(b - 1, b, c, b - 1, c, c - 1)
      }
    }
  const geo = build(points, Array(points.length).fill(0), edge, indices)
  geo.computeVertexNormals()
  return geo
}

export function landscape(lib: Library, world: Terrain, light: Light) {
  const t = lib.textures
  function soil(ceiling: number) {
    return new ShaderMaterial({
      vertexShader: soilVertex,
      fragmentShader: soilFragment,
      uniforms: {
        ...light,
        ceiling: { value: ceiling },
        grains: { value: t.gravelly_sand },
        grainN: { value: t['gravelly_sand-n'] },
        mud: { value: t.brown_mud_dry },
        mudN: { value: t['brown_mud_dry-n'] },
        sand: { value: t.damp_sand },
        sandN: { value: t['damp_sand-n'] },
      },
      side: ceiling ? 1 : 0,
    })
  }
  const land = new Group(),
    roof = new Group()
  const earth = soil(0),
    lip = soil(1)
  for (let y = BOTTOM; y < TOP; y += 22)
    for (let x = LEFT; x < RIGHT; x += 24) {
      const g = patch(world, x, y, 24, 22)
      land.add(new Mesh(g.top, earth))
      for (const t of g.tiles) roof.add(new Mesh(t, earth), new Mesh(t, lip))
    }
  const surface = new Mesh(crown(world), earth)
  const sky = new Mesh(
    new PlaneGeometry(2, 2),
    new ShaderMaterial({
      vertexShader: `
      varying vec2 vUv;
      varying vec3 ray;
      void main(){
        vUv=uv;
        vec4 v=inverse(projectionMatrix)*vec4(position.xy,1.,1.);
        ray=(vec4(v.xyz,0.)*viewMatrix).xyz;
        gl_Position=vec4(position.xy,.99999,1.);
      }`,
      fragmentShader:
        common +
        `
      varying vec2 vUv;
      varying vec3 ray;
      uniform sampler2D trees;
      void main(){
        if(antEye>.5){
          // Project a patch of sunlit canopy onto the narrow opening.
          // Sampling the upper pole of the panorama directly would pull
          // every tree into a single point at the centre of the shaft.
          vec3 v=normalize(ray);
          vec2 uv=vec2(.574+cameraPosition.x*.0018,.293)
            +vec2(v.x*.208,-v.z*.248)/(1.+max(v.y,0.)*.38);
          vec3 canopy=textureLod(trees,uv,2.88).rgb;
          vec3 green=canopy*canopy*vec3(1.113,1.162,.917)+vec3(.038,.057,.026);
          green+=vec3(1.,.955,.78)*smoothstep(.14,.97,v.y)*.079;
          float exitLight=smoothstep(.03,.77,v.y)*smoothstep(4.,24.,cameraPosition.y);
          gl_FragColor=vec4(mix(vec3(.12,.085,.051),green,exitLight),1.);
          return;
        }
        vec2 p=vUv;
        vec2 uv=vec2(.557,.484)+vec2(.43,-.317)*(p-.5)+cameraPosition.xy*.00034;
        vec3 c=textureLod(trees,uv,3.3).rgb;
        c=c*c*vec3(.82,.9,.58)+vec3(.035,.042,.015);
        c*=mix(.18,1.04,smoothstep(.54,.89,p.y));
        c*=1.-.63*length(p-.5);
        c+=vec3(.041,.034,.012);
        gl_FragColor=vec4(c,1.);
      }`,
      uniforms: light,
      depthWrite: false,
    }),
  )
  sky.frustumCulled = false
  sky.renderOrder = -100
  return { land, roof, sky, surface }
}
