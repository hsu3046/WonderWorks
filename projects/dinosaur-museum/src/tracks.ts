// SPDX-License-Identifier: GPL-3.0-only
import { bank } from './river.ts';
import * as T from 'three';
import { sandClearance } from './layout.ts';

// Dimensions are relative to the foot radius used to build the phalanges
// in tools/fossils.py. The visible end of the toes points along local +Z.
export function trackPad(id: string, four: boolean, front: boolean, left: boolean, padY: number) {
  const long = id === 'brachio' || id === 'diplo';
  const shape = four ? (long ? 2 : 4) + Number(front) : id === 'raptor' ? 1 : 0;
  const r = (padY / 0.43) * (front ? (long ? 0.94 : 0.8) : 1);
  const width = four ? (long ? 4.42 : 4.68) : 5.6;
  const length = four ? (long ? 4.66 : 4.38) : 6.91;
  return { shape, left, width: width * r, length: length * r, shift: (four ? 0.52 : 1.78) * r };
}
type Pad = ReturnType<typeof trackPad>;

const tile = 128;
const smooth = T.MathUtils.smoothstep;
// Keep a signed distance to each pad. This lets a single draw call shade
// its sloping wall, compressed floor and the sand pushed up outside it.
function imprintAtlas() {
  const data = new Uint8Array(6 * tile * tile * 2);
  for (let i = 0; i < 6; i++) {
    for (let row = 0; row < tile; row++)
      for (let col = 0; col < tile; col++) {
        const x = (col + 0.5) / tile - 0.5,
          y = (row + 0.5) / tile - 0.5;
        const oval = (cx: number, cy: number, w: number, h: number, tilt = 0) => {
          const dx = x - cx,
            dy = y - cy,
            c = Math.cos(tilt),
            s = Math.sin(tilt);
          return (Math.hypot((c * dx - s * dy) / w, (s * dx + c * dy) / h) - 1) * Math.min(w, h);
        };
        let d;
        if (i < 2) {
          // Long central digit. The raptor's raised inner claw misses the soil.
          d = Math.min(
            oval(0, -0.19, 0.169, 0.173),
            oval(-0.008, 0.135, 0.074, 0.24, -0.03),
            oval(0.18, 0.064, 0.067, 0.255, 0.57),
            oval(-0.018, 0.352, 0.032, 0.06),
          );
          if (i === 0) d = Math.min(d, oval(-0.183, 0.035, 0.07, 0.245, -0.58));
        } else if (i === 2) {
          d = Math.min(
            oval(0, -0.018, 0.33, 0.37),
            oval(-0.21, 0.23, 0.115, 0.105),
            oval(-0.04, 0.292, 0.108, 0.091),
            oval(0.135, 0.26, 0.098, 0.095),
          );
        } else if (i === 3) {
          d = Math.max(oval(0, 0.035, 0.37, 0.32), -oval(0.006, -0.31, 0.201, 0.235));
        } else {
          d = oval(0, -0.087, 0.292, 0.257);
          const n = i === 4 ? 3 : 4;
          for (let j = 0; j < n; j++) {
            const side = j - (n - 1) / 2;
            d = Math.min(d, oval(0.195 * side, 0.205 - 0.068 * side * side, 0.105, 0.17, 0.36 * side));
          }
        }
        // The heel and toe pads exert slightly more pressure.
        const heel = oval(0, -0.15, 0.19, 0.143);
        const pad = 1 - smooth(i < 2 ? heel : Math.min(heel, Math.abs(y - 0.2) - 0.05), -0.09, 0.1);
        const index = 2 * ((Math.floor(i / 3) * tile + row) * 3 * tile + (i % 3) * tile + col);
        data[index] = Math.round(255 * T.MathUtils.clamp(0.5 + d * 3, 0, 1));
        data[index + 1] = Math.round(pad * 255);
      }
  }
  const atlas = new T.DataTexture(data, tile * 3, tile * 2, T.RGFormat);
  return filtered(atlas);
}

