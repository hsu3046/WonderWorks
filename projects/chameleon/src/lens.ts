// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {
  DepthTexture,
  HalfFloatType,
  LinearMipmapLinearFilter,
  Vector2,
  WebGLRenderTarget,
  type PerspectiveCamera,
  type WebGLRenderer,
} from 'three';
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js';
import type {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';

const vertexShader = `
  varying vec2 tex;
  void main() {
    tex = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
  }`;

const opticalDepth = `
  uniform sampler2D tDiffuse, depth;
  uniform vec2 clip;
  uniform float focus;
  varying vec2 tex;

  float behindSubject(ivec2 pixel) {
    float z = texelFetch(depth, pixel, 0).x;
    float d = clip.x * clip.y / (clip.y - z * (clip.y - clip.x));
    // Keep the branch, feet and entire near side of the animal in focus.
    return smoothstep(.19, .55, d - focus);
  }`;

/**
 * Filter only the background. Reject sharp pixels *before* generating any
 * mipmaps, otherwise the crest and spines are stamped into every blur sample.
 * RGB stores the colour times the amount of background, A stores that amount.
 */
class HabitatLens extends ShaderPass {
  private readonly farField = new WebGLRenderTarget(1, 1, {
    depthBuffer: false,
    type: HalfFloatType,
    minFilter: LinearMipmapLinearFilter,
    generateMipmaps: true,
  });

  private readonly isolate = new ShaderPass({
    uniforms: {tDiffuse: {value: null}},
    vertexShader,
    fragmentShader: `
      ${opticalDepth}
      void main() {
        ivec2 start = 2 * ivec2(gl_FragCoord.xy);
        ivec2 edge = textureSize(tDiffuse, 0) - 1;
        vec4 sum = vec4(0.);
        for (int j = 0; j < 2; j++) {
          for (int i = 0; i < 2; i++) {
            ivec2 p = min(start + ivec2(i, j), edge);
            sum += vec4(texelFetch(tDiffuse, p, 0).rgb, 1.) * behindSubject(p);
          }
        }
        gl_FragColor = .25 * sum;
      }`,
  });

  constructor(buffer: WebGLRenderTarget, camera: PerspectiveCamera) {
    super({
      uniforms: {
        tDiffuse: {value: null},
        depth: {value: null},
        field: {value: null},
        clip: {value: new Vector2(camera.near, camera.far)},
        focus: {value: 1},
        aperture: {value: 0},
      },
      vertexShader,
      fragmentShader: `
        ${opticalDepth}
        uniform sampler2D field;
        uniform float aperture;
        void main() {
          ivec2 pixel = ivec2(gl_FragCoord.xy);
          vec2 size = vec2(textureSize(tDiffuse, 0));
          vec3 col = texelFetch(tDiffuse, pixel, 0).rgb;
          float far = behindSubject(pixel);
          float radius = min(12., aperture * min(size.x, size.y));
          if (far > .001 && radius > .5) {
            // Symmetric, overlapping Gaussian taps. The small soft focus
            // depends on framing, independent of the device pixel ratio.
            vec2 grid = 2. * vec2(textureSize(field, 0));
            vec2 uv = gl_FragCoord.xy / grid;
            vec2 stepUV = .48 * radius / grid;
            float lod = max(0., log2(.24 * radius));
            vec4 sum = vec4(0.);
            for (int j = -1; j <= 1; j++) {
              for (int i = -1; i <= 1; i++) {
                float w = float((2 - abs(i)) * (2 - abs(j)));
                sum += w * textureLod(field, uv + vec2(i, j) * stepUV, lod);
              }
            }
            float blend = far * smoothstep(0., 1., sum.a) * smoothstep(.5, 2., radius);
            col = mix(col, sum.rgb / max(sum.a, 1e-5), blend);
          }
          vec2 edge = tex - .5;
          gl_FragColor = vec4(col * (1. - .52 * dot(edge, edge)), 1.);
        }`,
    });
    buffer.depthTexture = new DepthTexture(buffer.width, buffer.height);
    this.uniforms.depth.value = buffer.depthTexture;
    this.uniforms.field.value = this.farField.texture;
    for (const key of ['depth', 'focus', 'clip']) this.isolate.uniforms[key] = this.uniforms[key];
  }

  override setSize(width: number, height: number): void {
    this.farField.setSize(Math.ceil(width / 2), Math.ceil(height / 2));
  }

  override render(
    renderer: WebGLRenderer,
    write: WebGLRenderTarget,
    read: WebGLRenderTarget,
    delta: number,
    mask: boolean,
  ): void {
    if (this.uniforms.aperture.value > 0) this.isolate.render(renderer, this.farField, read, delta, mask);
    super.render(renderer, write, read, delta, mask);
  }

  override dispose(): void {
    this.farField.dispose();
    this.isolate.dispose();
    super.dispose();
  }
}

// RenderPass → lens → bloom → OutputPass makes two swaps per frame.
export function createLens(composer: EffectComposer, camera: PerspectiveCamera) {
  return new HabitatLens(composer.renderTarget2, camera);
}
