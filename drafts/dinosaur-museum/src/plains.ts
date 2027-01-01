// SPDX-License-Identifier: GPL-3.0-only
import * as T from 'three';
import { resizeShadow, fadeShadow, type flightShadows } from './shadows';
import { file } from './files';
import { horizon } from './horizon';
import { flora } from './flora';
import { bounds, outcrops } from './habitat';
import { bank, bankHeight, channel, halfWidth, meadow, surface, waveSlots, type splashes } from './river.ts';

const tau = Math.PI * 2,
  smooth = T.MathUtils.smoothstep;
const expanse = (x: number, z: number) => Math.max(Math.abs(x) - bounds.x - 6, Math.abs(z) - bounds.z - 6);
function altitude(x: number, z: number) {
  const a = expanse(x, z);
  const rise =
    smooth(a, 0, 75) *
    0.4 *
    (4 +
      2.7 * Math.sin(x * 0.053 + z * 0.041) +
      3 * Math.cos(z * 0.081 - x * 0.038) +
      0.95 * Math.sin(x * 0.14));
  const edge = bank(x, z);
  return bankHeight(edge) + rise * smooth(edge, 0, 12);
}

// Lay out every row along the channel, with a vertex on each waterline.
// Concentrate triangles at the banks, keeping the flat plain sparse.
const shoreOffsets = [
  0, 0.1, 0.2, 0.32, 0.44, 0.8, 1.4, 2.5, 4, 6, 9, 12, 16, 21, 26, 32, 39, 47, 57, 69, 83, 100, 120, 145, 180,
  240,
];
const inner = 6,
  halfRow = inner + shoreOffsets.length - 1;
function terrainX(col: number, z: number) {
  const k = Math.abs(col),
    w = halfWidth(z);
  const distance = k < inner ? (w * k) / inner : w + shoreOffsets[k - inner];
  return channel(z) + Math.sign(col) * distance;
}

// A single small, filtered mask gives the grass soft contact with the soil.
// It is generated at planting time and needs no extra geometry or shadow pass.
function rootShade() {
  const size = 1024;
  const data = new Uint8Array(size * size);
  const texture = new T.DataTexture(data, size, size, T.RedFormat);
  texture.magFilter = T.LinearFilter;
  texture.minFilter = T.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  function mark(x: number, z: number, height: number) {
    const u = (x / 160 + 0.5) * size - 0.5,
      v = (z / 200 + 0.5) * size - 0.5;
    const i = Math.floor(u),
      j = Math.floor(v),
      k = i + j * size;
    const weight = Math.min(178, height * 500);
    const a = u - i,
      b = v - j;
    data[k] = Math.min(255, data[k] + weight * (1 - a) * (1 - b));
    data[k + 1] = Math.min(255, data[k + 1] + weight * a * (1 - b));
    data[k + size] = Math.min(255, data[k + size] + weight * (1 - a) * b);
    data[k + size + 1] = Math.min(255, data[k + size + 1] + weight * a * b);
  }
  return { texture, mark };
}

