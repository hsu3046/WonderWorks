// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { random, tex } from '../shared/studio';

// Reflection cameras see just one set of objects. Neither mirror can render the other.
export function reflection(
  camera: T.PerspectiveCamera,
  width: number,
  height: number,
  layer: number,
  fragment: string,
) {
  const mirror = new Reflector(new T.PlaneGeometry(width, height), {
    textureWidth: layer === 0 ? 736 : 896,
    textureHeight: layer === 0 ? 414 : 512,
    multisample: 0,
    clipBias: 0.003,
  });
  mirror.layers.set(1);
  mirror.getReflectionCamera(camera).layers.set(layer);
  const shader = mirror.material as T.ShaderMaterial;
  shader.vertexShader =
    'varying vec2 coord;\n' +
    shader.vertexShader.replace('vUv = textureMatrix', 'coord=position.xy;vUv = textureMatrix');
  shader.fragmentShader = `
    varying vec2 coord;
    varying vec4 vUv;
    uniform sampler2D tDiffuse;
    uniform float time;
    ${fragment}
  `;
  shader.uniforms.time = { value: 0 };
  return { mirror, shader };
}

export function glass(car: T.Group, camera: T.PerspectiveCamera) {
  const rng = random(551);
  const droplets = tex(512, 512, (c) => {
    c.fillStyle = '#111';
    c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 1800; i++) {
      const x = rng() * 512,
        y = rng() * 512,
        s = 0.4 + rng() ** 5 * 1.7;
      c.fillStyle = '#ffffff46';
      c.fillRect(x, y, 0.6, rng() ** 6 * 24);
      c.beginPath();
      c.ellipse(x, y, s, s * 1.6, 0, 0, 6.29);
      c.fill();
    }
  });
  droplets.wrapS = droplets.wrapT = T.RepeatWrapping;
  droplets.colorSpace = T.NoColorSpace;
  const { mirror, shader } = reflection(
    camera,
    23,
    1.48,
    0,
    `
    uniform sampler2D drops;
    uniform float gap;
    void main(){
      if(abs(coord.x)<gap)discard;
      float grime=texture2D(drops,coord*vec2(.52,.68)).r;
      vec2 uv=vUv.xy/vUv.w;
      uv+=vec2(.002,.012)*grime;
      vec3 cabin=texture2D(tDiffuse,uv).rgb*.4;
      cabin+=.3*(texture2D(tDiffuse,uv+vec2(.0009,.002)).rgb+texture2D(tDiffuse,uv-vec2(.0009,.002)).rgb);
      float stripe=exp(-100.*abs(coord.y-.34));
      gl_FragColor=vec4(min(cabin,vec3(.52))*.62+vec3(.016,.021,.023)*(grime*4.+.2+stripe),.41);
    }`,
  );
  shader.uniforms.drops = { value: droplets };
  shader.uniforms.gap = { value: 0 };
  shader.transparent = true;
  shader.depthWrite = false;
  mirror.position.set(1.922, 1.53, 0);
  mirror.rotation.y = -Math.PI / 2;
  car.add(mirror);
  return (gap: number) => {
    shader.uniforms.gap!.value = gap;
    mirror.visible = gap < 0.804;
  };
}

