// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {
  Color,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Vector2,
  Vector3,
  Vector4,
  type Material,
  type WebGLProgramParametersWithUniforms,
} from 'three';
import type {CamouflageSignature} from './biomes.ts';

export interface CamouflageUniforms {
  uBindOffset: {value: Vector3};
  uTime: {value: number};
  uTouch: {value: Vector4};
  uConceal: {value: number};
  uPrevBase: {value: Color};
  uPrevSec: {value: Color};
  uPrevAcc: {value: Color};
  /** x: patternMode, y: patternScale, z: patternContrast, w: iridescence */
  uPrevParams: {value: Vector4};
  uTargetBase: {value: Color};
  uTargetSec: {value: Color};
  uTargetAcc: {value: Color};
  uTargetParams: {value: Vector4};
  /** 0 = previous signature, 1 = fully assimilated into target signature */
  uTransition: {value: number};
  /** 0 = calm/camouflaged, 1 = startled threat coloration */
  uExcitement: {value: number};
  /** 0..1 overall camouflage accuracy */
  uMatchStrength: {value: number};
  /** Subtle breathing pulse */
  uBreath: {value: number};
}

export interface CamouflageShaderRig {
  readonly bodyMaterial: MeshPhysicalMaterial;
  readonly eyelidMaterial: MeshPhysicalMaterial;
  readonly uniforms: CamouflageUniforms;
  setImmediate(sig: CamouflageSignature): void;
  transitionTo(sig: CamouflageSignature): void;
  setProgress(progress: number, excitement: number, matchStrength: number, time: number, breath: number): void;
  dispose(): void;
}

