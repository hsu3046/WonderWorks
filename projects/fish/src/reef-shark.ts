// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { BufferAttribute, Matrix3, Vector3, type BufferGeometry } from 'three/webgpu';
import { nativeShader } from './native-shader';
import { causticField, waterCloud, waterFog, waterNoise } from './shaders';

const bell=(v:number)=>Math.exp(-v*v);
function ramp(a:number,b:number,x:number){
  const t=Math.min(1,Math.max(0,(x-a)/(b-a)));
  return t*t*(3-2*t);
}

// The reef model faces +Z. Shape the unposed mesh once, retaining every bone weight.
function contour(x:number,y:number,z:number,out:Vector3){
  const side=Math.abs(x), head=ramp(.52,.92,z);
  const flank=bell((y+.085)/.115);
  const loin=bell((z+.11)/.32), shoulder=bell((z-.49)/.18);
  const wing=ramp(.165,.48,side);
  const dorsal=ramp(.094,.35,y)*ramp(-.3,0,z);
  const tail=ramp(-.45,-.7,z);
  // Pull in the waist behind the pectoral girdle. Flatten the underside and
  // sharpen the lateral keel where the tail stock meets the caudal fin.
  let width=1-.11*loin+.065*shoulder+.09*head;
  width+=.27*tail*bell((y+.073)/.029);
  width+=.042*flank*bell((z-.16)/.48);
  let height=y+(y+.085)*(-.18*loin-.075*shoulder-.17*head);
  height+=ramp(-.13,-.265,y)*.026*bell((z-.2)/.42);
  height+=.015*head+.015*shoulder-.006*loin;
  // Define the brow, cheek and recessed jaw hinge on both sides.
  const orbit=bell((z-.789)/.044);
  width+=orbit*(.085*bell((y+.033)/.021)-.046*bell((y+.057)/.016));
  width-=.075*bell((z-.71)/.052)*bell((y+.145)/.03);
  height+=.008*orbit*bell((y+.03)/.039);
  height-=.009*bell((z-.734)/.095)*ramp(-.14,-.199,y);
  let length=z+.036*head+.021*ramp(.87,.99,z);
  // Sweep and taper the paired fins independently of the trunk.
  height-=.081*wing;
  length-=.124*wing+.046*dorsal;
  height+=.023*dorsal;
  return out.set(x*width,height,length);
}

export function shapeReefShark(geometry:BufferGeometry){
  const rest=geometry.getAttribute('position'), normals=geometry.getAttribute('normal');
  const shaped=new BufferAttribute(new Float32Array(rest.count*3),3);
  const surface=new BufferAttribute(new Float32Array(rest.count*3),3);
  const point=new Vector3(),dx=new Vector3(),dy=new Vector3(),dz=new Vector3();
  const jacobian=new Matrix3(),normal=new Vector3(),eps=.0001;
  for(let i=0;i<rest.count;i++){
    const x=rest.getX(i),y=rest.getY(i),z=rest.getZ(i);
    contour(x,y,z,point);
    shaped.setXYZ(i,point.x,point.y,point.z);
    // Transform the authored normals across UV seams, preserving hard fin edges.
    contour(x+eps,y,z,dx).sub(point);
    contour(x,y+eps,z,dy).sub(point);
    contour(x,y,z+eps,dz).sub(point);
    jacobian.set(dx.x,dy.x,dz.x,dx.y,dy.y,dz.y,dx.z,dy.z,dz.z).invert().transpose();
    normal.fromBufferAttribute(normals,i).applyMatrix3(jacobian).normalize();
    surface.setXYZ(i,normal.x,normal.y,normal.z);
  }
  geometry.setAttribute('reefRest',rest);
  geometry.setAttribute('position',shaped);
  geometry.setAttribute('normal',surface);
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
}

// Volumetric grain remains isotropic as the cheek turns into the jaw.
const skinGrain=nativeShader<'float'>(`
fn skinGrain(p:vec3<f32>) -> f32 {
  let cell=floor(p);
  let f=fract(p);
  let w=f*f*(3.-2.*f);
  let base=dot(cell,vec3<f32>(1.,157.,113.))+vec4<f32>(0.,1.,157.,158.);
  let a=fract(sin(base)*43758.5453);
  let b=fract(sin(base+113.)*43758.5453);
  let s=mix(a,b,w.z);
  let r=mix(s.xz,s.yw,w.x);
  return mix(r.x,r.y,w.y)-.5;
}`);

