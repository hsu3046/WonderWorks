// SPDX-License-Identifier: GPL-3.0-only © 2026 AIB Inc.
import * as T from 'three';

// Short-range contact shadows under the eaves, rank stones and figures.
// The pond's mirror pass is rendered directly, without a second finishing pass.
export function finish(renderer, scene, camera, small) {
  const target = new T.WebGLRenderTarget(1,1,{
    samples: small ? 0 : Math.min(4,renderer.capabilities.maxSamples),
    depthTexture:new T.DepthTexture(1,1), colorSpace:T.SRGBColorSpace
  });
  const screen = new T.Scene();
  const lens = new T.OrthographicCamera(-1,1,1,-1,0,1);
  const grade = new T.ShaderMaterial({
    depthTest:false, depthWrite:false,
    uniforms:{
      image:{value:target.texture}, depthMap:{value:target.depthTexture},
      inverseProjection:{value:camera.projectionMatrixInverse},
      viewport:{value:new T.Vector2()}, evening:{value:0}
    },
    vertexShader:`
      varying vec2 coord;
      void main(){ coord=uv; gl_Position=vec4(position.xy,0.,1.); }
    `,
    fragmentShader:`
      uniform sampler2D image, depthMap;
      uniform mat4 inverseProjection;
      uniform vec2 viewport;
      uniform float evening;
      varying vec2 coord;
      vec3 positionAt(vec2 uv) {
        vec4 point=inverseProjection*vec4(uv*2.-1.,texture2D(depthMap,uv).x*2.-1.,1.);
        return point.xyz/point.w;
      }
      float shade() {
        vec3 p=positionAt(coord);
        vec3 n=normalize(cross(dFdx(p),dFdy(p)));
        if(p.z < -210.) return 1.;
        float radius=clamp(-p.z*.045,.35,2.4);
        float pixels=clamp(radius*viewport.y/(-2.*p.z*inverseProjection[1][1]),3.,32.);
        vec2 axis=vec2(.9659,.2588);
        float occlusion=0.;
        for(int i=0;i<${small ? 6 : 12};i++) {
          float f=(float(i)+.5)/${small ? '6.' : '12.'};
          vec3 delta=positionAt(coord+axis*pixels*f/viewport)-p;
          float distanceToSample=max(.0001,length(delta));
          occlusion += max(0., dot(n,delta)/distanceToSample-.095)
            *(1.-smoothstep(.1*radius,radius,distanceToSample));
          axis=mat2(-.7374,.6755,-.6755,-.7374)*axis;
        }
        return 1.-min(.49,occlusion*${small ? '.44' : '.22'});
      }
      void main(){
        vec3 c=texture2D(image,coord).rgb * shade();
        float y=dot(c,vec3(.2126,.7152,.0722));
        c=mix(vec3(y),c,.88);
        c*=mix(vec3(1.04,1.015,1.),vec3(1.13,1.,.92),evening);
        vec2 xy=coord*2.-1.;
        c*=1.-.21*smoothstep(.36,1.9,dot(xy,xy));
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }
    `
  });
  screen.add(new T.Mesh(new T.PlaneGeometry(2,2),grade));
  const render = chapter=>{
    const size = renderer.getDrawingBufferSize(grade.uniforms.viewport.value);
    target.setSize(size.x,size.y);
    grade.uniforms.evening.value = chapter >= 8 ? 1 : 0;
    renderer.setRenderTarget(target);
    renderer.render(scene,camera);
    renderer.setRenderTarget(null);
    renderer.render(screen,lens);
  };
  render.depth = target.depthTexture;
  return render;
}
