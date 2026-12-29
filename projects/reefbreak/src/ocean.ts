// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three'
import { clamp, filmAt, filmCoordinate, fold, foldSegments, sectionAt, smooth, surface } from './swell.ts'
import { transmission } from './refraction.ts'
import { crestDepth } from './occlusion.ts'
import { across, along, sizeX, sizeS, type Whitewater } from './whitewater.ts'
import immersion from './glsl/immersion.glsl?raw'
import type { Ride } from './ride.ts'
import { beachAt, setback } from './shore.ts'
import sky from './glsl/sky.glsl?raw'
import vertex from './glsl/water.vert?raw'
import fragment from './glsl/water.frag?raw'
import rush from './glsl/rush.frag?raw'

export interface Maps { coast: T.Texture[]; spectrum: T.Texture; froth: T.Texture }
export function radiance(scene: T.Scene, maps: Maps) {
  const shared = {
    coast: { value: maps.coast[2] }, region: {value:2}, spectrum: { value: maps.spectrum }, froth: { value: maps.froth },
    shoulder: {value:new T.Vector3()}, fever:{value:0},
    sun: { value: new T.Vector3() }, mood: { value: 0 }, distanceS: { value: 0 }, clock: { value: 0 },
  }
  const material = new T.ShaderMaterial({
    uniforms: shared, side: T.BackSide, depthWrite: false,
    vertexShader: `varying vec3 ray;
    void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: sky + `varying vec3 ray;
    void main(){gl_FragColor=vec4(environment(normalize(ray)),1.);}`,
  })
  const skybox = new T.Mesh(new T.SphereGeometry(625, 32, 16), material)
  skybox.renderOrder = -5
  scene.add(skybox)

  const sun = new T.DirectionalLight(0xfff3d7, 2.65)
  const ambient = new T.HemisphereLight(0xfff8ed, 0x5cbabe, 1.93)
  const rim = new T.DirectionalLight(0xa6eeff, 1.03)
  scene.add(sun, sun.target, ambient, rim)
  rim.position.set(-3, 3, 2)
  // Additive highlights use one inexpensive pass, only during Fever.
  const lean={value:0}
  const streaks=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms:{clock:shared.clock,fever:shared.fever,lean},
    vertexShader:'varying vec2 screen; void main(){screen=position.xy;gl_Position=vec4(screen,0.,1.);}',
    fragmentShader:rush,transparent:true,depthTest:false,depthWrite:false,blending:T.AdditiveBlending,
  }))
  streaks.frustumCulled=false
  streaks.renderOrder=20
  scene.add(streaks)
  return { shared, update(b: Ride, camera: T.Camera, reduced:boolean) {
    skybox.position.copy(camera.position)
    shared.fever.value=b.fever.power
    streaks.visible=!reduced&&b.fever.power>.001
    lean.value=b.lean
    const sunset = b.index === 1
    shared.mood.value = sunset ? 1 : 0
    shared.region.value = b.index
    shared.coast.value = maps.coast[b.index]
    const noon=b.index===2
    shared.sun.value.set(sunset?.18:noon?.37:.49,sunset?.076:noon?.46:.54,noon?-.884:-.79).normalize()
    shared.distanceS.value = b.s
    shared.clock.value = b.time
    shared.shoulder.value.set(b.x,b.y+.78,-b.s)
    sun.target.position.set(b.x, 0, -b.s)
    sun.position.copy(sun.target.position).addScaledVector(shared.sun.value, 12)
    sun.color.set(sunset ? 0xffb66b : 0xfff1d6)
    ambient.color.set(sunset ? 0xffc099 : 0xf2fcff)
    ambient.intensity = sunset ? 1.21 : 1.74
  }}
}

export type Shared = ReturnType<typeof radiance>['shared']

// Nested world-space grids keep a fast, irregular crest stationary between
// updates. At each hand-off, the next row is on the next *coarser* grid.
const spacing=.125
function rowAt(focus:number,a:number){
  // Very wide views can see behind the boom in an aerial or carve.
  // Continue the back edge to the horizon outside the sampled wake.
  if(a< -72)return (focus-72)*spacing-(-72-a)*.24-(-72-a)**3*.13
  if(a<=120)return (focus+a)*spacing
  if(a<=160)return (Math.floor((focus+120)/2)+a-120)*.25
  if(a<=184)return (Math.floor((focus+200)/4)+a-160)*.5
  if(a<=216)return Math.floor((focus+296)/8)+a-184
  const far=a-216
  return (Math.floor((focus+552)/16)+far)*2+far**3*.034
}

// Dense and fixed in world space at the rail, much coarser beyond the break.
export function ocean(scene: T.Scene, shared: Shared, wash: Whitewater) {
  const near = 110, mid = 36, curl = foldSegments, outer = 8
  const cols = near + mid + curl + outer + 1
  const rows = 328
  const position = new Float32Array(cols * rows * 3)
  const slope = new Float32Array(cols * rows * 4)
  const flow = new Float32Array(cols * rows * 4)
  const trail = new Float32Array(cols * rows * 4)
  const geometry = new T.BufferGeometry()
  for (const [key, data, components] of [
    ['position', position, 3], ['flow', flow, 4], ['slope', slope, 4], ['trail', trail, 4],
  ] as const) {
    geometry.setAttribute(key, new T.BufferAttribute(data, components).setUsage(T.DynamicDrawUsage))
  }
  // Draw the aerated lip separately, from far to near, so it can thin
  // into strands without cutting hard holes in the face or the horizon.
  const index: number[] = [], skin: number[] = []
  for (let j = rows - 2; j >= 0; j--) for (let i = 0; i < cols - 1; i++) {
    const a = j * cols + i
    const band=i-near-mid
    // The roots remain solid depth occluders on both sides of the barrel.
    const target=band>=30&&band<54?skin:index
    target.push(a,a+cols,a+1,a+1,a+cols,a+cols+1)
  }
  geometry.setIndex(index.concat(skin))
  geometry.addGroup(0,index.length,0)
  geometry.addGroup(index.length,skin.length,1)
  const under=transmission(scene)
  const occlusion=crestDepth(geometry,cols,rows,near+mid,under.uniforms.screenSize)
  const bubbles=new T.DataTexture(wash.bytes,across,along,T.RedFormat)
  bubbles.magFilter=bubbles.minFilter=T.LinearFilter
  const wakes={
    boats:[new T.Vector4(),new T.Vector4()],
    // Takeoff and landing for three dolphins and one breaching whale.
    splashes:Array.from({length:8},()=>new T.Vector4()),
  }
  const uniforms = {
    yachtWake:{value:wakes.boats}, breachFoam:{value:wakes.splashes},
    ...under.uniforms, ...shared, rider: {value: new T.Vector3()}, yaw: {value: 0}, air: {value: 0},
    bubbles:{value:bubbles},washGrid:{value:new T.Vector4(0,0,1/sizeX,1/sizeS)},
    tumble:{value:0},wetness:{value:1}, rails:{value:new T.Vector2()},
    speed: {value: 0}, foamLift: {value: 0}, bank: {value: 0},
  }
  const shader={
    vertexShader: vertex, fragmentShader: sky + fragment.replace('// @immersion',immersion), uniforms, side: T.DoubleSide,
  } as const
  const material=new T.ShaderMaterial(shader)
  const lace=new T.ShaderMaterial({...shader,defines:{LIP:1},transparent:true,depthWrite:false})
  const water = new T.Mesh(geometry, [material,lace])
  water.frustumCulled = false
  scene.add(water)
  const pt = { x: 0, y: 0, edge: 0, sheet: 0 }, lip = {...pt}
  const memory = new Float32Array(256), weight = new Float32Array(256)
  let lastS = -1
  function reset() { lastS = -1; weight.fill(0) }
  function sample(b: Ride) {
    const coord = Math.floor(b.s / spacing)
    if (coord < lastS) reset()
    if(lastS<0)memory.fill(b.x)
    for (let i = Math.max(lastS + 1, coord - 128); i <= coord; i++) {
      memory[i & 255] = b.x
      weight[i & 255] = b.wet*(.73 + .43*Math.abs(b.lean)+.18*b.load)
    }
    lastS = coord
  }
  function update(b: Ride) {
    uniforms.washGrid.value.x=wash.origin.x
    uniforms.washGrid.value.y=wash.origin.s
    bubbles.needsUpdate=true
    uniforms.rider.value.set(b.x, b.y, -b.s)
    uniforms.yaw.value = b.yaw
    uniforms.air.value = b.hop
    uniforms.tumble.value=b.wipe?1.64-b.wipe:0
    uniforms.wetness.value=b.wet
    uniforms.rails.value.set(b.port,b.star)
    uniforms.speed.value = b.speed
    uniforms.foamLift.value = b.splash
    uniforms.bank.value = b.roll
    const focus = Math.floor(b.s / spacing)
    const dyaw=Math.cos(b.yaw), syaw=Math.sin(b.yaw)
    for (let j = 0; j < rows; j++) {
      const a = j - 88
      const s = rowAt(focus,a)
      const w = sectionAt(b.spot, s, b.time)
      const film=filmAt(w)
      const hx = a > 0 ? b.x : memory[(focus + a) & 255]!
      const force = a > 0 ? 1 : weight[(focus + a) & 255]! * smooth(-70, -6, a)
      const deep = fold(w,5,pt).x
      const shore = beachAt(s) + setback[b.index]
      fold(w,2.41,lip)
      const sprayX=lip.x-.044*w.height
      const exposure=w.throw
      const energy=w.height/Math.max(.86,w.height,b.spot.height*.85)
      const aeration=w.white*energy*(.21+.35*w.crest.spill+.28*w.crest.vent+.14*w.crest.surge+.52*w.crest.breakup)
      const cap=w.height/(w.height+.54)
      const dst=Math.abs(s-b.s)
      const churn=w.crest.breakup*(.39+.51*w.impact+.27*w.crest.vent)*smooth(18,34,dst)
      const horizon=smooth(178,42,dst)
      const current=w.base-.94*b.time
      // Pack the running mesh around both rails, keeping fixed endpoints
      // so that panning across a subdivision boundary never tears the sea.
      let arc=0,prevX=w.base,prevY=0
      const start=clamp(b.x-w.base-1.44,0,15)
      const end=start+3
      const nearStart=start*4, nearEnd=nearStart+50
      for (let i = 0; i < cols; i++) {
        const k = j*cols+i
        const band = i - near - mid
        let x: number, y: number, d: number, edge = 0
        if (band <= 0) {
          const far = Math.max(0, mid - i) / mid
          const k=-band
          const dx=(k<nearStart?k*.25:k<nearEnd?start+(k-nearStart)*.06:end+(k-nearEnd)*.25)
            +74*far**2+344*far**9
          x = w.base + dx
          y = surface(w, x)
          d = -dx
        } else if (band <= curl) {
          const v=filmCoordinate(w,band)
          fold(w,v,pt,film)
          x = pt.x
          y = pt.y
          edge = Math.max(pt.edge, (.09+w.white*(.26+.16*w.crest.tip)) * smooth(3.25, 3.91, v) * smooth(4.27, 3.97, v))
          d = 0
        } else {
          x = deep - (band - curl)**3
          y = surface(w,x)*smooth(4,1,band-curl)
          d = 0
        }
        // A texture measured along the moving sheet cannot stretch into
        // a bright stripe as the lip turns from horizontal to vertical.
        if(band>=0){
          if(band>0)arc+=Math.sqrt((x-prevX)**2+(y-prevY)**2)
          prevX=x;prevY=y;d=arc
        }
        // A planing foil leaves a shallow dimple under the running surface
        // and displaces water out past the wet rail.
        if(dst<1.5 && Math.abs(x-b.x)<1.48 && (band<=0||w.shape<.09)){
          const side=(x-b.x)*dyaw-(s-b.s)*syaw
          const aft=(b.s-s)*dyaw-(x-b.x)*syaw
          const bank=side<0?b.port:b.star
          const along=smooth(-.61,.04,aft)*smooth(1.18,.69,aft)
          // Fade the narrow pressure peak if the projected grid cell is
          // wider than the peak, to avoid raising the deck by interpolation.
          const dx=band===0?w.width*.023:Math.abs(x-position[(k-1)*3])
          const ridge=Math.exp(-(((Math.abs(side)-.397)/.055)**2))*smooth(.287,.352,Math.abs(side))*smooth(.19,.073,dx)
          y+=along*b.wet*(ridge*bank*(.028+.023*Math.abs(b.lean))-.004*smooth(.26,.12,Math.abs(side)))
        }
        y*=horizon
        position[k*3] = x
        position[k*3+1] = y
        position[k*3+2] = -s
        slope[k*4+3] = d-current*.73
        flow[k*4] = band <= 0 ? (x - w.base) / w.width : -.01*band
        flow[k*4+1] = edge
        flow[k*4+2] = (y-.35*w.swell)/Math.max(1.46,w.height,b.spot.height*.72)*energy*cap*1.14
        // A continuous penumbra across the face. The transition follows
        // the actual turning point instead of a hard line at the seam.
        const high=smooth(0,20,band)
        const shadow=-exposure*smooth(-1.14,.87,lip.x-x-.39*(lip.y-y))
        flow[k*4+3] = shadow+(aeration-shadow)*high
        trail[k*4] = hx
        trail[k*4+1] = force*(1-high*w.shape)
        trail[k*4+2] = shore-x
        const sprayDist = (x-sprayX)/(.74+.137*w.height)
        trail[k*4+3] = (1-high)*churn/(1+sprayDist*sprayDist)
        if(band<0&&x>11&&x<24){
          const crest=smooth(1.46,.12,Math.abs(x-w.innerX-.23))
          trail[k*4+3]+=crest*smooth(.65,1.5,w.innerHeight)*(.55+.36*w.run)
        }
        // Above the wake use its spare channels to carry the actual turn
        // and entrained air into the two sides of the breaking sheet.
        if(band>30&&band<54){
          trail[k*4]=w.crest.angle
          trail[k*4+1]=film?.air??0
          trail[k*4+3]=w.throw
        }
      }
    }
    // Tangents are continuous across the fold. A height-field normal would
    // incorrectly flip the underside of the curling sheet upwards.
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const k = j*cols+i
      const r = (k + (i === cols-1 ? 0 : 1))*3, l = (k - (i === 0 ? 0 : 1))*3
      const f = (k + (j === rows-1 ? 0 : cols))*3, a = (k - (j === 0 ? 0 : cols))*3
      const dx = position[r]-position[l], dy = position[r+1]-position[l+1]
      const sx = position[f]-position[a], sy = position[f+1]-position[a+1]
      const length = position[a+2]-position[f+2]
      const nx = length*dy, ny = -length*dx, nz = sx*dy-sy*dx
      const norm = 1 / (Math.sqrt(nx*nx+ny*ny+nz*nz) || 1)
      slope[k*4] = nx*norm; slope[k*4+1] = ny*norm; slope[k*4+2] = nz*norm
    }
    for (const attribute of Object.values(geometry.attributes)) attribute.needsUpdate = true
  }
  return {update, sample, reset, geometry, cols, rows, under,occlusion,wakes}
}
