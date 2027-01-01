// SPDX-License-Identifier: GPL-3.0-only
import {
  AdditiveBlending, BufferGeometry, CustomBlending, Float32BufferAttribute, InstancedMesh, Matrix4,
  OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, Points, Scene, ShaderMaterial, Sphere, Vector3, type Frustum, type Texture,
} from 'three'
import { leak, random, type Plan } from './maze.ts'
import type { Lamp } from './lights'
import { matrix } from './mason'

// The body of a flame hides what stands behind it. Its halo is a second sheet
// that only adds light, drawn closer to the eye so that a wall or pier beside
// the cup never cuts a straight edge through it.
const fireVertex = /* glsl */`
  varying vec2 p;
  varying float offset, fade, kind, tall;
  uniform float gems;
  void main() {
    vec3 center = instanceMatrix[3].xyz;
    vec3 V = cameraPosition - center;
    vec3 right = normalize(vec3(V.z,0.,-V.x));
    float size = instanceMatrix[0].x;
    kind = instanceMatrix[1].y;
    tall = step(1.,size);
    vec3 point = center + (position.x*right+vec3(0.,position.y,0.))*size;
    // A cross section stays visible when looking straight into a fire cup.
    point -= normalize(vec3(V.x,.001,V.z))*clamp(V.y,-1.,1.)*position.y*.12;
    p = position.xy;
    offset = dot(center.xz,vec2(3.19,.71));
    fade = 1. - smoothstep(14.,23.,length(V));
    gl_Position = projectionMatrix * viewMatrix * vec4(point,1.);
    #ifdef HALO
      vec3 toEye = cameraPosition-point;
      float d = length(toEye);
      vec4 near = projectionMatrix * viewMatrix * vec4(point+toEye/d*min(.56,d*.45),1.);
      gl_Position.z = near.z/near.w*gl_Position.w;
    #else
      if(kind>.5 || gems>.5) gl_Position = vec4(2.,2.,2.,1.);
    #endif
  }
`
const haloFragment = /* glsl */`
  varying vec2 p;
  varying float offset, fade, kind, tall;
  uniform float clock, gems;
  uniform sampler2D noiseMap;
  void main() {
    float r = length(p);
    if(kind>.5 || gems>.5) {
      vec3 color = abs(kind-1.)<.2 ? vec3(.052,.89,.863):vec3(1.,.41,.088);
      float flicker = .95+.08*sin(clock*1.26+offset);
      float aura = (.475*exp(-r*5.)+.143*exp(-r*2.57)) * (1.-smoothstep(.73,1.25,r));
      gl_FragColor = vec4(color*aura*fade*flicker,1.);
      return;
    }
    r = length(p-vec2(0.,.04));
    vec3 n = texture2D(noiseMap,vec2(offset,clock*.21)).rgb-.5;
    vec3 glow = vec3(1.,.255,.026) * (.2*exp(-3.6*r)+.1*exp(-2.1*r));
    glow *= 1.-smoothstep(.5,1.2,r);
    gl_FragColor = vec4(glow*(.95+.24*n.x+.16*n.y)*fade,1.);
  }
`

// A few tongues share one root. The slow eddy leans them together, faster
// ones pinch them, and narrow streaks climb and split the upper half apart.
const fireFragment = /* glsl */`
  varying vec2 p;
  varying float offset, fade, kind, tall;
  uniform float clock;
  uniform sampler2D noiseMap;
  void main() {
    float y = p.y + mix(.215,.165,tall);
    if(y<-.05 || y>1.05 || abs(p.x)>.5) discard;
    float t = clock*.93;
    float h = max(0.,y);
    vec3 a = texture2D(noiseMap,vec2(offset+p.x*.16,h*.19-t*.24)).rgb-.5;
    vec3 b = texture2D(noiseMap,vec2(p.x*.52-offset,h*.34-t*.47)+a.xy*.05).rgb-.5;
    float x = p.x + (a.x*1.1+a.y*.5)*h*.62 + b.x*(.035+h*.17);
    vec3 c = texture2D(noiseMap,vec2(x*1.25+offset*.3,h*.43-t*.66)).rgb-.5;
    float top = .79+a.z*.42+b.z*.16;
    float k = h/top;
    float width = mix(.27,.33,tall)*(.49+.96*k)*max(0.,1.-k);
    float body = 1. - abs(x)/max(.012,width);
    float v = body*(1.-.24*k) + (c.x*1.15+b.y*.9)*(.16+1.5*k);
    v -= smoothstep(.72,1.,k)*.7;
    v *= smoothstep(-.045,.05,y+c.y*.05);
    float cover = smoothstep(.02,.27,v)*(1.-smoothstep(.97,1.14,k));
    if(cover<.004) discard;
    float heat = v*(1.-.42*k) + .18*exp(-h*7.);
    vec3 flame = mix(vec3(.69,.075,.004),vec3(1.,.31,.018),smoothstep(.04,.27,heat));
    flame = mix(flame,vec3(1.,.64,.1),smoothstep(.22,.5,heat));
    flame = mix(flame,vec3(1.,.9,.5),smoothstep(.47,.85,heat));
    flame *= .93+.3*c.z;
    // Thin where it leaves the fuel and where a tip breaks away.
    float solid = cover*mix(.93,.6,smoothstep(.45,1.,k))*(.55+.45*smoothstep(-.02,.13,y));
    gl_FragColor = vec4(flame*(solid+cover*.13),solid)*fade;
  }
`

