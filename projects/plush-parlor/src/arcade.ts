// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { dice } from './loop.ts';
import { box,cyl,face,print,texture,disposeTree,type Finishes } from './parts.ts';
import {extension} from './bay.ts';

const ground=-.858;
const {width,depth}=extension,feet=[-.404-width/2,.404+width/2],axles=[-.397-depth,.252];

// The original cabinet ends just below the collection door. Give it a foot,
// wheel mounts and a contact shadow when the visitor steps back or crouches.
export function base(group:T.Group,m:Finishes){
  box(group,m.cream,.972+width,.148,.828+depth,0,-.676,-.075-depth/2,.017);
  box(group,m.pink,.973+width,.016,.83+depth,0,-.633,-.075-depth/2,.007);
  box(group,m.seal,.921+width,.071,.775+depth,0,-.773,-.075-depth/2,.01);
  box(group,m.chrome,.938+width,.011,.79+depth,0,-.746,-.075-depth/2,.004);
  for(const x of feet)for(const z of axles){
    cyl(group,m.rim,.029,.032,x,-.816,z);
    cyl(group,m.seal,.031,.045,x,ground+.031,z,'x');
    cyl(group,m.rim,.016,.046,x,ground+.031,z,'x');
  }
}

function floor(){
  // The light pools, contact shadows and grout lines all live on the floor.
  const map=texture(1536,1536,ctx=>{
    ctx.translate(768,768);ctx.scale(128,128);
    ctx.fillStyle='#494259';ctx.fillRect(-6,-6,12,12);
    function pool(x:number,z:number,w:number,h:number,colour:string){
      ctx.save();ctx.translate(x,z);ctx.scale(w,h);
      const g=ctx.createRadialGradient(0,0,0,0,0,1);
      g.addColorStop(0,colour);g.addColorStop(1,colour.slice(0,7)+'00');
      ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore();
    }
    pool(.4,0,5,5,'#d9c9ee77');
    for(const s of [-1,1]){
      pool(s*1.47,-1.53,.68,.6,'#281d39f0');
      pool(s*1.47,-1,.48,1.35,'#fb63bb9a');
      for(let i=-1;i<5;i++){
        pool(s*2.85,i*.99,.74,.81,'#2c2347dc');
        pool(s*2.22,i*.99,1.32,.22,i%2?'#e694f888':'#61e6ff96');
      }
      for(let i=0;i<4;i++){
        pool(s*(.65+i),-3.27,.23,1.3,i%2?'#ff77cdbd':'#c1ffff94');
      }
    }
    for(let i=-10;i<=10;i++){
      const a=i*.6+.23;
      ctx.fillStyle='#2a213e75';ctx.fillRect(a,-6,.008,12);ctx.fillRect(-6,a,12,.008);
      ctx.fillStyle='#fefaff33';ctx.fillRect(a+.008,-6,.005,12);ctx.fillRect(-6,a+.008,12,.005);
    }
    for(const s of [-1,1])pool(s*(.48+width/2),-.04-depth/2,.31,.89+depth/2,'#ff4f9b88');
    pool(0,-.08-depth/2,.89+width/2,.76+depth/2,'#160d2bfe');
    ctx.shadowBlur=18;ctx.shadowColor='#211330';ctx.fillStyle='#211330';
    ctx.fillRect(-.47-width/2,-.46-depth,.94+width,.77+depth);
    for(const x of feet)for(const z of axles)pool(x,z,.15,.084,'#100917ff');
  });
  // A little light from the reflected row shows through the polished tiles.
  const material=print(map,true);
  material.opacity=.83;
  return material;
}

