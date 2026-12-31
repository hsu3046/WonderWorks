// SPDX-License-Identifier: GPL-3.0-only
import {
  AdditiveBlending, BufferGeometry, Float32BufferAttribute, InstancedMesh, Matrix4,
  PlaneGeometry, Points, Scene, ShaderMaterial, Sphere, Vector3, type Frustum, type Texture,
} from 'three'
import { leak, random, type Plan } from './maze.ts'
import type { Lamp } from './lights'
import { matrix } from './mason'

const fireVertex = /* glsl */`
  varying vec2 vUv;
  varying float offset, fade, kind;
  void main() {
    vec3 center = instanceMatrix[3].xyz;
    vec3 V = cameraPosition - center;
    vec3 right = normalize(vec3(V.z,0.,-V.x));
    float size = instanceMatrix[0].x;
    kind = instanceMatrix[1].y;
    vec3 point = center + (position.x*right+vec3(0.,position.y,0.))*size;
    // A cross section stays visible when looking straight into a fire cup.
    point -= normalize(vec3(V.x,.001,V.z))*clamp(V.y,-1.,1.)*position.y*.12;
    vUv = uv;
    offset = dot(center.xz,vec2(3.19,.71));
    fade = 1. - smoothstep(14.,23.,length(V));
    gl_Position = projectionMatrix * viewMatrix * vec4(point,1.);
  }
`

// Advection at three scales. A shared low frequency leans the tongues together,
// smaller eddies pinch and break them up as they rise past the fuel.
const fireFragment = /* glsl */`
  varying vec2 vUv;
  varying float offset, fade, kind;
  uniform float clock, gems;
  uniform sampler2D noiseMap;
  void main() {
    vec2 p = (vUv-.5)*2.56;
    if(kind>.5 || gems>.5) {
      vec3 color = abs(kind-1.)<.2 ? vec3(.052,.89,.863):vec3(1.,.41,.088);
      float r = length(p);
      float flicker = .95+.08*sin(clock*1.26+offset);
      float aura = (.475*exp(-r*5.)+.143*exp(-r*2.57)) * (1.-smoothstep(.73,1.25,r));
      gl_FragColor = vec4(color*aura*fade*flicker,1.);
      return;
    }
    p.y += .215;
    float t = clock*.74;
    float h = max(0.,p.y);
    vec2 flow = vec2(p.x*.18+offset,p.y*.22-t*.28);
    vec3 n = texture2D(noiseMap,flow).rgb-.5;
    vec3 e = texture2D(noiseMap,flow*1.91-vec2(0.,t*.19)+n.xy*.06).rgb-.5;
    float x = p.x + (n.x+n.y*.58+e.z*.25)*(.054+h*.35);
    float hot = .93 - length(vec2(x*4.77, h*1.512)) + n.z*.48+e.y*.17;
    hot += (.12+h)*(.88*e.x+.62*n.y+.39*e.z);
    hot *= smoothstep(-.075,.025,p.y+n.r*.036);
    float s = clamp(hot,0.,1.);
    vec3 flame = mix(vec3(1.,.17,.006),vec3(1.,.738,.078),smoothstep(.03,.38,s));
    flame = mix(flame,vec3(1.,1.,.86),smoothstep(.26,.78,s));
    float r = length(p-vec2(0.,.254));
    vec3 glow = vec3(1.,.235,.02) * (.232*exp(-4.*r)+.109*exp(-2.19*r));
    glow *= 1.-smoothstep(.63,1.23,r);
    float alive = .95+.11*n.x+.1*e.z;
    gl_FragColor = vec4((flame*smoothstep(.025,.153,s) + glow*alive)*fade,1.);
  }
`

export function createFire(scene: Scene, plan: Plan, lamps: Lamp[], clock: {value:number}, noise: Texture, gems: {value:number}) {
  const fires = lamps.filter(l => l.fire)
  const uniforms = {clock,gems,noiseMap:{value:noise}}
  const material = new ShaderMaterial({
    uniforms, blending:AdditiveBlending, transparent:true, depthWrite:false,
    vertexShader:fireVertex, fragmentShader:fireFragment,
  })
  const sheet = new InstancedMesh(new PlaneGeometry(2.56,2.56),material,fires.length)
  const transforms = fires.map(l=>matrix([l.x,l.y-.02,l.z], undefined,[l.fire,l.gem,l.fire]))
  sheet.frustumCulled = false
  sheet.renderOrder = 4
  scene.add(sheet)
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
    sheet.visible=!!n
    sheet.count = n
    sheet.instanceMatrix.needsUpdate = true
  }
  return update
}
