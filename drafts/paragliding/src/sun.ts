// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';

/** Nearby shadows resolve individual roofs, cliff ledges and firs. A
 * second, landscape-scale test against the skyline lives in air.ts. */
export class Sun {
  readonly casters=new T.Scene();
  readonly matrix=new T.Matrix4();
  private readonly camera=new T.OrthographicCamera(-1180,1180,1180,-1180,1,6700);
  private readonly depth=new T.DepthTexture(2048,2048,T.UnsignedIntType);
  private readonly target:T.WebGLRenderTarget;
  readonly uniforms={
    uShade:{value:this.matrix},
    tShade:{value:this.depth},
  };
  private readonly centre=new T.Vector3();
  private readonly beam=new T.Vector3();

  constructor() {
    this.depth.compareFunction=T.LessEqualCompare;
    this.depth.minFilter=this.depth.magFilter=T.LinearFilter;
    this.target=new T.WebGLRenderTarget(2048,2048,{depthTexture:this.depth});
  }
  update(renderer:T.WebGLRenderer,eye:T.Vector3,beam:T.Vector3,revision:boolean){
    if(!revision && this.beam.equals(beam))return;
    this.beam.copy(beam);
    const {camera}=this;
    this.centre.copy(eye);
    camera.position.copy(beam).multiplyScalar(3300).add(this.centre);
    camera.lookAt(this.centre);
    camera.updateMatrixWorld();
    this.matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    const prev=renderer.getRenderTarget();
    renderer.setRenderTarget(this.target);
    renderer.clear();
    renderer.render(this.casters,camera);
    renderer.setRenderTarget(prev);
  }
  dispose(){this.target.dispose()}
}

export const shadows=/* glsl */`
uniform highp sampler2DShadow tShade;
uniform mat4 uShade;
float contact(vec3 p){
  vec3 s=(uShade*vec4(p,1.)).xyz*.5+.5;
  float edge=max(abs(s.x-.5),abs(s.y-.5));
  if(edge>.499||s.z<=.0||s.z>=1.)return 1.;
  s.z-=.00012;
  vec2 w=vec2(.000325,0.);
  float light=.25*(textureLod(tShade,s+w.xyy,0.)+textureLod(tShade,s-w.xyy,0.)+
    textureLod(tShade,s+w.yxy,0.)+textureLod(tShade,s-w.yxy,0.));
  return mix(.11+.89*light,1.,smoothstep(.405,.497,edge));
}
`;
