// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { asset } from './assets.ts'
import type { Shared } from './ocean.ts'
import sky from './glsl/sky.glsl?raw'

type Model=T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>

// Reflect the same coastline, sun path and sunset as the ocean. The
// lower hemisphere picks up light off the water instead of the sky.
const reflection=sky+`
  vec3 marineReflection(vec3 n, vec3 v){
    vec3 ray=reflect(-v,n)*mat3(viewMatrix);
    vec3 water=mix(vec3(.009,.147,.186),vec3(.086,.041,.035),mood);
    vec3 light=environment(vec3(ray.x,abs(ray.y),ray.z));
    return mix(water,light*light,smoothstep(-.05,.045,ray.y));
  }
`

function vessel(root:T.Group,name:string,waterline:number,shared:Shared){
  const boat=new T.Group()
  boat.name=name
  root.rotation.y=Math.PI/2
  root.position.y=-waterline
  boat.add(root)
  root.traverse(o=>{
    if(!(o instanceof T.Mesh))return
    const mat=o.material as T.MeshStandardMaterial
    if(mat.map)mat.map.anisotropy=4
    // Give the recessed lower glazing enough clearance at the bow.
    if(o.name==='yacht_hull_windows')o.scale.x*=1.019
    if(mat.name.includes('window')){
      mat.color.set(0x102434)
      mat.metalness=.08
      mat.roughness=.19
      mat.onBeforeCompile=shader=>{
        Object.assign(shader.uniforms,shared)
        shader.vertexShader='varying float pane;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
          #include <begin_vertex>
          pane=position.z;
        `)
        shader.fragmentShader='varying float pane;\n'+reflection+shader.fragmentShader.replace('#include <opaque_fragment>',`
          vec3 viewDir=normalize(vViewPosition);
          float rim=pow(1.-abs(dot(normal,viewDir)),3.);
          float post=abs(fract(pane*.79+.5)-.5);
          outgoingLight+=marineReflection(normal,viewDir)*(.14+.42*rim);
          outgoingLight*=.25+.75*smoothstep(.013,.026,post+fwidth(pane)*.24);
          #include <opaque_fragment>
        `)
      }
    }
    if(mat.name.includes('sail_cloth')){
      mat.onBeforeCompile=shader=>{
        shader.vertexShader='varying vec2 cloth;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
          #include <begin_vertex>
          cloth=position.zy;
        `)
        shader.fragmentShader='varying vec2 cloth;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
          #include <color_fragment>
          float strip=cloth.y+.127*cloth.x;
          float seam=abs(fract(strip+.5)-.5);
          diffuseColor.rgb*=1.-.19*(1.-smoothstep(.006,.016+fwidth(strip),seam));
          if(strip<.49)diffuseColor.rgb*=vec3(.018,.071,.14);
          if(strip>.56&&strip<.63)diffuseColor.rgb*=vec3(.02,.49,.74);
        `)
      }
    }
  })
  return boat
}

export async function marineModels(){
  const loader=new GLTFLoader()
  const load=async (name:string)=>(await loader.loadAsync(asset('marine/'+name+'.glb'))).scene
  const [sailboat,yacht,dolphin,humpback,orca]=await Promise.all(
    ['sailboat','yacht','dolphin','humpback','orca'].map(load))
  return (shared:Shared)=>{
    // The boot stripes mark the waterline above each GLB's keel origin.
    const boats=[vessel(sailboat,'sailboat',1.6,shared),vessel(yacht,'yacht',1.08,shared)]
    function animal(root:T.Group,pivot:number){
      const mesh=root.children[0] as Model
      mesh.geometry.translate(0,-pivot,0).rotateY(Math.PI/2)
      mesh.geometry.computeBoundingBox()
      const box=mesh.geometry.boundingBox!
      mesh.material.map!.anisotropy=4
      mesh.material.normalScale.setScalar(.93)
      return {model:mesh,span:box.max.x-box.min.x,shared}
    }
    return {boats,dolphin:animal(dolphin,.447),humpback:animal(humpback,2.18),orca:animal(orca,1.57)}
  }
}

export type MarineModels=ReturnType<Awaited<ReturnType<typeof marineModels>>>

// One world unit is a metre. Measure each source mesh along its long
// axis before applying a uniform scale, independent of camera or beach.
export function cetacean({model,span,shared}:MarineModels['dolphin'],length:number){
  const mesh=model.clone()
  mesh.scale.setScalar(length/span)
  const phase={value:0}
  const mat=mesh.material=model.material.clone()
  mat.roughness=.56
  mat.metalness=0
  mat.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,shared)
    shader.uniforms.beat=phase
    shader.uniforms.bodyLength={value:span}
    shader.vertexShader='uniform float beat, bodyLength; varying vec3 skinPoint;\n'+shader.vertexShader
      .replace('#include <beginnormal_vertex>',`
        #include <beginnormal_vertex>
        vec3 p=position/bodyLength;
        skinPoint=position;
        float tail=max(0.,-2.*p.x);
        float angle=beat-1.62*tail;
        float slope=-.136*tail*(2.*sin(angle)-1.62*tail*cos(angle));
        objectNormal.x-=slope*objectNormal.y;
        objectNormal=normalize(objectNormal);
      `)
      .replace('#include <begin_vertex>',`
        #include <begin_vertex>
        float fin=max(0.,abs(p.z)-.103)*smoothstep(-.23,.03,p.x);
        transformed.y+=bodyLength*(.068*tail*tail*sin(angle)+.23*fin*sin(.83*beat));
        transformed.x+=.012*bodyLength*tail*tail*sin(angle)*sin(angle);
      `)
    // Anchor the mottling and the uneven water film in rest coordinates
    // so the grain follows the body through the roll and tail stroke.
    shader.fragmentShader='varying vec3 skinPoint; uniform sampler2D spectrum, froth;\n'+reflection+shader.fragmentShader
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        vec2 skinUV=skinPoint.xy+skinPoint.z*vec2(.38,.71);
        vec3 grain=texture2D(spectrum,skinUV*vec2(.63,1.47)).rgb-.5;
        float mottling=texture2D(spectrum,.19*skinUV+.04*grain.xy).b-.5;
        float fleck=texture2D(froth,skinUV*vec2(.48,1.26)).r;
        float film=smoothstep(.44,.84,fleck);
        diffuseColor.rgb*=1.+.31*mottling+.16*grain.r;
        diffuseColor.rgb+=vec3(.012,.014,.015)*film;
      `)
      .replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        roughnessFactor=clamp(roughnessFactor+.07*grain.y,.22,.48);
      `)
      .replace('#include <opaque_fragment>',`
        vec3 v=normalize(vViewPosition);
        vec3 filmNormal=normalize(normal+(.041+.082*film)*grain);
        float fresnel=pow(1.-clamp(dot(filmNormal,v),0.,1.),4.);
        vec3 reflected=marineReflection(filmNormal,v);
        outgoingLight=mix(outgoingLight,reflected,(.038+.47*fresnel)*(.94+.32*grain.z+.41*film));
        #include <opaque_fragment>
      `)
  }
  return {mesh,phase}
}
