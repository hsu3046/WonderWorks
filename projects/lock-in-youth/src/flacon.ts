// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { lathe } from './model';

// Semi-axes in X, Y and Z, then the height where the foot meets the wall.
// The inner surface is raised and inset. Both contours also go into the GLB.
const outer = new T.Vector4(0.126, 0.111, 0.086, 0.104);
const cavity = new T.Vector4(0.096, 0.076, 0.057, 0.112);
const top = 0.189,
  innerTop = 0.181,
  shoulder = 0.016;

function contour(size: T.Vector4, height: number, inside: boolean) {
  const cut = Math.asin(Math.min(1, size.w / size.y));
  const foot = Math.max(0, size.w - size.y);
  const profile: [number, number][] = [[0, foot]];
  for (let i = 0; i <= 36; i++) {
    const a = cut * (1 - i / 36);
    profile.push([size.x * Math.cos(a), size.w - size.y * Math.sin(a)]);
  }
  const lip = inside ? shoulder : 0.004;
  for (let i = 0; i <= 12; i++) {
    const a = (i * Math.PI) / 24;
    profile.push([
      inside ? size.x * Math.cos(a) : size.x - lip + lip * Math.cos(a),
      height - lip + lip * Math.sin(a),
    ]);
  }
  if (!inside) profile.push([size.x - lip * 1.5, height], [0, height]);
  const geo = lathe(inside ? profile.reverse() : profile, 144);
  geo.scale(1, 1, size.z / size.x);
  return geo;
}
export function flaconGeometry() {
  const geo = mergeGeometries([contour(outer, top, false), contour(cavity, innerTop, true)]);
  // The glTF volume map is sampled along the front-to-back axis.
  const { position, uv } = geo.attributes;
  for (let i = 0; i < position.count; i++)
    uv.setXY(i, 0.5 + position.getX(i) / (2 * outer.x), position.getY(i) / top);
  return geo;
}

// Portable fallback for viewers without the ray shader. Subtract the
// air chord from the full front-to-back depth across the bottle.
// KHR_materials_volume reads the green channel as a linear thickness.
export function castVolume() {
  const glass = rose.clone();
  glass.thickness = 2 * outer.z;
  glass.roughness = 0.235;
  const size = 256;
  const data = new Uint8Array(size * size * 4);
  for (let j = 0; j < size; j++) {
    const y = (top * (j + 0.5)) / size;
    const foot = Math.min(0, (y - outer.w) / outer.y);
    const gap = Math.min(0, (y - cavity.w) / cavity.y) + Math.max(0, 1 + (y - innerTop) / shoulder);
    for (let i = 0; i < size; i++) {
      const x = outer.x * ((2 * (i + 0.5)) / size - 1);
      const body = outer.z * Math.sqrt(Math.max(0, 1 - (x / outer.x) ** 2 - foot ** 2));
      const air = cavity.z * Math.sqrt(Math.max(0, 1 - (x / cavity.x) ** 2 - gap ** 2));
      const offset = (j * size + i) * 4;
      data[offset + 1] = Math.round((255 * (body - air)) / outer.z);
      data[offset + 3] = 255;
    }
  }
  glass.thicknessMap = new T.DataTexture(data, size, size);
  glass.thicknessMap.needsUpdate = true;
  return glass;
}

const room: { value: T.CubeTexture | null } = { value: null };
// Only capture the room, once, at the centre of the display. A screen-space
// sample would see detached caps because the other glass is absent in that pass.
export function captureSalon(
  renderer: T.WebGLRenderer,
  scene: T.Scene,
  salon: T.Group,
  display: T.Group,
  hdr: boolean,
) {
  if (room.value || !salon.visible || !display.visible) return;
  const target = new T.WebGLCubeRenderTarget(256, {
    type: hdr ? T.HalfFloatType : T.UnsignedByteType,
    minFilter: T.LinearMipmapLinearFilter,
    generateMipmaps: true,
  });
  const probe = new T.CubeCamera(0.024, 13, target);
  display.getWorldPosition(probe.position);
  probe.position.y += 0.103;
  const hidden = scene.children.filter((o) => o.visible && o !== salon && !(o instanceof T.Light));
  hidden.push(display);
  try {
    for (const o of hidden) o.visible = false;
    probe.update(renderer, scene);
    room.value = target.texture;
  } finally {
    for (const o of hidden) o.visible = true;
  }
}

