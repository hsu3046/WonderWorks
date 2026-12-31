// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import type {Environment} from './air';
import type {Flight} from './flight';
import {footstep,type Stride} from './stride';
import {clamp,smooth,mix} from './relief';
import {Wing, riser} from './canopy';
import {Kit,V,limb,finish,glove,boot,black,graphite,slate,white,steel,gold,orange,ember} from './gear';

function harness(mat:T.ShaderMaterial) {
  const k=new Kit();
  // Jacket and padded high collar follow the recline of the harness.
  k.shell([
    [-.1,.005,.121,.093],[.055,.052,.166,.113],[.184,.092,.153,.106],
    [.26,.114,.171,.115],[.38,.145,.203,.125],[.456,.166,.191,.115],
    [.495,.172,.129,.101],[.513,.177,.101,.087]
  ],[black,black,ember,orange],20);
  k.ball(0,.494,.175,.12,.092,.115,ember);
  k.ball(0,.532,.186,.093,.105,.085,black);
  // Seat and tapered airbag wrap around the back.
  k.shell([
    [-.23,.072,.05,.073],[-.215,.073,.163,.18],[-.16,.083,.222,.244],
    [-.045,.137,.229,.262],[.086,.198,.216,.225],[.225,.247,.21,.183],
    [.317,.292,.195,.141],[.41,.291,.188,.108],[.452,.262,.163,.074],[.46,.251,.124,.038]
  ],[black,black,graphite,0x1f2830,0x16212e,graphite,black,graphite,black],22,.74);
  k.ball(0,-.135,-.12,.237,.086,.239,black);
  k.ball(0,-.085,-.233,.231,.068,.135,graphite);
  k.pipe([[-.158,.418,.36],[0,.44,.39],[.158,.418,.36]],.017,graphite);
  for(const s of [-1,1]){
    k.pipe([[.215*s,-.08,.281],[.165*s,.10,.397],[.161*s,.3,.393],[.11*s,.404,.39]],.016,0x354453);
    k.pipe([[.192*s,-.168,.199],[.21*s,.047,.31],[.18*s,.26,.374],[.126*s,.374,.396]],.009,orange);
    k.pipe([[.2*s,.237,.319],[.133*s,.143,.398],[.055*s,.116,.427],[0,.109,.431]],.015,gold);
    k.pipe([[.199*s,.214,.317],[.129*s,.119,.404],[.052*s,.09,.428],[0,.083,.431]],.018,orange);
    k.pipe([[.191*s,.165,.342],[.106*s,.047,.419],[.05*s,.027,.421],[0,.017,.426]],.008,white);
    k.pipe([[.165*s,.364,.361],[.163*s,.485,.233],[.124*s,.492,.111],[.104*s,.405,.028],
      [.186*s,.182,-.096],[.216*s,.076,-.194],[.184*s,-.09,-.287]],.026,black);
    k.pipe([[.204*s,.196,-.111],[.225*s,.018,.02],[.215*s,-.071,.241]],.019,black);
    k.pipe([[.214*s,.218,-.106],[.206*s,.157,-.089],[.211*s,.141,-.122],[.219*s,.2,-.152],[.214*s,.218,-.106]],.007,steel,8);
    k.ball(.187*s,.106,-.114,.046,.024,.056,graphite,10);
    for(let row=0;row<3;row++){
      const end=riser(s,row);
      const mid=[.243*s,.511,-.122+row*.026];
      k.web([[.214*s,.2,-.12],mid,end.toArray()],.009,.0044,black);
      k.pipe([[.208*s,.217,-.125],[mid[0]-s*.008,mid[1],mid[2]],[end.x-s*.008,end.y,end.z]],.0013,row===0?ember:slate);
      k.pipe([[end.x,end.y-.075,end.z],end.toArray()],.011,row===0?ember:graphite);
      k.pipe([[end.x,end.y-.022,end.z],[end.x-s*.01,end.y+.008,end.z],[end.x,end.y+.022,end.z],
        [end.x+s*.01,end.y+.016,end.z],[end.x,end.y-.022,end.z]],.0035,steel);
      // Sewn covers, each marked with its row of locking stitches.
      const x=mid[0],y=mid[1]-.03-row*.041,z=mid[2];
      const tape=[[x-.004*s,y,z],[x,y+.043,z],[x+.004*s,y+.073,z]];
      k.web(tape,.011,.006,row===0?ember:graphite);
      for(let l=0;l<5;l++) {
        const h=y+.01+l*.006;
        k.pipe([[x-s*.01,h,z-.005],[x-s*.013,h,z],[x-s*.01,h,z+.005]],.00082,row===0?gold:slate,5);
      }
    }
    const guide=riser(s,3);
    k.pipe([riser(s,2).toArray(),guide.toArray()],.009,graphite);
    k.ball(guide.x,guide.y,guide.z,.015,.019,.013,steel,8);
  }
  k.pipe([[-.215,.167,-.104],[0,.153,-.156],[.215,.167,-.104]],.018,black);
  k.ball(.017,.152,-.156,.061,.026,.014,graphite);
  return k.mesh(mat);
}