export function flood(hall: T.Group, camera: T.PerspectiveCamera) {
  const { mirror, shader } = reflection(
    camera,
    84,
    74,
    2,
    `
    uniform vec3 outlets[4];
    uniform float storm;
    float hash(vec2 p){
      vec3 a=fract(p.xyx*vec3(.1031,.11369,.13787));
      a+=dot(a,a.yzx+19.19);return fract((a.x+a.y)*a.z);
    }
    float noise(vec2 p){
      vec2 a=floor(p),f=fract(p);f=f*f*(3.-2.*f);
      return mix(mix(hash(a),hash(a+vec2(1,0)),f.x),mix(hash(a+vec2(0,1)),hash(a+1.),f.x),f.y);
    }
    void main(){
      vec2 p=vec2(coord.x+31.,-coord.y);
      vec2 uv=vUv.xy/vUv.w;
      bool tile=p.x<9.0;

      float dirt=0.,ripples=0.,swell=0.,fleck=0.;
      vec2 slope;
      if(tile){
        dirt=noise(p*3.)*.5+noise(p*17.)*.3+noise(p*51.)*.2;
        slope=vec2(dirt-.5,noise(p*18.)-.5)*vec2(.014,.028);
      }else{
        for(int i=0;i<4;i++){
          vec2 d=p-outlets[i].xz;
          // Contributions below 0.00023 are invisible in the tape grain.
          if(dot(d,d)<64.){
            float r=length(d);
            ripples+=sin(r*18.-time*6.)*exp(-r*1.05);
          }
        }
        vec2 shift=vec2(.6,.21)*time;
        swell=noise(p*vec2(2.2,1.1)+shift)+noise(p*vec2(6.,2.8)-shift)*.52;
        vec2 n=vec2(noise(p*vec2(9.,4.)-shift)-.5,swell-.76+ripples*.65);
        fleck=noise(p*vec2(31.,11.)+shift)-.5;
        slope=n*vec2(.015,.064)+fleck*.01;
        if(storm>0.){
          vec2 cell=p*3.4;
          float phase=time*2.6+hash(floor(cell));
          vec2 impact=floor(cell)+floor(phase);
          vec2 centre=.31+.38*vec2(hash(impact),hash(impact+12.5));
          vec2 radial=fract(cell)-centre;
          float d=length(radial);
          float age=fract(phase);
          float ring=(1.-smoothstep(.01,.055,abs(d-.29*age)))*(1.-age)*storm;
          // Tilt each reflected streak away from its own raindrop centre.
          slope+=vec2(fleck*.018*storm,0.)+radial/max(d,.015)*ring*vec2(.018,.045);
          ripples+=ring*.55;
        }
      }
      vec3 reflected=texture2D(tDiffuse,uv+slope).rgb*.52+
        texture2D(tDiffuse,uv+slope*.92+vec2(.001,.002)).rgb*.25+
        texture2D(tDiffuse,uv+slope*1.08-vec2(.001,.002)).rgb*.23;
      vec3 color;
      if(tile){
        vec2 line=abs(fract(p*vec2(1.45,1.1))-.5);
        float grout=1.-smoothstep(.48,.5,max(line.x,line.y));
        color=(reflected*(.18+.62*dirt)+vec3(.044,.035,.028)*dirt)*(.4+.6*grout);
      }else{
        float beam=exp(-abs(p.y+.4)*.49-abs(p.x-22.)*.09);
        float spark=pow(clamp(.65+swell*.25+fleck*.5,0.,1.),12.);
        color=reflected*.68+vec3(.15,.23,.28)*((.10+spark*.53+abs(ripples)*.65)*beam+.044)*(1.-.55*storm);
      }
      gl_FragColor=vec4(color,1.);
    }`,
  );
  mirror.rotation.x = -Math.PI / 2;
  mirror.position.set(31, -0.055, 0);
  hall.add(mirror);
  shader.uniforms.outlets = { value: [] };
  shader.uniforms.storm = { value: 0 };
  const update = (t: number, outlets: T.Vector3[], storm: number) => {
    // A large plane passes sphere culling even when the lowest view ray points up.
    camera.updateMatrix();
    const m = camera.matrix.elements, p = camera.projectionMatrix.elements;
    mirror.visible = -m[9] < Math.abs(m[1] / p[0]) + Math.abs(m[5] / p[5]);
    shader.uniforms.time!.value = t;
    shader.uniforms.outlets!.value = outlets;
    shader.uniforms.storm!.value = storm;
  };
  return { update, target: mirror.getRenderTarget() };
}
