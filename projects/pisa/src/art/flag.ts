// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {DoubleSide, Mesh, PlaneGeometry, ShaderMaterial} from 'three'
// A white, flared Pisan cross, sewn into the waving red field.
export function banner(){
  const geometry=new PlaneGeometry(1,1,32,12)
  const time={value:0}
  const material=new ShaderMaterial({
    uniforms:{time},side:DoubleSide,
    vertexShader:`uniform float time;
    varying vec2 v; varying float light;
    void main(){
      v=uv;
      float t=uv.x;
      float wave=sin(t*9.-time*3.6-uv.y*1.31)+.29*sin(t*15.6-time*5.3+uv.y*2.7);
      vec3 point=vec3(-t*.87+wave*t*.307,(uv.y-1.)*1.69-.436*t*t+t*.115*wave,-2.64*t);
      light=.86+.136*cos(t*9.-time*3.6-uv.y*1.31);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(point,1.);
    }`,
    fragmentShader:`varying vec2 v; varying float light;
    void main(){
      vec2 p=abs((v-.5)*vec2(1.6,1.));
      float a=max(p.x,p.y),b=min(p.x,p.y);
      float crossMark=step(a,.305)*step(b,.04+.081*smoothstep(.145,.313,a));
      crossMark=max(crossMark,1.-step(.031,min(distance(vec2(a,b),vec2(.3,.129)),distance(vec2(a,b),vec2(.338,0.)))));
      gl_FragColor=vec4(light*mix(vec3(.936,.077,.091),vec3(1.,.95,.852),crossMark),1.);
    }`
  })
  const mesh=new Mesh(geometry,material)
  mesh.position.set(-1.25,62.187,-4.974)
  mesh.frustumCulled=false
  return {mesh,time}
}
