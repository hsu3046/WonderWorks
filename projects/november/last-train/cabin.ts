// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { fittings, tubing } from './fittings';
import { box, lamp, material, mesh, point, smooth } from '../shared/studio';
import { downlight } from '../shared/film';
import { batch, finish } from './surfaces';
import { passengerDisplay, doorStripe, travel, warning } from './signage';
import { glass } from './reflections';

// Each ballast dips, catches and briefly dips again. Sample film time so scrubbing
// or pausing never restarts a flicker or leaves a lamp in the wrong state.
function dip(t: number, at: number) {
  const age = t - at;
  if (age < 0 || age > 0.67) return 0;
  return (
    smooth(0, 0.055, age) * (1 - smooth(0.13, 0.24, age)) +
    0.74 * smooth(0.31, 0.36, age) * (1 - smooth(0.41, 0.67, age))
  );
}

function upholstery(car: T.Group, power: T.Vector4) {
  const floor = finish('#44494a', 122, 'vinyl');
  floor.map!.repeat.set(2, 12);
  // Intersect the reflected view ray with the ceiling strips. The highlight slides with the camera.
  floor.onBeforeCompile = (s) => {
    s.uniforms.tubes = { value: power };
    s.vertexShader =
      'varying vec3 floorPos;\n' +
      s.vertexShader.replace('#include <worldpos_vertex>', 'floorPos=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader =
      'varying vec3 floorPos; uniform vec4 tubes;\n' +
      s.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      vec3 ray=floorPos-cameraPosition;
      vec2 hit=floorPos.xz+ray.xz*2.6/max(.1,-ray.y);
      float wear=texture2D(map,vMapUv*2.).r;
      float dx=abs(abs(hit.x)-.75)+wear*.33;
      float breakup=texture2D(map,vMapUv*vec2(4.,.5)).r;
      dx+=.042*sin(breakup*135.+wear*49.);
      vec2 cell=fract(floorPos.xz*29.)-.5;
      float dimple=(1.-smoothstep(.21,.34,length(cell)))*(1.-smoothstep(.012,.05,fwidth(floorPos.z)));
      float edge=(1.-.84*smoothstep(.56,1.46,abs(floorPos.x)))*(1.-dimple*.33);
      float glow=exp(-dx*10.)*.44+exp(-dx*3.5)*.08;
      glow*=mix(mix(tubes.x,tubes.y,smoothstep(-3.,-2.25,hit.y)),
                mix(tubes.z,tubes.w,smoothstep(7.5,8.25,hit.y)),smoothstep(2.25,3.,hit.y));
      outgoingLight=(outgoingLight+vec3(.93,1.,.98)*glow*(.19+wear*6.)*(1.-smoothstep(9.,13.,abs(hit.y-2.625))))*edge;
      #include <opaque_fragment>`,
      );
  };
  box(car, floor, 0, -0.12, 2.625, 3.86, 0.24, 21.15);
}

function doorGeometry() {
  const doorPlate = new T.Shape();
  doorPlate.moveTo(-0.396, 0);
  doorPlate.lineTo(0.396, 0);
  doorPlate.lineTo(0.396, 2.3);
  doorPlate.lineTo(-0.396, 2.3);
  doorPlate.closePath();
  const opening = new T.Path(),
    hw = 0.259,
    low = 0.89,
    high = 2.147,
    rad = 0.064;
  opening.moveTo(-hw + rad, low);
  opening.lineTo(hw - rad, low);
  opening.quadraticCurveTo(hw, low, hw, low + rad);
  opening.lineTo(hw, high - rad);
  opening.quadraticCurveTo(hw, high, hw - rad, high);
  opening.lineTo(-hw + rad, high);
  opening.quadraticCurveTo(-hw, high, -hw, high - rad);
  opening.lineTo(-hw, low + rad);
  opening.quadraticCurveTo(-hw, low, -hw + rad, low);
  doorPlate.holes.push(opening);
  const pressed = new T.ExtrudeGeometry(doorPlate, {
    depth: 0.055,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 2,
  });
  // Extrusion UVs are measured in metres. Remap the pressed face to one brushed sheet.
  const uv = pressed.getAttribute('uv'),
    pos = pressed.getAttribute('position');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) * 0.73 + 0.5, pos.getY(i) * 0.415 + 0.02);
  const gasket = new T.TubeGeometry(
    new T.CatmullRomCurve3(
      opening
        .getPoints(9)
        .slice(0, -1)
        .map((p) => point(p.x, p.y, 0)),
      true,
    ),
    80,
    0.019,
    8,
    true,
  );
  return { pressed, gasket };
}

