// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. (https://www.aib.vote)
import * as T from 'three';
import { box, lamp, material, mesh, random, smooth } from '../shared/studio';
import { batch, weather } from './finish';
import { glow } from './roadside';
import { cattle } from './cow';
import { aperture, hatch } from './hatch';
import { flight, type Flight } from './flight';

function saucer(scene: T.Scene) {
  const ship = new T.Group();
  scene.add(ship);
  // A turned profile leaves real recesses between the hull, outer lip and iris.
  const profile = [
    [aperture, -1.05],
    [1.86, -1.05],
    [1.92, -0.95],
    [2.06, -0.95],
    [2.14, -0.97],
    [2.36, -0.938],
    [2.43, -0.81],
    [3.12, -0.703],
    [3.21, -0.72],
    [3.29, -0.645],
    [3.94, -0.48],
    [4.11, -0.49],
    [4.19, -0.39],
    [4.49, -0.31],
    [4.54, -0.16],
    [4.68, -0.13],
    [4.71, -0.02],
    [4.63, 0.09],
    [4.07, 0.19],
    [2.57, 0.46],
    [2.2, 0.8],
    [1.34, 1.03],
    [0, 1.12],
  ].map(([r, y]) => new T.Vector2(r, y));
  const chrome = new T.ShaderMaterial({
    uniforms: { weather: { value: weather }, power: { value: 0 } },
    vertexShader: `
      varying vec3 pos,view,norm;
      void main(){
        vec4 mv=modelViewMatrix*vec4(position,1.);
        pos=position; view=-mv.xyz; norm=normalMatrix*normal;
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader: `
      uniform sampler2D weather;
      uniform float power;
      varying vec3 pos,view,norm;
      void main(){
        vec3 v=normalize(view),n=normalize(norm);
        float r=length(pos.xz);
        float a=atan(pos.z,pos.x)/6.2831853;
        float panel=fract(a*32.);
        float alloy=texture2D(weather,vec2(a*7.,r*.65)).r;
        float joint=smoothstep(.0,.038,min(panel,1.-panel));
        vec3 h=reflect(-v,n);
        float strip=pow(max(0.,1.-abs(h.y+.25)),11.);
        float rim=pow(1.-abs(dot(n,v)),2.3);
        float ribs=.5+.5*cos(a*6.2831853*16.);
        vec3 sky=vec3(.057,.052,.049)*(.31+alloy+.52*ribs);
        vec3 c=sky*(.52+.46*joint)+vec3(.11,.13,.14)*(strip+rim)*(.13+ribs);
        c+=vec3(.33,.49,.64)*power*exp(-abs(r-1.88)*3.2)*(.5+.5*ribs);
        c*=.65+.35*smoothstep(.02,.11,fract(r*4.));
        float glint=pow(max(0.,dot(h,normalize(vec3(-.45,.3,.84)))),64.);
        gl_FragColor=vec4(c+vec3(1.,.77,.61)*glint,1.);
      }`,
  });
  mesh(ship, new T.LatheGeometry(profile, 144), chrome);
  const ribs = material('#95877c', 0.37, 0.62),
    rim = material('#3b3634', 0.47, 0.48);
  const lamps = new T.MeshBasicMaterial({ color: new T.Color(2.6, 2.91, 3.3) });
  const core = new T.MeshBasicMaterial({ color: new T.Color(0.46, 0.52, 0.58) });
  for (const [r, y] of [
    [aperture, -1.05],
    [1.89, -1.035],
    [2.16, -1.01],
    [2.41, -0.934],
    [3.22, -0.75],
    [4.12, -0.504],
    [4.56, -0.235],
  ]) {
    mesh(ship, new T.TorusGeometry(r, 0.033, 6, 128), r === 1.89 ? core : rim, 0, y, 0).rotation.x =
      Math.PI / 2;
  }
  const segment = new T.CylinderGeometry(4.72, 4.72, 0.044, 8, 1, true, 0.027, 0.141);
  for (let i = 0; i < 32; i++) {
    const a = (i * Math.PI) / 16;
    mesh(ship, segment, i % 4 === 1 ? ribs : lamps, 0, -0.059, 0).rotation.y = a;
    const place = (m: T.Material, r: number, y: number, w: number, h: number, d: number, offset = 0) => {
      const angle = a + offset;
      const part = box(ship, m, r * Math.cos(angle), y, r * Math.sin(angle), w, h, d);
      part.rotation.order = 'YXZ';
      part.rotation.y = -angle;
      part.rotation.z = 0.217;
    };
    place(ribs, 3.68, -0.575, 0.726, 0.119, 0.292);
    place(rim, 2.822, -0.781, 0.517, 0.108, 0.124);
    place(i % 2 === 0 ? core : lamps, 2.025, -1.01, 0.177, 0.039, 0.044);
    if (i % 2 === 0) {
      place(lamps, 3.53, -0.675, 0.133, 0.041, 0.079);
      place(lamps, 3.86, -0.602, 0.1, 0.033, 0.078);
      place(lamps, 2.66, -0.854, 0.062, 0.056, 0.109, -0.042);
      glow(ship, 3.55 * Math.cos(a), -0.741, 3.55 * Math.sin(a), 1.61, 1.61, 0xc8e3ff, 0.52);
    }
  }
  batch(ship);
  const doors = hatch(ship);
  const flare = glow(ship, 0, -1.27, 0, 10, 5.6, 0xc9e7ff, 0);
  flare.material.depthTest = false;
  return (t: number, motion: Flight) => {
    const { arrival, bank, thrust, launch, altitude, power, open } = motion;
    ship.visible = t > 45 && launch < 1;
    if (!ship.visible) return;
    doors(open);
    // Bank, dip and accelerate continuously out of frame. Distant lights
    // recede with the hull instead of hanging motionless in the sky.
    const ignition = thrust * (1 - smooth(63.1, 63.92, t));
    const intensity = power * (1 - 0.86 * open) + ignition;
    chrome.uniforms.power!.value = intensity;
    ship.position.set(26 + (1 - arrival) * 45 + launch * 13, altitude, 4 + bank * 0.46 + launch * 44);
    ship.rotation.y = t * 0.19 + thrust * 0.29;
    ship.rotation.z = 0.024 * Math.sin(t * 1.17);
    ship.rotation.order = 'ZXY';
    ship.rotation.x = bank * 0.204;
    core.color.setRGB(0.46 + intensity * 1.26, 0.58 + intensity * 1.94, 0.75 + intensity * 2.44);
    flare.material.opacity = power * 1.15 * (1 - 0.975 * open) + ignition * 0.64;
  };
}

export function encounter(scene: T.Scene) {
  const moveCow = cattle(scene),
    moveShip = saucer(scene);
  // The camera stays on the road (negative X side) throughout the lift.
  // Separate the front mist from the bright rear column so the animal can
  // occlude the light behind it using the normal depth test.
  const volume = new T.ShaderMaterial({
    uniforms: {
      endX: { value: 0.98 },
      field: { value: weather },
      time: { value: 0 },
      power: { value: 0 },
      height: { value: 0 },
    },
    depthWrite: false,
    transparent: true,
    blending: T.AdditiveBlending,
    vertexShader: `
      varying vec3 world;
      void main(){
        vec4 p=modelMatrix*vec4(position,1.);
        world=p.xyz;
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader: `
      varying vec3 world;
      uniform float time,power,height,endX;
      uniform sampler2D field;
      void main(){
        vec3 dir=normalize(world-cameraPosition);
        vec3 start=world-vec3(26.,0.,4.);
        float density=0.;
        float distanceToEdge=(endX-start.x)/max(.01,dir.x);
        float stride=clamp(distanceToEdge/13.,.001,.36);
        for(int i=0;i<13;i++){
          vec3 p=start+dir*(float(i)+.5)*stride;
          float h=p.y/height;
          if(h<0.||h>1.)continue;
          vec2 uv=vec2(p.x+.52*p.z,p.y-.87*time)*.125;
          float swirl=textureLod(field,uv,1.).r+.45*textureLod(field,p.zy*.24-time*.19,1.).r;
          float r=length(p.xz+vec2(.18*sin(4.*h+time),.12*cos(time-h*6.)));
          float width=mix(2.39,1.48,h)+.62*(swirl-.71);
          float body=1.-smoothstep(.21*width,width,r);
          float edge=exp(-abs(r-width*.73)*5.);
          float mist=.334+.84*smoothstep(.45,.97,swirl);
          float scatter=mix(.39,3.22,smoothstep(.86,1.25,p.x));
          density+=(body*.27+.12*edge)*mist*(.74+pow(h,6.)*2.)*.474*stride*scatter;
        }
        gl_FragColor=vec4(.59,.763,.941,power*min(density,.95));
      }`,
  });
  const rear = volume.clone();
  rear.uniforms = { ...volume.uniforms, endX: { value: 3 } };
  const beam = mesh(scene, new T.BoxGeometry(3.98, 1, 6), volume);
  const back = mesh(scene, new T.BoxGeometry(2.02, 1, 6), rear);
  const beamLight = lamp(scene, 0xaccdf8, 0, 11, 26, 3.3, 4);
  const haze = glow(scene, 27.31, 0.61, 4, 10, 3, 0x9dc7ec, 0);
  const rng = random(163),
    dust = new Float32Array(3 * 171);
  for (let i = 0; i < dust.length; i += 3) {
    const a = rng() * Math.PI * 2,
      r = 0.54 + rng() * 1.83;
    dust[i] = Math.cos(a) * r;
    dust[i + 1] = rng();
    dust[i + 2] = Math.sin(a) * r;
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.BufferAttribute(dust, 3));
  const motes = new T.Points(
    geo,
    new T.ShaderMaterial({
      uniforms: { time: { value: 0 }, power: { value: 0 } },
      vertexShader: `
      uniform float time;
      varying float fade;
      void main(){
        vec3 p=position;
        float h=fract(p.y+time*(.17+.08*position.z));
        p.y=h*11.;p.xz*=1.-.37*h;
        fade=sin(3.14159*h);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        gl_PointSize=1.2;
      }`,
      fragmentShader: `
      varying float fade;
      uniform float power;
      void main(){gl_FragColor=vec4(.65,.81,1.,power*fade*.34);}`,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  );
  motes.position.set(26, 0, 4);
  motes.frustumCulled = false;
  scene.add(motes);
  return (t: number) => {
    const motion = flight(t);
    const { power, sill: height, feet } = motion;
    moveShip(t, motion);
    moveCow(t, motion);
    beam.position.set(24.99, height / 2, 4);
    back.position.set(27.99, height / 2, 4);
    back.scale.y = beam.scale.y = height;
    motes.visible = haze.visible = back.visible = beam.visible = power > 0.001;
    motes.rotation.y = -0.93 * t;
    volume.uniforms.height!.value = height;
    volume.uniforms.time!.value = motes.material.uniforms.time!.value = t;
    volume.uniforms.power!.value = motes.material.uniforms.power!.value = power;
    haze.material.opacity = power * 0.93;
    // Keep the light above the animal. A fixed point in the column would
    // pass through its belly during the lift and blow out the underside.
    beamLight.position.y = 3.45 + feet;
    beamLight.intensity = power * (24 - 9 * motion.lift) + 6 * motion.open;
  };
}