// Small instanced sets keep the out-of-focus machines inexpensive. The windows
// and illuminated posts are at different depths, including through the side glass.
function row(scene:T.Scene){
  const rng=dice(844);
  const proxy=new T.Object3D();
  const batches=[
    new T.InstancedMesh(new T.BoxGeometry(),new T.MeshLambertMaterial(),800),
    new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),1100),
    new T.InstancedMesh(new T.SphereGeometry(1,10,7),new T.MeshLambertMaterial(),1500),
  ];
  for(const batch of batches){batch.count=0;scene.add(batch);}
  const colour=new T.Color();
  let originX=0,originZ=0,heading=0;
  function part(kind:number,tint:number,x:number,y:number,z:number,w:number,h:number,d:number){
    const mesh=batches[kind],index=mesh.count++;
    if(index>=mesh.instanceMatrix.count)throw Error('Arcade row capacity exceeded');
    proxy.position.set(originX+x*Math.cos(heading)+z*Math.sin(heading),y,originZ+z*Math.cos(heading)-x*Math.sin(heading));
    proxy.rotation.y=heading;proxy.scale.set(w,h,d);proxy.updateMatrix();
    mesh.setMatrixAt(index,proxy.matrix);mesh.setColorAt(index,colour.setHex(tint));
  }
  function booth(x:number,z:number,angle:number,n:number){
    originX=x;originZ=z;heading=angle;
    const trim=[0xff58b4,0x72dcfe,0xde78ff,0xff7ea5,0x81e9f9][n%5];
    const shell=0xdcd1e2,inside=0x79678c,shine=0xfff9fc;
    part(0,shell,0,-.42,0,.949,.765,.792);
    part(0,0x362242,0,-.802,0,.928,.103,.742);
    part(0,shell,0,.886,0,.956,.19,.812);
    part(0,inside,0,.34,-.369,.933,1.06,.05);
    part(1,trim,0,.889,.412,.96,.133,.024);
    part(1,shine,0,.899,.436,.474,.073,.023);
    part(1,shine,0,.789,.384,.939,.025,.074);
    part(1,trim,0,.936,0,.96,.03,.813);
    part(0,0x6f567d,0,-.483,.4,.42,.259,.019);
    part(0,0xcc6791,0,-.483,.417,.329,.192,.022);
    part(1,0xfe77ba,0,-.559,.434,.317,.027,.011);
    part(1,0xffbfdf,0,-.448,.432,.173,.022,.011);
    part(0,shell,0,-.117,.422,.923,.129,.22);
    part(0,0x97758c,0,-.185,.485,.923,.041,.089);
    part(1,trim,0,-.152,.534,.934,.022,.012);
    part(0,0x4e3965,0,-.103,.532,.192,.071,.015);
    part(1,0xff79a7,0,-.106,.543,.083,.032,.01);
    part(1,0xffceec,0,.009,.385,.915,.024,.024);
    for(const s of [-1,1]){
      part(0,shell,.445*s,.364,.345,.061,.911,.087);
      part(0,shell,.445*s,.364,-.348,.061,.911,.087);
      part(1,trim,.45*s,.373,.395,.051,.842,.037);
      part(1,shine,.43*s,.373,.42,.015,.844,.01);
      part(1,shine,.47*s,.44,-.326,.014,.743,.041);
      part(1,s>0?trim:shine,.266*s,-.034,.493,.095,.043,.081);
      part(1,shine,.266*s,-.067,.536,.06,.031,.012);
      part(1,trim,.385*s,-.079,.539,.023,.046,.012);
      part(1,trim,.192*s,-.479,.432,.022,.213,.011);
      part(0,0x755867,.356*s,-.349,.418,.092,.113,.032);
      part(1,0xff95cb,.35*s,-.32,.436,.034,.023,.019);
      part(0,0xf0dcee,.45*s,-.466,.398,.02,.529,.019);
      for(let i=0;i<5;i++)part(1,i===1?shine:trim,.391*s,.064+.138*i,-.313,.041,.057,.023);
    }
    const where=rng.between(-.27,.27);
    part(0,0x38374d,where,.688,.044,.024,.31,.025);
    part(0,shell,where,.542,.044,.229,.129,.164);
    part(1,trim,where,.53,.133,.193,.067,.012);
    for(const s of [-1,1]){
      part(0,0x716887,where+s*.116,.425,.04,.021,.184,.048);
      part(0,shell,where+s*.082,.336,.04,.081,.017,.038);
    }
    for(let i=0;i<14;i++){
      const a=rng.pick([0xfffacd,0xead7ff,0xf9a5d2,0xffd3bb,0xc2ebff,0xfffaf6]);
      const px=-.33+(i%5)*.161+rng.between(-.043,.04);
      const pz=.189-.177*Math.floor(i/5),y=.089+rng.between(0,.096)+Math.floor(i/5)*.081;
      const r=rng.between(.079,.121);
      part(2,a,px,y,pz,r,r*1.04,r);
      for(const s of [-1,1]){
        part(2,a,px+s*r*.61,y+r*.82,pz,.041,i%5===1?.086:.052,.04);
        if(i<5)part(2,0x372440,px+s*.037,y,pz+r,.014,.017,.016);
      }
      if(i<5){
        part(2,a,px,y-.134,pz,.083,.108,.071);
        part(2,0xfff4d7,px,y-.039,pz+r,.031,.022,.019);
      }
    }
  }
  for(const s of [-1,1]){
    booth(s*1.56,-1.73,-s*.16,s>0?1:0);
    for(let i=0;i<4;i++)booth(s*2.89,.89+i*.99,-s*Math.PI/2,i+(s>0?1:4));
    for(let i=0;i<4;i++)booth(s*(1.14+i),-3.81,0,i+(s>0?3:0));
  }
  // Overhead light rails and dark gaps between banks give a crouching player a horizon.
  heading=originX=originZ=0;
  for(let i=-5;i<6;i++){
    part(0,0x443c57,0,1.97,i*1.02,11,.094,.14);
    for(let j=-2;j<=2;j++)part(1,0xd6faff,j*2.15,1.907,i*1.02,1.64,.034,.152);
  }
  // Each reflected LED is locked to its real source as the visitor moves.
  const reflection=new T.Group();
  reflection.position.y=ground*2;reflection.scale.y=-1;
  for(const batch of batches)reflection.add(batch.clone());
  scene.add(reflection);
}