// All pigmentation is evaluated in the bind pose. The tail can make a full
// turn without dragging its colour through a stationary field of noise.
function patchSkinMaterial(mat: MeshPhysicalMaterial, uniforms: CamouflageUniforms, body: boolean): void {
  mat.customProgramCacheKey = () => (body ? 'calyptratus-body' : 'calyptratus-eyelid');
  mat.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vRest, vPosed;
        uniform vec3 uBindOffset;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vRest = position ${body ? '- uBindOffset' : ''};`,
      )
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        vPosed = transformed - uBindOffset;`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
      varying vec3 vRest, vPosed;
      uniform vec3 uPrevBase, uPrevSec, uPrevAcc, uTargetBase, uTargetSec, uTargetAcc;
      uniform vec4 uPrevParams, uTargetParams;
      uniform float uTime, uTransition, uExcitement, uMatchStrength, uBreath, uConceal;
      uniform vec4 uTouch;

      vec3 hashCell(vec3 p) {
        p = fract(p * vec3(.1031, .1030, .0973));
        p += dot(p, p.yxz + 33.33);
        return fract((p.xxy + p.yxx) * p.zyx);
      }

      float noiseSkin(vec3 q) {
        vec3 b = floor(q), f = fract(q);
        f = f*f*(3.-2.*f);
        vec3 i = vec3(1.,0.,0.);
        return mix(
          mix(mix(hashCell(b).x,hashCell(b+i.xyy).x,f.x),
              mix(hashCell(b+i.yxy).x,hashCell(b+i.xxy).x,f.x),f.y),
          mix(mix(hashCell(b+i.yyx).x,hashCell(b+i.xyx).x,f.x),
              mix(hashCell(b+i.yxx).x,hashCell(b+1.).x,f.x),f.y),f.z);
      }

      // A slice through a jittered cellular lattice produces unequal plates,
      // continuous even around toes and the sharp dorsal ridge. f2-f1 tracks
      // distance from each suture independently of the size of the plate.
      vec3 scalation(vec3 q) {
        vec3 b = floor(q), f = fract(q);
        float first = 8., second = 8., seed = .5;
        for (int i=-1; i<=1; i++) for (int j=-1; j<=1; j++) for (int k=-1; k<=1; k++) {
          vec3 cell = vec3(float(i),float(j),float(k));
          vec3 rnd = hashCell(b+cell);
          vec3 delta = cell + .5 + (rnd-.5)*.76 - f;
          float d = dot(delta,delta);
          second = min(second,max(first,d));
          if (d < first) { first = d; seed = rnd.x; }
        }
        // Round off the polygonal junctions. A shallow dome catches sky
        // reflections at its crown and darkens where two scales meet.
        float dome = exp(-first*2.25);
        float join = 1.-exp(-5.5*(second-first));
        return vec3(.35*dome+.65*join,dome*(.4+.6*join),seed);
      }

      float lobe(float d, float r) { return exp(-d*d/(r*r)); }
      `,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec3 p = vRest;
        vec3 anat = ${body ? 'diffuseColor.rgb' : 'vec3(.4, .3, .08)'};
        float face = smoothstep(.18,.255,p.z);
        float casque = face * smoothstep(.296,.373,p.y);
        vec3 warp = sin(p.yzx*68. + sin(p.zxy*38.));
        vec3 q = p + .0032*warp;
        q += .00058*sin(p.zxy*195.+sin(p.yzx*106.));
        // The eyelids have finer scales and annular folds.
        vec3 cells = ${body ? 'q * vec3(207.,218.,193.)' : '(p + .0006*warp)*325.'};
        float resolution = max(length(dFdx(cells)),length(dFdy(cells)));
        float detail = 1.-smoothstep(.28,1.12,resolution);
        vec3 plate = vec3(.88,.4,.5);
        if (detail > .001) plate = mix(plate,scalation(cells),detail);
        float height = plate.y * ${body ? '.00030' : '.00015'};
        float freckles = plate.z-.5;
        float co = noiseSkin(q*25.);
        float grain = noiseSkin(q*73.);
        float fleck = .54*co+.46*grain+.36*freckles;
        float spread = smoothstep(-.03,1.03,1.68*uTransition-.68*clamp(.34+p.y*.85+p.z*.42+.42*(co-.5),0.,1.));
        vec4 profile = mix(uPrevParams,uTargetParams,spread);
        vec3 base = mix(uPrevBase,uTargetBase,spread);
        vec3 second = mix(uPrevSec,uTargetSec,spread);
        vec3 accent = mix(uPrevAcc,uTargetAcc,spread);
        float agitation = smoothstep(.03,.9,uExcitement+.16*(grain-.56));
        float hue = .5+.5*sin(3.14*spread+uTime*.35);
        float habitatNoise = noiseSkin(q*profile.y*3.);
        float mark = mix(habitatNoise,co,profile.x*.25);
        vec3 habitat = mix(base,second,smoothstep(.28,.76,mark)*profile.z);
        float match = smoothstep(.86,1.,uMatchStrength);
        float bandNoise = (fleck-.5)*.79+(habitatNoise-.5)*.63;
        float trunk = smoothstep(-.18,-.11,p.z)*(1.-smoothstep(.12,.219,p.z))
                    * smoothstep(.105,.18,p.y);
        float tail = 1.-smoothstep(-.245,-.14,p.z);
        float bars = smoothstep(.38,.8,anat.g + bandNoise);
        vec3 green = mix(vec3(.011,.099,.037),vec3(.175,.43,.036),smoothstep(.22,.82,fleck));
        vec3 skin = mix(green,habitat*1.38,.33+match*.54);
        vec3 teal = mix(vec3(.008,.34,.27),accent,.25+match*.44);
        vec3 yellow = mix(vec3(.84,.62,.069),accent,.27+match*.53);
        vec3 cream = mix(vec3(.79,.755,.415),accent,.18+match*.36);
        // Broken yellow flank bars, cool lateral patches and ivory flecks
        // survive a change of habitat, even when almost fully blended in.
        float edge = lobe(anat.g+bandNoise-.38,.215);
        skin = mix(skin,teal,edge*trunk*.94);
        skin = mix(skin,yellow,bars*trunk*(.86-match*.35));
        float ivory = smoothstep(.65,.94,anat.r+bandNoise*.66);
        skin = mix(skin,cream,ivory*trunk*.94);
        // Isolated ventral spots, rusty streaks and small turquoise rosettes.
        float flank = trunk*(1.-ivory);
        float spots = noiseSkin(p*vec3(72.,92.,62.));
        skin = mix(skin,vec3(.008,.063,.054),flank*smoothstep(.71,.84,spots)*.82);
        skin = mix(skin,teal*1.3,flank*smoothstep(.82,.94,spots));
        skin = mix(skin,vec3(.41,.116,.025),smoothstep(.68,.88,co)*bars*.58);
        skin = mix(skin,yellow,smoothstep(.81,.98,spots+freckles*.16)*.79);
        skin = mix(skin,teal,smoothstep(.68,.92,fleck)*.75);
        skin = mix(skin,cream,smoothstep(.79,.994,fleck)*.85);
        skin *= 1.-.6*smoothstep(.65,1.,1.-fleck);
        skin *= mix(.68,1.14,anat.r+.23);
        skin *= 1.-.54*(1.-bars)*max(tail,1.-smoothstep(.08,.18,p.y));
        skin = mix(skin,cream,smoothstep(.40,.69,anat.b)*.46);
        skin = mix(skin,mix(vec3(.012,.063,.057),vec3(.88,.48,.022),bars),agitation*(.44+.31*trunk));
        skin = mix(skin,teal,agitation*edge*.83);
        skin = mix(skin,teal,(1.-abs(spread*2.-1.))*(.17+profile.w*hue));
        ${
          body
            ? `
        // A local blush advances through adjacent scale groups and settles
        // back into the current pattern, including mid-way through a walk.
        float since = uTouch.w - 3.4 * distance(vPosed,uTouch.xyz) + .25 * (co-.5);
        float flush = smoothstep(-.11,.26,since) * (1.-smoothstep(.34,1.48,since));
        skin = mix(skin,mix(teal * 1.18, yellow, bars),flush * (.55+.3*grain));
        skin = mix(skin, habitat * (.77+.46*grain), uConceal * (.66-.18*face));
        // Orbital and cheek markings, a pale lip with a recessed dark seam,
        // and dark keratin at the end of each digit.
        float cheek = length((p.zy-vec2(.302,.29))*vec2(.86,1.));
        float jawLine = .258-.016*pow(clamp((.402-p.z)/.145,0.,1.),1.15);
        float lip = p.y-jawLine;
        float muzzle = smoothstep(.252,.286,p.z);
        skin = mix(skin,teal,face*lobe(cheek-.047,.012)*.62);
        skin *= 1.-.46*face*lobe(cheek-.029,.008);
        float crest=p.y+1.04*(p.z-.222)-.393;
        skin=mix(skin,yellow,face*lobe(crest,.008)*smoothstep(.295,.344,p.y)*.79);
        skin = mix(skin,yellow,casque*smoothstep(.37,.84,fleck)*.68);
        skin = mix(skin,cream,face*lobe(lip+.006,.011)*.81);
        skin = mix(skin,vec3(.068,.019,.009),muzzle*(1.-smoothstep(.0018,.0048,abs(lip))));
        float nostril = length((p.zy-vec2(.376,.278))*vec2(.86,1.16));
        skin = mix(skin,vec3(.013,.009,.006),1.-smoothstep(.002,.0052,nostril));
        skin = mix(skin,vec3(.115,.078,.040),1.-smoothstep(-.057,-.045,p.y));
        `
            : `
        float theta = atan(p.y,p.z);
        float radial = length(p.yz);
        float fold = sin(radial*1410.+1.8*co);
        float rays = sin(theta*11.+sin(theta*6.)+radial*106.+freckles+grain*2.6);
        skin = mix(skin,yellow,smoothstep(-.38,.92,rays)*.51);
        skin = mix(skin,vec3(.26,.115,.028),1.-smoothstep(.009,.014,radial));
        skin *= (.94+.19*fold)*smoothstep(.002,.016,radial);
        height += .000085*fold;
        `
        }
        diffuseColor.rgb = skin * (.77+.40*plate.x+.25*freckles) * (.98+.04*uBreath);
        `,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition);
        vec3 a = cross(dy,normal), b = cross(normal,dx);
        float det = dot(dx,a);
        vec3 grad = dFdx(height)*a + dFdy(height)*b;
        normal = normalize(normal - grad * sign(det)/max(abs(det),1e-12));
        `,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        roughnessFactor = clamp(.46 + .33*roughnessFactor-.12*plate.y+.08*freckles,.4,.83);
        `,
      );
  };
}