export function createFire(scene: Scene, plan: Plan, lamps: Lamp[], clock: {value:number}, noise: Texture, gems: {value:number}) {
  const fires = lamps.filter(l => l.fire)
  const uniforms = {clock,gems,noiseMap:{value:noise}}
  const plane = new PlaneGeometry(2.56,2.56)
  const halo = new InstancedMesh(plane,new ShaderMaterial({
    uniforms, blending:AdditiveBlending, transparent:true, depthWrite:false, defines:{HALO:1},
    vertexShader:fireVertex, fragmentShader:haloFragment,
  }),fires.length)
  const sheet = new InstancedMesh(plane,new ShaderMaterial({
    uniforms, transparent:true, depthWrite:false,
    blending:CustomBlending, blendSrc:OneFactor, blendDst:OneMinusSrcAlphaFactor,
    vertexShader:fireVertex, fragmentShader:fireFragment,
  }),fires.length)
  halo.instanceMatrix = sheet.instanceMatrix
  const transforms = fires.map(l=>matrix([l.x,l.y-.02,l.z], undefined,[l.fire,l.gem,l.fire]))
  sheet.frustumCulled = halo.frustumCulled = false
  sheet.renderOrder = 4
  halo.renderOrder = 4.5
  scene.add(sheet,halo)
  const rng = random(plan.seed+23)
  const positions: number[] = [], params: number[] = []
  const clusters = lamps.filter(l=>l.fire || l.power < -10)
  for (const l of clusters) {
    const sparks = l.fire !== 0
    if (l.gem) continue
    for (let j = 0; j < (sparks ? 26 : 102); ++j) {
      const spread = sparks ? .21 : 2.4
      positions.push(l.x+(rng()-.5)*spread,sparks ? l.y : rng()*4.5,l.z+(rng()-.5)*spread)
      params.push(rng(),rng(),rng(),sparks ? 1 : 0)
    }
  }
  for(const well of plan.pieces) {
    if(well.kind!=='well') continue
    const {x,z,phase,period}=leak(well,well.room)
    positions.push(x,4.52,z)
    params.push(phase,period,0,2)
  }
  const points = new BufferGeometry()
  points.setAttribute('position',new Float32BufferAttribute(positions,3))
  points.setAttribute('variety',new Float32BufferAttribute(params,4))
  const pixel = {value:800}
  const specks = new Points(points,new ShaderMaterial({
    uniforms:{clock,pixel,gems}, blending:AdditiveBlending, transparent:true, depthWrite:false,
    vertexShader:/* glsl */`
      attribute vec4 variety;
      uniform float clock, pixel, gems;
      varying vec4 vColor;
      varying float streak;
      void main(){
        vec3 p = position;
        streak=1.;
        float seed = variety.x*59.;
        float age = fract(variety.y + clock*(.37+.45*variety.z));
        float size = .0025+.007*variety.x;
        if(variety.w > 1.5){
          float t=mod(clock+variety.x,variety.y);
          p.y-=4.905*t*t;
          size=.037+t*.031;
          streak=2.+4.*t;
          vColor=vec4(.424,.749,1.,clock>0. && p.y>.0 ? .79 : .0);
        }else if(variety.w > .5){
          p.y += age*(.55+1.03*variety.z);
          p.x += age*(.24*sin(seed+age*4.) + .091*cos(seed+age*11.));
          p.z += age*.145*cos(seed+age*7.);
          vColor = vec4(1.,.256+.53*variety.x,.066, (1.-gems)*(1.-age)*smoothstep(0.,.16,age));
        }else{
          p.y = mod(p.y + clock*(.035+variety.z*.07),4.5);
          p.x += .219*sin(seed+clock*.68);
          p.z += .38*cos(seed+clock*.53);
          vColor = vec4(.67,.878,1.,.28+.19*sin(seed+clock*1.58));
        }
        vec4 projected = viewMatrix*vec4(p,1.);
        gl_PointSize = clamp(pixel*size/max(.28,-projected.z),1.45,streak>1.?32.:6.5);
        vColor.a *= (1.-smoothstep(12.,20.,-projected.z))*smoothstep(.27,1.,-projected.z);
        gl_Position = projectionMatrix * projected;
      }
    `,
    fragmentShader:/* glsl */`
      varying vec4 vColor;
      varying float streak;
      void main() {
        gl_FragColor = vColor;
        gl_FragColor.a *= 1. - smoothstep(.07,.49,length((gl_PointCoord-.5)*vec2(streak,1.)));
      }`,
  }))
  specks.renderOrder = 5
  scene.add(specks)
  const patch = new Sphere()
  function update(eye: Vector3, height: number, view: Frustum) {
    let n = 0
    for (let i = 0; i < fires.length; ++i) {
      const m: Matrix4 = transforms[i]
      patch.center.setFromMatrixPosition(m)
      patch.radius=fires[i].fire*1.82+.16
      if (patch.center.distanceToSquared(eye) > 23**2 || !view.intersectsSphere(patch)) continue
      sheet.setMatrixAt(n++,m)
    }
    pixel.value = height
    sheet.visible=halo.visible=!!n
    sheet.count = halo.count = n
    sheet.instanceMatrix.needsUpdate = true
  }
  return update
}
