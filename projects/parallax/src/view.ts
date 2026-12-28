// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {bodies,attitude,sun,moon,earth,type Body,type Sky} from './solar';
import {motes} from './motes';
import {trafficView} from './traffic-view';
import type {Traffic} from './objects';
import * as gl from './shaders';

import {asset,binary} from './assets';
import {entryView} from './entry-view';
import {groundView} from './ground-view';
import {moonView} from './moon-view';
export async function viewport(canvas:HTMLCanvasElement,sky:Sky,traffic:Traffic){
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(54,1,.05,11000);
  const loader=new T.TextureLoader();
  const compact=renderer.capabilities.maxTextureSize<8192||matchMedia('(pointer:coarse)').matches;
  const maps=new Map<string,T.Texture>();
  const reduced=['earth','cloud','moon','relief','night','sky','mars','mercury','venus','saturn','jupiter'];
  const pixel={value:1},velocity={value:new T.Vector3()},beta={value:0};
  let neutralFov=54;
  function lens(){
    const requested=neutralFov+traffic.passage.intensity**1.3*(compact?5:9);
    if(Math.abs(requested-camera.fov)<.0001)return;
    camera.fov=requested;
    camera.updateProjectionMatrix();
  }
  function resize(){
    const dpr=Math.min(devicePixelRatio,2,Math.sqrt((compact?1800000:4000000)/innerWidth/innerHeight));
    pixel.value=dpr;
    renderer.setPixelRatio(dpr);renderer.setSize(innerWidth,innerHeight,false);
    camera.aspect=innerWidth/innerHeight;
    neutralFov=Math.max(54,Math.atan(.525/camera.aspect)*360/Math.PI);lens();
    camera.updateProjectionMatrix();
  }
  resize();
  const keys=[...bodies.map(b=>b.key),'night','cloud','relief','sky','rings'];
  async function load(key:string,small:boolean){
    const suffix=key==='rings'?'.png':(small && reduced.includes(key)?'-m.webp':'.webp');
    const map=await loader.loadAsync(asset(key+suffix));
    map.wrapS=key==='rings'?T.ClampToEdgeWrapping:T.RepeatWrapping;
    map.anisotropy=4;
    return map;
  }
  const gltf=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  async function vehicle(name:string){
    const model=await gltf.parseAsync(await binary(name+'.glb'),'');
    model.scene.traverse(obj=>{
      if(obj instanceof T.Mesh && obj.material instanceof T.MeshStandardMaterial && obj.material.map){
        obj.material.map.anisotropy=4;
      }
    });
    // Retain the source node's axis conversion inside the attitude frame.
    const frame=new T.Group();frame.add(model.scene);return frame;
  }
  const regionalImagery=binary('regions.bin').catch(error=>{
    console.warn('Regional imagery unavailable, using global colour map',error);
    window.dispatchEvent(new Event('terrain-map-fallback'));
    return null;
  });
  const [catalog,shapes,iss,hst,landsat,weather,regions]=await Promise.all([binary('hyg.bin'),binary('shapes.bin'),vehicle('iss'),vehicle('hst'),binary('landsat.bin'),binary('billows.bin'),regionalImagery,...keys.map(async key=>{
    maps.set(key,await load(key,compact||key!=='sky'));
  })]);
  const objects=trafficView(scene,traffic,shapes,{iss,hst},camera);
  const dust=motes(scene,traffic.passage);
  const ground=groundView(scene,traffic,compact,landsat,weather,regions);
  const data=new Float32Array(catalog), positions=[], mag=[], ci=[];
  for(let i=0;i<data.length;i+=4){
    const ra=data[i],dec=data[i+1];
    positions.push(Math.cos(ra)*Math.cos(dec),Math.sin(ra)*Math.cos(dec),Math.sin(dec));
    mag.push(data[i+2]);ci.push(data[i+3]);
  }
  const field=new T.BufferGeometry();
  field.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  field.setAttribute('magnitude',new T.Float32BufferAttribute(mag,1));
  field.setAttribute('colorIndex',new T.Float32BufferAttribute(ci,1));
  const galaxy=new T.Mesh(new T.SphereGeometry(9900,64,32),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,vertexShader:gl.vertex,fragmentShader:gl.galaxy,
    uniforms:{sky:{value:maps.get('sky')},velocity,beta}
  }));
  galaxy.renderOrder=-5;
  const stars=new T.Points(field,new T.ShaderMaterial({
    vertexShader:gl.starVertex,fragmentShader:gl.starFragment,uniforms:{pixel,velocity,beta},
    blending:T.AdditiveBlending,transparent:true,depthWrite:false
  }));
  stars.frustumCulled=false;stars.renderOrder=-4;
  scene.add(galaxy,stars);
  const entry=entryView(scene,camera,ground.u.stone.value);
  const sphere=new T.SphereGeometry(1,256,128);
  const dot=new T.PlaneGeometry(1,1);
  function flame(isSun=false){
    return new T.Mesh(dot,new T.ShaderMaterial({
      uniforms:{isSun:{value:isSun},intensity:{value:1},size:{value:0}},
      vertexShader:gl.vertex,fragmentShader:`
      varying vec2 tex;
      uniform bool isSun;
      uniform float intensity,size;
      void main(){
        float d=length(tex-.5)*2.;
        float glow=(.002/(.002+d*d))*(1.-smoothstep(.52,1.,d));
        if(isSun){
          float x=d/max(.0001,size);
          float edge=max(0.,x-1.);
          float aura=.65*exp(-edge*6.)+.28*exp(-edge*1.7)+.18*exp(-edge*.54);
          gl_FragColor=vec4(vec3(1.,.64,.32)*(aura+glow*.5)*(1.-smoothstep(.8,1.,d)),1.);
        }else gl_FragColor=vec4(vec3(1.,.91,.79)*intensity*(glow*1.6+exp(-d*d*50.)),1.);
      }`,depthWrite:false,transparent:true,blending:T.AdditiveBlending
    }));
  }
  const moons=await moonView(scene,traffic,gltf,loader,flame);
  const worlds=bodies.map(b=>{
    const root=new T.Group();
    const height=b===earth?.047:b===sun?.16:.034;
    const uniforms={
      light:{value:new T.Vector3()},eye:{value:new T.Vector3()},kind:{value:b.id},
      albedo:{value:maps.get(b.key)!},cloud:{value:maps.get('cloud')!},night:{value:maps.get('night')!},
      relief:{value:maps.get('relief')!},rings:{value:maps.get('rings')!},
      drift:{value:0},terrainCover:{value:0},ratio:{value:b.polar/b.r},height:{value:height},
      tint:{value:new T.Vector3(...(b===earth?[.12,.43,1]:b.key==='mars'?[1,.42,.18]:[1,.8,.56]))},
      eclipser:{value:new T.Vector3()},shadowSize:{value:0},solarSize:{value:0}
    };
    const globe=new T.Mesh(sphere,new T.ShaderMaterial({vertexShader:gl.orbitalVertex,fragmentShader:gl.fragment,uniforms}));
    globe.scale.y=b.polar/b.r;
    root.add(globe);
    if([399,2,4].includes(b.id)){
      const air=new T.Mesh(sphere,new T.ShaderMaterial({vertexShader:gl.orbitalVertex,fragmentShader:gl.air,uniforms,
        transparent:true,depthWrite:false,side:T.BackSide,blending:T.AdditiveBlending}));
      air.scale.copy(globe.scale).multiplyScalar(1+height);
      root.add(air);
    }
    if(b.id===6){
      const ring=new T.Mesh(new T.RingGeometry(1.11,2.32,512),new T.ShaderMaterial({
        vertexShader:gl.vertex,fragmentShader:gl.ringFragment,uniforms,side:T.DoubleSide,transparent:true,depthWrite:false
      }));
      ring.rotation.x=-Math.PI/2;root.add(ring);
    }
    const sprite=flame(b===sun);
    scene.add(root,sprite);
    return {root,globe,sprite,b,uniforms};
  });
  let focus:Body|undefined,version=0;
  // Keep just one close-up set resident. The medium maps cover every transfer.
  async function detail(b:Body){
    if(focus===b||compact)return;
    focus=b;
    const token=++version;
    for(const w of worlds){
      const {albedo,cloud,night,relief}=w.uniforms;
      for(const [ref,key] of [[albedo,w.b.key],[cloud,'cloud'],[night,'night'],[relief,'relief']] as const){
        if(ref.value!==maps.get(key)){ref.value.dispose();ref.value=maps.get(key)!}
      }
    }
    const u=worlds.find(w=>w.b===b)!.uniforms;
    const list:[{value:T.Texture},string][]=[[u.albedo,b.key]];
    if(b===earth)list.push([u.cloud,'cloud'],[u.night,'night']);
    if(b===moon)list.push([u.relief,'relief']);
    for(const [ref,key] of list){
      if(!reduced.includes(key))continue;
      const texture=await load(key,false);
      if(token!==version){texture.dispose();return}
      ref.value=texture;
    }
  }
  function update(ms:number,observer:T.Vector3,heading:T.Vector3,speed:number){
    objects(observer);dust();
    velocity.value.copy(heading);beta.value=speed;
    const origin=sky.pos(sun,ms);
    const lens=innerHeight*.5/Math.tan(camera.fov*Math.PI/360);
    // All bodies, including natural satellites, share one depth mapping.
    const nearest=traffic.worlds.reduce((min,c)=>Math.min(min,c.p.distanceTo(observer)),Infinity);
    const depthAt=(km:number)=>200+6500*(1-Math.pow(nearest/km,.27));
    moons(ms,observer,camera,lens,depthAt);
    const surface=ground.update(observer,ms);
    worlds.forEach(({root,globe,sprite,b,uniforms:u},i)=>{
      const at=traffic.planets[i].p, rel=at.clone().sub(observer),distance=rel.length();
      const apparent=lens*b.r/distance;
      // Rebase before the GPU's float conversion. Compress empty depth only.
      const depth=depthAt(distance);
      const size=depth*b.r/distance;
      root.visible=apparent>.32;
      root.position.copy(rel).setLength(depth);
      root.scale.setScalar(size);
      root.quaternion.copy(attitude(b,ms));
      const inv=root.quaternion.clone().invert();
      u.eye.value.copy(rel).multiplyScalar(-1/b.r).applyQuaternion(inv);
      u.light.value.copy(origin).sub(at).normalize().applyQuaternion(inv);
      if(b===earth||b===moon){
        const other=b===earth?moon:earth;
        u.eclipser.value.copy(sky.pos(other,ms)).sub(at).divideScalar(b.r).applyQuaternion(inv);
        u.shadowSize.value=other.r/b.r;u.solarSize.value=sun.r/at.distanceTo(origin);
        u.drift.value=-(ms-Date.UTC(2026,0,1))/86400000*.014%1;
      }
      u.terrainCover.value=surface?.b===b?ground.u.cover.value:0;
      globe.visible=u.terrainCover.value<1;
      if([399,2,4].includes(b.id))root.children[1].visible=globe.visible;
      if(surface?.b===b){
        const g=ground.u;
        g.light.value.copy(u.light.value);
        g.albedo.value=u.albedo.value;g.lights.value=u.night.value;
        g.clouds.value=u.cloud.value;g.drift.value=u.drift.value;
      }
      sprite.visible=b===sun||apparent<1.7;
      sprite.position.copy(root.position);sprite.quaternion.copy(camera.quaternion);
      const width=b===sun?Math.max(size*18,depth*55/lens):depth*17/lens;
      sprite.scale.setScalar(width);
      sprite.material.uniforms.size.value=size*2/width;
      sprite.material.uniforms.intensity.value=Math.min(1,apparent*5)*Math.min(1,(1.7-apparent)*1.4);
    });
  }
  return {camera,lens,resize,update,detail,entry,ready:()=>ground.prepare(renderer,camera),draw:()=>{ground.renderClouds(renderer,camera);renderer.render(scene,camera)}};
}
