// SPDX-License-Identifier: GPL-3.0-only
import * as T from 'three';
import { file } from './files';

// Four 108-degree views. Keep the tree bases at the same elevation and
// blend the shared 18 degrees across every boundary, including north.
export async function horizon(loader: T.TextureLoader, clouds: T.Texture) {
  const plates = await Promise.all(
    [0, 1, 2, 3].map(async (i) => {
      const map = await loader.loadAsync(file('terrain/horizon-' + i + '.webp'));
      map.colorSpace = T.SRGBColorSpace;
      return map;
    }),
  );
  const material = new T.ShaderMaterial({
    side: T.BackSide,
    fog: false,
    depthWrite: false,
    toneMapped: false,
    uniforms: {
      sky: { value: clouds },
      north: { value: plates[0] },
      east: { value: plates[1] },
      south: { value: plates[2] },
      west: { value: plates[3] },
    },
    vertexShader: `
      varying vec3 ray;
      varying vec2 skyUv;
      void main(){
        ray=position;
        skyUv=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader: `
      varying vec3 ray;
      varying vec2 skyUv;
      uniform sampler2D sky, north, east, south, west;

      vec3 sampleView(float sector,vec2 uv,vec2 dx,vec2 dy){
        float i=mod(sector,4.);
        // Relative heights of each overlapping skyline, measured from the
        // forest floor. Blend back to the full image toward each panel centre.
        float left=1.-smoothstep(.083,.304,uv.x);
        float right=smoothstep(.696,.917,uv.x);
        vec2 edge=i<1.?vec2(.029,-.071):i<2.?vec2(.071,.012):
          i<3.?vec2(-.012,-.099):vec2(.113,-.024);
        float scale=1.+dot(vec2(left,right),edge);
        uv.y*=scale;
        dx.y*=scale;
        dy.y*=scale;
        if (i < 1.) return textureGrad(north,uv+vec2(0.,.201),dx,dy).rgb;
        if (i < 2.) return textureGrad(east,uv+vec2(0.,.225),dx,dy).rgb;
        if (i < 3.) return textureGrad(south,uv+vec2(0.,.216),dx,dy).rgb;
        vec2 flip=vec2(-1.,1.);
        return textureGrad(west,uv*flip+vec2(1.,.232),dx*flip,dy*flip).rgb;
      }

      void main(){
        vec3 dir=normalize(ray);
        vec3 air=texture2D(sky,skyUv+vec2(.0875,0.)).rgb;
        float v=asin(clamp(dir.y,-1.,1.))*1.72;
        air=mix(air,vec3(.46,.62,.77),.35*(1.-smoothstep(.64,1.4,v)));
        // Differentiate the direction before wrapping the azimuth. A derivative
        // across atan's +/-pi cut would choose the coarsest mip for a column.
        vec2 angle=vec2(-dir.z,dir.x)/max(.001,dot(dir.xz,dir.xz))*.53051648;
        vec2 dx=vec2(dot(angle,dFdx(dir.xz)),dFdx(v));
        vec2 dy=vec2(dot(angle,dFdy(dir.xz)),dFdy(v));
        if (v < .75) {
          float turn=atan(dir.x,-dir.z)*.63661977+.6;
          float sector=floor(turn), x=fract(turn);
          vec3 ridge=sampleView(sector,vec2(x/1.2,v),dx,dy);
          if (x<.2) {
            vec3 previous=sampleView(sector-1.,vec2((x+1.)/1.2,v),dx,dy);
            // Follow a slope across the seam instead of leaving a vertical
            // stripe of doubled silhouettes in the valley.
            float seam=x+.027*sin(v*12.+sector*3.141593);
            float width=mix(.052,.035,smoothstep(.21,.36,v));
            ridge=mix(previous,ridge,smoothstep(.1-width,.1+width,seam));
          }
          // Keep the original overhead clouds and sun.
          ridge=mix(ridge,vec3(.48,.57,.57),.058*(1.-smoothstep(.01,.34,v)));
          air=mix(ridge,air,smoothstep(.536,.706,v));
        }
        gl_FragColor=vec4(air,1.);
        #include <colorspace_fragment>
      }
    `,
  });
  const dome = new T.Mesh(new T.SphereGeometry(376, 48, 28), material);
  dome.name = 'Floodplain horizon';
  dome.renderOrder = 5;
  return dome;
}
