// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Turn the linear scene into a photograph: contact shade, glare around lamps, exposure and tone.
import {
  DepthTexture,
  GLSL3,
  HalfFloatType,
  LinearFilter,
  Mesh,
  NearestFilter,
  OrthographicCamera,
  PlaneGeometry,
  RedFormat,
  ShaderMaterial,
  UnsignedByteType,
  UnsignedIntType,
  Vector2,
  WebGLRenderTarget,
  type IUniform,
  type PerspectiveCamera,
  type Scene,
  type WebGLRenderer,
} from 'three';
import { fireworks } from './fireworks.ts';
import { compile, samplesFor, warm } from '../runtime/quality';
// Adapted from the photographic pipeline in Bukchon Alley to a tabletop lens.
const light = { time: { value: 0 }, exposure: { value: 1.02 } };

const vertexShader = /* glsl */ `
  out vec2 at;
  void main() { at = uv; gl_Position = vec4(position.xy, 0., 1.); }`;
const pass = (fragmentShader: string, uniforms: Record<string, IUniform>, defines = {}) =>
  new ShaderMaterial({
    glslVersion: GLSL3,
    vertexShader,
    fragmentShader: `in vec2 at;\nlayout(location = 0) out vec4 colour;\n${fragmentShader}`,
    uniforms,
    defines,
    depthTest: false,
    depthWrite: false,
  });

const position = /* glsl */ `
  uniform sampler2D depth;
  uniform mat4 inverse;
  vec3 where(vec2 uv) {
    // Half-size passes sample between texels, so take the point that the stored depth belongs to.
    vec2 size = vec2(textureSize(depth, 0));
    ivec2 texel = ivec2(clamp(uv * size, vec2(0.), size - 1.));
    vec4 v = inverse * vec4(vec3((vec2(texel) + .5) / size, texelFetch(depth, texel, 0).r) * 2. - 1., 1.);
    return v.xyz / v.w;
  }`;

// The baked light has no shade finer than the mesh. This adds the last hand's width.
const shadeShader = /* glsl */ `
  ${position}
  uniform vec2 pixels;
  void main() {
    vec3 p = where(at);
    if (p.z < -610.) { colour = vec4(1.); return; }
    vec2 s = 1. / pixels;
    vec3 l = where(at - vec2(s.x, 0.)), r = where(at + vec2(s.x, 0.)), d = where(at - vec2(0., s.y)), u = where(at + vec2(0., s.y));
    // The closer neighbour on each axis belongs to the same surface.
    vec3 dx = abs(r.z - p.z) < abs(p.z - l.z) ? r - p : p - l;
    vec3 dy = abs(u.z - p.z) < abs(p.z - d.z) ? u - p : p - d;
    vec3 n = normalize(cross(dx, dy));
    float reach = 6.2, size = clamp(reach * .5 / (-p.z * inverse[1].y), s.y * 2.5, .11);
    float turn = 6.2831 * fract(dot(mod(gl_FragCoord.xy, 4.), vec2(.25, .0625)) * 1. + .03125);
    float sum = 0.;
    for (int i = 0; i < 12; i++) {
      float t = (float(i) + .5) / 12., a = turn + float(i) * 2.39996;
      vec2 o = vec2(cos(a) * pixels.y / pixels.x, sin(a)) * size * sqrt(t);
      vec3 v = where(at + o) - p;
      float q = dot(v, v);
      sum += max(dot(v, n) - .035 - .00042 * -p.z, 0.) / (sqrt(q) + .01) * (1. - smoothstep(0., reach * reach * 1.6, q));
    }
    // Fade subpixel occlusion as the viewer backs out of the room.
    colour = vec4(mix(clamp(1. - sum * .155, 0., 1.),1.,smoothstep(460.,610.,-p.z)));
  }`;