const optics = `
  varying vec3 castPosition;
  uniform samplerCube salonProbe;
  uniform vec4 vessel, hollow;
  uniform vec3 caps;

  vec2 roots(vec3 p,vec3 d){
    float a=max(dot(d,d),1.e-9), b=dot(p,d), c=dot(p,p)-1.;
    float disc=b*b-a*c;
    if(disc<0.)return vec2(1.e4,-1.e4);
    return (-b+vec2(-1.,1.)*sqrt(disc))/a;
  }

  // A capped elliptic cylinder with an ellipsoidal foot. Clip the interval
  // at the base and lid and use the curved solution below the tangent.
  vec2 chord(vec3 p,vec3 d,vec4 axis,float cap){
    vec3 q=(p-vec3(0.,axis.w,0.))/axis.xyz;
    vec3 v=d/axis.xyz;
    vec2 t=roots(vec3(q.xz,0.),vec3(v.xz,0.));
    float dy=abs(d.y)<1.e-6 ? 1.e-6 : d.y;
    vec2 h=(vec2(0.,cap)-p.y)/dy;
    t=vec2(max(t.x,min(h.x,h.y)),min(t.y,max(h.x,h.y)));
    vec2 y=q.y+t*v.y;
    if(min(y.x,y.y)<0.){
      vec2 f=roots(q,v);
      if(y.x<0.) t.x=max(t.x,f.x);
      if(y.y<0.) t.y=min(t.y,f.y);
    }
    // The void closes with a domed shoulder underneath the solid top.
    if(cap==caps.y){
      float centre=cap-caps.z;
      vec2 upper=(p.y-centre)+t*d.y;
      if(max(upper.x,upper.y)>0.){
        vec2 f=roots(vec3(q.xz,(p.y-centre)/caps.z),vec3(v.xz,d.y/caps.z));
        if(upper.x>0.) t.x=max(t.x,f.x);
        if(upper.y>0.) t.y=min(t.y,f.y);
      }
    }
    return t;
  }
  vec3 boundary(vec3 p,vec4 axis,float cap){
    if(cap==caps.y && p.y>cap-caps.z){
      vec3 r=vec3(axis.x,caps.z,axis.z);
      return normalize(vec3(p.x,p.y-cap+caps.z,p.z)/(r*r));
    }
    if(p.y>cap-.00001) return vec3(0.,1.,0.);
    if(p.y<.00001) return vec3(0.,-1.,0.);
    return normalize(vec3(p.x,min(p.y-axis.w,0.),p.z)/(axis.xyz*axis.xyz));
  }

  // Follow the light through glass, air and glass. Only distance inside
  // the pink material contributes to absorption. Grazing rays can reflect
  // internally before escaping through the shoulder or the thick foot.
  vec3 throughGlass(vec3 p,vec3 ray,float index){
    float path=0.;
    bool air=false;
    float throughput=1.;
    for(int bounce=0;bounce<6;bounce++){
      vec2 inner=chord(p,ray,hollow,caps.y);
      bool hole = air || (inner.x>.00002 && inner.y>inner.x);
      float dist=air ? inner.y : (hole ? inner.x : chord(p,ray,vessel,caps.x).y);
      if(dist<.00001 || dist>.4)break;
      p+=ray*dist;
      if(!air)path+=dist;
      vec3 n=hole?boundary(p,hollow,caps.y):boundary(p,vessel,caps.x);
      if(air||!hole)n=-n;
      vec3 r=refract(ray,n,air?1./index:index);
      if(dot(r,r)<.01){
        ray=reflect(ray,n);
        throughput*=.93;
      }else{
        ray=r;
        if(!hole)break;
        air=!air;
        throughput*=.96;
      }
    }
    vec3 worldRay=mat3(modelMatrix)*ray;
    vec3 light=textureLod(salonProbe,worldRay,.9).rgb;
    #ifdef ENVMAP_TYPE_CUBE_UV
      // The light panels are outside the room probe. The exit direction
      // selects a bright diffuser, dark flag or the table below.
      vec3 studio=textureCubeUV(envMap,envMapRotation*worldRay,.094).rgb;
      light=mix(light,studio,.48);
    #endif
    return light*throughput*volumeAttenuation(path,attenuationColor,attenuationDistance);
  }
`;

export const rose = new T.MeshPhysicalMaterial({
  name: 'Rose pink glass',
  transmission: 0.985,
  thickness: 0.051,
  ior: 1.505,
  roughness: 0.047,
  attenuationColor: 0xeab6b5,
  attenuationDistance: 0.073,
  envMapIntensity: 2.12,
  clearcoat: 0.55,
  clearcoatRoughness: 0.053,
});

rose.onBeforeCompile = (shader) => {
  Object.assign(shader.uniforms, {
    salonProbe: room,
    vessel: { value: outer },
    hollow: { value: cavity },
    caps: { value: new T.Vector3(top, innerTop, shoulder) },
  });
  shader.vertexShader =
    'varying vec3 castPosition;\n' +
    shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ncastPosition=position;');
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <transmission_pars_fragment>', '#include <transmission_pars_fragment>\n' + optics)
    .replace(
      '#include <transmission_fragment>',
      `
    vec3 eye=normalize(cameraPosition-vWorldPosition);
    vec3 outward=transformNormalByInverseViewMatrix(normal,viewMatrix);
    vec3 ray=refract(-eye,outward,1./ior)*mat3(modelMatrix);
    vec3 glass=throughGlass(castPosition,ray,ior);
    float fresnel=.04+.96*pow(1.-clamp(dot(eye,outward),0.,1.),5.);
    material.transmissionAlpha=1.;
    totalDiffuse=mix(totalDiffuse,glass*(1.-fresnel),transmission);
  `,
    );
};
