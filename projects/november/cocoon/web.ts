// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { random } from '../shared/studio';
import { anchorY, attachment, bundles } from './suspension';

export function createWeb(tears: number[]) {
  const rng = random(8184);
  const points: number[] = [],
    ends: number[] = [],
    params: number[] = [],
    indices: number[] = [];
  for (let i = 0; i < bundles; i++) {
    const root = attachment(i);
    for (let j = 0; j < 34; j++) {
      const x = root.x + (rng() - 0.5) * 0.105;
      const z = (rng() - 0.5) * 0.31;
      const y = root.y - 0.055 - z * z * 1.6 + rng() * 0.058;
      const width = j % 5 === 0 ? 0.33 : 0.08;
      const dx = (rng() - 0.5) * width,
        dz = (rng() - 0.5) * width;
      const top = (rng() - 0.5) * 0.035,
        phase = rng() * 6.28;
      // A handful of wisps stay on the shell after a bundle splits.
      const tail = j >= 28;
      for (let k = 0; k <= 12; k++) {
        const u = k / 12,
          arc = Math.sin(u * Math.PI),
          idx = points.length / 3;
        points.push(x, y, z);
        ends.push(top * u + dx * arc + (rng() - 0.5) * 0.006, u, dz * arc);
        params.push(tears[i]! + j * 0.0017, phase, tail ? -0.27 : 0.055 + rng() * 0.12);
        if (k) indices.push(idx - 1, idx);
      }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(points, 3));
  g.setAttribute('along', new T.Float32BufferAttribute(ends, 3));
  g.setAttribute('data', new T.Float32BufferAttribute(params, 3));
  g.setIndex(indices);
  const uniforms = {
    pose: { value: new T.Vector3() },
    age: { value: -1 },
    heat: { value: 0 },
    anchor: { value: anchorY },
  };
  const material = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      attribute vec3 along,data;
      uniform float age,heat,anchor;
      uniform vec3 pose;
      varying vec4 tint;
      void main(){
        float u=along.y;
        float dt=max(0.,age-data.x);
        float recoil=1.-exp(-dt*9.);
        float c=cos(pose.z),s=sin(pose.z);
        vec2 root=mat2(c,s,-s,c)*position.xy+pose.xy;
        vec2 base=root;
        vec2 loose=vec2(position.x*.46+.14*sin(16.*dt+data.y+u*7.)*exp(-dt*2.),
                        anchor-.38-.21*cos(data.y));
        root=mix(root,loose,recoil);
        // Clump strands near the knot, then spread them around the shell.
        root.x*=1.-.29*sin(u*2.7);
        vec3 p=mix(vec3(root,position.z),vec3(0.,anchor,0.),u)+vec3(along.x,0.,along.z);
        float alpha=data.z*(1.-smoothstep(.05,1.25,dt));
        if(data.z<0.) {
          float curl=1.-exp(-dt*6.);
          vec3 tip=vec3(base.x+.16*sin(data.y+u*4.+dt*5.),base.y+.25+.19*cos(data.y)+.13*sin(dt*7.),position.z);
          vec3 endPoint=mix(vec3(0.,anchor,0.),tip,curl);
          p=mix(vec3(base,position.z),endPoint,u)+vec3(along.x,0.,along.z);
          alpha=-data.z*(1.-u*.6);
        }
        tint=vec4(mix(vec3(.46,.43,.38),vec3(.92,.39,.093),heat*(1.-u)),alpha);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader: 'varying vec4 tint;void main(){gl_FragColor=tint;}',
  });
  const web = new T.LineSegments(g, material);
  web.frustumCulled = false;
  // The single leader continues above the knot, beyond the camera's view.
  const leader = new T.Line(
    new T.BufferGeometry().setFromPoints([new T.Vector3(0, anchorY, 0), new T.Vector3(0, 12, 0)]),
    new T.LineBasicMaterial({ color: 0xe3d9c0, transparent: true, opacity: 0.65, depthWrite: false }),
  );
  web.add(leader);
  return { web, uniforms, leader };
}