// Independent, repeatable samples for collapsed edges, clumps and fine grit.
// The offsets come from the contact position, never the frame number.
function soilNoise() {
  let seed = 17;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const data = Uint8Array.from({ length: tile * tile * 2 }, () => 255 * random());
  const noise = new T.DataTexture(data, tile, tile, T.RGFormat);
  noise.wrapS = noise.wrapT = T.RepeatWrapping;
  return filtered(noise);
}

function filtered(atlas: T.DataTexture) {
  atlas.generateMipmaps = true;
  atlas.minFilter = T.LinearMipmapLinearFilter;
  atlas.magFilter = T.LinearFilter;
  atlas.anisotropy = 4;
  atlas.needsUpdate = true;
  return atlas;
}

// Bake the horizontal direction of the overhead lights at contact. Their
// positions are fixed, so changing the view cannot move a highlight.
function groundLight(scene: T.Scene) {
  let lamps: T.SpotLight[] | undefined;
  const v = new T.Vector3(),
    axis = new T.Vector3(),
    direction = new T.Vector2();
  return (x: number, z: number) => {
    lamps ??= scene.children.filter((o): o is T.SpotLight => o instanceof T.SpotLight);
    // A little fill from the moon outside the spotlights.
    direction.set(-0.48, 0.27);
    for (const lamp of lamps) {
      const p = lamp.position;
      axis.subVectors(p, lamp.target.position).normalize();
      v.set(p.x - x, p.y, p.z - z);
      // Preview links can replay contacts before the first lighting pass.
      const power = (lamp.userData.output ?? lamp.intensity) / v.lengthSq();
      const cone = smooth(
        axis.dot(v.normalize()),
        Math.cos(lamp.angle),
        Math.cos(lamp.angle * (1 - lamp.penumbra)),
      );
      direction.x += v.x * cone * power;
      direction.y += v.z * cone * power;
    }
    return direction.normalize();
  };
}

