// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Sewn panels, boots and webbing. Use World Tree's indexed sweep builder
// to keep each moving piece a single mesh, even the laces and eyelets.
import * as T from 'three';
import {Batch, V, type Tint} from '../../../projects/world-tree/src/model.ts';
import {flightSun,type Environment} from './air';

export {V};
export const black=0x121a24, graphite=0x26303c, slate=0x394558, orange=0xff5317,
  ember=0xae2812, gold=0xffb52d, white=0xebeadd, steel=0x9ba5aa;

export function finish(env:Environment) {
  return new T.ShaderMaterial({uniforms:env, side:T.DoubleSide,
    vertexShader:flightSun+/* glsl */`
    attribute vec3 tint;
    varying vec3 vN,vEye,vColour,vLocal;
    void main(){
      vec4 p=modelMatrix*vec4(position,1.);
      vN=mat3(modelMatrix)*normal;
      vEye=cameraPosition-p.xyz;
      vSunlit=visibleSun(p.xyz);
      vColour=tint; vLocal=position;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
    fragmentShader:/* glsl */`
    uniform vec3 uSun,uBeam,uFill;
    uniform float uWaterline;
    varying float vSunlit;
    varying vec3 vN,vEye,vColour,vLocal;
    void main(){
      // Clip submerged equipment in the mirror as well as the main view.
      if(cameraPosition.y-vEye.y<uWaterline)discard;
      vec3 c=vColour;
      vec3 n=normalize(vN),v=normalize(vEye);
      float h=dot(n,normalize(v+uSun));
      float gloss=pow(max(0.,h),28.);
      float sky=.72+.28*n.y;
      vec3 bounce=(uFill+vec3(.17,.17,.16))*sky+vec3(.12,.102,.063)*(1.-n.y);
      vec3 diffuse=uBeam*.73*vSunlit*max(0.,dot(n,uSun));
      bounce*=.725+.275*vSunlit;
      float grazing=pow(max(0.,1.-abs(dot(n,v))),3.);
      // The woven surface is filtered out before the fabric is a pixel wide.
      float thread=sin((vLocal.x+vLocal.y)*3660.)*sin((vLocal.z-vLocal.y)*2210.);
      float weave=1.+.151*thread*(1.-smoothstep(.00055,.00192,length(fwidth(vLocal))));
      float fleck=fract(52.982*fract(dot(floor(vLocal*1450.),vec3(.06711,.00584,.05317))))-.5;
      weave+=fleck*.21*(1.-smoothstep(.0008,.0026,length(fwidth(vLocal))));
      vec3 light=c*weave*(bounce+diffuse);
      light+=vec3(.88,.89,.94)*(.044*gloss*vSunlit+.026*grazing);
      gl_FragColor=vec4(light,1.);
      #include <colorspace_fragment>
    }`,
  });
}

export class Kit extends Batch {
  paint(hex: number, value=1): Tint {
    const c=new T.Color(hex);
    return [c.r*value,c.g*value,c.b*value];
  }
  ball(x:number,y:number,z:number,w:number,h:number,d:number,hex:number,n=12){
    this.ellipsoid(new V(x,y,z),new V(w,h,d),this.paint(hex),n,Math.ceil(n*.68));
  }
  pipe(points:number[][],r:number,hex:number,segments=6){
    this.tube(points.map(p=>new V(...p)),()=>r,this.paint(hex),segments);
  }
  web(points:number[][],w:number,depth:number,hex:number){
    this.tube(points.map(p=>new V(...p)),()=>w,this.paint(hex),10,1,1,depth/w);
  }
  // Each cross section is height, fore/aft axis, width and depth radii.
  // An optional fifth value shifts the section laterally.
  shell(rows:number[][],colours:number[],sides=18,power=1){
    const sp=(n:number)=>Math.sign(n)*Math.pow(Math.abs(n),power);
    const points:V[][]=rows.map(([y,z,w,d,x=0])=>Array.from({length:sides},(_,i)=>{
      const a=i/sides*Math.PI*2;
      return new V(x+w*sp(Math.sin(a)),y,z+d*sp(Math.cos(a)));
    }));
    for(let j=0;j<rows.length;j++){
      const row=points[j];
      for(let i=0;i<=sides;i++){
        const k=i%sides, p=row[k];
        const around=row[(i+1)%sides].clone().sub(row[(i+sides-1)%sides]);
        const along=points[Math.min(j+1,rows.length-1)][k].clone().sub(points[Math.max(0,j-1)][k]);
        const normal=around.cross(along).normalize();
        const a=this.length;
        this.point(p,normal,i/sides,j/(rows.length-1),this.paint(colours[Math.min(colours.length-1,j)]));
        if(i&&j)this.quad(a-sides-2,a-sides-1,a,a-1);
      }
    }
  }
  mesh(material: T.ShaderMaterial) {
    return new T.Mesh(this.geometry(),material);
  }
}

// The local Y axis of a sleeve is its centre line. Small-radius folds stay
// on the cloth when the elbow bends or the knee comes forward.
export function limb(mat: T.ShaderMaterial, length:number, r:number, colour:number, jacket=false){
  const kit=new Kit();
  const rows:number[][]=[], tints:number[]=[];
  for(const [t,k] of [[-.14,.14],[-.10,.75],[0,1.05],[.12,1.11],[.25,.99],[.27,1.08],
    [.38,1.02],[.42,.91],[.51,.98],[.69,.91],[.73,.87],[.76,.96],[.85,.83],[.9,.9],[.97,.73],[1,.71],[1.04,.42]]){
    rows.push([t*length,Math.sin(t*16)*r*.046,r*k,r*k*1.03,Math.sin(t*11)*r*.037]);
    tints.push(t>.9?black: jacket && t>.77?ember:colour);
  }
  kit.shell(rows,tints,16);
  if(jacket){
    kit.pipe(rows.slice(1,13).map(([y,z,w])=>[w*.99,y,z]),.0022,ember);
    kit.pipe(rows.slice(1,12).map(([y,z,w])=>[-w*.99,y,z]),.0022,gold);
  }
  return kit.mesh(mat);
}

export function boot(mat:T.ShaderMaterial) {
  const k=new Kit();
  k.shell([
    [-.148,-.045,.013,.013],[-.146,-.049,.064,.151],[-.132,-.05,.077,.164],
    [-.112,-.05,.078,.165],[-.102,-.05,.079,.163],[-.097,-.051,.077,.16],
    [-.081,-.049,.074,.158],[-.063,-.051,.073,.154],[-.043,-.049,.071,.145],
    [-.026,-.036,.069,.121],[.018,-.009,.064,.082],[.064,.001,.066,.076],
    [.075,.001,.068,.078],[.088,.001,.066,.075],[.089,.001,.05,.055]
  ],[black,black,graphite,black,gold,gold,black,black,graphite,slate,graphite,black,orange,black,black],20,.75);
  // Rubber rand, divided tread and tongue.
  for(let i=0;i<8;i++){
    const z=.065-i*.034;
    k.pipe([[-.056,-.144,z],[0,-.147,z-.012],[.056,-.144,z]],.008,black);
  }
  k.ball(0,.012,-.069,.046,.078,.042,black);
  k.ball(0,-.064,-.15,.068,.036,.055,0x1d2731);
  for(const side of [-1,1]){
    k.pipe([[.054*side,-.063,-.163],[.06*side,-.04,-.091],[.057*side,.026,-.054],[.03*side,.058,-.069]],.005,black);
    k.pipe([[.067*side,-.079,.026],[.069*side,-.028,-.018],[.054*side,-.016,-.065]],.006,orange);
    k.pipe([[.061*side,-.03,-.066],[.068*side,-.076,-.109],[.058*side,-.066,-.152]],.004,slate);
  }
  const lace=[[-.028,-.153],[-.009,-.132],[.003,-.112],[.017,-.101],[.032,-.095],[.047,-.091]];
  lace.forEach(([y,z],i)=>{
    for(const s of [-1,1]){
      k.ball(.038*s,y,z,.006,.005,.006,steel,7);
      if(!i)continue;
      const [a,b]=lace[i-1];
      k.pipe([[s*.038,y,z],[0,(a+y)/2+.006,(b+z)/2-.012],[-s*.038,a,b]],.0028,0xbac0b4,5);
    }
  });
  return k.mesh(mat);
}

// A leather climbing glove wraps around the brake toggle. Sweep each
// digit around its joints, pinching the gussets and rounding the tips.
// The same mesh is visible from under the wing and through the pilot's eyes.
export function glove(mat:T.ShaderMaterial, s:number){
  const k=new Kit();
  const hide=0x424952, palm=0x252d38, seam=0x1b212a, cloth=0x253141;
  const p=(x:number,y:number,z:number)=>new V(x*s*.001,y*.001,z*.001);
  function digit(rows:number[][],radius:number,thumb=false){
    const curve=new T.CatmullRomCurve3(rows.map(([x,y,z])=>p(x,y,z)));
    const path=curve.getPoints(28);
    const sides=16;
    const up=new V(0,1,0);
    const stitch:V[]=[];
    let axis=new V();
    for(let j=0;j<path.length;j++){
      const t=j/(path.length-1);
      const tan=curve.getTangent(t);
      axis.crossVectors(tan,up).normalize();
      up.crossVectors(axis,tan).normalize();
      const tip=T.MathUtils.clamp((t-.814)/.186,0,1);
      const fold=(at:number)=>Math.exp(-(((t-at)*21)**2));
      const knuckles=1+.071*fold(.45)+.047*fold(.69)-.073*fold(.54)-.058*fold(.77);
      const r=radius*.001*(1.08-.158*t)*knuckles*Math.sqrt(1-.999*tip*tip);
      for(let i=0;i<=sides;i++){
        const a=Math.PI*2*i/sides;
        const n=up.clone().multiplyScalar(Math.cos(a)).addScaledVector(axis,Math.sin(a));
        const welt=.058*Math.exp(-((Math.abs(Math.cos(a))-.34)**2)*113);
        const pad=n.clone().multiplyScalar(r*(1+welt));
        // Flatten the pads in contact with the toggle and adjoining fingers.
        if(!thumb){
          pad.y*=1.085-.145*Math.abs(n.y)**4;
          if(pad.x*s>0&&t>.54)pad.x*=.76;
        }
        const at=path[j].clone().add(pad);
        n.lerp(tan,tip*.99).normalize();
        const outer=Math.max(0,-s*n.x*.82-n.z*.41);
        const leather=thumb?(t>.68?palm:hide):(t>.73?cloth:t>.29?hide:palm);
        const ao=.63+.37*Math.sin(Math.PI*t)+.16*outer-(thumb?.14:.48)*Math.abs(n.y)**2;
        const idx=k.length;
        k.point(at,n,i/sides,t,k.paint(leather,ao));
        if(i&&j)k.quad(idx-sides-2,idx-sides-1,idx,idx-1);
        if(i===(s>0?2:14)&&j>=5&&j<(thumb?21:20))stitch.push(at);
      }
    }
    k.tube(stitch,()=>thumb?.0008:.00046,k.paint(thumb?ember:seam),5);
  }
  // Gauntlet and palm are narrower on the little-finger side.
  k.shell([
    [-.119,.026,.036,.038],[-.103,.021,.057,.056],[-.092,.018,.063,.058],
    [-.087,.013,.063,.059],[-.082,.011,.056,.051],[-.066,.009,.054,.052],
    [-.054,.008,.049,.046],[-.047,.006,.044,.044],[-.029,.005,.041,.042,.006*s],
    [-.011,.005,.038,.041,.012*s],[.012,.005,.035,.041,.015*s],
    [.031,.002,.033,.039,.016*s],[.048,-.001,.028,.036,.017*s],
    [.057,-.002,.018,.024,.017*s],[.060,-.006,.003,.004,.014*s],
  ],[black,black,graphite,orange,cloth,cloth,black,black,palm,cloth,graphite,graphite,cloth,palm],24,.89);
  const band=(height:number,width:number,colour:number)=>{
    const loop=Array.from({length:25},(_,i)=>{
      const angle=i*Math.PI/12;
      return p(54*Math.sin(angle),height-3*Math.sin(2*angle),9+51*Math.cos(angle));
    });
    k.tube(loop,()=>width,k.paint(colour),7);
  };
  band(-64,.007,black);
  band(-66,.0018,slate);
  k.ball(-s*.034,-.065,.048,.019,.009,.012,graphite,12);
  k.ball(-s*.037,-.064,.055,.014,.004,.006,orange,10);
  // Index reaches forward, middle and ring fingers hold the line and
  // the little finger tucks back against the heel of the hand.
  digit([[25,37,-16],[15,44,-34],[-9,49,-43],[-33,50,-39],[-46,46,-22],[-42,39,-5],[-28,35,4]],13.1);
  digit([[24,18,-20],[12,23,-39],[-15,25,-47],[-42,26,-41],[-51,21,-22],[-46,15,-1],[-27,12,7]],13.9);
  digit([[23,-3,-19],[11,0,-36],[-14,1,-44],[-38,2,-36],[-46,-3,-19],[-40,-6,1],[-24,-8,6]],13.1);
  digit([[18,-19,-11],[8,-19,-28],[-11,-20,-34],[-31,-20,-29],[-39,-23,-16],[-33,-27,1],[-18,-27,6]],11.8);
  // The thenar pad joins the wrist. The thumb crosses the index and
  // rests against the bent middle phalanx, clear of the vertical webbing.
  k.ball(-.012*s,-.004,.026,.027,.038,.019,palm,16);
  digit([[-5,-26,18],[-17,-8,29],[-26,14,31],[-38,32,23],[-52,39,10],[-60,37,-4],[-63,26,-19]],16.1,true);
  // Flat pull tab, knot and cord emerging above the thumb.
  const strap=[[-25,54,-13],[-26,70,-11],[-23,91,-9],[-18,96,-6],[-9,91,1],
    [5,71,14],[8,55,16],[7,-35,9],[-13,-44,-9],[-21,-36,-12],[-25,54,-13]];
  k.web(strap.map(row=>p(row[0],row[1],row[2]).toArray()),.008,.004,orange);
  k.pipe([[-.022*s,.090,-.008],[-.018*s,.105,-.006],[-.009*s,.091,0]],.004,black,9);
  k.pipe([[-.021*s,.073,-.006],[-.017*s,.091,-.003],[-.008*s,.089,.003],[.004*s,.062,.014]],.001,gold,5);
  k.pipe([[-.018*s,.055,-.013],[-.021*s,-.039,-.013]],.014,black,12);
  k.ball(-.019*s,.102,-.006,.006,.006,.006,black,12);
  return k.mesh(mat);
}