const blurShader = /* glsl */ `
  uniform sampler2D source, depth;
  uniform vec2 pixels;
  uniform mat4 inverse;
  float far(vec2 uv) { float z = textureLod(depth, uv, 0.).r * 2. - 1.; return 1. / (inverse[2].w * z + inverse[3].w); }
  void main() {
    float z = far(at), sum = 0., total = 0.;
    for (int y = 0; y < 4; y++) for (int x = 0; x < 4; x++) {
      vec2 uv = at + (vec2(x, y) - 1.5) / pixels;
      float w = max(1. - abs(far(uv) - z) / (.006 * z + .08), .0) + .001;
      sum += textureLod(source, uv, 0.).r * w;
      total += w;
    }
    colour = vec4(sum / total);
  }`;

// Glare: shrink the picture step by step, then grow it back, adding each size.
const downShader = /* glsl */ `
  uniform sampler2D source;
  uniform vec2 texel;
  uniform float first;
  uniform sampler2D sparks;
  uniform float celebration;
  vec3 tap(vec2 o) {
    vec3 c = min(texture(source, at + o * texel).rgb, vec3(24.));
    if (first < .5) return c;
    // One bright pixel must not flicker through the whole glare.
    float y = dot(c, vec3(.2126, .7152, .0722));
    vec3 light = c * smoothstep(.55, 1.6, y * first) / (1. + y * .18);
    // Spread the spark radiance over the five lens scales without a
    // threshold that would blink as thin filaments cross a pixel.
    if (celebration > 0.) {
      vec3 energy=texture(sparks,at + o * texel).rgb;
      light += energy * 5.8 / (1. + dot(energy,vec3(.04,.09,.02)));
    }
    return light;
  }
  void main() {
    vec3 c = tap(vec2(0.)) * .25;
    c += (tap(vec2(-1., -1.)) + tap(vec2(1., -1.)) + tap(vec2(-1., 1.)) + tap(vec2(1., 1.))) * .125;
    c += (tap(vec2(-2., 0.)) + tap(vec2(2., 0.)) + tap(vec2(0., -2.)) + tap(vec2(0., 2.))) * .0625;
    colour = vec4(c, 1.);
  }`;
const upShader = /* glsl */ `
  uniform sampler2D source, finer;
  uniform vec2 texel;
  uniform float keep;
  void main() {
    vec3 c = texture(source, at).rgb * .25;
    c += (texture(source, at + vec2(texel.x, 0.)).rgb + texture(source, at - vec2(texel.x, 0.)).rgb + texture(source, at + vec2(0., texel.y)).rgb + texture(source, at - vec2(0., texel.y)).rgb) * .125;
    c += (texture(source, at + texel).rgb + texture(source, at - texel).rgb + texture(source, at + vec2(texel.x, -texel.y)).rgb + texture(source, at + vec2(-texel.x, texel.y)).rgb) * .0625;
    colour = vec4(mix(texture(finer, at).rgb, c, keep), 1.);
  }`;

