import { nativeShader } from './native-shader';
// SPDX-License-Identifier: GPL-3.0-only — Copyright 2026 AIB Inc.
import { Fn, If, Loop, cross, dot, float, instanceIndex, instancedArray, length, normalize, uint, vec3 } from 'three/tsl';
import { WHALE_SCALE, FISH_COUNT, randomGenerator, type OceanUniforms } from './shared';

const steeringField = nativeShader<'vec3'>(`
fn steeringField(p: vec3<f32>, id: f32, t: f32) -> vec3<f32> {
  // Three currents peel off, roll at different depths, then meet again.
  let group = floor(id/${FISH_COUNT/3}.0);
  let split = smoothstep(.12,.96,.5+.5*sin(t*.32-1.45));
  let pod = group*2.094395+t*.29;
  let center = vec3<f32>(sin(t*.23)*4.1,10.4+sin(t*.34)*2.,cos(t*.21)*3.2)
    + vec3<f32>(cos(pod)*8.6,sin(pod+t*.23)*4.2,sin(pod)*6.8)*split;
  let q = p-center;
  let axis = normalize(vec3<f32>(sin(t*.22)*.72,cos(t*.18),.28+sin(t*.18)+split*.35*sin(pod)));
  let h = dot(q,axis);
  let radialVector = q-axis*h;
  let r = max(length(radialVector),.08);
  let radial = radialVector/r;
  let tangent = cross(axis,radial);
  let seed = fract(id*.6180339);
  let axialSeed = fract(id*.75487766);
  let pulse = .5+.5*sin(t*.63);
  let ringness=.5+.5*sin(t*.36+.7);
  let radius = mix(1.3+seed*9.5,6.8+(seed-.5)*4.4,ringness)+pulse*1.8-h*h*.024-split*2.9;
  // Independent radial/axial seeds fill a volume, rather than tracing a thin torus skin.
  let axialFlow = sin(r*.62+t*1.05+seed*6.283)*1.9+((axialSeed-.5)*12.4-h)*.36;
  let curl = vec3<f32>(sin(q.y*.36+t*.38)-cos(q.z*.31-t*.26),
    sin(q.z*.34+t*.3)-cos(q.x*.28+t*.35),sin(q.x*.3-t*.24)-cos(q.y*.32+t*.3));
  let surge = smoothstep(.42,.98,sin(t*1.22+pod*.4+h*.19));
  var flow = tangent*(3.4+seed*1.2+pulse*.92+surge*2.25) + radial*(radius-r)*.85 + axis*axialFlow + curl*.88;
  flow += vec3<f32>(-.9*sin(pod),.7*cos(pod),.9*cos(pod))*split;
  flow.y += max(2.0-p.y,0.0)*3.0-max(p.y-20.5,0.0)*3.0;
  return flow;
}`);
const pointerForce = nativeShader<'vec3'>(`
fn pointerForce(p: vec3<f32>, origin: vec3<f32>, ray: vec3<f32>, power: f32) -> vec3<f32> {
  if (power == 0.0) { return vec3<f32>(0.0); }
  let along = clamp(dot(p-origin,ray),0.0,65.0);
  let delta = p-(origin+ray*along);
  let r2 = dot(delta,delta);
  if (r2 >= 2.7*2.7) { return vec3<f32>(0.0); }
  let d = sqrt(r2);
  return delta/max(d,.08) * (1.0-smoothstep(.2,2.7,d))*power*15.0;
}`);
const shockForce = nativeShader<'vec3'>(`
fn shockForce(p: vec3<f32>, shock: vec4<f32>, t: f32) -> vec3<f32> {
  let age = t-shock.w;
  if (age < 0.0 || age >= 2.5) { return vec3<f32>(0.0); }
  let delta = p-shock.xyz;
  // Reject fish on either side of the expanding shell before attenuation.
  let r2 = dot(delta,delta);
  let radius = age*11.0;
  let inner = max(radius-2.4,0.0);
  let outer = radius+2.4;
  if (r2 < inner*inner || r2 > outer*outer) { return vec3<f32>(0.0); }
  let d = sqrt(r2);
  let shell = 1.0-smoothstep(.2,2.4,abs(d-radius));
  return delta/max(d,.1)*shell*24.0*exp(-age*.9);
}`);