export function cabin(scene: T.Scene, camera: T.PerspectiveCamera, halo: T.Texture) {
  const car = new T.Group();
  scene.add(car);
  const power = new T.Vector4(1, 1, 1, 1);
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  upholstery(car, power);
  const steel = finish('#b6b9ba', 42, 'steel'),
    enamel = finish('#dedfda', 56, 'paint'),
    rubber = material('#111519'),
    chrome = material('#bac5c8', 0.22, 0.84);
  chrome.envMapIntensity = 2.6;
  const tube = new T.MeshBasicMaterial({ color: new T.Color(1.67, 1.91, 1.76) });
  const banks = Array.from({ length: 4 }, () => tube.clone());
  const { pressed, gasket } = doorGeometry();
  const doors: T.Group[] = [];
  const updateGlass = glass(car, camera);
  const next = passengerDisplay('next'),
    soon = passengerDisplay('soon'),
    here = passengerDisplay('here');
  const lcd = new T.PlaneGeometry(0.447, 0.251);
  const notices = [travel(3), travel(1), travel(2)];
  const stripe = doorStripe(),
    caution = warning(),
    trim = new T.PlaneGeometry(0.066, 2.122);
  const yellow = material('#e3a528'),
    raised = material('#f0be45');
  const warningTag = new T.PlaneGeometry(0.246, 0.066);
  const handle = tubing(
    [point(1.78, 0.319, 0), point(1.714, 0.367, 0), point(1.714, 1.708, 0), point(1.78, 1.765, 0)],
    0.014,
  );
  const background = material('#120d0a');
  const displays = [new T.Group(), new T.Group()] as const;
  car.add(...displays);
  const approaching = [soon, passengerDisplay('soon', true)],
    arrived = [here, passengerDisplay('here', true)];
  const indicator = new T.MeshBasicMaterial({ color: 0x472828 });
  box(car, enamel, 0, 2.805, 2.625, 3.94, 0.16, 21.15);
  const { dividers, swing } = fittings(car, enamel, chrome, rubber);
  for (const side of [-1, 1]) {
    const dir = (side * Math.PI) / 2;
    box(car, enamel, side * 1.92, 2.54, 2.625, 0.19, 0.45, 21.15);
    box(car, chrome, side * 0.49, 2.714, 2.625, 0.021, 0.02, 21.15);
    for (let i = -1; i <= 2; i++) {
      const z = i * 5.25,
        active = i === 0 && side === 1;
      if (!active) box(car, background, side * 2.08, 1.5, z, 0.12, 2.91, 1.819);
      for (const edge of [-1, 1]) {
        let parent = car,
          offset = z + edge * 0.404;
        if (active) {
          parent = new T.Group();
          doors.push(parent);
          car.add(parent);
          offset = 0;
        }
        mesh(parent, pressed, enamel, side * 1.91, 0, offset).rotation.y = -dir;
        mesh(parent, gasket, rubber, side * 1.844, 0, offset).rotation.y = -dir;
        box(parent, rubber, side * 1.885, 1.15, offset - edge * 0.399, 0.099, 2.31, 0.018);
        const strip = mesh(parent, trim, stripe, side * 1.84, 1.236, offset - edge * 0.351);
        strip.rotation.y = -dir;
        strip.scale.x = edge * side;
        box(parent, steel, side * 1.841, 0.094, offset, 0.014, 0.162, 0.787);
        mesh(parent, warningTag, caution, side * 1.838, 2.222, offset).rotation.y = -dir;
        box(car, enamel, side * 1.829, 1.153, z + edge * 0.888, 0.137, 2.311, 0.132);
        mesh(car, handle, chrome, 0, 0, z + edge * 0.881).rotation.y = side > 0 ? 0 : Math.PI;
        box(car, chrome, side * 1.812, 0.111, z + edge * 0.889, 0.173, 0.208, 0.142);
        box(car, indicator, side * 1.72, 2.306, z + edge * 0.636, 0.026, 0.028, 0.138);
      }
      box(car, steel, side * 1.816, 0.009, z, 0.197, 0.015, 1.647);
      box(car, yellow, side * 1.523, 0.006, z, 0.382, 0.013, 1.823);
      for (let j = 0; j < 6; j++)
        for (let k = 0; k < 18; k++)
          box(car, raised, side * (1.371 + j * 0.06), 0.016, z + (k - 8.5) * 0.099, 0.036, 0.009, 0.079);
      box(car, enamel, side * 1.78, 2.508, z, 0.113, 0.395, 1.899);
      box(car, steel, side * 1.717, 2.327, z, 0.017, 0.016, 1.875);
      for (const edge of [-1, 1]) {
        const center = z + edge * 0.752;
        box(car, chrome, side * 1.716, 2.493, center, 0.018, 0.266, 0.211);
        box(car, enamel, side * 1.702, 2.493, center, 0.02, 0.261, 0.205);
        for (let j = 0; j < 5; j++)
          box(car, steel, side * 1.69, 2.513 - j * 0.014, center, 0.004, 0.005, 0.116 - j * 0.007);
      }
      for (const edge of [-1, 1]) {
        const at = z + side * edge * 0.321;
        box(car, rubber, side * 1.713, 2.474, at, 0.021, 0.269, 0.461);
        mesh(
          edge === 1 ? displays[side === 1 ? 0 : 1] : car,
          lcd,
          edge === 1 ? next : notices[(i + 1) % notices.length]!,
          side * 1.698,
          2.474,
          at,
        ).rotation.y = -dir;
      }
      for (let row = 0; row < 5; row++)
        for (let col = 0; col < 4; col++)
          box(car, rubber, side * 1.719, 2.351 + row * 0.013, z + (col - 1.5) * 0.015, 0.014, 0.005, 0.006);
    }
    for (let j = -3; j <= 4; j++) {
      const z = (j + 0.5) * 2.625;
      box(car, steel, side * 0.776, 2.65, z, 0.179, 0.076, 2.62);
      box(car, banks[Math.floor((j + 3) / 2)]!, side * 0.776, 2.61, z, 0.103, 0.028, 2.576);
    }
  }
  for (let j = -3; j <= 4; j++) {
    const z = (j + 0.5) * 2.625;
    box(car, steel, 0, 2.699, z, 0.557, 0.035, 1.864);
    for (let k = -5; k <= 5; k++) box(car, rubber, k * 0.042, 2.679, z, 0.028, 0.009, 1.768);
  }
  for (const z of [-7.9, 13.15]) {
    const s = Math.sign(z);
    box(car, enamel, 0, 1.36, z, 3.908, 2.72, 0.09);
    box(car, rubber, 0, 1.152, z - s * 0.065, 1.09, 2.312, 0.035);
    box(car, enamel, 0, 1.144, z - s * 0.096, 1.048, 2.285, 0.035);
    box(car, rubber, 0, 1.265, z - s * 0.135, 0.764, 1.734, 0.043);
    box(car, chrome, 0, 1.265, z - s * 0.161, 0.71, 1.686, 0.016);
    box(car, background, 0, 1.265, z - s * 0.174, 0.67, 1.639, 0.019);
    box(car, steel, 0, 0.512, z - s * 0.188, 0.64, 0.069, 0.012);
    for (const x of [-0.225, 0.225]) box(car, tube, x, 2.019, z - s * 0.185, 0.146, 0.012, 0.01);
    box(car, chrome, -0.451, 1.18, z - s * 0.176, 0.034, 0.461, 0.038);
    box(car, steel, 0, 0.083, z - s * 0.151, 1.04, 0.159, 0.031);
    mesh(car, lcd, notices[1]!, 0, 2.487, z - s * 0.143).rotation.y = s > 0 ? Math.PI : 0;
  }
  batch(car, dividers);
  displays.forEach((group) => batch(group));
  // Only the route displays change. Keep the adverts and bezels in the fixed batches.
  const screens = displays.map((group) =>
    group.children.filter((obj): obj is T.Mesh => obj instanceof T.Mesh),
  );
  const lights = [-6.4, -2.2, 3.2, 10.4].map((z) => downlight(car, 0xe2f3ec, 5.15, 0.16, 2.535, z, 1.376));
  const fill = lamp(car, 0xd2e6ec, 1.69, 4.3, 0.47, 2.23, 0.51);
  lamp(car, 0xffdea4, 0.32, 3.4, 1, 2.24, -3.4);
  const tunnel = new T.Group();
  car.add(tunnel);
  box(tunnel, background, 2.49, 1.5, 0, 0.05, 3, 3.96);
  const line = new T.MeshBasicMaterial({ color: new T.Color(4, 2.05, 0.65) });
  const glow = new T.SpriteMaterial({
    map: halo,
    color: 0xff9c31,
    blending: T.AdditiveBlending,
    transparent: true,
    opacity: 0.6,
    depthWrite: false,
  });
  const streaks = [-1, 1].map((side) => {
    const g = new T.Group();
    car.add(g);
    const sprite = new T.Sprite(glow);
    sprite.scale.set(1.36, 1.13, 1);
    g.add(sprite);
    box(g, line, 0.02 * side, 0, 0, 0.016, 0.056, 0.344);
    box(g, line, 0.02 * side, -0.158, -0.403, 0.01, 0.017, 0.092);
    box(g, line, 0.02 * side, -0.158, 0.546, 0.01, 0.017, 0.092);
    g.position.set(side * 1.942, 1.956, 0);
    return g;
  });
  const sweep = lamp(car, 0xff963d, 0.9, 2.4, 1.62, 1.94, 0);
  return (t: number) => {
    car.visible = t < 35.25;
    if (!car.visible) return;
    swing(t, reduceMotion.matches);
    if (reduceMotion.matches) power.setScalar(1);
    else power.set(
      1 - 0.89 * dip(t, 3.12) - 0.73 * dip(t, 10.31),
      1 - 0.96 * dip(t, 1.72) - 0.82 * dip(t, 10.14) - 0.91 * dip(t, 20.58) - 0.84 * dip(t, 25.1),
      1 - 0.84 * dip(t, 1.57) - 0.89 * dip(t, 6.9) - 0.83 * dip(t, 15.26) - 0.9 * dip(t, 24.94),
      1 - 0.94 * dip(t, 1.44) - 0.81 * dip(t, 6.72),
    );
    lights.forEach((light, i) => {
      const intensity = power.getComponent(i);
      light.intensity = 5.15 * intensity;
      banks[i]!.color.copy(tube.color).multiplyScalar(intensity * intensity);
    });
    fill.intensity = 1.69 * (0.24 + 0.76 * power.y);
    indicator.color.setRGB(t > 25.55 && t < 30.6 && Math.sin(t * 13) > 0 ? 3.1 : 0.042, 0.016, 0.008);
    const opening = smooth(26.45, 30.4, t);
    doors.forEach((g, i) => {
      g.position.z = (i ? 1 : -1) * (0.404 + opening * 0.827);
    });
    updateGlass(opening * 0.827);
    screens.forEach((row, index) => {
      for (const screen of row)
        screen.material = t >= 25.3 ? arrived[index]! : t >= 17.6 ? approaching[index]! : next;
    });
    tunnel.position.z = smooth(16.9, 22.8, t) * 4;
    tunnel.visible = t < 24;
    car.position.y = Math.sin(t * 18) * 0.008 * (1 - smooth(12, 22, t));
    streaks.forEach((g, i) => {
      g.position.z = ((t * 3.15 + 4.725 + (i - 1) * 0.58) % 5.25) - 5.25;
      const dist = Math.abs(g.position.z + 2.625);
      g.visible = t < 19 && dist < 0.85;
      g.scale.setScalar(1 - smooth(0.55, 0.85, dist));
    });
    sweep.position.z = streaks[1]!.position.z;
    sweep.intensity = streaks[1]!.visible ? 0.52 * streaks[1]!.scale.x : 0;
  };
}