const developShader = /* glsl */ `
  uniform sampler2D frame, shade, glare, sparks;
  uniform vec2 pixels;
  uniform float exposure, time, focus, aperture, celebration;
  ${position}
  /** A film-like curve: a short toe, a straight middle and a long shoulder. */
  vec3 film(vec3 x) {
    return clamp((x * (2.35 * x + .055)) / (x * (2.15 * x + .72) + .13), 0., 1.);
  }
  vec3 read(vec2 uv) { return texture(frame, uv).rgb; }
  float grey(vec3 c) { return dot(c, vec3(.299, .587, .114)); }
  void main() {
    vec3 c = read(at);
    vec2 s = 1. / pixels;
    #ifdef SMOOTH
      // Small screens skip multisampling; soften the steps on edges here instead.
      vec3 nw = read(at + vec2(-.5, -.5) * s), ne = read(at + vec2(.5, -.5) * s), sw = read(at + vec2(-.5, .5) * s), se = read(at + vec2(.5, .5) * s);
      float a = sqrt(grey(nw)), b = sqrt(grey(ne)), d = sqrt(grey(sw)), e = sqrt(grey(se)), m = sqrt(grey(c));
      vec2 way = vec2(-((a + b) - (d + e)), (a + d) - (b + e));
      float low = min(m, min(min(a, b), min(d, e))), high = max(m, max(max(a, b), max(d, e)));
      if (high - low > .05) {
        way = clamp(way / (min(abs(way.x), abs(way.y)) + .02), -6., 6.) * s;
        vec3 one = .5 * (read(at + way * -.1667) + read(at + way * .1667));
        vec3 two = one * .5 + .25 * (read(at + way * -.5) + read(at + way * .5));
        float t = sqrt(grey(two));
        c = t < low || t > high ? one : two;
      }
    #endif
    // The circle of confusion vanishes at the subject, in centimetres.
    // Reject sharper foreground samples so dark near-field edges do not
    // get stamped across the background on either side of the marble.
    float z = -where(at).z;
    float blur = min(1., abs(1. - focus / max(z,.01))) * aperture;
    float rad = min(14., blur * pixels.y * .015);
    if (rad > .62) {
      float phase = 6.2831 * fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.06711,.00584))));
      vec2 dir = vec2(cos(phase),sin(phase));
      mat2 turn = mat2(-.737369, .67549, -.67549, -.737369);
      vec3 sum=c;
      float total=1.;
      for(int k=0; k<18; k++){
        vec2 uv = at+dir * sqrt((float(k)+.5)/18.) * rad * s;
        float tz=-where(uv).z;
        float weight=smoothstep(z*.6,z*.94,tz);
        sum+=read(uv)*weight;
        total+=weight;
        dir=turn*dir;
      }
      c=mix(c,sum/total,smoothstep(.62,1.9,rad));
    }
    c *= texture(shade, at).r;
    // Defocus only the room. The spark layer was integrated at each
    // particle's actual distance from the lens, not the depth behind it.
    if (celebration > 0.) {
      float distanceFromDesk = smoothstep(.08, .65, abs(1.-focus/max(z,.01)));
      c *= mix(vec3(1.), vec3(.29,.33,.46), distanceFromDesk * celebration);
      c += texture(sparks, at).rgb;
    }
    c += texture(glare, at).rgb * .08;
    // Lenses darken corners a little.
    vec2 q = at - .5;
    c *= 1. - .30 * dot(q, q);
    c = film(c * exposure);
    // Shadows cool in the bounced skylight.
    c = mix(c, c * vec3(.965, 1.01, 1.03), .8 * (1. - smoothstep(.0, .7, grey(c))));
    // Pushing colours apart can take a channel below nothing, which has no root.
    c = max(mix(vec3(grey(c)), c, 1.07), 0.);
    colour = vec4(c, 1.);
    colour = linearToOutputTexel(colour);
    float n = fract(52.9829189 * fract(dot(gl_FragCoord.xy + fract(time * 7.13) * 61., vec2(.06711056, .00583715)))) - .5;
    colour.rgb += n * mix(.013, .006, grey(colour.rgb));
  }`;

const STEPS = 5;

