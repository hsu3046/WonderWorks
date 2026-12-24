// SPDX-License-Identifier: GPL-3.0-only
import * as T from 'three'
import {currentGLSL,flow,rippleGLSL} from './current.ts'
import {shoal,shoalGLSL} from './shade.ts'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'

export const decor = [
  'r0','r1','r2','r3','k1','k2','k3','k4','k5','w1','w2','w3',
  'sword','swordUp','vallis','rotala','ludwigia','hygro','crypt','anubias','fern','moss','hair','hc','montecarlo',
  'coral_sand','river_sand',
]
export const decorNames = [
  'Basalt','Slate','Round rock','Angular stone','Lava rock I','Lava rock II','Lava rock III','Lava rock IV','Lava rock V','Branchwood','Forked wood','Curved wood',
  'Amazon sword','Sword plant','Vallisneria','Rotala','Ludwigia','Hygrophila','Cryptocoryne','Anubias','Java fern','Java moss','Hairgrass','Dwarf baby tears','Monte Carlo',
  'Coral sand','River sand',
]
const loader=new GLTFLoader()
const assets=new Map<string,Promise<T.Group>>()
const {cos,sin,exp}=Math
export const bed=(x:number,z:number)=>
  .004+.042*(.4-z)+.112*(1-z)*Math.min(1,x*x*1.7)-.68*Math.max(0,-z-.26)+.011*sin(14*x+z*4)*cos(8*z)+.003*cos(24*x-17*z)
