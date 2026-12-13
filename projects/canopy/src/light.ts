// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { shadowGLSL } from './shadows';
import { random, travel } from './flight';

function pollen(forest: T.IUniform<T.Texture>, birdDepth: T.IUniform<number>) {
  const rng = random(246);
  const points: number[] = [];
  for (let i = 0; i < 11600; i++) points.push((rng() - 0.5) * 10, 0.4 + rng() * 13, rng() * travel);
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(points, 3));
  const scale = { value: 1 },
    step = { value: 0 },
    time = { value: 0 };
  const dust = new T.Points(
    geometry,
    new T.ShaderMaterial({
      uniforms: { scale, step, time, forest, birdDepth },
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: T.CustomBlending,
      blendSrc: T.SrcAlphaFactor,
      blendDst: T.OneMinusSrcAlphaFactor,
      blendSrcAlpha: T.ZeroFactor,
      blendDstAlpha: T.OneFactor,
      vertexShader: `
      uniform float step, time, scale;
      varying float strength,blur,depth;
      void main() {
        vec3 p = position;
        p.z = mod(p.z+step,27.)-24.;
        p.x += .27*sin(time*2.+p.z+p.y);
        p.y += .19*cos(time*3.+p.x+p.z);
        vec4 v = modelViewMatrix*vec4(p,1.);
        gl_Position = projectionMatrix*v;
        float z = max(.23,-v.z);
        depth = z;
        strength = smoothstep(.4,1.9,z) * exp(-.142*p.x*p.x) * (.7+.3*sin(time*4.+position.y*43.));
        blur = 1.-smoothstep(1.2,6.,z);
        gl_PointSize = clamp(scale*(.019+.013*sin(position.x*27.)+.03*blur)/z,1.65,scale*.06);
      }`,
      fragmentShader: `
      uniform sampler2D forest;
      uniform float birdDepth;
      varying float strength,blur,depth;
      void main() {
        float aDepth=texelFetch(forest,ivec2(gl_FragCoord.xy),0).a;
        float limit=aDepth<.024?birdDepth:aDepth*48.;
        if(depth>limit) discard;
        vec2 p = 2.*gl_PointCoord-1.;
        float a = exp(-dot(p,p)*(4.+blur*2.));
        gl_FragColor=vec4(vec3(1.,.924,.807),strength*a*(1.28-.5*blur)*(1.-smoothstep(7.,19.,depth)));
      }`,
    }),
  );
  dust.frustumCulled = false;
  return {
    dust,
    update(distance: number, angle: number, size: number) {
      step.value = distance;
      time.value = angle;
      scale.value = size;
    },
  };
}

const vertexShader = `
  varying vec2 tex;
  void main() {
    tex=uv;
    gl_Position=vec4(position.xy,0.,1.);
  }`;