export function createSimulation(u: OceanUniforms) {
  const random = randomGenerator(1492);
  const p = new Float32Array(FISH_COUNT*3), v = new Float32Array(FISH_COUNT*3);
  for (let i=0;i<FISH_COUNT;i++) {
    const angle=random()*Math.PI*2, height=random()*2-1;
    const radius=(2.6+random()*7.1)*Math.sqrt(1-height*height);
    const x=Math.cos(angle)*radius, z=Math.sin(angle)*radius;
    p.set([x+height*1.9,10+height*7.8+x*.24+Math.sin(z*.7),z],i*3);
    v.set([Math.sin(angle)*4,(random()-.5)*.5,-Math.cos(angle)*4],i*3);
  }
  const positions=instancedArray(p,'vec3'), velocities=instancedArray(v,'vec3');
  const nextVelocities=instancedArray(FISH_COUNT,'vec3');
  const banks=instancedArray(FISH_COUNT,'float');
  const stepVelocity=Fn(()=>{
    const id=instanceIndex;
    const pos=positions.element(id).toVar();
    const vel=velocities.element(id).toVar();
    const force=steeringField({p:pos,id:float(id),t:u.time}).sub(vel).mul(.95).toVar();
    const alignment=vec3(0).toVar(), cohesion=vec3(0).toVar(), separation=vec3(0).toVar();
    const neighbors=float(0).toVar();
    // Sample 32 neighbors across the entire school regardless of population.
    const base=id.mul(uint(73)).add(uint(u.time.mul(9))).toVar();
    Loop({start:uint(0),end:uint(32),type:'uint',condition:'<'},({i})=>{
      const j=base.add(i.mul(uint(385))).mod(uint(FISH_COUNT));
      const delta=positions.element(j).sub(pos).toVar();
      // Distance comparisons need squared length, not a square root per neighbor.
      const d2=dot(delta,delta).toVar();
      If(d2.greaterThan(.000001).and(d2.lessThan(9.0)),()=>{
        alignment.addAssign(velocities.element(j));cohesion.addAssign(delta);neighbors.addAssign(1);
        If(d2.lessThan(.64),()=>{separation.subAssign(delta.div(d2.add(.04)));});
      });
    });
    If(neighbors.greaterThan(0),()=>{
      force.addAssign(alignment.div(neighbors).sub(vel).mul(.72));
      force.addAssign(cohesion.div(neighbors).mul(.17));
    });
    force.addAssign(separation.mul(1.2));
    // Steer around the moving trunk and the sweep of its tail.
    const relative=pos.sub(u.whale);
    const away=relative.sub(u.heading.mul(dot(relative,u.heading).clamp(-4*WHALE_SCALE,3.8*WHALE_SCALE)));
    force.addAssign(away.mul(float(2.4+1.5*WHALE_SCALE).sub(length(away)).max(0)).mul(2.3));
    force.addAssign(pointerForce({p:pos,origin:u.rayOrigin,ray:u.rayDirection,power:u.pointerPower}));
    for (const shock of u.shocks) force.addAssign(shockForce({p:pos,shock,t:u.time}));
    const result=vel.add(force.mul(u.dt)).toVar();
    const speed=length(result).toVar();
    If(speed.greaterThan(9.5),()=>{result.assign(normalize(result).mul(9.5));});
    const bank=cross(normalize(vel.add(vec3(.0001,0,0))),normalize(result.add(vec3(.0001,0,0)))).y
      // Match the 60 Hz roll response even when drawing faster or slower.
      .mul(float(.6).div(u.dt.max(1/240))).clamp(-.65,.65);
    banks.element(id).addAssign(bank.sub(banks.element(id)).mul(u.dt).mul(4));
    nextVelocities.element(id).assign(result);
  })().compute(FISH_COUNT);
  // A second dispatch keeps neighbor reads on the previous complete simulation state.
  const integrate=Fn(()=>{
    const v=nextVelocities.element(instanceIndex);
    velocities.element(instanceIndex).assign(v);
    const p=positions.element(instanceIndex).add(v.mul(u.dt)).toVar();
    p.y.assign(p.y.clamp(.7,22));
    positions.element(instanceIndex).assign(p);
  })().compute(FISH_COUNT);
  return {positions,velocities,banks,stepVelocity,integrate};
}
export type Simulation = ReturnType<typeof createSimulation>;