function helmet(mat:T.ShaderMaterial) {
  const k=new Kit();
  k.ball(0,-.018,0,.101,.122,.105,black,18);
  k.shell([
    [-.075,.03,.103,.095],[-.05,.018,.12,.111],[-.034,.014,.126,.122],
    [-.028,.011,.127,.123],[.025,.005,.129,.14],[.043,-.005,.13,.15],
    [.07,-.001,.123,.143],[.106,.006,.098,.114],[.126,.006,.061,.073],[.138,.006,.001,.001]
  ],[black,black,graphite,white,white,gold,gold,orange,orange,gold],24);
  k.ball(0,-.006,-.102,.109,.059,.056,0x121925,20);
  k.ball(0,-.001,-.114,.106,.044,.057,0x355366,20);
  k.pipe([[-.091,.008,-.139],[-.06,.012,-.157],[0,.013,-.173],[.06,.012,-.157],[.091,.008,-.139]],.005,0xdab083);
  for(const s of [-1,1]){
    k.ball(s*.109,-.043,.018,.021,.061,.045,graphite);
    k.pipe([[.098*s,-.053,.02],[.086*s,-.094,-.056],[.046*s,-.111,-.069]],.007,black);
    k.pipe([[s*.059,.092,-.094],[s*.068,.114,-.018],[s*.066,.112,.063]],.011,graphite);
    k.pipe([[s*.093,.071,.086],[s*.055,.062,.129],[s*.037,.044,.139]],.007,black);
    k.ball(.117*s,-.016,-.038,.016,.019,.019,steel,9);
  }
  k.pipe([[-.072,-.008,.122],[0,-.016,.136],[.072,-.008,.122]],.009,graphite);
  return k.mesh(mat);
}

const up=new V(0,1,0);
function place(mesh:T.Mesh, from:T.Vector3, to:T.Vector3) {
  mesh.position.copy(from);
  mesh.quaternion.setFromUnitVectors(up,new V().subVectors(to,from).normalize());
}