export function arcade(aisle:T.Texture){
  const room=new T.Scene();
  room.background=new T.Color(0x30223b);
  const walls=print(aisle);
  for(const s of [-1,1]){
    face(room,walls,12.04,6.02,0,.04,-5.99*s,s===1?0:Math.PI);
    face(room,walls,12.04,6.02,-5.99*s,.04,0,s*Math.PI/2);
  }
  face(room,floor(),12,12,0,ground,0).rotation.x=-Math.PI/2;
  room.add(new T.HemisphereLight(0xf3eeff,0xc58ac8,1.22));
  const key=new T.DirectionalLight(0xfff6eb,1.05);
  key.position.set(-1,2,2);room.add(key);
  row(room);

  // Render only the distant arcade out of focus. It uses the same camera and
  // perspective as the prize bay. A stationary player can reuse the last image.
  const roomImage=new T.WebGLRenderTarget(1,1);
  const soft=new T.WebGLRenderTarget(1,1,{depthBuffer:false});
  const blur=new T.ShaderMaterial({
    uniforms:{photo:{value:roomImage.texture},spread:{value:new T.Vector2()}},
    depthTest:false,depthWrite:false,
    vertexShader:`varying vec2 tex;
      void main(){tex=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`varying vec2 tex;
      uniform sampler2D photo;uniform vec2 spread;
      void main(){
        vec3 total=vec3(0.);
        float weight=0.;
        vec2 spoke=vec2(1.,0.);
        for(int i=0;i<32;i++){
          spoke=mat2(-.737369,.675490,-.675490,-.737369)*spoke;
          vec3 light=texture2D(photo,tex+spoke*spread*sqrt((float(i)+.5)/32.)).rgb;
          float glow=smoothstep(.59,.94,max(max(light.r,light.g),light.b));
          float aperture=1.+glow*1.45;
          total+=aperture*light*(1.+glow*.53);
          weight+=aperture;
        }
        gl_FragColor=vec4(total/weight,1.);
      }`,
  });
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),blur),flat=new T.OrthographicCamera(-1,1,1,-1,0,1);
  quad.frustumCulled=false;
  const transform=new T.Matrix4(),last=new T.Matrix4();
  function draw(renderer:T.WebGLRenderer,camera:T.PerspectiveCamera){
    camera.updateMatrixWorld();
    transform.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    const w=Math.ceil(renderer.domElement.width*.36),h=Math.ceil(renderer.domElement.height*.36);
    if(last.equals(transform)&&roomImage.width===w&&roomImage.height===h)return;
    roomImage.setSize(w,h);soft.setSize(w,h);
    const spread=Math.min(w,h)*.016;
    blur.uniforms.spread.value.set(spread/w,spread/h);
    const previous=renderer.getRenderTarget();
    renderer.setRenderTarget(roomImage);renderer.render(room,camera);
    renderer.setRenderTarget(soft);renderer.render(quad,flat);
    renderer.setRenderTarget(previous);
    last.copy(transform);
  }
  function dispose(){disposeTree(room);roomImage.dispose();soft.dispose();quad.geometry.dispose();blur.dispose();}
  return {draw,dispose,texture:soft.texture};
}
