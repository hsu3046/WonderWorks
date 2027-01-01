// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {
  DepthTexture,
  Mesh,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  Vector2,
  WebGLRenderTarget,
  type PerspectiveCamera,
  type WebGLRenderer,
} from 'three'
import type { Light } from './light'
import { nearby } from './feelers'

/** A macro lens with a generous band of sharp focus. Keep the ant and the
 * brood identifiable, soften only objects nearly touching the eye and
 * those down the next passage. Depth comparisons protect the silhouette. */
export class Lens {
  readonly scene = new Scene()
  readonly image = new WebGLRenderTarget(1, 1, { depthTexture: new DepthTexture(1, 1) })
  private range = new Vector2()
  constructor(light: Light) {
    const pass = new Mesh(
      new PlaneGeometry(2, 2),
      new ShaderMaterial({
        uniforms: {
          ...light,
          range: { value: this.range },
          photo: { value: this.image.texture },
          distances: { value: this.image.depthTexture },
        },
        vertexShader: `
        varying vec2 points;
        void main(){points=uv;gl_Position=vec4(position.xy,0.,1.);}
      `,
        fragmentShader: `
        varying vec2 points;
        uniform sampler2D photo,distances;
        uniform float antEye,humanZoom;
        uniform vec2 screenSize,range;
        float z(vec2 uv) {
          float d=texture2D(distances,uv).r;
          float far=range.x*range.y/(range.y-d*(range.y-range.x));
          // Only the antennae come this close to an ant's eye, see feelers.ts.
          return antEye>.5&&far<${(1.4 * nearby).toFixed(3)}?far/${nearby}:far;
        }
        float defocus(float d) {
          if(antEye>.5) {
            float front=1.-smoothstep(.19,1.48,d);
            float distant=smoothstep(7.5,23.,d);
            return 3.18*front+3.57*distant;
          }
          float centre=116./humanZoom*2.909;
          float shift=abs(d-centre);
          return 2.32*smoothstep(1.55,3.8,shift)*smoothstep(3.42,9.6,humanZoom);
        }
        void main(){
          float depth=z(points);
          float radius=defocus(depth)*screenSize.y/805.;
          vec3 pix=texture2D(photo,points).rgb;
          if(radius>.29) {
            vec2 dir=vec2(.9,.43589);
            mat2 spin=mat2(-.737369,.67549,-.67549,-.737369);
            float total=1.;
            for(int i=0;i<15;i++) {
              dir=spin*dir;
              vec2 at=points+dir*sqrt((float(i)+.5)/15.)*radius/screenSize;
              float d=z(at);
              float w=1.-.98*smoothstep(.24,.95,depth-d);
              vec3 sampleColor=texture2D(photo,at).rgb;
              w*=.73+.53*dot(sampleColor,vec3(.41,.45,.14));
              pix+=sampleColor*w;
              total+=w;
            }
            pix/=total;
          }
          vec3 result=pix;
          if(antEye>.5){
            float glow=max(0.,dot(pix,vec3(.33,.49,.18))-.63);
            result=pow(max(pix,vec3(.0)),vec3(.935,.954,.952))*vec3(.997,1.,1.014);
            result+=vec3(.047,.031,.015)*glow;
          }
          gl_FragColor=vec4(result,1.);
        }`,
        depthWrite: false,
        depthTest: false,
      }),
    )
    pass.frustumCulled = false
    this.scene.add(pass)
  }
  resize(w: number, h: number, samples: number) {
    this.image.samples = samples
    this.image.setSize(w, h)
  }
  expose(renderer: WebGLRenderer, scene: Scene, camera: PerspectiveCamera) {
    this.range.set(camera.near, camera.far)
    renderer.setRenderTarget(this.image)
    renderer.render(scene, camera)
    const { triangles, calls } = renderer.info.render
    renderer.setRenderTarget(null)
    renderer.render(this.scene, camera)
    return { triangles, calls }
  }
}
