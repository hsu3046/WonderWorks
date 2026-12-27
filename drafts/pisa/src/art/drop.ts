// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three'
import {quillHeading} from '../dynamics.ts'
import {armExtension,beamOffset,beamYaw,heightAnchor,lane,outrigger,slab} from '../placement.ts'
import {oval} from '../skyline/plaza.ts'
import type {Body,Trial} from '../physics.ts'
import {build,Plaza,Structure,sides} from './kit.ts'
import {inPiazza} from './sun.ts'
import {brokenStone} from './fracture.ts'
import {featherSpine,flexibleSurface,specimen} from './specimens.ts'
import type {Textures,Lighting} from '../light.ts'

// Virtual apparatus. A level cantilever keeps the southern lanes plumb
// independently of the incline. The ground below it is level at y = 0.
function apparatus(height:number,lift:number){
  const s=new Structure()
  const {x,z}=lane(0,height)
  const theta=beamYaw
  const out=new Plaza(s,x,z,theta).at(beamOffset,0)
  const anchor=heightAnchor(height)
  const length=anchor+(lift?armExtension:0)
  const base=out.at(0,-anchor),tip=base.at(0,length)
  const y=height+.722+lift
  base.box('timber',0,y-.117,length/2,.163,.207,length+.751)
  base.box('brass',0,y+.084,length/2,.186,.033,length+.772)
  for(const sign of sides){
    base.box('bronze',sign*.083,y-.124,length/2,.037,.064,length+.742)
    base.column('bronze',sign*.167,0,height-.227,y+1.455,.047,.036,10)
    base.mesh.beam('iron',base.p(sign*.167,y+1.38,0),tip.p(sign*.063,y+.133,0),lift?.033:.018,8)
    base.mesh.beam('bronze',base.p(sign*.12,height-.16,0),base.p(sign*.117,y-.03,1.853),.046,6)
    if(lift){
      base.box('iron',sign*.124,y-.158,length/2,.11,.24,length+.21)
      tip.mesh.beam('bronze',tip.p(0,y+.081,-1.06),tip.p(outrigger+.33,y-.122,sign*.103),.055,8)
    }
  }
  base.box('bronze',0,height-.212,0,.471,.161,.56)
  base.box('iron',0,y+1.384,0,.391,.065,.12)
  for(let i=0;i<=length;i+=.64)base.box('bronze',0,y-.127,i,.213,.263,.063)
  return build(s)
}
// Offset the visible mesh by its precise vertical support. A curved quill
// or sheet has no fixed contact radius.
export function support(model:T.Mesh){
  const p=model.geometry.getAttribute('position')
  const up=new T.Vector3(0,1,0).applyQuaternion(model.quaternion.clone().invert()).multiply(model.scale)
  let min=Infinity
  for(let i=0;i<p.count;i++)min=Math.min(min,p.getX(i)*up.x+p.getY(i)*up.y+p.getZ(i)*up.z)
  return -min
}
function stamp(b:Body,lights:Lighting){
  const shade=inPiazza(lights),sun=lights.fields.sun.value
  const g=new T.PlaneGeometry(1,1)
  g.rotateX(-Math.PI/2)
  const material=new T.ShaderMaterial({
    uniforms:{
      ...shade.uniforms,yaw:{value:0},height:{value:50},centre:{value:new T.Vector2()},
      sun:{value:sun},extent:{value:b.diameter*.5},
      limits:{value:new T.Vector4(slab.left,slab.back,slab.right,slab.front)},
      lift:{value:b.halfHeight},profileKind:{value:b.id==='paper'?1:b.id==='feather'?2:0},
    },
    // From the belfry the contact decal is less than one depth unit
    // above the paving. Keep it on the visible side, like the fractures.
    transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,
    vertexShader:`varying vec3 point; void main(){
      point=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
    fragmentShader:shade.glsl+`
      varying vec3 point;uniform float yaw,height,lift,extent;
      uniform vec2 centre;uniform vec3 sun;uniform vec4 limits;uniform int profileKind;
      void main(){
        if(any(lessThan(point.xz,limits.xy))||any(greaterThan(point.xz,limits.zw)))discard;
        vec2 uv=point.xz-centre;
        vec2 projected=uv+sun.xz/sun.y*(height+lift);
        float blur=.007+height*.08+.018*extent;
        vec3 ray=vec3(-uv.x,height+lift,-uv.y);
        float d=length(ray-sun*max(0.,dot(ray,sun)))-extent;
        float occlusion=length(uv)/extent;
        if(profileKind>0){
          float c=cos(yaw),s=sin(yaw);
          mat2 rot=mat2(c,s,-s,c);
          vec2 st=abs(rot*projected);
          vec2 reach=vec2(profileKind==1?.707:.219,1.)*extent;
          d=max(st.x-reach.x,st.y-reach.y);
          occlusion=length((rot*uv)/reach);
          if(profileKind==2){
            vec2 feather=rot*projected/(2.*extent);
            float t=clamp(.5-feather.y,0.,1.);
            float width=.007+.119*pow(max(0.,sin(clamp((t-.145)/.855,0.,1.)*3.14159)),.63);
            float edge=abs(feather.x-.059*sin(t*3.75))-width;
            d=max(edge,abs(feather.y)-.5)*2.*extent;
            occlusion=max(0.,d)/.009;
          }
        }
        float contact=exp(-occlusion*occlusion*(profileKind>0?1.:1.7))*(profileKind==2?.36:.63)*exp(-height/max(.045,.55*extent));
        float farEdge=max(.68,4.*extent);
        contact+=(1.-smoothstep(-blur,blur,d))*.39*sunlightAt(point)*(1.-smoothstep(farEdge*.24,farEdge,height));
        gl_FragColor=vec4(.117,.074,.052,min(1.,contact));
      }`
  })
  return new T.Mesh(g,material)
}
export class Drop {
  readonly root=new T.Group()
  readonly bodies:ReturnType<typeof specimen>[]=[]
  private marks:ReturnType<typeof stamp>[]=[]
  private fractures:ReturnType<typeof brokenStone>[]=[]
  private flex:(ReturnType<typeof flexibleSurface>|null)[]=[]
  private clamps:T.Group[]=[]
  private axis=new T.Vector3()
  private turn=new T.Quaternion()
  private beam?:T.Mesh
  private tools:T.Mesh[]=[]
  private maps:Textures
  private lights:Lighting
  constructor(maps:Textures,lights:Lighting){
    this.maps=maps
    this.lights=lights
  }
  place(trial:Trial){
    this.clear()
    const {bodies,height}=trial.setup
    const lift=bodies.some(b=>b.id==='marble')?1.94:0,rack=height+lift
    this.beam=new T.Mesh(apparatus(height,lift),this.lights.surface)
    this.root.add(this.beam)
    bodies.forEach((b,i)=>{
      const {x,z}=lane(i,height,bodies),large=b.id==='marble'
      const model=specimen(b,this.maps,this.lights)
      const flat=b.id==='feather'||b.id==='paper'
      this.flex.push(flat?flexibleSurface(model.geometry,b.id==='feather'):null)
      model.matrixAutoUpdate=false
      const mark=stamp(b,this.lights)
      mark.position.set(x,.00014,z)
      mark.renderOrder=2
      this.marks.push(mark)
      this.bodies.push(model)
      this.root.add(model,mark)
      const damage=trial.run.tracks[i].damage
      if(damage){
        const cracks=brokenStone(damage,{x,z},trial.setup.g,this.lights)
        this.fractures.push(cracks)
        this.root.add(cracks.root)
      }
      // Pick up the bare quill at the fourth ring of the shaft mesh.
      // Holding the vane by its centre would hide it under the collar.
      const quill=b.id==='feather'
      const offset=quill?featherSpine(4/48).add(new T.Vector3(0,.003,0))
        .multiplyScalar(b.diameter).applyAxisAngle(new T.Vector3(0,1,0),quillHeading):new T.Vector3()
      const cuff=height+(quill?support(model)+offset.y:2*b.halfHeight)
      const k=quill?.42:large?2.6:T.MathUtils.clamp(b.diameter*9,.33,1)
      const mount=new Structure(),saddle=new Plaza(mount,x,z,beamYaw).at(beamOffset-(large?outrigger:0),0)
      const p=new Plaza(mount,x+offset.x,z+offset.z,beamYaw)
      saddle.box('brass',0,rack+.526,0,.272,.349,.263)
      saddle.box('iron',0,rack+.629,0,.291,.059,.277)
      mount.beam('bronze',saddle.p(0,rack+.57,0),p.p(0,rack+.57,0),large?.093:.038,8,large?.078:.026)
      mount.beam('brass',saddle.p(.041,rack+.746,0),p.p(0,rack+.562,0),large?.049:.014,6)
      // Solid end plates matter when looking up along the release rods.
      p.solid('brass',oval(.043*k,.043*k,24),rack+.526,rack+.612)
      p.solid('bronze',oval(.033*k,.033*k,24),rack+.521,rack+.526)
      for(let j=0;j<4;j++){
        const a=j*Math.PI*.5
        p.at(Math.cos(a)*.036*k,Math.sin(a)*.036*k).solid('iron',oval(.003*k,.003*k,6),rack+.523,rack+.526)
      }
      p.column('iron',0,0,cuff+.041,rack+.554,.023*k,.032*k,8)
      p.column('brass',0,0,cuff+.024,cuff+.099,.038*k,.027*k,24)
      p.column('bronze',0,0,cuff+.061,cuff+.072,.034*k,.035*k,24)
      p.solid('iron',oval(.0385*k,.0385*k,24),cuff+.022,cuff+.033)
      p.solid('brass',oval(.03*k,.03*k,24),cuff+.096,cuff+.104)
      for(let j=0;j<3;j++)p.column('bronze',0,0,cuff+.122+j*.016,cuff+.13+j*.016,.025*k,.025*k,18)
      const fixture=new T.Mesh(build(mount),this.lights.surface)
      this.tools.push(fixture)
      this.root.add(fixture)
      for(const sign of sides){
        const grip=new T.Group()
        grip.position.set(p.x,cuff+.043,p.z)
        grip.rotation.order='YXZ'
        grip.rotation.y=quill?quillHeading:-.52
        const clamp=new Structure()
        const a=new Plaza(clamp),r=Math.max(.014,b.halfHeight)
        if(large){
          // Two curved iron jaws support the marble below its equator.
          for(let j=0;j<10;j++){
            const on=(u:number)=>a.p(sign*(r+.064)*Math.sin(u),-r-.043+(r+.064)*Math.cos(u),0)
            const from=on(j*.177),to=on((j+1)*.177)
            clamp.beam(j===9?'bronze':'iron',from,to,j===9?.068:.047,8)
            if(j%3===2)clamp.beam('brass',from.clone().lerp(to,.8),to,.053,8)
          }
        }else{
          const elbow=quill?a.p(sign*.013,-.022,0):a.p(sign*(r+.013),-.042,0)
          const tip=quill?a.p(sign*.0045,-.043,0):a.p(sign*(r+.007),-r-.049,0)
          clamp.beam('bronze',a.p(0,0,0),elbow,quill?.004:.011)
          clamp.beam('bronze',elbow,tip,quill?.003:.008)
        }
        const jaw=new T.Mesh(build(clamp),this.lights.surface)
        this.tools.push(jaw);grip.add(jaw);grip.userData.sign=sign
        this.root.add(grip);this.clamps.push(grip)
      }
    })
    this.move(trial)
  }
  move(trial:Trial){
    const t=trial.time
    for(const cracks of this.fractures)cracks.move(t)
    for(let i=0;i<this.bodies.length;i++){
      const {motion}=trial.run.tracks[i],p=motion.at(t)
      const origin=lane(i,trial.setup.height,trial.setup.bodies),model=this.bodies[i]
      const flex=this.flex[i]
      if(flex){
        flex(p.bend,p.twist)
        model.rotation.set(p.pitch,p.yaw,p.bank,'YXZ')
      }else{
        model.rotation.set(.52,.27,-.3)
        this.axis.set(motion.axisX,0,motion.axisZ)
        model.quaternion.premultiply(this.turn.setFromAxisAngle(this.axis,p.roll))
      }
      // No pixel-size floor, sprites, or camera-dependent scale. Compress
      // only along world-up during the brief interval of physical contact.
      const thickness=1-p.squash
      const lift=support(model)*thickness
      model.position.set(origin.x+p.x,p.height+lift,origin.z+p.z)
      model.updateMatrix()
      const m=model.matrix.elements
      m[1]*=thickness;m[5]*=thickness;m[9]*=thickness
      const shadow=this.marks[i]
      const u=shadow.material.uniforms
      const extent=u.extent.value
      shadow.visible=p.height<Math.max(.68,4*extent)
      if(!shadow.visible)continue
      // Fit the quad to both the foot and the sun's oblique projection.
      const sun=this.lights.fields.sun.value
      const dx=sun.x/sun.y,dz=sun.z/sun.y,span=p.height+lift
      const pad=Math.max(.28,2*extent)+.14*p.height
      shadow.position.set(model.position.x-.5*dx*span,.00014,model.position.z-.5*dz*span)
      shadow.scale.set(2*pad*Math.hypot(1,dx)+Math.abs(dx)*span,1,2*pad*Math.hypot(1,dz)+Math.abs(dz)*span)
      u.centre.value.set(model.position.x,model.position.z)
      u.height.value=p.height
      u.lift.value=lift
      u.yaw.value=p.yaw
    }
    for(const clamp of this.clamps)clamp.rotation.z=clamp.userData.sign*T.MathUtils.smoothstep(t,0,.083)*1.22
  }
  clear(){
    this.root.clear()
    for(const cracks of this.fractures)cracks.dispose()
    this.fractures.length=0
    this.beam?.geometry.dispose()
    for(const mesh of this.tools)mesh.geometry.dispose()
    for(const mesh of [...this.bodies,...this.marks]){
      mesh.geometry.dispose()
      mesh.material.dispose()
    }
    this.bodies.length=this.marks.length=this.tools.length=this.clamps.length=this.flex.length=0
  }
}
