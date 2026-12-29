// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import {
  animate,
  btn,
  canvas,
  clamp,
  drag,
  material,
  point,
  pointerRay,
  random,
  setReadout,
  run,
  smooth,
  webgl,
} from '../shared/studio';
import { createSilk } from './silk';
import { butterflies } from './butterflies';
import { stormRain } from './rain';
import { soundtrack } from './soundtrack';
import { toolbar, weatherButton } from './controls';
import { navigation } from './navigation';
import { woodland, sampleForest } from './forest';
import leafUrl from './leaf.png';
import forestUrl from './forest.jpg';
import { mossOnBark } from './moss';
import { spiderBody } from './spider';
import { createLegs } from './legs';
import { createWebSound } from './sound';
import { walker, patrol, approach, repair, advance } from './travel';
import { Web } from './vendor/web';
import { grow } from './vendor/garden';
import { LOOKS, VERSIONS } from './vendor/versions';
import type { Version } from './vendor/versions';
import barkUrl from './vendor/bark_brown_02_diff_512.jpg';
import barkNormalUrl from './vendor/bark_brown_02_nor_gl_512.jpg';

run(async () => {
  const renderer = webgl(),
    scene = new T.Scene(),
    camera = new T.PerspectiveCamera(40, 1, 0.03, 35);
  const loader = new T.TextureLoader();
  const [grain, normals, blade, panorama] = await Promise.all(
    [barkUrl, barkNormalUrl, leafUrl, forestUrl].map(url => loader.loadAsync(url)),
  );
  const forest = woodland(scene, panorama);
  const rain = stormRain(scene);
  const flutter = butterflies(scene);
  const sun = new T.DirectionalLight();
  const skyLight = new T.HemisphereLight(0xffe9cf,0x483927,1.45);
  scene.add(sun,skyLight);
  const fill=new T.DirectionalLight(0xfff3df,1.25);
  fill.position.set(3,4,4);
  scene.add(fill);
  const silk = createSilk(scene,canvas);
  // Droplets only translate and scale uniformly. Pack each pose into
  // four floats so no rotation matrix has to cross the bus per bead.
  const bead = new T.SphereGeometry(1, 18, 13);
  const geometry = new T.InstancedBufferGeometry();
  geometry.setIndex(bead.index);
  geometry.setAttribute('position', bead.attributes.position!);
  geometry.setAttribute('normal', bead.attributes.normal!);
  const poses = new T.InstancedBufferAttribute(new Float32Array(4200 * 4), 4).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('beadPose', poses);
  const behind = { value: new T.FramebufferTexture(1, 1) };
  const drops = new T.Mesh(
    geometry,
    new T.ShaderMaterial({
      uniforms: {
        ...forest.uniforms,
        behind,
        sunlight: { value: new T.Vector3() },
        tint: { value: new T.Color() },
      },
      transparent: true,
      depthWrite: false,
      vertexShader: `attribute vec4 beadPose;
        varying vec3 n,eye;
        varying float weight;
        void main(){
          vec4 origin=modelViewMatrix*vec4(beadPose.xyz,1.);
          weight=smoothstep(.004,.019,beadPose.w);
          // Gravity elongates larger drops below the point where silk holds them.
          float stretch=1.+.085*weight;
          float taper=1.-.066*weight*position.y;
          vec3 shape=position*vec3(taper,stretch,taper);
          vec3 grad=normal/vec3(taper,stretch,taper);
          grad.y+=.066*weight*dot(normal.xz,normal.xz)/(taper*stretch);
          n=normalMatrix*grad;
          vec4 w=origin+modelViewMatrix*vec4(shape*beadPose.w,0.);
          eye=w.xyz;
          gl_Position=projectionMatrix*w;
        }`,
      fragmentShader: `${sampleForest}
        uniform vec3 sunlight,tint;
        uniform sampler2D behind;
        vec3 transmitted(vec2 uv,vec2 offset){
          // Four taps smooth thin strands in the inverted image.
          vec2 px=1./vec2(textureSize(behind,0));
          vec2 at=clamp(uv+offset,px,1.-px);
          vec3 rgb=.25*(texture2D(behind,at+px).rgb+texture2D(behind,at-px).rgb+
            texture2D(behind,at+vec2(px.x,-px.y)).rgb+texture2D(behind,at+vec2(-px.x,px.y)).rgb);
          return pow(rgb,vec3(2.2));
        }
        varying vec3 n,eye;
        varying float weight;
        void main(){
          vec3 N=normalize(n),I=normalize(eye);
          vec3 L=normalize(mat3(viewMatrix)*sunlight);
          float facing=clamp(dot(-I,N),0.,1.);
          float fresnel=.02+.98*pow(1.-facing,5.);
          vec3 inside=refract(I,N,1./1.333);
          vec3 exitNormal=normalize(N-2.*dot(N,inside)*inside);
          vec3 through=refract(inside,exitNormal,1.333);
          vec3 reflected=reflect(I,N);
          // Rays through the two water surfaces converge and invert the local scene.
          vec2 frameSize=vec2(textureSize(behind,0));
          vec2 uv=gl_FragCoord.xy/frameSize;
          vec2 offset=(through.xy-I.xy)*vec2(frameSize.y/frameSize.x,1.)*.32;
          vec2 hit=uv+offset;
          vec2 border=min(hit,1.-hit);
          float valid=smoothstep(.0,.08,min(border.x,border.y));
          float footprint=clamp(length(fwidth(N)),.0,1.);
          float lod=clamp(log2(150.*footprint),.25,5.);
          vec3 throughLight=mix(forest(through*mat3(viewMatrix),lod),transmitted(uv,offset),valid);
          vec3 sky=forest(reflected*mat3(viewMatrix),lod+.65);
          vec3 up=mat3(viewMatrix)*vec3(0.,1.,0.);
          float elevation=dot(reflected,up);
          float sunDot=max(0.,dot(reflected,L));
          float glint=pow(sunDot,mix(1200.,55.,footprint));
          float direct=pow(max(0.,dot(through,L)),85.);
          // Broad sky reflection and a thin, concentrated arc at the lower rim.
          float windowLight=smoothstep(.44,.96,elevation);
          vec3 gap=normalize(mat3(viewMatrix)*vec3(-.53,.82,.36));
          float pin=pow(max(0.,dot(reflected,gap)),mix(360.,26.,footprint));
          float rim=1.-smoothstep(.025,.085+footprint*.13,abs(facing-.36));
          float arc=rim*smoothstep(.3,.9,-dot(N,up));
          vec3 c=mix(throughLight*(.82+.23*facing),sky*1.3,fresnel);
          c*=.48+.52*smoothstep(.02,.38,facing);
          c+=vec3(.70,.83,1.)*windowLight*(.09+.75*fresnel);
          c+=tint*(glint*3.8+direct*.47+pin*1.8)+vec3(1.,.98,.92)*arc*.48;
          float alpha=clamp(.73+.19*weight+.22*fresnel+.56*(arc+glint+pin),0.,1.);
          gl_FragColor=vec4(c,alpha);
          #include <colorspace_fragment>
        }`,
    }),
  );
  drops.frustumCulled = false;
  // Copy once after the silk and before the first bead, excluding the weather fade.
  drops.renderOrder = 2;
  drops.onBeforeRender = () => {
    if (behind.value.image.width !== canvas.width || behind.value.image.height !== canvas.height) {
      behind.value.dispose();
      behind.value = new T.FramebufferTexture(canvas.width, canvas.height);
      behind.value.minFilter = behind.value.magFilter = T.LinearFilter;
    }
    renderer.copyFramebufferToTexture(behind.value);
  };
  scene.add(drops);
  const bark = material('#4d4330', 0.91),
    leaf = material('#707b43', 0.77),
    twigs = new T.Group();
  scene.add(twigs);
  grain.colorSpace = T.SRGBColorSpace;
  for (const map of [grain, normals]) {
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  }
  bark.map = grain;
  bark.normalMap = normals;
  bark.normalScale.set(1.12, 1.12);
  mossOnBark(bark);
  const garden = grow(innerWidth < 620 ? 0.58 : 0.84);
  twigs.add(new T.Mesh(garden.merged, bark));
  leaf.side = T.DoubleSide;
  blade.colorSpace = T.SRGBColorSpace;
  blade.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  leaf.map = leaf.bumpMap = blade;
  leaf.emissiveMap = blade;
  leaf.emissive.set(0xffeca3);
  leaf.bumpScale = .012;
  leaf.alphaTest = .42;
  const windTime = { value: 0 };
  leaf.onBeforeCompile = shader => {
    shader.uniforms.windTime = windTime;
    shader.vertexShader = 'uniform float windTime;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      float phase = dot(instanceMatrix[3].xyz,vec3(2.,1.,3.)) + instanceMatrix[0].y*8.;
      transformed.z += position.x*position.x*.055*(sin(windTime+phase)+.32*sin(windTime*2.7+phase));
    `);
  };
  function instances(geo: T.BufferGeometry, mat: T.Material, placements: T.Matrix4[]) {
    const growth = new T.InstancedMesh(geo, mat, placements.length);
    placements.forEach((matrix, i) => growth.setMatrixAt(i, matrix));
    if (mat === leaf) {
      const vary = random(77);
      placements.forEach((_, i) => growth.setColorAt(i,
        new T.Color().setRGB(.65 + vary()*.54, .7 + vary()*.42, .52 + vary()*.58)));
    }
    twigs.add(growth);
  }
  instances(garden.leafGeo, leaf, garden.leafAt);
  instances(garden.canopyGeo, leaf, garden.canopyAt);
  instances(garden.budGeo, bark, garden.buds);
  const spiders = [0, 1].map((i) => {
    const group = new T.Group();
    group.scale.setScalar(i === 1 ? .90 : 1);
    scene.add(group);
    const chitin = spiderBody(group, i === 1);
    return { ...walker(group), poseLegs: createLegs(group,chitin,i===1) };
  });
  // Each preset has a different web topology. Dissolve the last composite over
  // the live scene, so even a second click mid-transition starts at the visible frame.
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const duration = .9;
  let fadeTime = 0;
  const frame = { value: null as T.FramebufferTexture | null };
  const opacity = { value: 0 };
  const dissolve = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
    uniforms: { frame, opacity },
    transparent: true,
    depthTest: false,
    depthWrite: false,
    // Framebuffer pixels already include tone mapping and display encoding.
    vertexShader: `varying vec2 vUv;
      void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `uniform sampler2D frame;
      uniform float opacity;
      varying vec2 vUv;
      void main(){gl_FragColor=vec4(texture2D(frame,vUv).rgb,opacity);}`,
  }));
  dissolve.visible = dissolve.frustumCulled = false;
  dissolve.renderOrder = 100;
  scene.add(dissolve);

  function finishFade() {
    dissolve.visible = false;
    frame.value?.dispose();
    frame.value = null;
  }
  function beginFade() {
    if (reducedMotion.matches) return finishFade();
    renderer.render(scene, camera);
    const snapshot = new T.FramebufferTexture(canvas.width, canvas.height);
    renderer.copyFramebufferToTexture(snapshot);
    frame.value?.dispose();
    frame.value = snapshot;
    fadeTime = 0;
    opacity.value = 1;
    dissolve.visible = true;
  }

  const seed = 32;
  const wander = random(574);
  let version: Version = 'dawn',
    web: Web,
    yaw = 0,
    pitch = 0,
    distance = 4,
    reveal = !reducedMotion.matches,
    orbitTime = 0,
    focusX = 0,
    focusZ = 0,
    elapsed = 0,
    damage = 0,
    home = 0;
  let beads: { index: number; size: number; part: number }[] = [];
  function weave() {
    const look = LOOKS[version];
    web = new Web(look, seed, 1.14);
    const randomDrop = random(seed);
    beads = [];
    // Broad damp patches span adjacent turns. Within each patch, isolated
    // beads alternate with tight clusters of satellites and long dry gaps.
    const [small,large]=look.dropSize;
    for (const index of web.spiral) {
      const seg=web.segments[index]!;
      if(!seg.alive)continue;
      const x=web.position[3*seg.a]!, y=web.position[3*seg.a+1]!;
      const humidity=.5+.24*Math.sin(x*6+y*3)+.18*Math.cos(y*9-x*4)+.08*Math.sin(17*x+11*y);
      if(randomDrop() > .38+.75*humidity)continue;
      const spacing=1/(look.dew*(.36+1.18*humidity));
      const reverse=randomDrop()<.5;
      let edge=0;
      let gap=spacing*randomDrop()**1.28;
      while(edge+gap<seg.rest && beads.length<poses.count){
        const size=small*.48+(large*.96-small*.48)*randomDrop()**4.1*(.66+.54*humidity);
        const center=edge+gap+size;
        if(center+size>=seg.rest)break;
        const part=reverse ? 1-center/seg.rest : center/seg.rest;
        beads.push({index,size,part});
        web.load[seg.a]!+=size**3*(1-part);
        web.load[seg.b]!+=size**3*part;
        edge=center+size;
        gap=spacing*(randomDrop()<.48 ? .03+.19*randomDrop() : .2+2.9*randomDrop()**2);
      }
    }
    web.weigh();
    web.settle();
    damage = 0;
    home = web.hub;
    geometry.instanceCount = beads.length;
    sun.color.set(look.light);
    sun.intensity = look.lightPower;
    fill.color.set(look.light);
    const night = version === 'moonlit', overcast = version === 'storm';
    if (night) sun.color.set(0xbad8ff);
    skyLight.color.set(night ? 0x93b6ff : overcast ? 0xe0efff : 0xffe9cf);
    skyLight.intensity = night ? .56 : overcast ? 1.85 : 1.45;
    fill.intensity = (night ? .26 : overcast ? .84 : .63)*look.lightPower;
    leaf.color.set(look.leaf).lerp(new T.Color(0xfffbe4), .65);
    bark.color.set(look.bark).lerp(new T.Color(0xffeddb), .72);
    leaf.emissiveIntensity = version === 'moonlit' ? .025 : version === 'storm' ? .065 : .19;
    forest.weather(version);
    if (night) sun.position.copy(forest.uniforms.moonDirection.value);
    else sun.position.fromArray(look.toLight);
    drops.material.uniforms.sunlight!.value.copy(sun.position).normalize();
    drops.material.uniforms.tint!.value.set(look.light);
    silk.weave(web,look,sun.position);
    sun.position.multiplyScalar(8);
    spiders.forEach((s, i) => {
      s.node = i ? web.segments[web.spiral[Math.floor(web.spiral.length * 0.6)]!]!.a : home;
      s.group.position.fromArray(web.position, s.node * 3);
      s.path = [];
      s.part = 0;
      s.speed = 0;
      s.rest = .25 + i * .8;
      s.stalled = 0;
      s.patrolling = false;
      s.group.rotation.z = 0;
      s.poseLegs(web,0,0,true);
      s.group.visible = !!look.spider;
    });
  }
  const speaker = btn('Sound', () => {}, document.getElementById('scene-tools')!);
  speaker.id = 'sound';
  let selectTrack: ReturnType<typeof soundtrack> | undefined;
  const sound = createWebSound(speaker,(context,output)=>{
    selectTrack=soundtrack(context,output);
    void selectTrack(version);
  });
  toolbar(speaker);
  const choices = VERSIONS.map(v => weatherButton(btn(v.label, () => {
    const changed = version !== v.value;
    if (changed) beginFade();
    version = v.value;
    sound.unlock();
    void selectTrack?.(version);
    if (!changed) return;
    weave();
    mark();
  }),v.value));
  // Start on the first gesture allowed by the browser. A mute always wins.
  const unlock = () => sound.unlock();
  canvas.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') unlock(); });
  canvas.addEventListener('pointerup', unlock);
  window.addEventListener('keydown', unlock);
  // Where on the screen a point is heard.
  const heard = new T.Vector3();
  const side = (at: T.Vector3) => clamp(heard.copy(at).project(camera).x * 0.8, -0.9, 0.9);
  const taken = new T.Vector3();
  function mark() {
    choices.forEach((b, i) => b.setAttribute('aria-pressed', String(VERSIONS[i]!.value === version)));
  }
  camera.position.z = distance;
  const controls = navigation(canvas, camera, () => {
    finishFade();
    reveal = false;
  });
  weave();
  mark();
  const plane = new T.Plane(point(0, 0, 1), 0),
    target = new T.Vector3();
  drag({
    start: (x, y) => {
      finishFade();
      reveal = false;
      const r = pointerRay(camera, x, y).ray,
        hit = web.pick(r.origin.x, r.origin.y, r.origin.z, r.direction.x, r.direction.y, r.direction.z, 0.02);
      if (!hit) return;
      web.grabbed = hit.node;
      approach(web,spiders,hit.node);
      target.fromArray(web.position, hit.node * 3);
      taken.copy(target);
      plane.constant = -target.z;
      web.target.set([target.x, target.y, target.z + 0.095]);
    },
    move: (x, y, dx, dy) => {
      if (web.grabbed < 0) {
        controls.orbit(dx, dy);
        return;
      }
      if (pointerRay(camera, x, y).ray.intersectPlane(plane, target))
        web.target.set([target.x, target.y, target.z + 0.15]);
    },
    end: () => {
      web.grabbed = -1;
    },
  });
  const dst = new T.Vector3(),
    beadPosition = new T.Vector3();
  animate(renderer, scene, camera, (dt, seconds) => {
    elapsed += dt;
    flutter(version, dt, reducedMotion.matches);
    rain(version === 'storm',dt,camera,reducedMotion.matches);
    web.wind = LOOKS[version].wind * (0.8 + 0.3 * Math.sin(elapsed * 0.78));
    if (!reducedMotion.matches) windTime.value += dt * (1 + web.wind * 2);
    web.step(dt, 7);
    if (web.snapped.length) {
      const goal=web.grabbed>=0 ? web.grabbed : spiders.find(s=>!s.patrolling && s.path.length)?.path.at(-1);
      repair(web,spiders);
      if(goal!==undefined)approach(web,spiders,goal);
      else for(const s of spiders){
        // Discard future crossings after a break, retaining any supported current edge.
        s.path.length=s.part ? 1 : 0;
      }
    }
    damage += web.snapped.length;
    web.snapped.length = 0;
    silk.update(web);
    beads.forEach((d, i) => {
      const s = web.segments[d.index]!;
      beadPosition.fromArray(web.position, s.a * 3).lerp(dst.fromArray(web.position, s.b * 3), d.part);
      poses.setXYZW(i, beadPosition.x, beadPosition.y - d.size * (.08 + 22*d.size), beadPosition.z, s.alive ? d.size : 0);
    });
    if (geometry.instanceCount) {
      poses.clearUpdateRanges();
      poses.addUpdateRange(0, geometry.instanceCount * 4);
      poses.needsUpdate = true;
    }
    spiders.forEach((s,i)=>{
      patrol(web,s,spiders[1-i]!,dt,wander);
      const travel=advance(web,s,spiders[1-i]!,dt);
      s.poseLegs(web,dt,travel);
    });
    // Keep the view registered while the two webs overlap. Release the
    // snapshot on a camera gesture or resize so it never stretches or trails.
    if (frame.value) {
      // Don't count time spent settling the new web against the visible fade.
      fadeTime += dt;
      opacity.value = 1 - smooth(0, duration, fadeTime);
      if (fadeTime >= duration || reducedMotion.matches ||
          canvas.width !== frame.value.image.width || canvas.height !== frame.value.image.height) finishFade();
    }
    if (reveal && !dissolve.visible) {
      orbitTime += seconds;
      const turn = smooth(0, 12, orbitTime);
      yaw = .72 * (1 - turn) - .12 * turn;
      focusX = -.52 * (1 - turn);
      focusZ = 0.36 * (1 - turn);
      pitch = 0.07 * (1 - turn);
      const range = distance + (1-turn)*2.1;
      camera.position.set(focusX + Math.sin(yaw) * range, pitch * range, Math.cos(yaw) * range);
      camera.lookAt(focusX, 0, focusZ);
      controls.setRadius(camera.position.length());
    }
    controls.update(dt);
    const zoom = Math.min(1, camera.aspect / 1.24);
    if (camera.zoom !== zoom) {
      camera.zoom = zoom;
      camera.updateProjectionMatrix();
    }
    sound.update(true, () => {
      const held = web.grabbed >= 0;
      if (held) dst.fromArray(web.position, web.grabbed * 3);
      return {
        time: elapsed,
        air: LOOKS[version].air,
        wind: LOOKS[version].wind,
        held,
        pull: held ? dst.distanceTo(taken) : 0,
        pan: held ? side(dst) : 0,
        broken: damage,
        steps: spiders.map((s) => ({ speed: s.speed, pan: side(s.group.position) })),
      };
    });
    setReadout(damage ? damage + ' threads broken' : '');
  });
});
