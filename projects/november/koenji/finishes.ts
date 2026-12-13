// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { random, tex } from '../shared/studio';

// Seamless, packed surface detail. Each patch is anchored to the instance in metres,
// so the grain on the moving train stays put and long beams do not stretch it.
function grain() {
  const n = 512,
    rng = random(3125);
  const data = new Uint8Array(n * n * 4);
  const values = Float32Array.from({ length: n * n }, () => rng());
  function at(x: number, y: number, f: number) {
    const xx = x * f,
      yy = y * f,
      l = Math.floor(xx),
      t = Math.floor(yy);
    const a = xx - l,
      b = yy - t;
    const sample = (i: number, j: number) => values[(j % f) * n + (i % f)];
    return (
      ((1 - a) * sample(l, t) + a * sample(l + 1, t)) * (1 - b) +
      ((1 - a) * sample(l, t + 1) + a * sample(l + 1, t + 1)) * b
    );
  }
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const i = (y * n + x) * 4,
        u = x / n,
        v = y / n;
      data[i] =
        255 *
        (0.42 * at(u, v, 8) +
          0.26 * at(u, v, 16) +
          0.16 * at(u, v, 32) +
          0.11 * at(u, v, 64) +
          0.05 * at(u, v, 128));
      data[i + 1] = 255 * (0.72 * at(u, v, 192) + 0.28 * rng());
      data[i + 2] = 255 * (0.5 * at(u, v / 16, 64) + 0.5 * at(u, v / 16, 256));
      data[i + 3] = rng() * 255;
    }
  const map = new T.DataTexture(data, n, n);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.generateMipmaps = true;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.magFilter = T.LinearFilter;
  map.anisotropy = 4;
  map.needsUpdate = true;
  return map;
}
const detail = grain();
export function finish(
  color: number,
  kind: 'paint' | 'steel' | 'pillar' | 'floor' | 'facade' | 'enamel' | 'cement',
) {
  const m = new T.MeshStandardMaterial({
    color,
    roughness: kind === 'steel' ? 0.27 : kind === 'floor' ? 0.71 : 0.47,
    metalness: kind === 'steel' ? 0.2 : 0,
  });
  const defines = { paint: 0, steel: 1, pillar: 2, floor: 3, facade: 4, enamel: 5, cement: 6 };
  m.customProgramCacheKey = () => kind;
  m.onBeforeCompile = (s) => {
    s.uniforms.grain = { value: detail };
    s.vertexShader =
      'varying vec3 workPos,workN,localBox,boxSize;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `
   #include <begin_vertex>
   workPos=(instanceMatrix*vec4(position,1.)).xyz;
   workN=normalize(mat3(instanceMatrix)*normal);
   localBox=position;
   boxSize=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
  `,
      );
    s.fragmentShader =
      `#define FINISH ${defines[kind]}
    varying vec3 workPos,workN,localBox,boxSize;
    uniform sampler2D grain;
    ` +
      s.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
    #include <color_fragment>
    vec3 N=abs(workN);
    vec2 coord=N.y>.7 ? workPos.xz : vec2(N.x>N.z?workPos.z:workPos.x,workPos.y);
    // Offset the grain on opposite faces and between adjacent panels.
    coord+=vec2(1.76,2.49)*(N.y>.7 ? workPos.y : (N.x>N.z?workPos.x:workPos.z));
    vec4 wear=texture2D(grain,coord*.559);
    vec4 fine=texture2D(grain,coord*1.48);
    vec4 chipped=texture2D(grain,coord*4.42);
    vec4 drip=texture2D(grain,coord*vec2(1.47,.56)+vec2(.7,.41));
    float dirt=wear.r-.5, speck=(fine.g-.5)*.56;
    vec3 toEdge=max(vec3(0.),.5-abs(localBox))*boxSize;
    float mm=1000.*(N.y>.7?min(toEdge.x,toEdge.z):(N.x>N.z?min(toEdge.y,toEdge.z):min(toEdge.x,toEdge.y)));
    float rim=1.-smoothstep(.45,4.75,mm);
    float floorDust=1.-smoothstep(.011,.335+ .16*dirt,workPos.y);
    float fade=smoothstep(7.,33.,length(vViewPosition));
    float pits=smoothstep(.66,.85,wear.g+chipped.r*.21-.093-dirt*.25);
    float runoff=smoothstep(.54,.86,drip.b*.67+fine.r*.33+dirt*.51);
    float scuff=smoothstep(.5,.88,wear.r*.6+fine.g*.4+.13*chipped.g);
    float sheen=0.;
    float amount=1.;
    #if FINISH == 1
      float brush=texture2D(grain,coord.yx*vec2(1.84,.51)).b-.5;
      amount=.91+.35*dirt+.44*brush+.19*speck-.26*runoff-.23*pits;
      sheen=.15*rim+.014+.14*max(0.,workN.y);
      amount*=1.-.32*floorDust;
    #elif FINISH == 2
      // Irregular undercoat and exposed steel, concentrated on the arrises and skirting.
      float chipNoise=fine.r*.60+wear.g*.24+chipped.g*.16;
      float peeled=smoothstep(.595,.70,chipNoise+.22*rim+.067*floorDust-.012*min(mm,8.));
      float dripMark=smoothstep(.61,.84,.45*drip.b+.48*wear.r+.14*chipped.g);
      amount=.91+.64*dirt+.21*speck+.26*(chipped.r-.5)-.42*runoff-.28*dripMark-.36*pits-.5*floorDust;
      amount*=.76+.24*smoothstep(.0,.038,min(toEdge.y,1.));
      vec3 exposed=mix(vec3(.61,.52,.4),vec3(.16,.075,.046),smoothstep(.595,.72,chipNoise+.12*rim));
      diffuseColor.rgb=mix(diffuseColor.rgb,exposed,peeled*.9);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.27,.133,.074),.29*runoff);
      sheen=.048*rim;
    #elif FINISH == 3
      float mottling=texture2D(grain,coord*.081).r-.5;
      amount=.96+.79*dirt+.35*speck+.65*mottling-.34*pits+.18*scuff;
      float track=1.-smoothstep(.22,1.15,abs(abs(workPos.x)-2.03+.29*dirt));
      amount*=.85+.15*track;
      amount+=.16*rim;
      sheen=.05*track;
      float edge=abs(abs(workPos.x+13.*step(workPos.x,-6.))-3.365);
      amount*=.76+.24*smoothstep(.28,.454,edge);
    #elif FINISH == 4
      vec2 tile=fract(coord*vec2(5.,10.));
      vec2 width=fwidth(coord*vec2(5.,10.));
      float seam=(1.-smoothstep(.015,.045+width.x,tile.x))+(1.-smoothstep(.025,.08+width.y,tile.y));
      amount=.95+.54*dirt+.27*speck-.39*seam-.29*runoff-.26*pits;
    #elif FINISH == 5
      // Powder coating on platform doors and cabinets. Finger marks, seams, road film.
      float dull=1.-smoothstep(.005,.09,min(toEdge.x+toEdge.z,toEdge.y));
      float boot=1.-smoothstep(.07,.31,workPos.y+.085*dirt);
      amount=.95+.40*dirt+.14*speck-.165*runoff-.12*pits-.23*dull-.27*boot;
      amount+=.28*rim-.21*scuff*(.16+boot+dull);
      sheen=.058+.071*rim;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.35,.18,.093),.27*rim*scuff);
    #elif FINISH == 6
      float mottling=texture2D(grain,coord*.237).r-.5;
      amount=.87+.7*dirt+.51*speck+.39*mottling-.39*runoff-.65*pits-.38*floorDust;
      amount*=.74+.26*smoothstep(0.,.055,min(toEdge.y,.5));
      amount+=.18*rim;
    #else
      amount=.952+.27*dirt+.16*speck+.14*(wear.b-.5)-floorDust*.24-.106*pits-.09*runoff;
      sheen=.038*rim;
    #endif
    diffuseColor.rgb*=mix(clamp(amount,.16,1.46),1.,.59*fade);
    `,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `
    #include <roughnessmap_fragment>
    roughnessFactor=clamp(roughnessFactor+dirt*.26+speck*.127+.26*pits+.17*runoff-.12*rim,.17,1.);
    `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
    #include <normal_fragment_maps>
    vec2 relief=vec2(speck+fine.r-.5, wear.g-.5+chipped.r-.5);
    float heightScale=.08;
    #if FINISH == 2 || FINISH == 6
      heightScale=.21;
    #elif FINISH == 3
      heightScale=.105;
    #endif
    vec3 slope=N.y>.7?vec3(relief.x,0.,relief.y):(N.x>N.z?vec3(0.,relief.y,relief.x):vec3(relief,0.));
    normal=normalize(normal+mat3(viewMatrix)*slope*heightScale*(1.-fade));
    `,
        )
        .replace(
          '#include <opaque_fragment>',
          `
    float fresnel=pow(max(0.,1.-abs(dot(normal,normalize(vViewPosition)))),3.);
    outgoingLight+=sheen*(.27+fresnel)*vec3(.49,.62,.86);
    #if FINISH == 5
      vec3 R=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
      outgoingLight+=vec3(.115,.128,.157)*(.45+fresnel)*smoothstep(-.2,.58,R.y);
      outgoingLight+=vec3(.195,.093,.045)*exp(-15.*abs(R.y-.24))*(.15+fresnel);
    #endif
    #if FINISH == 1
      vec3 r=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
      outgoingLight+=vec3(.082,.1,.135)*smoothstep(.0,.64,r.y);
      outgoingLight+=vec3(.21,.114,.065)*exp(-12.*abs(r.y-.34))*(.39+fresnel);
      outgoingLight+=vec3(.055,.069,.086)*exp(-34.*abs(r.y-.71));
    #endif
    #include <opaque_fragment>
    `,
        );
  };
  return m;
}

export function floorStock(tactile = false) {
  const rng = random(tactile ? 882 : 182);
  const size = tactile ? 512 : 1536;
  const map = tex(size, size, (c) => {
    c.fillStyle = tactile ? '#f4b327' : '#938a81';
    c.fillRect(0, 0, size, size);
    const slabs = tactile ? 2 : 6,
      step = size / slabs;
    for (let x = 0; x < slabs; x++)
      for (let y = 0; y < slabs; y++) {
        c.fillStyle = 'rgba(64,36,23,' + rng() * 0.17 + ')';
        c.fillRect(x * step, y * step, step, step);
        c.fillStyle = tactile ? '#514c4499' : '#39332ecd';
        c.fillRect(x * step, y * step, 3, step);
        c.fillRect(x * step, y * step, step, 3);
        c.fillStyle = '#ffe4b881';
        c.fillRect(x * step + 3, y * step + 3, 2, step - 3);
        c.fillRect(x * step + 3, y * step + 3, step - 3, 2);
      }
    const chips = new ImageData(size, size);
    for (let i = 0; i < chips.data.length; i += 4) {
      const warm = rng() > 0.46 ? 232 : 28;
      chips.data[i] = warm;
      chips.data[i + 1] = warm * 0.93;
      chips.data[i + 2] = warm * 0.8;
      chips.data[i + 3] = rng() ** 3 * 123;
    }
    const tmp = document.createElement('canvas');
    tmp.width = tmp.height = size;
    tmp.getContext('2d')!.putImageData(chips, 0, 0);
    c.drawImage(tmp, 0, 0);
    for (let i = 0; i < (tactile ? 3100 : 30300); i++) {
      const x = rng() * size,
        y = rng() * size,
        w = 0.73 + rng() ** 3 * 3.31;
      c.fillStyle = rng() < 0.5 ? '#2b232151' : '#fffad24e';
      c.fillRect(x, y, w, w * 0.71);
    }
    if (!tactile) {
      // Small fragments of mineral aggregate with paired light and dark edges.
      for (let i = 0; i < 5400; i++) {
        const x = rng() * size,
          y = rng() * size,
          w = 1.1 + 6 * rng() ** 3,
          h = w * (0.41 + rng() * 0.54);
        c.save();
        c.translate(x, y);
        c.rotate(rng() * Math.PI);
        c.beginPath();
        c.moveTo(-w * 0.61, 0);
        c.lineTo(-w * 0.22, -h * 0.4);
        c.lineTo(w * 0.53, -h * 0.32);
        c.lineTo(w * 0.44, h * 0.31);
        c.lineTo(-w * 0.31, h * 0.51);
        c.closePath();
        c.fillStyle = rng() < 0.56 ? '#34282977' : '#eee2cd95';
        c.fill();
        c.restore();
      }
      for (let i = 0; i < 92; i++) {
        c.save();
        c.translate(rng() * size, rng() * size);
        c.rotate(rng() * 6.28);
        for (let j = 0; j < 6; j++) {
          c.strokeStyle = 'rgba(45,37,38,' + (0.025 + rng() * 0.087) + ')';
          c.lineWidth = 0.4 + rng() * 2.8;
          c.beginPath();
          c.moveTo(j * 1.6, 0);
          c.quadraticCurveTo(20, 11 + j, 21 + rng() * 14, 29 + rng() * 36);
          c.stroke();
        }
        c.restore();
      }
      for (let i = 0; i < 310; i++) {
        const x = rng() * size,
          y = rng() * size;
        c.strokeStyle = rng() < 0.44 ? '#40363240' : '#efe1c342';
        c.lineWidth = 0.5 + rng() * 1.8;
        c.beginPath();
        c.moveTo(x, y);
        c.quadraticCurveTo(x + 8, y + 13, x + 13 + rng() * 38, y + 25 + rng() * 40);
        c.stroke();
      }
      for (let i = 0; i < 7; i++) {
        c.strokeStyle = '#3024208a';
        c.lineWidth = 0.81 + rng();
        c.beginPath();
        let x = Math.floor(rng() * 6) * 256,
          y = Math.floor(rng() * 6) * 256;
        c.moveTo(x, y);
        for (let k = 0; k < 21; k++) {
          x += rng() * 12;
          y += rng() * 15 - 6;
          c.lineTo(x, y);
        }
        c.stroke();
      }
    } else {
      for (let i = 0; i < 10; i++)
        for (let j = 0; j < 10; j++) {
          const x = (i + 0.5) * 51.2,
            y = (j + 0.5) * 51.2;
          const g = c.createRadialGradient(x + 2, y - 1, 4, x, y, 15);
          g.addColorStop(0, '#ffda62');
          g.addColorStop(0.51, '#ffce46');
          g.addColorStop(0.77, '#9d550b');
          g.addColorStop(1, '#80430906');
          c.fillStyle = g;
          c.fillRect(x - 16, y - 16, 32, 32);
        }
    }
  });
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.anisotropy = 12;
  map.repeat.set(tactile ? 1 : 4, tactile ? 164 : 49);
  const m = finish(0xffffff, 'floor');
  m.map = m.bumpMap = map;
  m.bumpScale = tactile ? 0.005 : 0.0022;
  m.roughness = tactile ? 0.42 : 0.635;
  return m;
}
