// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Moving heads over the runway: the lamp, the light one sees in the air, the glare in its lens and its pool on the floor.
import {
  AdditiveBlending, BufferAttribute, CylinderGeometry, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedBufferGeometry, InstancedMesh, Matrix4, Mesh,
  MeshStandardMaterial, PlaneGeometry, Quaternion, ShaderMaterial, Vector3, type BufferGeometry, type Color,
} from 'three';
import {star} from './crowd.ts';
import {UNSEEN} from './mirror.ts';

const LENS = .085;
const lamp = `
  attribute vec3 lampAt, lampWay, lampColour; attribute vec2 lampCone;
  varying vec3 vAt, vWay, vColour, vPoint; varying vec2 vCone;
  void tell(vec3 p) { vAt = lampAt; vWay = lampWay; vColour = lampColour; vCone = lampCone; vPoint = p; }`;
const got = 'uniform vec3 star; varying vec3 vAt, vWay, vColour, vPoint; varying vec2 vCone;';

export class Beams extends Group {
  private readonly at: InstancedBufferAttribute;
  private readonly way: InstancedBufferAttribute;
  private readonly colour: InstancedBufferAttribute;
  private readonly cone: InstancedBufferAttribute;
  private readonly bodies: InstancedMesh;
  private readonly aim = new Vector3();
  private readonly q = new Quaternion();
  private readonly m = new Matrix4();
  private readonly down = new Vector3(0, -1, 0);
  private readonly one = new Vector3(1, 1, 1);