function side(s:number,root:T.Group,mat:T.ShaderMaterial,sole:V){
  const arm=limb(mat,.308,.073,orange,true), fore=limb(mat,.273,.065,orange,true);
  const palm=glove(mat,s), shoe=boot(mat);
  const thigh=limb(mat,.422,.102,graphite), leg=limb(mat,.447,.083,0x202a36);
  const k=new Kit();
  k.ball(0,0,0,.093,.10,.093,graphite,14);
  k.ball(0,.025,-.028,.089,.08,.072,0x2a3543);
  k.pipe([[s*.079,.031,.035],[s*.088,.026,-.026],[s*.068,.016,-.079],[0,.013,-.101]],.0035,black);
  const knee=k.mesh(mat);
  const thread=new T.Mesh(new T.CylinderGeometry(.0018,.0018,1,6),new T.MeshBasicMaterial({color:0xffbd32}));
  root.add(arm,fore,palm,thigh,leg,knee,shoe,thread);
  const hip=new V(s*.112,-.067,-.029), shoulder=new V(.184*s,.427,.122);
  const guide=riser(s,3);
  return (f:Flight,pull:number,gait:Stride) => {
    // Two-bone solve, keeping both glove and elbow on the same side
    // of the risers as that brake is pulled.
    const swing=s*gait.weight*Math.sin(gait.angle);
    const sway=.009*(1-.78*f.brakeHold)*Math.sin(f.time*1.28+s*2)+.014*swing-.018*gait.bounce;
    palm.position.set(s*(.366+.015*pull),.483+.006*s-.24*pull+sway,-.302+.054*pull-.004*s+.033*swing);
    palm.rotation.set(-.29-.21*pull+sway*1.88,s*(.31-.32*pull)+sway,-s*(.16+.19*pull)+sway,'YXZ');
    const wrist=palm.localToWorld(new V(0,-.082,.019));
    root.worldToLocal(wrist);
    const axis=wrist.clone().sub(shoulder);
    const length=axis.length();
    axis.normalize();
    const reach=(length*length+.308**2-.273**2)/(2*length);
    const normal=new V(.45*s,-1,.28);
    normal.addScaledVector(axis,-axis.dot(normal)).normalize();
    const elbow=shoulder.clone().addScaledVector(axis,reach).addScaledVector(normal,Math.sqrt(Math.max(0,.308**2-reach**2)));
    place(arm,shoulder,elbow);place(fore,elbow,wrist);
    const loop=palm.localToWorld(new V(-.019*s,.105,-.006));
    root.worldToLocal(loop);
    const d=guide.clone().sub(loop);
    thread.position.lerpVectors(loop,guide,.5);
    thread.scale.y=d.length();
    thread.quaternion.setFromUnitVectors(up,d.normalize());

    // Drop legs on final approach. The speed bar stretches both feet.
    const stand=smooth(12,2,f.clearance);
    const b=clamp(f.bar);
    const phase=.035*Math.sin(f.time*1.53+s)+.042*s*f.roll;
    const upper=.21+phase+b*.17-stand*1.26, lower=-.77+phase*.83+b*.43-stand*.64;
    const joint=knee.position.copy(hip).add(new V(.028*s,.422*Math.sin(upper),-.422*Math.cos(upper)));
    const ankle=shoe.position.copy(joint).add(new V(.016*s,.447*Math.sin(lower),-.447*Math.cos(lower)));
    shoe.rotation.set(1.04-.62*stand+.13*b+phase,-.11*s,.047*s);
    // During a foot launch the contact phase is measured in metres.
    // Plant each sole on the height field and swing the heel clear on
    // recovery. Solve the knee from the two actual bone lengths.
    const {running}=gait;
    if(running>0){
      const foot=footstep(f,gait,s);
      // The boot is planted in the launch slope's frame, independently
      // of the torso leaning into the run and shifting between feet.
      const target=new V(foot.x,foot.y,foot.z).sub(root.position)
        .applyQuaternion(root.quaternion.clone().invert());
      ankle.lerp(target,running);
      const reach=ankle.clone().sub(hip);
      const length=clamp(reach.length(),.105,.8689);
      reach.normalize();
      ankle.copy(hip).addScaledVector(reach,length);
      const widthKnee=(length*length+.422**2-.447**2)/(2*length);
      const axis=new V(0,-reach.z,reach.y).normalize();
      joint.copy(hip).addScaledVector(reach,widthKnee)
        .addScaledVector(axis,Math.sqrt(Math.max(0,.422**2-widthKnee**2)));
      shoe.rotation.x=mix(shoe.rotation.x,foot.pitch-root.rotation.x,running);
    }
    place(thigh,hip,joint);place(leg,joint,ankle);
    shoe.localToWorld(sole.set(0,-.152,-.043));
  };
}

