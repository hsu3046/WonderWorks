// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. (https://www.aib.vote)
import * as T from 'three';
import { mesh } from './runtime/studio';

export const aperture = 1.78;
const sill = -1.05;

// A recessed docking well and two rigid leaves sliding into the hull.
// Clip the outer edges at the frame so they never protrude through the curved skin.
export function hatch(ship: T.Group) {
  const well = new T.MeshBasicMaterial({ color: 0x141b25, side: T.BackSide });
  mesh(ship, new T.CylinderGeometry(aperture, aperture, 1.91, 96, 1, true), well, 0, sill + 0.955, 0);
  const ceiling = mesh(
    ship,
    new T.CircleGeometry(aperture, 96),
    new T.MeshBasicMaterial({ color: 0x080d16 }),
    0,
    0.86,
    0,
  );
  ceiling.rotation.x = Math.PI / 2;
  const guide = new T.MeshBasicMaterial({ color: new T.Color(0.31, 0.68, 1.1) });
  for (const y of [-0.68, -0.15, 0.47]) {
    mesh(ship, new T.TorusGeometry(aperture - 0.033, 0.024, 6, 96), guide, 0, y, 0).rotation.x = Math.PI / 2;
  }
  const metal = new T.ShaderMaterial({
    uniforms: { radius: { value: aperture }, gap: { value: 0 } },
    vertexShader: `
      varying vec2 local;
      void main(){
        local=position.xy;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      uniform float radius,gap;
      varying vec2 local;
      void main(){
        float x=abs(local.x);
        float r=length(local);
        if(length(vec2(x+gap,local.y))>radius)discard;
        float joint=smoothstep(.0,.035,x);
        float bands=smoothstep(.018,.055,abs(fract(r*2.5)-.5));
        float spoke=abs(fract(atan(local.y,x)*2.54648+.5)-.5);
        float seam=smoothstep(.012,.042,spoke);
        float panel=(.103+.024*cos(local.y*3.2)+.027*sin(x*7.))*(.65+.35*seam);
        panel+=.024*cos(115.*r)*smoothstep(.35,1.6,r);
        vec3 c=vec3(.77,.87,1.)*panel*(.41+.59*bands)*joint;
        float rail=1.-smoothstep(.014,.037,abs(x-.073));
        c+=vec3(.41,.79,1.1)*rail*(.73+gap*.81)*step(.13,fract(local.y*2.5));
        gl_FragColor=vec4(c,1.);
      }`,
  });
  const doors = [-1, 1].map((side) => {
    const shape = new T.CircleGeometry(aperture, 56, side === 1 ? -Math.PI / 2 : Math.PI / 2, Math.PI);
    const panel = mesh(ship, shape, metal, 0, sill + 0.033, 0);
    panel.rotation.x = Math.PI / 2;
    return { panel, side };
  });
  return (open: number) => {
    const gap = aperture * open;
    metal.uniforms.gap!.value = gap;
    for (const { panel, side } of doors) {
      panel.position.x = gap * side;
      panel.visible = open < 1;
    }
  };
}