function field(soil: T.Texture, grass: T.Texture, rock: T.Texture, relief: T.Texture, roots: T.Texture) {
  const g = new T.PlaneGeometry(2 * halfRow, 2, 2 * halfRow, 880);
  g.rotateX(-Math.PI / 2);
  const colors = [],
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const v = p.getZ(i);
    const z = 97 * v + 100 * v ** 13;
    const x = terrainX(p.getX(i), z);
    p.setX(i, x);
    p.setZ(i, z);
    p.setY(i, altitude(x, z));
    colors.push(meadow(x, z), smooth(bank(x, z), -0.75, 1.9), smooth(expanse(x, z), -1, 34));
  }
  g.setAttribute('biome', new T.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  const mat = new T.MeshPhongMaterial({ map: soil, specular: 0x0d0e07, shininess: 3 });
  mat.onBeforeCompile = (s) => {
    s.uniforms.roots = { value: roots };
    s.uniforms.grass = { value: grass };
    s.uniforms.earth = { value: rock };
    s.uniforms.pebbles = { value: relief };
    const vars = 'varying vec3 climate;varying vec2 land;\n';
    s.vertexShader =
      vars +
      'attribute vec3 biome;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nclimate=biome;land=position.xz;',
      );
    s.fragmentShader =
      vars +
      'uniform sampler2D grass, earth, pebbles, roots;\n' +
      s.fragmentShader
        .replace(
          '#include <map_fragment>',
          `
       // Project at three different scales. A broad rotated sample breaks up
       // straight repeats without stretching details around the river bends.
       mat2 turn=mat2(.8,.6,-.6,.8);
       vec2 gravel=land*vec2(.264,-.264);
       vec3 stone=texture2D(earth,gravel).rgb;
       vec3 dirt=texture2D(map,turn*land*.191).rgb;
       vec3 leaf=texture2D(grass,land*.129).rgb;
       vec3 broad=texture2D(map,land*.017).rgb;
       float richness=clamp(.61+broad.g*1.59,.73,1.29);
       float cover=climate.x+climate.z*.27+(.26-dirt.r)*.84+(.22-broad.r)*.74;
       float amount=smoothstep(.23,.65,cover)*climate.y;
       float grit=clamp(.45+1.14*(stone.r-dirt.r)+.35*(1.-climate.y),.19,.94);
       vec3 trail=mix(dirt*vec3(1.13,.94,.78),stone*vec3(.98,.94,.88),grit);
       vec3 turf=leaf*vec3(1.52,1.53,1.19)*richness;
       float base=texture2D(roots,land/vec2(160.,200.)+.5).r;
       diffuseColor.rgb*=mix(trail,turf,amount)*mix(.43,1.,climate.y)*richness*(1.-.54*base);
    `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
        #include <normal_fragment_maps>
        float strength=(1.-amount)*grit*(1.-smoothstep(3.,14.,length(vViewPosition)));
        vec2 gx=dFdx(gravel), gy=dFdy(gravel);
        if(strength>.005){
          vec2 slope=textureGrad(pebbles,gravel,gx,gy).rg*2.-1.;
          normal=normalize(normal+mat3(viewMatrix)*vec3(slope.x,0.,-slope.y)*strength*.78);
        }
    `,
        );
    s.fragmentShader = fadeShadow(s.fragmentShader, true);
  };
  const mesh = new T.Mesh(g, mat);
  mesh.receiveShadow = true;
  return { mesh, ground: altitude };
}

function stream(sky: T.Texture, wind: { value: number }, waves: ReturnType<typeof splashes>) {
  const g = new T.PlaneGeometry(1, 1, 4, 760),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const z = p.getY(i) * 320;
    p.setXYZ(i, channel(z) + p.getX(i) * 2 * (halfWidth(z) + 0.32), surface, z);
  }
  g.computeVertexNormals();
  const mat = new T.ShaderMaterial({
    uniforms: {
      sky: { value: sky },
      wind,
      waves: { value: waves.events },
      directions: { value: waves.directions },
    },
    side: T.DoubleSide,
    transparent: true,
    depthWrite: false,
    vertexShader: `
    varying vec3 pos; varying float edge;
    void main(){edge=.5-abs(uv.x-.5);pos=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
  `,
    fragmentShader: `
    uniform sampler2D sky;
    uniform float wind;
    uniform vec4 waves[${waveSlots}];
    uniform vec2 directions[${waveSlots}];
    varying vec3 pos; varying float edge;
    void main(){
      vec3 v=normalize(cameraPosition-pos);
      vec2 p=pos.xz;
      float footprint=length(fwidth(p));
      float detail=1.-smoothstep(.025,.11,footprint);
      // Two scales of surface current bend the wavefronts and shear their wakes.
      vec2 flow=vec2(sin(dot(p,vec2(3.1,1.7))-wind*.84),sin(dot(p,vec2(1.2,-4.1))+wind*1.15));
      vec2 q=p+.12*flow;
      float a=sin(dot(q,vec2(4.,12.))+wind*2.0);
      float b=sin(dot(q,vec2(6.8,-9.3))-wind);
      vec2 chop=vec2(a,b)+detail*.39*vec2(
        sin(dot(q,vec2(-7.,29.))+wind*3.4+b),sin(dot(q,vec2(14.,-22.))-wind*2.7+a));
      vec2 slope=.017*flow+.028*chop.yx;
      float foam=0., shade=0., reflected=0.;
      vec2 disturbance=vec2(0.);
      for(int i=0;i<${waveSlots};i++){
        vec4 hit=waves[i];
        float t=wind-hit.z;
        bool sip=hit.w<0.;
        float lifetime=sip ? 3.73 : 1.93;
        if(hit.w==0. || t<0. || t>=lifetime) continue;
        vec2 delta=p-hit.xy;
        if(dot(delta,delta)>8.) continue;
        vec2 axis=directions[i];
        float strength=abs(hit.w);
        vec2 d=delta-vec2(.035,.063)*min(t,1.4);
        if(!sip) d-=axis*(.13+.14*strength)*min(t,1.);
        float r=length(d);
        vec2 dir=d/max(.01,r);
        float along=dot(dir,axis);
        // Small deflections from surface texture increase as a pulse spreads.
        float radius=r*(1.-(sip ? .09 : .18)*along*along)
          +min(r,.85)*dot(dir,.068*flow+.026*chop);
        float crest=.16+t*(sip ? .78 : .69+.35*strength);
        float band=radius-crest;
        float fade=(1.-smoothstep(.06,lifetime,t))*strength;
        float amp=exp(-band*band/(.046+.041*t))*fade;
        float wave=sin(21.*band-2.8*t)*.16 + sin(36.*band+.8*t+a*.24)*detail*.066;
        // The muzzle stays in contact between the initial impulse and
        // the swallow. Add a quieter, irregular train of short wavelets.
        if(sip){
          float nearLip=1.-smoothstep(.24,1.05,r);
          // A broken, warm reflection underneath the bill. Shear towards
          // the viewer on grazing angles and let the ripples break its edge.
          float contact=smoothstep(0.,.18,t)*(1.-smoothstep(2.51,3.14,t));
          vec2 image=delta+.14*axis-.23*v.xz;
          float extent=dot(image,axis);
          vec2 across=image-axis*extent;
          float warp=dot(3.*slope+.6*amp*wave*dir,v.xz);
          reflected=max(reflected,contact*(1.-smoothstep(.02,.17,
            dot(across,across)+.26*extent*extent+.36*warp)));
          float touching=1.-smoothstep(.09,.58,length(delta+.13*axis));
          float lag=t-radius*1.37;
          float drawWater=smoothstep(.08,.47,lag)*(1.-smoothstep(2.48,3.24,lag))*(1.-smoothstep(3.08,lifetime,t));
          float trail=sin(15.*lag+1.1*sin(5.4*lag)+.35*flow.x);
          disturbance+=dir*(.123*trail*nearLip*drawWater);
          shade=max(shade,.61*touching*contact);
        }else{
          amp*=.79+.38*along;
          float churn=sin(55.*q.x+2.4*chop.y+wind*3.)*cos(61.*q.y-2.6*a)+.57*chop.x;
          foam+=detail*.31*strength*smoothstep(.35,1.38,churn)*
            (1.-smoothstep(.03,.48,t))*(1.-smoothstep(.13,.44,abs(band)));
        }
        disturbance+=(dir+.18*chop)*amp*wave;
      }
      slope+=disturbance;
      vec3 n=normalize(vec3(slope.x,1.,slope.y));
      vec3 ref=reflect(-v,n);
      float fresnel=pow(1.-clamp(dot(v,n),0.,1.),3.);
      vec3 skyCol=texture2D(sky,vec2(atan(ref.z,ref.x)/6.2831853+.5,asin(abs(ref.y))/3.14159+.5)).rgb;
      float shine=pow(max(0.,dot(ref,normalize(vec3(-.74,1.,.29)))),100.);
      vec3 water=mix(vec3(.036,.18,.167),skyCol*.78,.045+.78*fresnel);
      water=mix(water,vec3(.164,.115,.076),.41*reflected);
      // Tilted facets pick up strips of bright sky between darker troughs.
      float tilt=dot(disturbance,v.xz);
      water*=1.-clamp(tilt*1.91,-.39,.29);
      water+=vec3(.22,.28,.32)*smoothstep(.04,.24,-tilt)*(.7+.28*chop.x);
      gl_FragColor=vec4(water*(1.-shade)+foam+vec3(1.,.93,.65)*shine, (.67+.29*fresnel)*smoothstep(.018,.075,edge));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }
  `,
  });
  return new T.Mesh(g, mat);
}

function grasses(
  scene: T.Scene,
  random: () => number,
  wind: { value: number },
  distances: T.Vector3,
  ground: (x: number, z: number) => number,
  mark: (x: number, z: number, h: number) => void,
  wings: ReturnType<typeof flightShadows>,
) {
  const coords: number[] = [],
    tints: number[] = [],
    faces: number[] = [];
  for (let i = 0; i < 11; i++) {
    const a = i * 2.41,
      dx = Math.cos(a),
      dz = Math.sin(a),
      x = dx * random() * 0.185,
      z = dz * random() * 0.185;
    const h = 0.42 + random() * 0.62,
      r = 0.01 + 0.012 * random(),
      s = 0.12 + 0.32 * random(),
      start = coords.length / 3;
    for (const [t, thickness] of [
      [0, 0.72],
      [0.48, 0.88],
      [1, 0],
    ]) {
      for (const side of [-1, 1]) {
        coords.push(
          x + dx * s * t * t + dz * side * r * thickness,
          h * t,
          z + dz * s * t * t - dx * side * r * thickness,
        );
        const lum = 0.23 + t * 0.94;
        tints.push(lum + 0.055 * (1 - t), lum, 0.91 * lum);
      }
    }
    faces.push(start, start + 1, start + 2, start + 2, start + 1, start + 3, start + 2, start + 3, start + 4);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(coords, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(tints, 3));
  g.setIndex(faces);
  g.setAttribute(
    'normal',
    new T.Float32BufferAttribute(
      coords.map((_, i) => (i % 3 === 1 ? 1 : 0)),
      3,
    ),
  );
  const mat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, emissive: 0x111005 });
  mat.onBeforeCompile = (s) => {
    s.uniforms.wind = wind;
    // Remove each tier only after all its blades have receded into the soil.
    s.uniforms.distances = { value: distances };
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <normal_fragment_begin>',
        '#include <normal_fragment_begin>\n normal *= faceDirection;',
      )
      .replace(
        '#include <color_fragment>',
        `
        #include <color_fragment>
        float base = 1.-smoothstep(.31,.64,vColor.g / max(.001, bladeTint.g));
        diffuseColor.rgb=mix(diffuseColor.rgb, .26*bladeTint+vec3(.031,.020,.008), .66*base);
      `,
      );
    s.fragmentShader = 'varying vec3 bladeTint;\n' + s.fragmentShader;
    s.vertexShader =
      'uniform float wind; uniform vec3 distances; varying vec3 bladeTint;\n' +
      s.vertexShader.replace(
        '#include <project_vertex>',
        `
      bladeTint=instanceColor.xyz;
      vec3 root=instanceMatrix[3].xyz;
      // Indexed vertex IDs group six vertices per blade, shared by every tier.
      float endDist=gl_VertexID<18 ? distances.x : gl_VertexID<36 ? distances.y : distances.z;
      float spacing=fract(dot(root.xz,vec2(.721, .437)));
      endDist*=.86+.14*spacing;
      float growth=endDist > 0. ? 1.-smoothstep(endDist*.56,endDist,distance(root,cameraPosition)) : 0.;
      float breeze=sin(root.x*.63+root.z*.81+wind*1.9)+.34*sin(root.z*1.7+wind*2.41);
      transformed.x+=position.y*position.y*.19*breeze;
      transformed.xz*=sqrt(growth);
      transformed.y*=growth;
      #include <project_vertex>
    `,
      );
  };
  const cells = new Map<string, Array<[T.Matrix4, T.Color]>>(),
    o = new T.Object3D();
  for (let i = 0; i < 171000; i++) {
    const x = (random() - 0.5) * 150,
      z = (random() - 0.5) * 193,
      m = meadow(x, z);
    const shore = bank(x, z);
    if (shore < 0.17) continue;
    const reeds = shore < 1.04;
    if (!reeds && m < 0.27 + random() * 0.26) continue;
    // Keep a short grassy clearing under the smallest animals at the start.
    const cropped = smooth(Math.hypot(x - 4.93, z - 20.05), 1.22, 2.57);
    const h = reeds
      ? 0.46 + random() * 0.67
      : (0.12 + 0.36 * m) * (0.25 + random() * 0.79) * (0.13 + 0.87 * cropped);
    const floor = ground(x, z);
    if (floor < -0.055) continue;
    const burial = shore < 1.65 ? 0.058 : Math.min(0.024, h * 0.15);
    o.position.set(x, floor - burial, z);
    mark(x, z, h);
    const spread = (0.39 + 0.61 * cropped) * (0.69 + 0.31 * smooth(h, 0.065, 0.25));
    o.scale.set((0.51 + random() * 0.45) * spread, h, (0.62 + random() * 0.46) * spread);
    o.rotation.y = tau * random();
    o.updateMatrix();
    const tint = new T.Color(0x354b24).lerp(
      new T.Color(0xc5a451),
      T.MathUtils.clamp(0.81 - 0.76 * m + 0.36 * random() + 0.162 * Math.cos(0.38 * z + 0.14 * x), 0, 1),
    );
    if (reeds) tint.lerp(new T.Color(0x5d772e), 0.55);
    const cell = Math.floor(x / 12) + ',' + Math.floor(z / 12);
    if (!cells.has(cell)) cells.set(cell, []);
    cells.get(cell)!.push([o.matrix.clone(), tint]);
  }
  wings.receive(mat);
  const clumps: T.InstancedMesh[] = [];
  for (const plants of cells.values()) {
    const mesh = new T.InstancedMesh(g, mat, plants.length);
    plants.forEach(([m, c], i) => {
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, c);
    });
    mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    scene.add(mesh);
    clumps.push(mesh);
  }
  const thinner = (blades: number) => {
    const detail = new T.BufferGeometry();
    for (const key of Object.keys(g.attributes)) detail.setAttribute(key, g.attributes[key]);
    detail.setIndex(faces.slice(0, blades * 9));
    return detail;
  };
  const middle = thinner(6),
    low = thinner(3);
  return (camera: T.Camera) => {
    for (const mesh of clumps) {
      const d = mesh.boundingSphere!.distanceToPoint(camera.position);
      mesh.visible = d < distances.x;
      mesh.geometry = d < distances.z ? g : d < distances.y ? middle : low;
    }
  };
}

export async function plains(
  scene: T.Scene,
  waves: ReturnType<typeof splashes>,
  wings: ReturnType<typeof flightShadows>,
  fast = false,
) {
  let seed = 4738;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const loader = new T.TextureLoader();
  async function surface(name: string, data = false) {
    const tex = await loader.loadAsync(file('terrain/' + name));
    if (!data) tex.colorSpace = T.SRGBColorSpace;
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.anisotropy = fast ? 2 : 4;
    return tex;
  }
  const skyTexture = surface('plains-sky.webp');
  const background = skyTexture.then((texture) => horizon(loader, texture));
  const [grass, soil, stone, cliff, clouds, garden, relief, sky] = await Promise.all([
    surface('plains-ground.webp'),
    surface('plains-path.webp'),
    surface('dry_ground_rocks_Diffuse.jpg'),
    surface('rock_face_03_Diffuse.jpg'),
    skyTexture,
    flora(),
    surface('dry_ground_rocks_nor_gl.jpg', true),
    background,
  ]);
  const wind = { value: 0 };
  scene.background = new T.Color(0xbdd9df);
  scene.fog = new T.FogExp2(0xabc8ce, 0.0061);
  const key = new T.DirectionalLight(0xfff0ce, 2.35);
  key.castShadow = true;
  key.position.set(-28, 38, 9);
  Object.assign(key.shadow.camera, { left: -30, right: 30, top: 29, bottom: -29, near: 0.5, far: 116 });
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.normalBias = 0.026;
  key.shadow.bias = -0.00023;
  key.shadow.intensity = 0.83;
  const rim = new T.DirectionalLight(0xffe4ba, 0.61);
  rim.position.set(12, 7, -22);
  const roots = rootShade();
  const terrain = field(soil, grass, stone, relief, roots.texture);
  wings.receive(terrain.mesh.material);
  scene.add(
    sky,
    key,
    key.target,
    rim,
    new T.HemisphereLight(0xd1edff, 0xd1ae8c, 1.57),
    terrain.mesh,
    stream(clouds, wind, waves),
  );
  const rockGeometry = new T.DodecahedronGeometry(1, 1);
  const rockMaterial = new T.MeshLambertMaterial({ map: cliff, color: 0xc1b696 });
  const rocks = outcrops.map(([x, z, r, h]) => {
    const group: T.Mesh[] = [];
    for (let j = 0; j < 14; j++) {
      const a = j * 2.4,
        dist = j ? random() * 0.59 + 0.32 : 0;
      const radius = 0.89 - 0.58 * dist;
      const m = new T.Mesh(rockGeometry, rockMaterial);
      m.position.set(x + Math.sin(a) * dist * r, -0.06, z + Math.cos(a) * dist * r);
      m.scale.set(radius * r * 0.97, (1 - dist) * h * (0.48 + 0.44 * random()), radius * r * 0.82);
      m.rotation.set((random() - 0.5) * 0.6, random() * tau, (random() - 0.5) * 0.49);
      m.castShadow = m.receiveShadow = true;
      m.updateMatrixWorld();
      scene.add(m);
      group.push(m);
    }
    return group;
  });
  const vegetation = garden.plant(scene, rocks, true, outcrops);
  for (const cluster of rocks) {
    const bed = new T.InstancedMesh(rockGeometry, rockMaterial, cluster.length);
    cluster.forEach((m, i) => {
      bed.setMatrixAt(i, m.matrix);
      scene.remove(m);
    });
    bed.castShadow = bed.receiveShadow = true;
    scene.add(bed);
  }
  const distances = new T.Vector3();
  const patch = grasses(scene, random, wind, distances, terrain.ground, roots.mark, wings);
  function setCompact(compact: boolean) {
    if (compact) distances.set(20, 7, 0);
    else distances.set(27, 13, 6);
    resizeShadow(key.shadow, compact ? 768 : 1024);
    key.shadow.radius = compact ? 1.5 : 2;
    for (const map of [grass, soil, stone, cliff, clouds, relief]) {
      const samples = compact ? 2 : 4;
      if (map.anisotropy !== samples) {
        map.anisotropy = samples;
        map.needsUpdate = true;
      }
    }
  }
  setCompact(fast);
  return {
    key,
    setCompact,
    update(t: number, _n: number, camera: T.Camera) {
      sky.position.copy(camera.position);
      wind.value = t;
      vegetation(camera);
      patch(camera);
    },
  };
}