// From behind the wing a pixel can span several centimetres. Weld
// subpixel details for small buffers but keep the same IK and materials.
function distant(source:T.BufferGeometry){
  const result=new T.BufferGeometry();
  for(const [name,attribute] of Object.entries(source.attributes))result.setAttribute(name,attribute);
  const pos=source.getAttribute('position');
  const buckets=new Map<number,number>();
  const weld=new Uint32Array(pos.count);
  for(let i=0;i<pos.count;i++){
    const key=Math.round(pos.getX(i)*41)+128*Math.round(pos.getY(i)*41)+16384*Math.round(pos.getZ(i)*41);
    if(!buckets.has(key))buckets.set(key,i);
    weld[i]=buckets.get(key)!;
  }
  const sourceIndex=source.index!.array,faces:number[]=[];
  for(let i=0;i<sourceIndex.length;i+=3){
    const a=weld[sourceIndex[i]],b=weld[sourceIndex[i+1]],c=weld[sourceIndex[i+2]];
    if(a!==b&&a!==c&&b!==c)faces.push(a,b,c);
  }
  result.setIndex(faces);
  return result;
}

export class Rig extends T.Group {
  readonly wing:Wing;
  readonly pilot=new T.Group();
  private readonly head:T.Mesh;
  private readonly limbs:ReturnType<typeof side>[];
  private readonly levels:{mesh:T.Mesh;full:T.BufferGeometry;small:T.BufferGeometry}[]=[];

  constructor(env:Environment){
    super();
    const fabric=finish(env);
    this.wing=new Wing(env);
    this.head=helmet(fabric);
    this.limbs=[-1,1].map((s,i)=>side(s,this.pilot,fabric,env.uBoots.value[i]));
    this.head.position.set(0,.665,.185);
    this.pilot.add(harness(fabric),this.head);
    for(const mesh of this.pilot.children)if(mesh instanceof T.Mesh&&mesh.material===fabric){
      const full=mesh.geometry;
      this.levels.push({mesh,full,small:distant(full)});
    }
    this.add(this.wing,this.pilot);
  }
  detail(low:boolean,first:boolean){
    this.wing.detail(!low);
    for(const {mesh,full,small} of this.levels)mesh.geometry=low&&!first?small:full;
  }
  get resources(){
    return [...this.wing.resources,...this.levels.flatMap(({full,small})=>[full,small])];
  }
  update(f:Flight,first:boolean,gait:Stride) {
    this.rotation.set(f.pitch*.65,-f.heading,-f.roll,'YXZ');
    const {side,bounce,pace,drive,weight,running,angle}=gait;
    const landing=smooth(0,.18,f.landTime);
    const lean=running*(.11+drive*(.09+.08*pace))-.09*landing*(1-pace);
    this.pilot.position.set(.04*side,(.027+.018*pace)*bounce,0);
    this.pilot.rotation.set(-f.pitch*.41-lean,.06*weight*Math.sin(angle),-.032*side);
    this.pilot.updateMatrix();
    this.head.visible=!first;
    const glance=smooth(2.65,4.25,f.wingTime)*(1-smooth(5.3,7.3,f.wingTime));
    this.head.rotation.set(.7*lean,-f.steer*.56-.7*this.pilot.rotation.y-.82*glance,f.roll*.42+.022*side);
    this.wing.update(f,this.pilot.matrix);
    const brake=Math.max(0,-f.bar,.93*smooth(0,.42,f.landTime)*(1-.68*smooth(2.7,4.7,f.wingTime)));
    this.limbs[0](f,clamp(brake-f.steer*.82),gait);
    this.limbs[1](f,clamp(brake+f.steer*.82),gait);
  }
}