const clock={value:0}
// Only the sun is blocked by the school. It is the one light with a shadow map,
// which three lists before the others.
const sunlight=T.ShaderChunk.lights_fragment_begin.replace(
  'getDirectionalLightInfo( directionalLight, directLight );',
  `$&
\t\t#if UNROLLED_LOOP_INDEX == 0
\t\tdirectLight.color*=reach;
\t\t#endif`)
function lightPattern(m:T.MeshStandardMaterial,plant:boolean) {
  m.customProgramCacheKey=()=>plant?'leaf':'stone'
  m.onBeforeCompile=shader=>{
    shader.uniforms.uTime=clock
    shader.uniforms.flow=flow
    Object.assign(shader.uniforms,shoal)
    shader.vertexShader=currentGLSL+'uniform float uTime; varying vec3 tankPos;\n'+shader.vertexShader.replace(
      '#include <project_vertex>', `
      tankPos=(modelMatrix*vec4(transformed,1.)).xyz;
      ${plant?`float sway=max(0.,tankPos.y-modelMatrix[3].y);
      vec2 drift=current(tankPos,uTime)*sway*sway*.16;
      transformed+=transpose(mat3(modelMatrix))*vec3(drift.x,0.,drift.y)/max(.01,dot(modelMatrix[0].xyz,modelMatrix[0].xyz));`:''}
      #include <project_vertex>`)
    shader.fragmentShader=rippleGLSL+shoalGLSL+'uniform float uTime; varying vec3 tankPos;\n'+shader.fragmentShader.replace(
      '#include <lights_fragment_begin>','float reach=underShoal(tankPos);\n'+sunlight).replace(
      '#include <opaque_fragment>',`
      float wave=caustic(surface(tankPos),uTime);
      // A fish overhead also hides some of the bright surface.
      outgoingLight*=(.95+.38*wave*reach)*mix(.84,1.,reach);
      #include <opaque_fragment>`)
  }
}
function asset(id:string) {
  if(!assets.has(id))assets.set(id,loader.loadAsync('./objects/'+id+'.glb').then(({scene})=>{
    const plant=decor.indexOf(id)>=12 && !id.endsWith('sand')
    scene.traverse(node=>{
      if(!(node instanceof T.Mesh))return
      node.castShadow=true
      node.receiveShadow=true
      const m:T.MeshStandardMaterial=node.material
      if(m.map)m.map.anisotropy=4
      lightPattern(m,plant)
    })
    return scene
  }).catch(error=>{assets.delete(id);throw error}))
  return assets.get(id)!
}
export interface Item {
  id:string
  model:T.Group
  size:T.Vector3
  scale:number
}
type Placement=[string,number,number,number,number]
const layout:Placement[]=[
  ['sword',-.845,-.22,1.35,.27],['vallis',.84,-.14,.8,.3],
  ['crypt',-.67,.15,1.16,.82],['rotala',-.8,-.12,1.62,1.9],
  ['r2',-.73,.23,1.22,-.4],['rotala',.695,-.02,1.36,.8],
  ['crypt',.7,.18,.95,-.2],['anubias',.278,.19,.81,.5],
  ['w3',-.32,-.022,.98,.02],['fern',-.235,.014,.68,.8],
  ['hygro',-.225,-.23,.85,.5],['swordUp',.269,-.315,.74,1.2],
  ['r3',-.152,.129,.4,.61],['r3',.12,.178,.3,.91],
  ['r0',-.61,-.15,.52,.35],['r2',-.32,.075,.76,-.5],['r3',-.235,.12,.62,.4],
  ['w1',.355,.016,1.47,.03],['w2',-.53,-.015,1.12,3.35],
  ['k4',.54,.04,.74,-.35],['r2',.305,.115,.72,.7],['r3',.214,.17,.65,.6],
  ['vallis',-.47,-.29,.89,.12],['vallis',.6,-.275,.99,.71],
  ['sword',.57,-.13,.94,0],['swordUp',-.68,.025,.88,.24],
  ['rotala',-.37,-.24,1.35,.8],['rotala',-.29,-.24,1,.24],
  ['ludwigia',.43,-.225,1.22,-.23],['ludwigia',-.59,.07,.86,.6],
  ['crypt',.59,.16,.87,1.1],['fern',-.445,.13,.85,-.22],['anubias',.41,.14,1.1,.28],
  ['anubias',-.32,.17,.82,.12],['hygro',.275,-.26,.97,.4],
]
for(const d of [-1,1])for(let i=0;i<6;i++) {
  layout.push(['montecarlo',d*(.21+i*.112),.235+.05*sin(i*3+d),1+.22*sin(i*5),i*.43])
  if(i%2)layout.push(['hair',d*(.16+i*.099),.09+.06*cos(i),.88,.32*i])
}
const shade=new T.ShaderMaterial({
  transparent:true,depthWrite:false,
  vertexShader:`varying vec2 v; void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec2 v;void main(){gl_FragColor=vec4(.002,.007,.008,.77*pow(max(0.,1.-dot(v,v)),2.));}`,
})
export class Garden {
  group=new T.Group()
  items:Item[]=[]
  ground=new T.Mesh(new T.PlaneGeometry(2.6,1.24,180,100).rotateX(-Math.PI/2),new T.MeshStandardMaterial())
  sand='coral_sand'
  private obstacles:Item[]=[]
  private shadows=new T.Mesh(new T.BufferGeometry(),shade)
  private stamp=new T.PlaneGeometry(1,1,16,12).rotateX(-Math.PI/2)
  async setup() {
    const p=this.ground.geometry.attributes.position
    const colors=[]
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),z=p.getZ(i)
      p.setY(i,bed(x,z)+.001*Math.random())
      const v=(.64+.15*sin(x*6+z*4)+.035*Math.random())*T.MathUtils.smoothstep(z,-.44,-.14)
      colors.push(v,v,v)
    }
    this.ground.geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    this.ground.geometry.computeVertexNormals()
    this.ground.receiveShadow=true
    this.group.add(this.ground,this.shadows)
    const grains=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.MeshStandardMaterial({roughness:.92}),2900)
    const stone=new T.Object3D()
    for(let i=0;i<grains.count;i++){
      const x=Math.random()*1.9-.95,z=Math.random()*.86-.39
      const r=.0007+.006*Math.pow(Math.random(),5)
      stone.position.set(x,bed(x,z)+.0002,z)
      stone.rotation.set(0,i,0)
      stone.scale.set(r,.46*r,.67*r)
      stone.updateMatrix()
      grains.setMatrixAt(i,stone.matrix)
      grains.setColorAt(i,new T.Color().setHSL(.08,.1+Math.random()*.12,.034+.48*Math.random()))
    }
    grains.receiveShadow=true
    this.group.add(grains)
    await Promise.all([this.setSand(this.sand),...layout.map(args=>this.place(...args))])
    this.contact()
  }
  async setSand(id:string, current=()=>true) {
    const model=await asset(id)
    if(!current())return
    const m=model.getObjectByName('top') as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>
    const mat=m.material
    mat.vertexColors=true
    for(const map of [mat.map,mat.normalMap])if(map){
      map.wrapS=map.wrapT=T.RepeatWrapping
      map.repeat.set(6.5,3.1)
    }
    this.ground.material=mat
    this.sand=id
  }
  async place(id:string,x=0,z=.085,scale=1,angle=0){
    const model=(await asset(id)).clone()
    const size=new T.Box3().setFromObject(model).getSize(new T.Vector3())
    const item={id,model,size,scale}
    this.items.push(item)
    this.group.add(model)
    this.position(item,x,z,scale,angle)
    return item
  }
  position(item:Item,x:number,z:number,scale:number,angle:number){
    const o=item.model
    item.scale=scale
    o.scale.setScalar(scale)
    o.position.set(x,bed(x,z)-.006,z)
    o.rotation.set(Math.atan((bed(x,z+.02)-bed(x,z-.02))/- .04),0,
      Math.atan((bed(x+.02,z)-bed(x-.02,z))/.04),'ZXY')
    o.rotateY(angle)
    o.userData.angle=angle
  }
  remove(item:Item) {
    item.model.removeFromParent()
    this.items.splice(this.items.indexOf(item),1)
    this.contact()
  }
  contact(){
    this.obstacles=this.items.filter(({id})=>/^[rkw]\d$/.test(id))
    // All contact shadows share a colour and blend mode. Batch them in one
    // draw and reuse the buffers while dragging an object across the sand.
    const stamp=this.stamp.attributes.position
    const count=stamp.count*this.items.length
    if(this.shadows.geometry.attributes.position?.count!==count){
      this.shadows.geometry.dispose()
      const geo=this.shadows.geometry=new T.BufferGeometry()
      const uv=new Float32Array(count*2)
      const indices:number[]=[]
      for(let offset=0;offset<count;offset+=stamp.count){
        uv.set(this.stamp.attributes.uv.array,offset*2)
        for(const index of this.stamp.index!.array)indices.push(offset+index)
      }
      geo.setIndex(indices)
      geo.setAttribute('uv',new T.BufferAttribute(uv,2))
      geo.setAttribute('position',new T.BufferAttribute(new Float32Array(count*3),3))
    }
    const p=this.shadows.geometry.attributes.position
    let offset=0
    for(const {model,size,scale} of this.items){
      const c=cos(model.userData.angle),s=sin(model.userData.angle)
      for(let i=0;i<stamp.count;i++){
        const dx=stamp.getX(i)*size.x*scale*1.7,dz=stamp.getZ(i)*size.z*scale*1.6
        const x=model.position.x+c*dx+s*dz,z=model.position.z+c*dz-s*dx
        p.setXYZ(offset++,x,bed(x,z)+.002,z)
      }
    }
    p.needsUpdate=true
    this.shadows.geometry.computeBoundingSphere()
  }
  // A smooth obstacle envelope keeps the school above slopes and boulders.
  floor=(x:number,z:number)=>{
    let y=bed(x,z)
    for(const {model,size,scale} of this.obstacles) {
      const a=(x-model.position.x)/(size.x*scale*.56+.06)
      const b=(z-model.position.z)/(size.z*scale*.65+.06)
      const d=a*a+b*b
      if(d<2)y=Math.max(y,model.position.y+size.y*scale*exp(-.84*d))
    }
    return y
  }
  update(time:number){clock.value=time}
}
