// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Riverbed, sandbar and forest floor: one mesh whose surface changes from shingle to sand to soil.
import {BufferAttribute, BufferGeometry, GLSL3, Mesh, ShaderMaterial, type IUniform} from 'three';
import type {Assets} from './assets';
import {across, ground, half, hollow, sandbar, smooth} from './land';
import {CASTER, lightGLSL} from './light';
import {riverGLSL} from './river';

/** Fine steps where the camera looks and coarse ones beyond. */
function steps(low: number, high: number, near: number, far: number, fine: number): number[] {
  const list: number[] = [];
  for (let x = -far; x < low; x += Math.max(fine, (low - x) * .09)) list.push(x);
  for (let x = low; x < high; x += fine) list.push(x);
  for (let x = high; x < near; x += Math.max(fine, (x - high) * .09)) list.push(x);
  list.push(near);
  return list;
}

export const plainVertex = 'out vec3 vPlace;void main(){vec4 p=modelMatrix*vec4(position,1.);vPlace=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}';

export class Ground {
  readonly mesh: Mesh<BufferGeometry, ShaderMaterial>;
  constructor(assets: Assets, uniforms: Record<string, IUniform>) {
    const xs = steps(-32, 32, 72, 88, .24), zs = steps(-17, 14, 60, 48, .2);
    const place = new Float32Array(xs.length * zs.length * 3), kind = new Float32Array(xs.length * zs.length * 3), index: number[] = [];
    zs.forEach((z, j) => xs.forEach((x, i) => {
      const k = j * xs.length + i, d = across(x, z), edge = (Math.abs(d) - 1) * half(x);
      place.set([x, ground(x, z), z], k * 3);
      const bar = d < 0 ? smooth(0, .22, sandbar(x, z)) : 0;
      kind.set([Math.max(bar, .55 * smooth(-.6, .8, edge) * smooth(3, 1.2, edge)), smooth(.9, 2.6, edge - bar * 7), bar && hollow(x, z)], k * 3);
      if (!i || !j) return;
      const a = k - xs.length - 1, b = k - xs.length, c = k - 1;
      index.push(a, c, b, b, c, k);
    }));
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(place, 3));
    geometry.setAttribute('kind', new BufferAttribute(kind, 3));
    geometry.setIndex(index);
    geometry.computeVertexNormals();
    const material = new ShaderMaterial({
      glslVersion: GLSL3,
      uniforms: {
        ...uniforms, tSand: {value: assets.sand.colour}, tSandNormal: {value: assets.sand.normal},
        tShingle: {value: assets.shingle.colour}, tShingleNormal: {value: assets.shingle.normal},
      },
      vertexShader: 'in vec3 kind;out vec3 vPlace,vNormal,vKind;void main(){vPlace=position;vNormal=normal;vKind=kind;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
      fragmentShader: lightGLSL + riverGLSL + /* glsl */`
      uniform sampler2D tSand,tSandNormal,tShingle,tShingleNormal;
      in vec3 vPlace,vNormal,vKind;out vec4 result;
      void main(){
        vec2 p=vPlace.xz,uv=riverUv(p);
        vec3 v=normalize(cameraPosition-vPlace);
        float patchy=windNoise(p*.55)*.6+windNoise(p*2.1+7.)*.4;
        // Two sizes of the same picture, or its repeat would show from above.
        vec3 stones=mix(texture(tShingle,p*.36).rgb,texture(tShingle,p.yx*.83+.37).rgb,.45);
        vec3 stonesN=texture(tShingleNormal,p*.36).xyz*2.-1.;
        vec3 sand=mix(texture(tSand,p*.31).rgb,texture(tSand,p.yx*.097+.21).rgb,.5);
        vec3 sandN=texture(tSandNormal,p*.31).xyz*2.-1.;
        float isSand=smoothstep(.25,.62,vKind.x+(patchy-.5)*.45);
        float isSoil=smoothstep(.3,.7,vKind.y+(patchy-.5)*.7);
        vec3 albedo=mix(mix(vec3(dot(stones,vec3(.3,.5,.2))),stones,.6)*vec3(.60,.60,.60),mix(vec3(dot(sand,vec3(.3,.5,.2))),sand,.45)*vec3(.70,.69,.71),isSand);
        // Leaf litter: dark, with a few pale leaves.
        float leaf=smoothstep(.60,.78,windNoise(p*9.)*.55+windNoise(p*23.+3.)*.45);
        albedo=mix(albedo,dot(stones,vec3(.3,.5,.2))*mix(vec3(.17,.16,.12),vec3(.44,.38,.26),leaf),isSoil);
        vec3 bump=mix(stonesN,sandN,isSand);
        vec3 n=normalize(normalize(vNormal)+vec3(bump.x,0.,bump.y)*mix(.9,.55,isSand));
        vec4 water=texture(tWater,uv);
        // Averaged over a hand's width, so that the wet edge does not show the grid.
        float damp=0.;
        if(water.w>.1)damp=1.;
        else if(water.w>-1.)for(int i=0;i<8;i++){float a=float(i)*.785+patchy*6.;damp+=texture(tChurn,riverUv(p+(.05+.07*float(i%3))*vec2(cos(a),sin(a)))).g*.125;}
        bool inside=abs(uv.y-.5)<.499;
        float above=vPlace.y-water.x;
        // Sand draws water up from the river, so a dark band runs ahead of the edge.
        float wet=inside?max(damp,isSand*smoothstep(.19,.02,above+(patchy-.5)*.10)):smoothstep(.3,0.,above);
        wet=max(wet,smoothstep(.30,.85,vKind.z+(patchy-.5)*.5));
        // Under the river the ground is wet but has no surface of its own to shine.
        float film=smoothstep(.62,1.,wet)*(1.-isSoil)*mix(.55,1.,isSand)*smoothstep(.12,.02,water.w);
        albedo*=mix(1.,.46,wet);
        n=normalize(mix(n,normalize(vNormal),film*isSand*.72));
        float open=mix(1.,.75,isSoil);
        result=vec4(solid(vPlace,n,v,albedo,film,mix(.05,.012,film*isSand),open),1.);
      }`,
    });
    this.mesh = new Mesh(geometry, material);
    this.mesh.layers.enable(CASTER);
    this.mesh.frustumCulled = false;
    // After the forest and the rocks, which hide much of it.
    this.mesh.renderOrder = 1;
    this.mesh.userData.shadow = new ShaderMaterial({glslVersion: GLSL3, vertexShader: plainVertex, fragmentShader: 'precision highp float;out vec4 r;void main(){r=vec4(1.);}'});
  }
}
