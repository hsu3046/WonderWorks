// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { canvas, rand, tau, paint } from './kit.ts';
import { lines, dot } from './printing.ts';

// Soft skylight, a tiled eave and flowering branches beyond the window.
// Painted at low frequency so that they remain outside the plane of focus.
export function garden() {
  const sky = canvas(1536, 1024, (c, w, h) => {
    const rng = rand(91);
    const bg = c.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#90bbd1');
    bg.addColorStop(0.42, '#cee7ea');
    bg.addColorStop(0.58, '#fdead2');
    bg.addColorStop(1, '#b8bb91');
    c.fillStyle = bg;
    c.fillRect(0, 0, w, h);
    for (let j = 0; j < 10; j++) {
      const x = j * 180 - 145,
        y = 487 + rng() * 97;
      c.fillStyle = j % 3 ? '#ceccb5' : '#b6c1b5';
      c.fillRect(x, y, 218, h - y);
      for (let k = 0; k < 3; k++) {
        c.fillStyle = '#8fa9ad';
        c.fillRect(x + 24 + k * 66, y + 28, 38, 60);
        c.fillStyle = '#b8c4b9';
        c.fillRect(x + 42 + k * 66, y + 28, 3, 60);
      }
      c.fillStyle = '#89a2aa';
      c.fillRect(x - 4, y - 9, 210, 11);
      if (j % 3 === 1) {
        c.fillRect(x + 122, y - 67, 46, 72);
        c.fillRect(x + 97, y - 118, 2, 112);
        for (let n = 0; n < 4; n++) c.fillRect(x + 75, y - 116 + n * 7, 46, 2);
      }
    }
    c.fillStyle = '#9ca393';
    c.fillRect(1044, 222, 11, 485);
    for (const k of [246, 284, 361]) {
      c.fillRect(1004, k - 3, 91, 7);
      c.strokeStyle = '#7d8b8577';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(0, k - 23);
      c.quadraticCurveTo(645, k + 136, 1049, k);
      c.quadraticCurveTo(1360, k + 25, w, k - 4);
      c.stroke();
    }
    // Spots of sunlight in distant, irregular clumps of leaves.
    for (let i = 0; i < 130; i++) {
      const x = rng() * w,
        y = 489 + rng() * 320 + 122 * Math.cos((5.8 * x) / w);
      const green = ['#739053', '#5d8064', '#618776', '#93a757', '#a5b76a', '#aeb669'][i % 6];
      for (let j = 0; j < 73; j++) {
        c.globalAlpha = 0.19 + rng() * 0.4;
        const a = rng() * tau,
          r = rng() * 86;
        dot(c, x + r * Math.sin(a), y + r * Math.cos(a) * 0.82, 5 + rng() * 15, j % 9 ? green : '#f7edbe');
      }
    }
    c.globalAlpha = 0.9;
    function twig(x: number, y: number, a: number, len: number, depth: number) {
      const tx = x + Math.cos(a) * len,
        ty = y + Math.sin(a) * len;
      lines(c, '#65533d', 0.65 + depth * 1.7, [x, y], [(x + tx) * 0.5 + 5, (y + ty) * 0.5], [tx, ty]);
      if (depth > 0) {
        twig(tx, ty, a - 0.15 - rng() * 0.44, len * (0.58 + 0.23 * rng()), depth - 1);
        twig(tx, ty, a + 0.14 + rng() * 0.5, len * (0.57 + 0.34 * rng()), depth - 1);
      } else {
        for (let k = 0; k < 45; k++) {
          c.fillStyle = ['#739635', '#677e38', '#9ba947', '#50754b', '#d8d071', '#e1db92'][Math.floor(rng() * 5.5)];
          c.beginPath();
          c.ellipse(
            tx + 76 * (rng() - 0.5),
            ty + 63 * (rng() - 0.5),
            4 + rng() * 4,
            7 + rng() * 14,
            rng() * tau,
            0,
            tau,
          );
          c.fill();
        }
      }
    }
    twig(-37, 712, -0.64, 225, 6);
    twig(1512, 613, -2.24, 223, 6);
    c.globalAlpha = 0.2;
    c.fillStyle = '#fff2d8';
    c.fillRect(0, 0, w, h);
  });
  const glass = paint('#ffffff').clone();
  glass.emissiveMap = sky;
  glass.roughness = 0.265;
  glass.defines = { ...glass.defines, AIB_GARDEN: 1 };
  glass.emissive.set('#fffbed').multiplyScalar(2.14);
  glass.color.set('#172019');
  glass.userData.noShadow = true;
  return glass;
}

// Adapt the shared runtime's point dust to a 3 metre workspace. Motions
// are evaluated from absolute time, including a reverse seek into the light.
export function dust(scene: T.Scene) {
  const rng = rand(298);
  const count = 2550;
  const geo = new T.BufferGeometry();
  const pos = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = 338 * rng() - 165;
    pos[i * 3 + 1] = 3 + 120 * rng();
    pos[i * 3 + 2] = 180 * rng() - 82;
  }
  geo.setAttribute('position', new T.BufferAttribute(pos, 3));
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: { time: { value: 0 }, height: { value: 800 } },
    vertexShader: `
      uniform float time,height;
      varying float transmission;
      void main(){
        vec3 p=position;
        float f=fract(dot(p,vec3(7.18,19.61,2.123)));
        p.x+=.4*time+sin(time*.57+position.y*.1);
        p.z+=sin(time*.43+p.y*.12+f)*.88;
        p.y-=time*(.14+.61*f)+.48*cos(time*.74+p.x*.07);
        vec4 mv=modelViewMatrix*vec4(p,1.);
        float sunbeam=.2+.8*smoothstep(.55,.9,sin(p.y*.08+p.x*.052+p.z*.017));
        float radius=height*.010*projectionMatrix[1][1]/max(4.,-mv.z);
        gl_PointSize=clamp(radius,1.,5.);
        gl_Position=projectionMatrix*mv;
        transmission=sunbeam*(.05+.36*f)*smoothstep(.12,.53,radius)*smoothstep(2.,9.,-mv.z);
      }`,
    fragmentShader: `
      varying float transmission;
      void main(){
        vec2 p=2.*gl_PointCoord-1.;
        gl_FragColor=vec4(1.,.89,.66,transmission*(1.-smoothstep(.05,1.,dot(p,p))));
      }`,
  });
  const points = new T.Points(geo, material);
  points.raycast = () => {};
  scene.add(points);
  return {
    update(t: number, height: number, visible: boolean) {
      points.visible = visible;
      material.uniforms.time.value = t;
      material.uniforms.height.value = height;
    },
    dispose() {
      geo.dispose();
      material.dispose();
    },
  };
}
