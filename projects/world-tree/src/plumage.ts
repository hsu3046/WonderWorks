// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. (https://www.aib.vote)
import {Color,Float32BufferAttribute} from 'three';
import {Batch,V,type Tint} from './model';
import {mix,random,TAU} from './land';

export const birds=['bullfinch','waxwing','raven','eagle'] as const;
export type Species=typeof birds[number];
const rgb=(value:number,factor=1):Tint=>{
  const c=new Color(value);
  return [c.r*factor,c.g*factor,c.b*factor];
};
const black=rgb(0x161723),bead=rgb(0x05070a),shine=rgb(0xdfedff,1.64);
const colours={
  // back, breast, crown, nape, flight feathers, greater coverts, rump
  bullfinch:[0x858e98,0xff5230,0x141521,0xff7246,0x18202a,0xd3dee7,0xe6e4d8],
  waxwing:[0xa18a7c,0xe1bc8c,0xb8906b,0xdca476,0x3d434b,0xf8f1d8,0xb59e96],
  raven:[0x172536,0x1a2431,0x111925,0x141b20,0x172030,0x294052,0x202b39],
  eagle:[0x704832,0x543326,0x956337,0xbc843f,0x42302b,0x6d4735,0x8d725c],
} as const;

// Two sets of positions on one indexed surface. Every primary ends at its own outer
// digit. At rest, the same feathers lie back along the bird's flank, towards its tail.
export function plumage(kind:Species,distant=false){
  const b=new Batch(),bone:number[]=[],rest:number[]=[];
  const [back,chest,cap,nape,pin,bar,rump]=colours[kind];
  const hawk=kind==='eagle',corvid=kind==='raven',crest=kind==='waxwing',large=hawk||corvid;
  const span=corvid?1.15:.96;
  const shape=(x:number,y:number,z:number,w:number,h:number,d:number,shade:Tint,sides=9,rings=7)=>{
    b.ellipsoid(new V(x,y,z),new V(w,h,d),shade,distant?6:sides,distant?4:rings);
  };
  function section(id:number){
    while(bone.length<b.length){bone.push(id);rest.push(0,0,0)}
  }
  // Fine contour feathers overlap down the breast and backwards on the nape.
  // Their tiny tapered tips break up the silhouette and share the motion of the head.
  const rng=random(1874);
  function down(centre:V,radii:V,shade:number,count:number,head=false){
    if(distant)return;
    for(let j=0;j<count;j++){
      const k=rng(-.999,.999),r=Math.sqrt(1-k*k),a=rng(0,TAU);
      const local=new V(Math.cos(a)*r,k,Math.sin(a)*r);
      if(head&&(local.z>.69&&Math.abs(k)<.26||crest&&local.z>.52&&k<.17))continue;
      const p=local.clone().multiply(radii).add(centre);
      const n=local.clone().divide(radii).normalize();
      const d=new V(.083*Math.cos(a*22),-.84,-.69-.51*k);
      d.addScaledVector(n,-n.dot(d)).normalize();
      const side=new V().crossVectors(d,n).normalize();
      const length=rng(.03,.055)*(head?.74:1);
      const width=length*rng(.14,.29);
      const hue=rgb(shade,rng(.62,1.34));
      const id=b.length;
      for(const [u,v,h] of [[-.3,0,-.003],[.21,-1,.002],[.39,0,.005],[.21,1,.002],[1,0,.003]]){
        const q=p.clone().addScaledVector(d,length*u).addScaledVector(side,width*v).addScaledVector(n,h);
        const normal=n.clone().addScaledVector(side,v*.21).addScaledVector(d,u*.137).normalize();
        b.point(q,normal,u,v,hue);
      }
      b.quad(id,id+1,id+2,id+3);b.quad(id+2,id+1,id+4,id+3);
    }
  }
  const width=large?.165:.19;
  shape(0,.006,0,width,.183,.322,rgb(back),14,10);
  shape(0,-.039,.088,width*.983,.174,.255,rgb(chest),22,15);
  down(new V(0,-.039,.088),new V(width*.983,.174,.255),chest,1000);
  shape(0,.037,-.219,.133,.098,.173,rgb(rump));
  const throat=hawk?new V(0,.041,.222):new V(0,.079,.199);
  const collar=hawk?new V(.133,.12,.20):new V(.149,.147,.141);
  const neck=hawk?0x68452c:nape;
  shape(0,throat.y,throat.z,collar.x,collar.y,collar.z,rgb(neck),18,12);
  down(throat,collar,neck,370);
  if(corvid&&!distant){
    // Lance-shaped throat hackles overlap the upper breast.
    for(let i=0;i<59;i++){
      const x=rng(-.09,.09),z=.345-.52*Math.abs(x)+rng(-.008,.006);
      const h=rng(.028,.119);
      b.tube([new V(x,h,z-.031),new V(x,h-.061,z),new V(x*1.12,h-.113,z+.002)],
        t=>.018*(1.-t*t)+.001,rgb(0x182434,rng(.47,1.05)),5,1,1,.78);
    }
  }
  section(0);
  const radius=hawk?.115:corvid?.137:.147;
  shape(0,.166,.225,radius,radius*1.01,.167,rgb(cap),20,16);
  down(new V(0,.166,.225),new V(radius,radius*1.01,.167),cap,745,true);
  if(!large){
    shape(0,.109,.253,.137,.096,.129,rgb(nape),18);
    down(new V(0,.109,.253),new V(.137,.096,.129),nape,389,true);
    if(crest){
      shape(0,.109,.331,.078,.068,.055,black);
      for(let i=-9;i<=9;i+=distant?6:1){
        const x=i*.009;
        b.branch([new V(x,.245,.245),new V(x,.299,.15),new V(x*.39,.352-i*i*.00088+rng(-.008,.008),-.002+rng(-.049,.014))],
          .029,.001,rgb(cap,rng(.61,1.15)),5);
      }
      // The eye stripe is pigment on the crown feathers. Keep the bill and
      // the glints in their own section so the mask never covers the eyes.
      section(5);
    }
  }
  const bill=corvid?.618:crest?.462:.453;
  const upper=[new V(0,.164,.319),new V(0,.17,.382),new V(0,.16,mix(bill,.38,.56)),new V(0,.135,bill)];
  if(hawk){
    // Yellow cere, deep black hooked maxilla, and a shorter lower mandible.
    shape(0,.153,.363,.067,.06,.074,rgb(0xd99127),16,10);
    b.tube([new V(0,.167,.387),new V(0,.172,.438),new V(0,.161,.469),
      new V(0,.139,.485),new V(0,.098,.49),new V(0,.076,.473)],
      t=>.004+.043*(1-t*t),rgb(0x232128),16);
    b.tube([new V(0,.116,.338),new V(0,.106,.418),new V(0,.112,.462)],
      t=>.038-.028*t,rgb(0x29232a),14,1,1,.72);
  }else if(corvid){
    b.tube([new V(0,.151,.307),new V(0,.158,.387),new V(0,.157,.461),new V(0,.144,.541),
      new V(0,.118,.603),new V(0,.105,bill)],t=>.005+.067*(1-t**1.4),rgb(0x151923),15,1,1,.84);
    b.tube([new V(0,.112,.33),new V(0,.107,.431),new V(0,.103,.533),new V(0,.112,.609)],
      t=>.005+.046*(1-t**1.56),rgb(0x11141b),13,1,1,.68);
  }else{
    b.tube(upper,t=>.003+.062*(1-t),black,12,1,1,.68);
    b.branch([new V(0,.12,.322),new V(0,.129,bill-.01)],.036,.004,black,11);
  }
  for(const s of [-1,1]){
    if(hawk){
      shape(.058*s,.163,.399,.006,.008,.013,bead,8,5);
      b.branch([new V(.111*s,.232,.248),new V(.095*s,.226,.316),
        new V(.049*s,.213,.369)],.024,.013,rgb(0xab763a),8);
    }
    if(distant)continue;
    const x=s*radius*.824;
    shape(x,.196,.302,.025,.025,.022,hawk?rgb(0xe4a735):corvid?rgb(0x342921):rgb(0x7a673d),8,5);
    shape(x+s*.009,.198,.305,.02,.02,.019,bead,8,5);
    shape(x+s*.023,.209,.314,.004,.004,.004,shine,6,4);
  }
  section(2);
  // Gripping legs with a rear toe, folded back when the wings open.
  for(const s of [-1,1]){
    const x=s*.075,scale=large?.017:.012;
    const foot=new V(x,-.291,hawk?.002:.047);
    const leg=hawk?rgb(0xc98a38):corvid?rgb(0x161824):rgb(0x574434);
    b.branch([new V(x,-.105,.01),new V(x,-.204,-.036),foot],.024,scale,leg);
    if(distant)continue;
    for(const side of [-1,0,1,2]){
      const t=side===2?0:side;
      const z=side===2?-.048:hawk?.046:.118;
      const toe=new V(x+t*.032,-.29,z);
      b.branch([foot,toe],scale,scale*.63,leg,6);
      b.branch([toe,new V(x+t*.031,-.304,z+.011),new V(x+t*.028,-.333,z+.008)],scale*.74,.001,black,5);
    }
  }
  section(3);
  for(let i=-4;i<=4;i++){
    const u=i/4;
    const d=(corvid?.714:hawk?.68:.602)-(hawk?.076:corvid?.142:.099)*u*u;
    const shaft=(t:number)=>new V(u*mix(.057,.149,t),.023-.05*t+.016*(1-u*u),mix(-.169,-d,t));
    b.tube([shaft(0),shaft(.72),shaft(.92),shaft(1)],t=>.034*(1-.89*t**5),rgb(hawk?rump:pin,1.07-.12*Math.abs(u)),5,1,1,.235);
    if(hawk)b.tube([shaft(.68),shaft(.89),shaft(.963),shaft(1)],
      t=>.039*(1-.85*t**6),rgb(0x342828,.84+.052*Math.cos(i*7)),7,1,1,.33);
    if(crest)b.branch([shaft(.88),shaft(1)],.021,.004,rgb(0xffd432),5);
  }
  section(4);
  for(const s of [-1,1]){
    if(hawk){
      // The eagle has a broad arm, a distinct wrist and long slotted fingers.
      // Each shaft carries a cambered vane with a lighter base and a dark trailing tip.
      const leading=(x:number)=>.169-.074*Math.sin(x*4.16)+.043*Math.sin(x*7.09);
      function quill(x0:number,z0:number,x1:number,z1:number,w:number,k:number,layer:number){
        const dx=x1-x0,dz=z1-z0,len=Math.hypot(dx,dz);
        const finger=layer===0&&x1>1.05, primary=layer===0;
        const hue=primary?finger?0x493834:0x665049:layer===1?0x533829:0x614635;
        const irregular=1+.109*Math.sin(k*25.98)+.046*Math.cos(k*3.61);
        const subdivisions=distant?3:15;
        for(let j=0;j<=subdivisions;j++){
          const t=j/subdivisions;
          const curve=(finger?.046:.015)*Math.sin(t*Math.PI);
          const width=w*(1-.15*t*t-.76*t**10)*(1-(finger?.45:0)*Math.max(0,Math.min(1,(t-.47)*3.48)));
          const shaft=x0+dx*t,reach=z0+dz*t+curve;
          const stripe=primary?.91+.13*Math.sin(t*29+k*.31):.82+.21*t;
          // Back and underside coverts sit on either side of the remiges.
          for(const [i,v] of [-1,-.08,.09,1].entries()){
            const x=shaft-v*width*dz/len,z=reach+v*width*dx/len;
            const u=x/1.61;
            const y=.07+.072*Math.sin(u*3.14)+.037*Math.cos(5.6*z)-.018*t*t
              +.013*layer+.006*(1-v*v)-.0018*k*.29+(finger?.032*t*t:0.);
            const shaftLine=i===1||i===2;
            const tone=rgb(hue,irregular*stripe*(shaftLine?1.21:.83)*(primary?1.36-.75*t:1));
            const id=b.length;
            b.point(new V(s*x,y,z),new V((.19*u+.148*v)*s,1,.155*Math.sin(5*z)).normalize(),u,t,tone);
            if(j&&i)b.quad(id-5,id-4,id,id-1);
            bone.push(s);rest.push(s*x,y,z);
          }
        }
      }
      for(let i=0;i<16;i++){
        const u=i/15,x=.102+.86*u;
        quill(x,leading(x),x-.044+.06*u,-.344-.055*Math.sin(u*Math.PI)-.047*u,.061,i,0);
      }
      const fingers=[[1.06,-.424],[1.222,-.395],[1.377,-.339],[1.496,-.254],
        [1.58,-.158],[1.61,-.057],[1.575,.049],[1.486,.146],[1.352,.202],[1.21,.224]];
      for(const [i,[x,z]] of fingers.entries()){
        const base=.832+i*.024;
        quill(base,leading(base)-.188+.019*i,x,z,.094,i+12,0);
      }
      if(distant)continue;
      for(const layer of [-2,-1,1,2]){
        const count=Math.abs(layer)===2?28:19;
        for(let k=0;k<count;k++){
          const u=k/(count-1),x=.077+u*1.029,start=leading(x);
          const tip=u**5, depth=Math.abs(layer)===2?.16:.31;
          quill(x,start+.014,x+.245*tip,start-depth*(1-.63*tip)-.018*Math.cos(4*k),1.37/count,k,layer);
        }
      }
      continue;
    }
    // Chordwise camber and splayed tips. On the downstroke the primaries fan open,
    // while on the upstroke the wrist flexes and lags the humerus.
    function feather(u:number,v:number,layer:number,colour:Tint,tip=0){
      const chord=(.405+.04*Math.sin(u*3.8))*(1-.46*u**5);
      const x=.115+u*span;
      const leading=.176-.137*Math.sin(Math.PI*u)+.095*Math.sin(4.5*u)-.224*u**4;
      const z=leading-chord*v;
      const y=.055+.072*Math.sin(Math.PI*u)+.048*Math.sin(v*Math.PI)+.029*u+.009*layer-.025*tip;
      const normal=new V(s*(.19+u*.08),1.,.5-v);
      b.point(new V(s*x,y,z),normal.normalize(),u,v,colour);
      // Do not shear one flat wing into another. Fold the wrist, fan and coverts
      // independently over the rounded flank so the outer margins overlap.
      const fw=width*(.87+.164*Math.sin(2.71*v))-.083*u*u+.008*layer;
      rest.push(s*fw,.114-.241*v*(1-u*.62)-.081*u*u+.013*layer,
        .149-.26*u-.031*u*u-.442*v*(.48+.48*u));
      bone.push(s);
    }
    function row(count:number,depth:number,layer:number){
      for(let j=0;j<count;j++){
        const u=(j+.5)/count;
        const outer=u>.55;
        const extent=depth*(1-.049*Math.sin(j*12.2)-.108*u**5);
        const steps=distant?3:7;
        for(let k=0;k<=steps;k++){
          const f=k/steps;
          const sweep=f*(.11+.043*layer)*u**2;
          const centre=u*(.84+.16*f)+sweep;
          const width=(.92-.61*f**9)/count;
          for(const sign of [-1,1]){
            const a=centre+sign*width;
            let colour:number=layer===0?pin:layer===1?bar:back;
            if(crest&&outer&&k>=6&&layer===1)colour=0xee3721;
            if(crest&&layer===0&&k===7)colour=0xfbe9b1;
            if(layer===1&&k<6)colour=pin;
            const id=b.length;
            feather(a,extent*f+(layer?0:.054),layer,rgb(colour,(1+.15*Math.sin(j*2.41))*(.81+.21*f)),f);
            if(k&&sign===1)b.quad(id-3,id-2,id,id-1);
          }
        }
      }
    }
    row(distant?9:16,1,0);
    if(!distant){row(13,.61,1);row(10,.37,2)}
  }
  const g=b.geometry();
  // In a glide the nape lies low, almost continuous with the line of the back.
  if(hawk){
    const a=g.getAttribute('position');
    for(let i=0;i<bone.length;i++)if(bone[i]===2)a.setXYZ(i,a.getX(i),a.getY(i)-.105,a.getZ(i)+.103);
    // Keep the talons close to the belly with the short tarsus swept behind.
    for(let i=0;i<bone.length;i++)if(bone[i]===3)a.setXYZ(i,a.getX(i),a.getY(i)-.027,a.getZ(i)-.029);
  }
  g.setAttribute('joint',new Float32BufferAttribute(bone,1));
  g.setAttribute('rest',new Float32BufferAttribute(rest,3));
  return g;
}