/** Upgrade the Blender-exported chameleon body & eyelid materials with the live biological camouflage shader. */
export function createBakedCamouflageRig(
  sourceBodyMat: Material | null,
  initial: CamouflageSignature,
): CamouflageShaderRig {
  const uniforms: CamouflageUniforms = {
    uBindOffset: {value: new Vector3()},
    uTime: {value: 0},
    uTouch: {value: new Vector4(0, 0, 0, 8)},
    uConceal: {value: 0},
    uPrevBase: {value: new Color(initial.baseHex)},
    uPrevSec: {value: new Color(initial.secondaryHex)},
    uPrevAcc: {value: new Color(initial.accentHex)},
    uPrevParams: {
      value: new Vector4(initial.patternMode, initial.patternScale, initial.patternContrast, initial.iridescence),
    },
    uTargetBase: {value: new Color(initial.baseHex)},
    uTargetSec: {value: new Color(initial.secondaryHex)},
    uTargetAcc: {value: new Color(initial.accentHex)},
    uTargetParams: {
      value: new Vector4(initial.patternMode, initial.patternScale, initial.patternContrast, initial.iridescence),
    },
    uTransition: {value: 1},
    uExcitement: {value: 0},
    uMatchStrength: {value: 1},
    uBreath: {value: 0},
  };

  let currentSig = initial;
  const std = sourceBodyMat instanceof MeshStandardMaterial ? sourceBodyMat : null;

  const bodyMaterial = new MeshPhysicalMaterial({
    color: 0xffffff,
    map: std?.map ?? null,
    normalMap: std?.normalMap ?? null,
    normalScale: new Vector2(0.73, 0.73),
    aoMap: std?.aoMap ?? null,
    aoMapIntensity: 0.92,
    roughnessMap: std?.roughnessMap ?? null,
    roughness: initial.roughness,
    metalness: 0,
    clearcoat: 0.035,
    clearcoatRoughness: 0.42,
    sheen: 0.035,
    sheenRoughness: 0.65,
    sheenColor: new Color(initial.accentHex),
  });

  const eyelidMaterial = new MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: initial.roughness,
    metalness: 0,
    clearcoat: 0.035,
    clearcoatRoughness: 0.42,
    sheen: 0.035,
    sheenRoughness: 0.65,
    sheenColor: new Color(initial.accentHex),
  });

  patchSkinMaterial(bodyMaterial, uniforms, Boolean(std?.map));
  patchSkinMaterial(eyelidMaterial, uniforms, false);

  function setImmediate(sig: CamouflageSignature) {
    currentSig = sig;
    uniforms.uPrevBase.value.setHex(sig.baseHex);
    uniforms.uPrevSec.value.setHex(sig.secondaryHex);
    uniforms.uPrevAcc.value.setHex(sig.accentHex);
    uniforms.uPrevParams.value.set(sig.patternMode, sig.patternScale, sig.patternContrast, sig.iridescence);

    uniforms.uTargetBase.value.setHex(sig.baseHex);
    uniforms.uTargetSec.value.setHex(sig.secondaryHex);
    uniforms.uTargetAcc.value.setHex(sig.accentHex);
    uniforms.uTargetParams.value.set(sig.patternMode, sig.patternScale, sig.patternContrast, sig.iridescence);

    uniforms.uTransition.value = 1;
    bodyMaterial.roughness = eyelidMaterial.roughness = sig.roughness;
    bodyMaterial.sheenColor.setHex(sig.accentHex);
    eyelidMaterial.sheenColor.setHex(sig.accentHex);
  }

  function transitionTo(sig: CamouflageSignature) {
    uniforms.uPrevBase.value.copy(uniforms.uTargetBase.value);
    uniforms.uPrevSec.value.copy(uniforms.uTargetSec.value);
    uniforms.uPrevAcc.value.copy(uniforms.uTargetAcc.value);
    uniforms.uPrevParams.value.copy(uniforms.uTargetParams.value);

    currentSig = sig;
    uniforms.uTargetBase.value.setHex(sig.baseHex);
    uniforms.uTargetSec.value.setHex(sig.secondaryHex);
    uniforms.uTargetAcc.value.setHex(sig.accentHex);
    uniforms.uTargetParams.value.set(sig.patternMode, sig.patternScale, sig.patternContrast, sig.iridescence);
    uniforms.uTransition.value = 0;
    bodyMaterial.sheenColor.setHex(sig.accentHex);
    eyelidMaterial.sheenColor.setHex(sig.accentHex);
  }

  function setProgress(progress: number, excitement: number, matchStrength: number, time: number, breath: number) {
    uniforms.uTransition.value = Math.max(0, Math.min(1, progress));
    uniforms.uExcitement.value = Math.max(0, Math.min(1, excitement));
    uniforms.uMatchStrength.value = Math.max(0, Math.min(1, matchStrength));
    uniforms.uTime.value = time;
    uniforms.uBreath.value = breath;
    const r = currentSig.roughness * (1 - excitement * 0.16);
    bodyMaterial.roughness = r;
    eyelidMaterial.roughness = r;
  }

  return {
    bodyMaterial,
    eyelidMaterial,
    uniforms,
    setImmediate,
    transitionTo,
    setProgress,
    dispose() {
      bodyMaterial.dispose();
      eyelidMaterial.dispose();
      std?.map?.dispose();
      std?.normalMap?.dispose();
      std?.aoMap?.dispose();
      std?.roughnessMap?.dispose();
    },
  };
}