const header = `
  uniform sampler2D forest;
  uniform vec2 sun,aspect;
  varying vec2 tex;
  float grain(vec2 p) {
    return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));
  }
`;
export function lighting(renderer: T.WebGLRenderer, shadow: T.DepthTexture) {
  const view = new T.WebGLRenderTarget(1, 1, {
    minFilter: T.LinearMipmapLinearFilter,
    generateMipmaps: true,
    samples: 4,
  });
  const beams = new T.WebGLRenderTarget(1, 1, {
    depthBuffer: false,
    generateMipmaps: true,
    minFilter: T.LinearMipmapLinearFilter,
  });
  const uniforms = {
    shadows: { value: shadow },
    birdDepth: { value: 0 },
    rotation: { value: new T.Matrix3() },
    origin: { value: new T.Vector3() },
    sun: { value: new T.Vector2() },
    aspect: { value: new T.Vector2() },
    forest: { value: view.texture },
    light: { value: beams.texture },
  };
  const dust = pollen(uniforms.forest, uniforms.birdDepth);
  const plane = new T.PlaneGeometry(2, 2);
  const screen = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  // March through the light volume up to the nearest visible surface.
  // Integrating at reduced resolution gives the penumbra a soft edge.
  const scatter = new T.Mesh(
    plane,
    new T.ShaderMaterial({
      uniforms,
      vertexShader,
      fragmentShader:
        header +
        shadowGLSL +
        `
      void main() {
        float jitter=grain(gl_FragCoord.xy);
        vec3 ray=rotation*vec3((tex-.5)*aspect/.72,-1.);
        float distance=min(23.,textureLod(forest,tex,3.6).a*48.+2.);
        float lit=0.;
        for(int i=0;i<64;i++) {
          float d=(float(i)+jitter)*distance/64.;
          vec3 p=origin+ray*d;
          float weight=smoothstep(.1,1.8,d)*(1.-smoothstep(11.,25.,d));
          lit+=weight*sunlight(p);
        }
        float shafts=0.;
        for(int i=0;i<42;i++){
          float t=(float(i)+jitter)/42.;
          float visibility=textureLod(forest,mix(tex,sun,t),1.2+t).a;
          shafts+=smoothstep(.43,.95,visibility);
        }
        gl_FragColor=vec4(lit*distance/(64.*15.),shafts/42.,textureLod(forest,tex,6.).a,1.);
      }`,
    }),
  );
  const finish = new T.Mesh(
    plane,
    new T.ShaderMaterial({
      uniforms,
      vertexShader,
      fragmentShader:
        header +
        `
      uniform sampler2D light;
      uniform float birdDepth;
      void main() {
        vec4 scene=texture2D(forest,tex);
        vec2 pixel=1.25/vec2(textureSize(light,0));
        vec3 glow=texture2D(light,tex).rgb*4.;
        glow+=texture2D(light,tex+pixel).rgb+texture2D(light,tex-pixel).rgb;
        glow+=texture2D(light,tex+pixel*vec2(-1,1)).rgb+texture2D(light,tex+pixel*vec2(1,-1)).rgb;
        glow*=.125;
        vec2 q=(tex-sun)*aspect;
        float r=length(q);
        float open=textureLod(forest,sun,5.).a;
        float sky=smoothstep(.974,1.,scene.a);
        // Reserve the bottom of the alpha range for the moving silhouette.
        // Restrict the low-resolution light integral at sharp depth discontinuities.
        float bird=1.-smoothstep(.001,.046,scene.a);
        float dist=mix(scene.a*48.,birdDepth,bird);
        float low=1.-smoothstep(-.84,-.05,q.y);
        float corridor=exp(-q.x*q.x*13.);
        float fog=1.-exp(-.00068*dist*dist);
        float haze=corridor*(1.-.72*low);
        vec3 mist=mix(vec3(.009,.069,.084),vec3(.655,.641,.487),haze);
        vec3 col=mix(scene.rgb,mist,fog);
        vec3 air=mix(vec3(.245,.36,.347)*corridor,vec3(.817,.748,.584),
                     (1.-low)*smoothstep(-.68,-.13,q.y+.24-.85*abs(q.x)));
        col=mix(col,air,sky);
        float shaft=1.19*glow.r+.69*pow(glow.g,1.89);
        float cone=smoothstep(.1,.67,-q.y);
        float streak=smoothstep(.27,.73,glow.g);
        shaft+=cone*(.4*streak+.3*glow.r);
        shaft*=mix(.82,1.,smoothstep(.07,.31,scene.a));
        shaft*=mix(1.,.26+.34*smoothstep(6.3,8.4,dist),bird);
        shaft *= (1.-.51*low);
        float scattering = 1.-exp(-shaft*1.34);
        float warmth=exp(-r*r*15.);
        vec3 rays=mix(vec3(.145,.337,.378),vec3(.57,.568,.452),warmth);
        col=mix(col,rays,scattering*(1.-sky*.85));
        col+=vec3(.063,.136,.162)*shaft*(1.-sky);
        col+=vec3(.026,.055,.057)*max(0.,glow.b-.21)*(1.-sky)*(1.-bird);
        col=mix(col,air,.5*low*smoothstep(.45,1.,scene.a)*(1.-sky));
        col+=vec3(.127,.157,.127)*low*corridor*shaft*(1.-bird);
        // Spread the visible shafts into the surrounding mist at two radii.
        // Keep the bird and the brightest sky clear of the secondary glow.
        float lod=log2(float(textureSize(light,0).y)/aspect.y);
        vec2 halo=mix(textureLod(light,tex,lod-5.).rg,textureLod(light,tex,lod-3.5).rg,.44);
        float spill=dot(halo,vec2(.72,.52))*exp(-r*r*6.5);
        col+=mix(vec3(.08,.19,.22),vec3(.29,.215,.112),warmth)*spill*(1.-.9*bird)*(1.-sky);
        float bloom=exp(-r*r*40.)*(.04+open*.49);
        col+=vec3(1.,.774,.445)*bloom*(.4+.6*smoothstep(.09,.58,scene.a));
        col+=vec3(1.,.87,.66)*open*exp(-r*65.)*1.3;
        col*=.55+smoothstep(.048,.35,max(col.g,col.r))*.45;
        col+=vec3(.004,.012,.017)*bird;
        col+=vec3(.042,.056,.057)*bird*smoothstep(6.3,8.4,dist);
        // Warm highlight roll-off and a cool, deep vignette.
        vec3 knee=vec3(.78,.75,.655), range=vec3(.22,.17,.117);
        col=min(knee,col)+range*(1.-exp(-max(vec3(0.),col-knee)/range));
        float edge=length((tex-.5)*vec2(1.18,1.));
        col*=1.-.94*smoothstep(.29,.82,edge)*(1.-sky*(1.-low)*.66);
        col *= 1.-.64*smoothstep(.62,1.03,abs(q.x));
        col*=vec3(.96,1.,1.02)+smoothstep(.35,.81,col.g)*vec3(.04,0.,-.02);
        col+=(grain(gl_FragCoord.xy)-.5)*.012;
        gl_FragColor=vec4(col,1.);
      }`,
    }),
  );
  return {
    dust,
    // Queue program links together, matching the output colour space of each pass.
    prepare(bird: T.Group, camera: T.Camera) {
      renderer.compile(finish, screen);
      renderer.compile(dust.dust, camera);
      renderer.setRenderTarget(view);
      renderer.compile(scatter, screen);
      renderer.compile(bird, camera);
      renderer.setRenderTarget(null);
      renderer.getContext().flush();
    },
    resize(w: number, h: number, size: number) {
      view.setSize(w, h);
      beams.setSize(Math.ceil(w / 3), Math.ceil(h / 3));
      uniforms.aspect.value.set(w / size, h / size);
    },
    render(scene: T.Scene, camera: T.Camera, sx: number, sy: number, distance: number, birdDepth: number) {
      uniforms.birdDepth.value = birdDepth;
      camera.updateMatrixWorld();
      uniforms.rotation.value.setFromMatrix4(camera.matrixWorld);
      uniforms.origin.value.set(camera.position.x, 0, -distance);
      const bounds = uniforms.aspect.value;
      uniforms.sun.value.set(0.5 + (sx - 0.5) / bounds.x, 0.5 + (0.5 - sy) / bounds.y);
      renderer.setRenderTarget(view);
      renderer.render(scene, camera);
      renderer.setRenderTarget(beams);
      renderer.render(scatter, screen);
      renderer.setRenderTarget(null);
      renderer.render(finish, screen);
      // Composite the luminous motes after fog. Test against the encoded scene depth.
      renderer.autoClear = false;
      renderer.render(dust.dust, camera);
      renderer.autoClear = true;
    },
  };
}