// Project mineral-grey countershading, denticles and scars in bind space so
// the markings bend with the swimmer. Reserve the sharp reflections for the eyes.
export const reefSkin=nativeShader<'vec3'>(`
fn reefSkin(local:vec3<f32>, dye:vec3<f32>, p:vec3<f32>, n:vec3<f32>, eye:vec3<f32>, t:f32, fog:f32, strength:f32) -> vec3<f32>{
  let x=abs(local.x);
  let y=local.y;
  let z=local.z;
  let q=vec2<f32>(z+.21*local.x,y+.83*local.x);
  let r=vec2<f32>(z-.29*y,local.x-.72*y);
  let footprint=max(length(dpdx(local)),length(dpdy(local)));
  let detail=1.-smoothstep(.001,.009,footprint);
  let patches=waterCloud(q*vec2<f32>(7.,13.))-.5;
  let flecks=.38*(waterCloud(r*vec2<f32>(31.,43.)+patches*.52)-.5)+.62*skinGrain(local*44.);
  let grit=skinGrain(local*vec3<f32>(139.,139.,103.)+flecks);
  let grain=skinGrain(local*vec3<f32>(471.,471.,287.))*detail;
  let skinNoise=patches*.49+flecks*.46+grit*.16+grain*.28;
  // A scalloped transition separates the dark saddle from the lighter flanks.
  let shoulder=exp(-pow(abs(z-.51)*5.8,2.));
  let boundary=-.151+.059*smoothstep(.02,.63,-z)+.032*shoulder+.021*smoothstep(.72,.96,z);
  let margin=y-boundary+.031*patches+.015*flecks+.004*grit;
  let back=smoothstep(-.11,.084,y+patches*.047);
  let spine=mix(vec3<f32>(.118,.151,.161),vec3<f32>(.033,.045,.053),back);
  let belly=vec3<f32>(.43,.46,.423)*(1.+.28*skinNoise);
  let flank=mix(belly,spine*(1.+skinNoise),smoothstep(-.018,.017,margin));
  // Upper fin roots cross the pale belly; follow the original fin markings there.
  let paired=smoothstep(.075,.137,x)*(1.-smoothstep(-.17,-.141,y))*(1.-smoothstep(.22,.45,dye.g));
  let fin=max(max(smoothstep(.151,.176,x),paired),max(smoothstep(.598,.68,-z),smoothstep(.083,.13,y)));
  let tips=max(smoothstep(.37,.476,x),max(smoothstep(.25,.35,y),smoothstep(.73,.86,-z)));
  let membrane=mix(dye,vec3<f32>(.072,.089,.092),.35)*(1.+skinNoise*.72)*(1.-.53*tips);
  let line=y+.072+.017*sin(z*5.6)+.009*patches;
  let lateral=(1.-smoothstep(.001,.006+footprint*.45,abs(line)))*(1.-smoothstep(.44,.63,abs(z)));
  var skin=mix(flank,membrane,fin)*(1.+.35*lateral);
  // Five curved, tapered gill openings with a raised lip and a shadowed interior.
  let gillY=(y+.092)*14.7;
  let slot=(z-.413-.008*gillY*gillY+.006*gillY+.0016*flecks)/.049;
  let index=clamp(round(slot),0.,4.);
  let edge=slot-index;
  let span=1.-smoothstep(.56,1.,abs(gillY)*(.92+.046*(4.-index)));
  let width=.071*span+.012;
  let softness=min(.13,footprint*8.);
  let slit=1.-smoothstep(width*.32,width+softness,abs(edge));
  let ridge=exp(-pow(abs(edge-.145)*8.,2.));
  let groove=exp(-pow(abs(edge+.09)*5.,2.));
  skin*=1.+span*smoothstep(.109,.14,x)*(.32*ridge-.24*groove-.55*slit);

  // Mouth corners turn upwards under the cheek, continuing across the underside.
  let lip=z-.86+4.9*x*x+347.*x*x*x*x;
  let mouth=smoothstep(.684,.716,z)*(1.-smoothstep(.86,.886,z))*smoothstep(.12,.142,-y);
  let widthLip=.0031+.012*smoothstep(.055,.116,x);
  let gap=1.-smoothstep(.001,widthLip+footprint*.5,abs(lip));
  let lower=exp(-pow(abs(lip+widthLip*1.35)/widthLip,2.));
  skin*=1.+mouth*(.16*lower-.76*gap-.12*exp(-pow(abs(lip)*39.,2.)));
  let nostril=length(vec2<f32>((z-.91)*64.,(y+.141+.12*(z-.91))*170.));
  skin*=1.-.86*(1.-smoothstep(.42,1.,nostril))*smoothstep(.046,.061,x);
  let pores=smoothstep(.72,.85,z)*(1.-smoothstep(.92,1.,z))*smoothstep(.066,.12,-y)*smoothstep(.044,.082,x);
  skin*=1.-.34*pores*smoothstep(.29,.43,grit);
  // Short pale abrasions across the shoulder break up the broadest planes.
  let scarUV=vec2<f32>(z+.52*y+.009*flecks,y);
  let scar=abs(scarUV.x-.228-.014*sin(y*28.));
  let twin=abs(scarUV.x-.255-.008*sin(y*30.));
  let wear=smoothstep(.03,.11,local.x)*(1.-smoothstep(.001,.004+footprint*.35,min(scar,twin)))*(1.-smoothstep(.014,.068,abs(y+.016)));
  skin+=vec3<f32>(.064,.069,.061)*wear*(.8+grit);

  // Symmetric orbital sockets in the shark's bind pose. The brow slopes toward the snout.
  let delta=vec3<f32>(abs(local.x)-.1045,local.y+.056,local.z-.7885);
  let socket=vec2<f32>(delta.z,dot(delta.xy,vec2<f32>(-.48,.88)))/.015;
  let lid=vec2<f32>(socket.x*.85,(socket.y+.28*socket.x)*1.41);
  // Shade the upper cornea under a shallow, forward-sloping rim.
  let radius=length(lid)+.23*max(0.,lid.y+.37*lid.x);
  let fade=1.-smoothstep(.006,.029,footprint);
  let crease=exp(-pow(abs(radius-1.09)*6.,2.));
  let brow=exp(-pow(abs(radius-1.38)*4.,2.))*smoothstep(-.25,1.,lid.y);
  let shade=1.-fade*(.55*crease+.29*exp(-radius*radius*.32)-.25*brow);
  let sun=normalize(vec3<f32>(-.38,.9,-.18));
  let view=normalize(eye-p);
  let diffuse=max(0.,dot(n,sun)+.08*flecks+.075*grit+.13*grain);
  let caustic=causticField(p.xz*.72+p.y*.22,t);
  let light=vec3<f32>(.35,.46,.53)+vec3<f32>(.82,.98,1.02)*diffuse*(1.+.64*strength*caustic);
  let skinSheen=pow(max(dot(n,normalize(view+sun)),0.),13.)*(.033+.048*skinNoise);
  let body=waterFog(skin*light*shade+vec3<f32>(.68,.86,1.)*skinSheen,p,eye,fog);

  // Recover the moving corneal frame from the skinned surface for a view-dependent reflection.
  let dx=dpdx(socket);
  let dy=dpdy(socket);
  let orientation=sign(dx.x*dy.y-dx.y*dy.x);
  let forward=normalize((dpdx(p)*dy.y-dpdy(p)*dx.y)*orientation+vec3<f32>(1e-9));
  let up=normalize((dpdy(p)*dx.x-dpdx(p)*dy.x)*orientation+vec3<f32>(1e-9));
  let cornea=normalize(n*.95+forward*socket.x+up*socket.y);
  let reflection=reflect(-view,cornea);
  let catchlight=pow(max(0.,dot(reflection,normalize(vec3<f32>(-.38,.9,-.18)))),59.);
  let irisUV=socket-vec2<f32>(.10,.045);
  let irisR=length(irisUV);
  let fibres=waterNoise(irisUV/max(.01,irisR)*25.);
  let iris=smoothstep(.53,.63,irisR)*(1.-smoothstep(.66,.84,irisR));
  let globe=vec3<f32>(.001,.003,.005)+vec3<f32>(.048,.054,.047)*iris*(.46+fibres)*(.65-.36*lid.y);
  let sheen=vec3<f32>(.019,.047,.068)*smoothstep(.28,1.,reflection.y);
  let wet=(globe+sheen+vec3<f32>(.71,.87,1.)*catchlight)*(1.-.68*smoothstep(.33,.84,lid.y));
  let mask=(1.-smoothstep(.85,1.,radius))*fade;
  return mix(body,waterFog(wet,p,eye,fog),mask);
}`,[waterNoise,waterCloud,skinGrain,causticField,waterFog]);