export function darkroom(renderer: WebGLRenderer, camera: PerspectiveCamera) {
  // Tin rims, strings and brass wires are thinner than a pixel. Without samples they break into dots,
  // on a phone too, so every screen gets as many as the device has for this format.
  const samples = samplesFor(renderer, 'RGBA16F');
  const frame = new WebGLRenderTarget(1, 1, {
    type: HalfFloatType,
    samples,
    depthTexture: new DepthTexture(1, 1, UnsignedIntType),
  });
  const finale = fireworks(frame.depthTexture);
  const sky = new WebGLRenderTarget(1, 1, { type: HalfFloatType, depthBuffer: false });
  const sparks = { value: sky.texture },
    celebration = { value: 0 };
  const mask = () => new WebGLRenderTarget(1, 1, { type: UnsignedByteType, format: RedFormat, depthBuffer: false });
  const shade = mask(),
    soft = mask();
  shade.texture.minFilter = shade.texture.magFilter = NearestFilter;
  const make = () =>
    new WebGLRenderTarget(1, 1, {
      type: HalfFloatType,
      depthBuffer: false,
      minFilter: LinearFilter,
      magFilter: LinearFilter,
    });
  const down = Array.from({ length: STEPS }, make),
    up = Array.from({ length: STEPS - 1 }, make);
  const pixels = new Vector2(),
    small = new Vector2(),
    texel = new Vector2();
  const depth = { value: frame.depthTexture },
    inverse = { value: camera.projectionMatrixInverse };
  const shading = pass(shadeShader, { depth, inverse, pixels: { value: small } });
  const blurring = pass(blurShader, { depth, inverse, pixels: { value: small }, source: { value: shade.texture } });
  const shrink = pass(downShader, {
    source: { value: null },
    texel: { value: texel },
    sparks,
    celebration,
    first: { value: 1 },
  });
  const grow = pass(upShader, {
    source: { value: null },
    finer: { value: null },
    texel: { value: texel },
    keep: { value: 0.5 },
  });
  const develop = pass(
    developShader,
    {
      frame: { value: frame.texture },
      shade: { value: soft.texture },
      glare: { value: up[0].texture },
      pixels: { value: pixels },
      exposure: light.exposure,
      time: light.time,
      focus: { value: 60 },
      aperture: { value: 1 },
      sparks,
      celebration,
      depth,
      inverse,
    },
    samples ? {} : { SMOOTH: 1 },
  );
  const lens = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new Mesh(new PlaneGeometry(2, 2), develop);
  quad.frustumCulled = false;
  const draw = (material: ShaderMaterial, target: WebGLRenderTarget | null) => {
    quad.material = material;
    renderer.setRenderTarget(target);
    renderer.render(quad, lens);
  };
  function resize() {
    renderer.getDrawingBufferSize(pixels);
    if (frame.width === pixels.x && frame.height === pixels.y) return;
    frame.setSize(pixels.x, pixels.y);
    small.set(Math.ceil(pixels.x / 2), Math.ceil(pixels.y / 2));
    shade.setSize(small.x, small.y);
    soft.setSize(small.x, small.y);
    down.forEach((t, i) => t.setSize(Math.max(1, pixels.x >> (i + 1)), Math.max(1, pixels.y >> (i + 1))));
    up.forEach((t, i) => t.setSize(down[i].width, down[i].height));
  }
  function render(scene: Scene, focus: number, aperture: number, time: number) {
    develop.uniforms.focus.value = focus;
    develop.uniforms.aperture.value = aperture;
    light.time.value = time;
    resize();
    renderer.setRenderTarget(frame);
    renderer.render(scene, camera);
    celebration.value = finale.update(time, frame.height, focus, aperture);
    if (celebration.value > 0) {
      sky.setSize(frame.width, frame.height);
      renderer.setRenderTarget(sky);
      renderer.render(finale.scene, camera);
    }
    draw(shading, shade);
    draw(blurring, soft);
    let from = frame;
    down.forEach((to, i) => {
      shrink.uniforms.source.value = from.texture;
      shrink.uniforms.first.value = i ? 0 : light.exposure.value;
      texel.set(1 / from.width, 1 / from.height);
      draw(shrink, to);
      from = to;
    });
    for (let i = STEPS - 2; i >= 0; i--) {
      grow.uniforms.source.value = from.texture;
      grow.uniforms.finer.value = down[i].texture;
      grow.uniforms.keep.value = i ? 0.62 : 0.72;
      texel.set(1 / from.width, 1 / from.height);
      draw(grow, up[i]);
      from = up[i];
    }
    draw(develop, null);
  }
  return Object.assign(render, {
    samples,
    dispose() {
      finale.dispose();
      for (const t of [frame, sky, shade, soft, ...down, ...up]) t.dispose();
      for (const p of [shading, blurring, shrink, grow, develop]) p.dispose();
      quad.geometry.dispose();
    },
    prepare: async (scene: Scene) => {
      resize();
      await compile(renderer, finale.scene, camera, sky);
      return warm(renderer, scene, camera, frame);
    },
  });
}