export function tracks(scene: T.Scene, outdoor = false) {
  // One draw call. Reuse slots once the impressions have faded.
  const capacity = 1400;
  const geom = new T.PlaneGeometry();
  const data = new T.InstancedBufferAttribute(new Float32Array(capacity * 4), 4);
  geom.setAttribute('mark', data);
  const sampleLight = groundLight(scene);
  const light = new T.InstancedBufferAttribute(new Float32Array(capacity * 2), 2);
  geom.setAttribute('slopeLight', light);
  const mat = new T.ShaderMaterial({
    uniforms: { atlas: { value: imprintAtlas() }, soil: { value: soilNoise() }, now: { value: 0 } },
    transparent: true,
    depthWrite: false,
    // Modulate the actual lit sand on both faces of the ridge. A highlight
    // scales the underlying colour and cannot glow in a dark patch.
    blending: T.CustomBlending,
    blendSrc: T.DstColorFactor,
    blendDst: T.SrcAlphaFactor,
    blendSrcAlpha: T.ZeroFactor,
    blendDstAlpha: T.OneFactor,
    vertexShader: `
      attribute vec4 mark;
      attribute vec2 slopeLight;
      uniform float now;
      varying vec2 padUV, origin, grainOffset, lightDir;
      varying float opacity;
      void main(){
        float age=now-mark.z;
        float lifetime=12.0+19.0*mark.w;
        opacity=(0.64+0.36*mark.w)*smoothstep(0.0,0.085,age)*(1.0-smoothstep(lifetime*0.35,lifetime,age));
        padUV=vec2(mark.y>0.0?1.0-uv.x:uv.x,1.0-uv.y);
        origin=vec2(mod(mark.x,3.0),floor(mark.x/3.0));
        vec3 center=instanceMatrix[3].xyz;
        grainOffset=fract(center.xz*vec2(0.723,0.527));
        vec2 side=normalize(instanceMatrix[0].xz);
        vec2 forward=-normalize(instanceMatrix[1].xz);
        lightDir=vec2(-mark.y*dot(slopeLight,side),dot(slopeLight,forward));
        vec4 eye=modelViewMatrix*instanceMatrix*vec4(position,1.0);
        opacity*=1.0-smoothstep(11.0,24.0,distance(cameraPosition,center));
        gl_Position=opacity>0.002 ? projectionMatrix*eye : vec4(2.,2.,2.,1.);
      }`,
    fragmentShader: `
      uniform sampler2D atlas, soil;
      varying vec2 padUV, origin, grainOffset, lightDir;
      varying float opacity;

      // Sample a continuous height field on both sides of each fragment.
      // x is height, y is occlusion, z is the ridge of loose soil.
      vec3 relief(vec2 p){
        vec2 base=texture2D(atlas,(origin+clamp(p,0.008,0.992))/vec2(3.,2.)).rg;
        vec2 a=texture2D(soil,grainOffset+p*0.066).rg;
        vec2 b=texture2D(soil,grainOffset+p*0.212).rg;
        vec2 c=texture2D(soil,grainOffset+p*0.67).rg;
        float d=(base.x-0.5)/3.0 + dot(vec3(a.r,b.r,c.r)-0.5,vec3(0.058,0.034,0.019));
        float loose=0.46*a.g+0.37*b.g+0.17*c.g;
        float pressure=0.74+0.20*base.y+0.12*loose;
        float bed=1.0-smoothstep(-0.057,0.006,d);
        float edge=1.0-smoothstep(0.,0.032,abs(d+0.030));
        float berm=(1.0-smoothstep(0.,0.033,abs(d-0.023)))*smoothstep(0.19,0.82,loose);
        float height=berm*0.46-bed*pressure;
        float shade=bed*(0.057+0.029*base.y+0.025*loose)+edge*(0.168-0.058*loose);
        return vec3(height,shade,berm);
      }
      void main(){
        vec3 center=relief(padUV);
        vec2 stepUV=lightDir*0.013;
        float slope=relief(padUV-stepUV).x-relief(padUV+stepUV).x;
        float gain=clamp(slope*0.37+center.z*0.151-center.y,-0.32,0.187)*opacity;
        float margin=max(abs(padUV.x-0.5),abs(padUV.y-0.5));
        gain*=1.-smoothstep(0.452,0.49,margin);
        gl_FragColor=vec4(vec3(max(0.,gain)),1.+min(0.,gain));
      }`,
  });
  const marks = new T.InstancedMesh(geom, mat, capacity);
  marks.name = 'Footprints';
  marks.count = 0;
  marks.renderOrder = -2;
  marks.frustumCulled = false;
  scene.add(marks);
  const o = new T.Object3D();
  let next = 0,
    last = -Infinity;
  function reset() {
    next = marks.count = 0;
  }
  return {
    land(x: number, z: number, t: number, weight: number, yaw: number, pad: Pad) {
      if (outdoor ? bank(x, z) < 0.85 : sandClearance(x, z, 0.1) === 0) return;
      if (t < last) reset();
      last = t;
      // Between sand (-8 mm) and the deck (0 mm). Depth testing clips the
      // edge of an impression even where a toe straddles a curved walkway.
      o.position.set(x + Math.sin(yaw) * pad.shift, -0.004, z + Math.cos(yaw) * pad.shift);
      o.rotation.set(-Math.PI / 2, yaw, 0, 'YXZ');
      o.scale.set(pad.width, pad.length, 1);
      o.updateMatrix();
      marks.setMatrixAt(next, o.matrix);
      data.setXYZW(next, pad.shape, pad.left ? 1 : -1, t, Math.min(1, weight));
      const direction = outdoor ? { x: -0.95, y: 0.31 } : sampleLight(x, z);
      light.setXY(next, direction.x, direction.y);
      marks.count = Math.max(marks.count, next + 1);
      next = (next + 1) % capacity;
      data.needsUpdate = light.needsUpdate = marks.instanceMatrix.needsUpdate = true;
    },
    update(now: number, life: number) {
      if (!life || now < last || now - last > 31) {
        reset();
        last = -Infinity;
      }
      mat.uniforms.now.value = now;
    },
  };
}