  constructor(readonly lamps: readonly {at: Vector3; slope: number}[]) {
    super();
    const n = lamps.length, list = (k: number): InstancedBufferAttribute => { const a = new InstancedBufferAttribute(new Float32Array(n * k), k); a.setUsage(DynamicDrawUsage); return a; };
    [this.at, this.way, this.colour, this.cone] = [list(3), list(3), list(3), list(2)];
    const share = (from: BufferGeometry): InstancedBufferGeometry => {
      const g = new InstancedBufferGeometry(); g.setIndex(from.getIndex()); g.setAttribute('position', from.getAttribute('position'));
      g.setAttribute('lampAt', this.at); g.setAttribute('lampWay', this.way); g.setAttribute('lampColour', this.colour); g.setAttribute('lampCone', this.cone); g.instanceCount = n; return g;
    };
    const glow = (vertexShader: string, fragmentShader: string): ShaderMaterial => new ShaderMaterial({uniforms: {star}, transparent: true, depthWrite: false, blending: AdditiveBlending, vertexShader: lamp + vertexShader, fragmentShader: got + fragmentShader});
    const put = (geometry: BufferGeometry, material: ShaderMaterial, order: number): void => { const m = new Mesh(share(geometry), material); m.frustumCulled = false; m.renderOrder = order; m.layers.set(UNSEEN); this.add(m); };

    // An open cone. How much lit air the eye looks through is worked out from the nearest point of the beam's axis.
    const sides = 20, ring: number[] = [], index: number[] = [];
    for (let i = 0; i < sides; i++) { const a = i / sides * Math.PI * 2, b = (i + 1) % sides * 2; ring.push(Math.cos(a), 0, Math.sin(a), Math.cos(a), 1, Math.sin(a)); index.push(i * 2, i * 2 + 1, b, b, i * 2 + 1, b + 1); }
    const shell = new InstancedBufferGeometry(); shell.setAttribute('position', new BufferAttribute(new Float32Array(ring), 3)); shell.setIndex(index);
    put(shell, glow(`
      void main() {
        float h = position.y * lampCone.y, r = (h * lampCone.x + ${LENS}) * 1.04;
        vec3 s = normalize(cross(lampWay, vec3(.031, .013, 1.))), u = cross(s, lampWay), p = lampAt + lampWay * h + (s * position.x + u * position.z) * r;
        tell(p); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
      }`, `
      void main() {
        vec3 ray = normalize(vPoint - cameraPosition), w = cameraPosition - vAt; float b = dot(ray, vWay), den = max(1. - b * b, .002);
        float s = clamp((dot(vWay, w) - b * dot(ray, w)) / den, 0., vCone.y), far = b * s - dot(ray, w);
        vec3 q = cameraPosition + ray * far; float r = s * vCone.x + ${LENS}, d = length(q - vAt - vWay * s) / r;
        float edge = pow(clamp(1. - d * d, 0., 1.), 2.2), fall = 1.4 / (1. + s * .22 + s * s * .014) * pow(${LENS} / r, .4);
        float ends = smoothstep(0., .25, s) * smoothstep(-.02, .5, q.y) * smoothstep(.2, 1.4, far);
        // Between the camera and her the air stays clear.
        float hers = length(star.xz - cameraPosition.xz); ends *= smoothstep(hers + .1, hers + 1.3, far);
        float toward = pow(max(-b, 0.), 3.) * .5 + b * b * .16 + .7;
        gl_FragColor = vec4(vColour * edge * fall * ends * toward, 1.);
      }`), 20);
    put(new PlaneGeometry(1, 1), glow(`
      varying vec2 vAcross; varying float vInto;
      void main() {
        tell(lampAt); vAcross = position.xy * 2.; vInto = pow(max(dot(normalize(cameraPosition - lampAt), lampWay), 0.), 9.);
        vec4 p = viewMatrix * vec4(lampAt + lampWay * .03, 1.); p.xy += position.xy * mix(.32, .95, vInto) * (.7 - p.z * .03); p.z += .05; gl_Position = projectionMatrix * p;
      }`, `
      varying vec2 vAcross; varying float vInto;
      void main() { float r = dot(vAcross, vAcross); gl_FragColor = vec4(vColour * (exp(-46. * r) * 22. + exp(-7. * r) * .5 * (1. - smoothstep(.6, 1., r))) * (.22 + .78 * vInto), 1.); }`), 21);
    put(new PlaneGeometry(2, 2).rotateX(-Math.PI / 2), glow(`
      void main() {
        float down = max(-lampWay.y, .05), far = lampAt.y / down, r = (far * lampCone.x + ${LENS}) * 1.15;
        vec3 p = vec3(lampAt.x + lampWay.x * far, .0008, lampAt.z + lampWay.z * far); vec2 along = normalize(lampWay.xz + vec2(1e-4, 0.));
        p.xz += along * position.z * r / down * 1.15 + vec2(along.y, -along.x) * position.x * r;
        tell(p); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
      }`, `
      void main() {
        if (abs(vPoint.x) > 1.5) discard;
        vec3 w = vPoint - vAt; float s = dot(w, vWay), r = s * vCone.x + ${LENS}, f = 1. - (dot(w, w) - s * s) / (r * r); if (s < 0. || f < 0.) discard;
        gl_FragColor = vec4(vColour * f * f * (2. - f) * 1.5 / s, 1.);
      }`), 2);

    const can = new CylinderGeometry(.085, .11, .3, 14); can.translate(0, .13, 0);
    this.bodies = new InstancedMesh(can, new MeshStandardMaterial({color: 0x15161a, roughness: .5, metalness: .4}), n); this.bodies.frustumCulled = false; this.bodies.layers.set(UNSEEN); this.add(this.bodies);
  }

  /** Point one lamp and set how bright it is. */
  turn(i: number, x: number, y: number, z: number, colour: Color, power: number): void {
    const {at, slope} = this.lamps[i]!, way = this.aim.set(x, y, z).sub(at).normalize(), reach = Math.min(16, at.y / Math.max(.08, -way.y));
    this.way.setXYZ(i, way.x, way.y, way.z); this.at.setXYZ(i, at.x + way.x * .05, at.y + way.y * .05, at.z + way.z * .05);
    this.colour.setXYZ(i, colour.r * power, colour.g * power, colour.b * power); this.cone.setXY(i, slope, power > .002 ? reach : 0);
    this.bodies.setMatrixAt(i, this.m.compose(at, this.q.setFromUnitVectors(this.down, way), this.one));
  }
  written(): void { for (const a of [this.at, this.way, this.colour, this.cone, this.bodies.instanceMatrix]) a.needsUpdate = true; }
}
