// SPDX-License-Identifier: GPL-3.0-only © 2026 AIB Inc.
import * as T from 'three';

// Gold leaf is only as bright as what it faces. Inside, that is the throne hall
// itself, pictured once from its middle while the tour loads. Outside, a plain sky
// over pale granite is enough for the plaques and roof fittings.
function open(pmrem, zenith, horizon, ground) {
  const sky = new T.Mesh(new T.SphereGeometry(10,24,16), new T.ShaderMaterial({
    side:T.BackSide,
    uniforms:{zenith:{value:new T.Color(zenith)},horizon:{value:new T.Color(horizon)},ground:{value:new T.Color(ground)}},
    vertexShader:'varying vec3 way;void main(){way=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    // The palace model stands on the xy plane.
    fragmentShader:`uniform vec3 zenith,horizon,ground;varying vec3 way;void main(){float up=normalize(way).z;
      gl_FragColor=vec4(up>0.?mix(horizon,zenith,pow(up,.55)):mix(horizon,ground,smoothstep(0.,.16,-up)),1.);}`
  }));
  const scene = new T.Scene().add(sky);
  const {texture} = pmrem.fromScene(scene,0,.1,20,{size:64});
  sky.geometry.dispose(); sky.material.dispose();
  return texture;
}

export function reflections(renderer, scene, {gilding, pavers}) {
  const pmrem = new T.PMREMGenerator(renderer);
  const hall = pmrem.fromScene(scene,0,.1,120,{size:128,position:new T.Vector3(0,-6,6.5)}).texture;
  const day = open(pmrem,0x6f9ccc,0xe4e6e2,0x9d9484);
  const dusk = open(pmrem,0x7c8bb0,0xffc592,0x7d685a);
  pmrem.dispose();
  Object.assign(gilding,{metalness:.86,roughness:.31,envMap:hall});
  Object.assign(pavers,{roughness:.46,envMap:hall,envMapIntensity:.75});
  gilding.needsUpdate = pavers.needsUpdate = true;
  // `indoors` runs from 0 to 1. The gold goes dark between the two pictures, so the change is not seen.
  return (chapter, indoors = chapter === 4 || chapter === 5 ? 1 : 0) => {
    gilding.envMap = indoors > .5 ? hall : chapter >= 8 ? dusk : day;
    gilding.envMapIntensity = (indoors > .5 ? 2.1 : .8)*Math.abs(2*indoors-1);
  };
}
