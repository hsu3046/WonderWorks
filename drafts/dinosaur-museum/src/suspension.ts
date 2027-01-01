// SPDX-License-Identifier: GPL-3.0-only
import * as T from 'three';
import { vault } from './layout';

// Attachment points are sampled from the actual daytime reconstruction,
// including the bank of the wings. A roof trolley sits on a crossbeam.
const mounts: Record<string, string[]> = {
  pteranodon: ['fingerL', 'neck0', 'fingerR'],
  brachio: ['neck3', 'neck1', 'caudal26'],
  diplo: ['neck3', 'neck1', 'caudal26', 'caudal42'],
  rex: ['neck2', 'caudal16'],
  spino: ['neck2', 'caudal16'],
  allo: ['neck2', 'caudal16'],
  trike: ['neck3'],
  carno: ['neck1', 'caudal16'],
  para: ['neck2', 'caudal16'],
  stego: ['caudal16'],
  dilo: ['neck2'],
};
// The 26 mm cables project to a fraction of a pixel across the hall.
// Cover a soft margin on both sides of the projected centreline, while
// keeping the integrated opacity proportional to the physical diameter.
// X and Z scales hold the physical diameter. Y holds the attachment span.
function satinCables(count: number, night = { value: 0 }) {
  const bufferSize = new T.Vector2(1, 1);
  const material = new T.ShaderMaterial({
    uniforms: {
      ...T.UniformsUtils.clone(T.UniformsLib.fog),
      viewport: { value: bufferSize },
      night,
    },
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    forceSinglePass: true,
    fog: true,
    vertexShader: `
      #include <fog_pars_vertex>
      uniform vec2 viewport;
      varying float across, pixel, radius;
      varying vec3 finish;
      void main(){
        mat4 toEye = modelViewMatrix * instanceMatrix;
        vec4 a=toEye*vec4(0.,-.5,0.,1.),b=toEye*vec4(0.,.5,0.,1.);
        // Clip longitudinal roof bars before computing the filter margin.
        if(a.z>-.055 && b.z>-.055){gl_Position=vec4(2.,2.,2.,1.);return;}
        if(a.z>-.055) a=mix(a,b,(-.055-a.z)/(b.z-a.z));
        if(b.z>-.055) b=mix(b,a,(-.055-b.z)/(a.z-b.z));
        vec4 mvPosition=mix(a,b,position.y+.5);
        vec3 axis = b.xyz-a.xyz;
        radius=length(toEye[0].xyz)*.5;
        finish=vec3(.070,.076,.078);
        #ifdef USE_INSTANCING_COLOR
          finish=instanceColor;
        #endif
        vec2 dir = axis.xy * -mvPosition.z + mvPosition.xy * axis.z;
        vec2 side = vec2(-dir.y, dir.x) / max(length(dir), .000001);
        pixel = 2. * max(.01, abs(mvPosition.z)) / (viewport.y * projectionMatrix[1][1]);
        across = position.x * (radius + 1.25 * pixel);
        mvPosition.xy += side * across;
        gl_Position = projectionMatrix*mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      #include <fog_pars_fragment>
      uniform float night;
      varying float across, pixel, radius;
      varying vec3 finish;
      void main(){
        float edge = 1.02 * pixel;
        float alpha = smoothstep(-edge,edge,across+radius) - smoothstep(-edge,edge,across-radius);
        // A brushed finish has a broad, low-contrast sheen along its length.
        float sheen = 1. - smoothstep(0., radius+pixel, abs(across+radius*.3));
        vec3 steel = finish*(.88+.52*sheen)*mix(vec3(1.),vec3(.055,.102,.17),night);
        gl_FragColor = vec4(steel, alpha*.91);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  const mesh = new T.InstancedMesh(new T.PlaneGeometry(2, 1), material, count);
  mesh.onBeforeRender = (renderer) => {
    renderer.getDrawingBufferSize(bufferSize);
  };
  return mesh;
}

// Use the same coverage for the roof grid, fixed lighting drops and banner
// hangers. All of these remain in the hall when the mounts retract.
export function overhead(night: { value: number }) {
  const spans: { a: T.Vector3; b: T.Vector3; diameter: number; color: number }[] = [];
  return {
    rod(a: T.Vector3, b: T.Vector3, diameter: number, color: number) {
      spans.push({ a, b, diameter, color });
    },
    build(scene: T.Scene) {
      const mesh = satinCables(spans.length, night);
      mesh.name = 'Roof trusses and ties';
      const pose = new T.Object3D(),
        up = new T.Vector3(0, 1, 0),
        axis = new T.Vector3();
      spans.forEach(({ a, b, diameter, color }, i) => {
        axis.subVectors(b, a);
        pose.position.lerpVectors(a, b, 0.5);
        pose.scale.set(diameter, axis.length() + 0.45 * diameter, diameter);
        pose.quaternion.setFromUnitVectors(up, axis.normalize());
        pose.updateMatrix();
        mesh.setMatrixAt(i, pose.matrix);
        mesh.setColorAt(i, new T.Color(color).multiplyScalar(1.38).addScalar(0.009));
      });
      mesh.frustumCulled = false;
      mesh.renderOrder = -2;
      scene.add(mesh);
    },
  };
}

export function suspension(scene: T.Scene) {
  const points: { top: T.Vector3; end: T.Vector3 }[] = [];
  const steel = new T.MeshPhongMaterial({ color: 0x465055, specular: 0x373f40, shininess: 9 });
  const brass = new T.MeshPhongMaterial({ color: 0xa37941, specular: 0x795d34, shininess: 14 });
  const count = Object.values(mounts).flat().length;
  const cable = satinCables(count);
  const terminal = new T.InstancedMesh(new T.CylinderGeometry(0.036, 0.032, 0.147, 9), brass, count);
  const winch = new T.InstancedMesh(new T.BoxGeometry(0.36, 0.29, 0.41), steel, count);
  cable.name = 'Suspension';
  terminal.name = 'Ferrules';
  winch.name = 'Winches';
  cable.frustumCulled = terminal.frustumCulled = false;
  const o = new T.Object3D(),
    up = new T.Vector3(0, 1, 0),
    delta = new T.Vector3();
  let prev = -1;
  function attach(rig: T.Group, id: string) {
    for (const joint of mounts[id] ?? []) {
      const part = rig.getObjectByName(joint)!;
      const end = part.getWorldPosition(new T.Vector3());
      // Mesh-only tip nodes have been recentered by the model compressor.
      // Find a real vertex at the centre of that bone group.
      if (part instanceof T.Mesh) {
        const pos = part.geometry.attributes.position;
        let d = Infinity;
        for (let i = 0; i < pos.count; i++) {
          const v = delta.fromBufferAttribute(pos, i);
          if (v.lengthSq() < d) {
            d = v.lengthSq();
            end.copy(v);
          }
        }
        part.localToWorld(end);
      }
      const z = 4 + 8 * Math.round((end.z - 4) / 8);
      const top = new T.Vector3(end.x, vault(end.x), z);
      o.position.copy(top);
      o.updateMatrix();
      winch.setMatrixAt(points.length, o.matrix);
      points.push({ top, end });
    }
  }
  function reel(n: number) {
    const lift = T.MathUtils.smoothstep(n, 0.012, 0.19);
    if (prev === lift) return;
    prev = lift;
    cable.visible = terminal.visible = lift < 1;
    if (lift === 1) return;
    for (const [i, { top, end }] of points.entries()) {
      delta.subVectors(top, end);
      const length = delta.length() * (1 - lift);
      delta.normalize();
      o.position.copy(top).addScaledVector(delta, -length / 2);
      o.quaternion.setFromUnitVectors(up, delta);
      o.scale.set(0.026, length, 0.026);
      o.updateMatrix();
      cable.setMatrixAt(i, o.matrix);
      o.position.copy(top).addScaledVector(delta, -length + 0.067);
      o.scale.setScalar(1);
      o.updateMatrix();
      terminal.setMatrixAt(i, o.matrix);
    }
    cable.instanceMatrix.needsUpdate = terminal.instanceMatrix.needsUpdate = true;
  }
  scene.add(cable, terminal, winch);
  return { attach, reel };
}
