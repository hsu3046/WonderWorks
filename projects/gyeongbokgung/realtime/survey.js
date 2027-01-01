// SPDX-License-Identifier: GPL-3.0-only © 2026 AIB Inc.
import * as T from 'three';

const WIDE = 256;

// Reads where every part of the last picture stands in the palace. A place that is in
// the picture has nothing between it and the camera, so the way there is always clear.
export function surveyor(renderer, camera, depthTexture) {
  const target = new T.WebGLRenderTarget(1,1,{type:T.FloatType,depthBuffer:false,
    minFilter:T.NearestFilter,magFilter:T.NearestFilter});
  const sheet = new T.ShaderMaterial({
    depthTest:false, depthWrite:false, toneMapped:false,
    uniforms:{depthMap:{value:depthTexture},toWorld:{value:new T.Matrix4()}},
    vertexShader:'varying vec2 coord;void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`uniform sampler2D depthMap;uniform mat4 toWorld;varying vec2 coord;
      void main(){float d=texture2D(depthMap,coord).x;vec4 p=toWorld*vec4(vec3(coord,d)*2.-1.,1.);
        gl_FragColor=vec4(p.xyz/p.w,d<1.?1.:0.);}`
  });
  const screen = new T.Scene().add(new T.Mesh(new T.PlaneGeometry(2,2),sheet));
  const lens = new T.OrthographicCamera(-1,1,1,-1,0,1);
  const point = new T.Vector3();
  let points = new Float32Array(4), high = 1;

  function read() {
    high = Math.max(1,Math.round(WIDE/camera.aspect));
    if (points.length!==WIDE*high*4) points = new Float32Array(WIDE*high*4);
    target.setSize(WIDE,high);
    sheet.uniforms.toWorld.value.multiplyMatrices(camera.matrixWorld,camera.projectionMatrixInverse);
    renderer.setRenderTarget(target);
    renderer.render(screen,lens);
    renderer.readRenderTargetPixels(target,0,0,WIDE,high,points);
    renderer.setRenderTarget(null);
  }
  /** Offset of the sample at a place in the picture, from 0 to 1 and upwards. */
  const offset = (u,v) => 4*(Math.min(high-1,Math.max(0,Math.floor(v*high)))*WIDE+
    Math.min(WIDE-1,Math.max(0,Math.floor(u*WIDE))));
  return {
    read,
    /** What is at this place in the picture, or null for the sky. */
    at(u,v) {
      const i = offset(u,v);
      return points[i+3] ? [points[i],points[i+1],points[i+2]] : null;
    },
    /** The visible place closest to x, y that passes the test. */
    nearest(x,y,reach,test) {
      let best = null, least = reach*reach;
      for (let i=0;i<points.length;i+=4) {
        if (!points[i+3]) continue;
        const dx=points[i]-x, dy=points[i+1]-y, far=dx*dx+dy*dy;
        if (far>=least || !test(points[i],points[i+1],points[i+2])) continue;
        least=far;
        best=[points[i],points[i+1],points[i+2]];
      }
      return best;
    },
    /** Whether nothing stands between the camera and this point. */
    sees(place) {
      point.copy(place).project(camera);
      if (Math.abs(point.x)>1 || Math.abs(point.y)>1 || point.z>1) return false;
      const i = offset(point.x/2+.5,point.y/2+.5), {x,y,z} = camera.position;
      return !points[i+3] || Math.hypot(points[i]-x,points[i+1]-y,points[i+2]-z)>camera.position.distanceTo(place)-1;
    }
  };
}
