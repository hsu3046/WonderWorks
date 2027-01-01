// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. https://www.aib.vote
// The dog: skin, coat, eyes, collar and skeleton. How it moves is in motion.ts.
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { caster, matter, mix, smooth, type Noise, type Shadows } from './env';
import { coatMaterials, growCoat, SKIN, type CoatMaterials, type Extra, type Groom } from './coat';

const EYE = { x: .0262, y: .3272, z: .1666, r: .0099 }, NOSE = new T.Vector3(0, .3065, .2154);
const cream = new T.Color(.865, .730, .540), biscuit = new T.Color(.79, .59, .375), white = new T.Color(.895, .795, .640);
const tmp = new T.Vector3();

/** Along the neck: 0 at the collar, behind it below zero. */
const along = (p: T.Vector3) => (p.y - .268) * .80 + (p.z - .080) * .60;
/** Where the coat bends and opens when the dog moves: round the collar, behind the ears and under the tail. From 0 to 1. */
const opens = (p: T.Vector3) => Math.max(smooth(.052, .026, Math.abs(along(p) + .006)) * smooth(.0, .02, p.z) * smooth(.150, .135, p.z) * smooth(.0085, .0125, Math.abs(along(p))), smooth(-.125, -.160, p.z) * smooth(.085, .120, p.y) * smooth(.250, .235, p.y));

/** A puppy cut: full on the body, round on the head, long on ears and tail, open around the eyes. */
const groom: Groom = (g, rnd) => {
  const { p, n, flow } = g, ax = Math.abs(p.x), s = Math.sign(p.x) || 1;
  const head = smooth(.090, .125, p.z + (p.y - .30) * .35) * smooth(.255, .285, p.y), ear = smooth(.047, .058, ax) * smooth(.262, .28, p.y) * smooth(.068, .085, p.z) * (1 - smooth(.145, .158, p.z)), tail = p.z < -.182 && p.y > .214 && ax < .05 ? 1 : 0;
  const leg = smooth(.165, .120, p.y), paw = smooth(.045, .018, p.y);
  if (p.y < .010 && n.y < -.3) return false;
  g.colour.copy(cream).lerp(white, .5 * smooth(.2, -.6, n.y) + .3 * leg); g.fall = .50; g.lift = .60;
  g.length = .060; g.width = .0108;
  // Trunk: back along the spine, down over the ribs.
  flow.set(s * .30 * smooth(.01, .05, ax), -.22 - .95 * smooth(.95, .1, n.y), -.95 + .35 * smooth(.6, 0, n.y));
  const chest = smooth(.055, .10, p.z) * (1 - head); if (chest > 0) { flow.lerp(tmp.set(s * .15, -1, .05), chest); g.length += .008 * chest; }
  g.colour.lerp(biscuit, .30 * smooth(.35, .95, n.y) * (1 - head) * (1 - tail));
  if (leg > 0) { flow.lerp(tmp.set(s * .06, -1, -.12), leg); g.length = g.length * (1 - leg) + (.0400 - .0190 * paw) * leg; g.width -= .0022 * leg; g.lift += .12 * leg; g.fall = .35; }
  // Shorter where the tail begins, so that the plume stands free of the back.
  g.length *= 1 - .42 * smooth(-.095, -.150, p.z) * smooth(.205, .235, p.y);
  if (tail) { flow.set(0, 0, 0).copy(n).multiplyScalar(.4).add(tmp.set(0, -.5, -.2)); g.length = .042; g.lift = .52; }
  if (head > 0) {
    const eye = Math.hypot(ax - EYE.x, (p.y - EYE.y) * 1.05, (p.z - .172) * .7), nose = p.distanceTo(NOSE), muzzle = smooth(.168, .182, p.z) * smooth(.326, .312, p.y);
    if (nose < .0146 || eye < .0126 + .0022 * smooth(EYE.x, EYE.x - .006, ax)) return false;
    // Everything grows away from the bridge of the nose.
    flow.lerp(tmp.set(p.x * 1.5, (p.y - .322) * 1.25 + .012, p.z - .205).normalize(), head);
    let length = .036; length += .006 * smooth(.345, .372, p.y); length *= smooth(.012, .040, eye) * .86 + .14;
    const bridge = smooth(.014, .006, ax) * smooth(.160, .178, p.z) * smooth(.306, .312, p.y); length *= 1 - .74 * bridge;
    if (muzzle > 0) { flow.lerp(tmp.set(s * .62, -1, .10 - 1.2 * smooth(.19, .16, p.z)), muzzle * smooth(.002, .010, ax + (.318 - p.y))); length = length * (1 - muzzle) + (.0095 + .017 * smooth(.306, .286, p.y) + .008 * smooth(.012, .026, ax)) * muzzle; }
    length *= smooth(.012, .026, nose) * .85 + .15;
    // Between the eyes the hair is clipped close, or it stands in front of them as a ragged edge.
    const inner = smooth(.030, .015, eye) * smooth(EYE.x + .002, EYE.x - .006, ax); length *= 1 - .62 * inner;
    g.length = g.length * (1 - head) + length * head; g.width = g.width * (1 - head) + (.0052 + .0028 * smooth(.02, .045, eye) * (1 - muzzle)) * head; g.lift = g.lift * (1 - head) + (.46 - .16 * muzzle - .30 * smooth(.036, .016, eye) - .2 * bridge - .12 * inner) * head; g.fall = .42 + .3 * muzzle;
    g.colour.lerp(white, .75 * head); g.colour.lerp(biscuit, .42 * smooth(.024, .012, eye) * smooth(.332, .322, p.y));
  }
  if (ear > 0) { flow.lerp(tmp.set(s * .20, -1, .05), ear); g.length = g.length * (1 - ear) + (.030 + .024 * smooth(.35, .30, p.y)) * ear; g.width = .0082; g.lift = g.lift * (1 - ear) + .20 * ear; g.fall = .85; g.colour.lerp(biscuit, .50 * ear); }
  // The collar presses the coat down.
  const over = along(p), band = Math.abs(over); if (p.z > .02 && p.z < .14 && !(head > .6)) { if (band < .0052) return false; g.length *= .34 + .66 * smooth(.007, .022, band); if (over > 0) g.length = Math.min(g.length, .004 + over * .95); g.lift *= .6 + .4 * smooth(.006, .02, band); }
  // A soft undercoat stands between the long hair there. It does not lie down in one direction, so no skin shows when the coat parts.
  const open = opens(p) * (1 - smooth(.3, .7, head) * (1 - smooth(.120, .100, p.z))); if (!tail && rnd() < .52 * open) {
    const low = p.z < 0 ? 1 : 0; g.length = (low ? .030 : .012 + .018 * smooth(.010, .024, band)) + .010 * rnd(); g.width = .0118; g.lift = .86; g.fall = .12;
    g.flow.multiplyScalar(.35).add(tmp.set(rnd() - .5, rnd() - .5, rnd() - .5).multiplyScalar(1.5)); if (!low) g.flow.addScaledVector(tmp.set(0, .8, .6), Math.sign(over) * mix(.9, -.35, smooth(.012, .026, band))); return true;
  }
  g.length *= .92 + .16 * rnd(); return g.length > .0025;
};

export interface Dog { root: T.Group; bones: Record<string, T.Bone>; coat: CoatMaterials; coatMesh: T.SkinnedMesh; blink: { value: number }; gaze: { value: T.Vector2 }; rest: Record<string, T.Vector3> }

export async function loadDog(noise: Noise, shadows: Shadows): Promise<Dog> {
  const gltf = await new GLTFLoader().loadAsync('./dog.glb'), root = new T.Group(); let skin!: T.SkinnedMesh;
  gltf.scene.updateMatrixWorld(true); gltf.scene.traverse(o => { if ((o as T.SkinnedMesh).isSkinnedMesh) skin = o as T.SkinnedMesh; });
  root.add(gltf.scene); const baked = skin.material as T.MeshStandardMaterial, bones = Object.fromEntries(skin.skeleton.bones.map(b => [b.name, b])), rest = Object.fromEntries(skin.skeleton.bones.map(b => [b.name, b.getWorldPosition(new T.Vector3())]));
  const SKIN_V = SKIN + 'out vec3 vP,vN,vR;out vec2 vUv;void main(){mat4 m=skinned();vP=(m*vec4(position,1.)).xyz;vN=mat3(m)*normal;vR=position;vUv=uv;gl_Position=clip(vP);}';
  skin.material = matter({
    name: 'skin', vertex: SKIN_V, uniforms: { uRelief: { value: baked.normalMap } },
    fragment: /* glsl */`in vec3 vP,vN,vR;in vec2 vUv;uniform sampler2D uRelief;
      void main(){vec3 n=normalize(vN),alb=vec3(0.);
        vec3 dx=dFdx(vP),dy=dFdy(vP);vec2 du=dFdx(vUv),dv=dFdy(vUv);vec3 tx=normalize(cross(dy,n)*du.x+cross(n,dx)*dv.x),ty=normalize(cross(dy,n)*du.y+cross(n,dx)*dv.y),r=texture(uRelief,vUv).xyz*2.-1.;n=normalize(n*r.z+tx*r.x*.8+ty*r.y*.8);
        float nose=1.-smoothstep(.0105,.0150,distance(vR,vec3(0.,.3065,.2120)));alb=mix(alb,vec3(.020,.017,.018)*(.7+.8*texture(uNoise,vUv*34.).a),nose);
        // Where the coat parts, the skin takes its colour, so no gap shows. Around the eyes it is dark, not red.
        float rim=1.-smoothstep(.0104,.0140,distance(vec3(abs(vR.x),vR.yz),vec3(${EYE.x.toFixed(4)},${EYE.y.toFixed(4)},${EYE.z.toFixed(4)})));
        // The picture on the sculpt has painted hairs under the nose and around the mouth. The real coat replaces them.
        float bare=max(nose,rim);alb=mix(mix(vec3(.90,.70,.47),alb,nose),vec3(.055,.042,.036),rim*(1.-nose));float spin=ign(gl_FragCoord.xy);
        float h=under(vP);alb*=mix(1.,.72,wetAt(vP));float sun=sunThrough(vP+n*.002,spin,3./2048.,.002,vec3(34.)).g*farShadow(vP+n*.02);if(h>0.)sun*=webAt(entry(vP,h),h);
        vec3 c=shade(alb,n,vP,mix(.75,.30,nose),mix(.03,.05,nose),mix(.80,.9,nose),sun,vec3(0.));
        // Between short hairs the skin must take the light of the coat around it. Lit as skin it shows as grey flakes.
        vec3 v=normalize(cameraPosition-vP),m=normalize(vN);m=normalize(m+v*max(0.,.12-dot(m,v))*2.6);vec3 fur=vec3(.80,.66,.48);
        vec3 pass=sunThrough(vP+uSunDir*.0085,spin,5.2/2048.,.0025,vec3(43.,50.,61.))*farShadow(vP+m*.02);if(h>0.)pass*=webAt(entry(vP,h),h);pass=mix(pass,vec3(dot(pass,vec3(.34))),.45*(1.-pass.g));
        vec3 coat=sqrt(fur)*fur*uSunCol*pass*max(0.,(dot(m,uSunDir)+.75)/sq(1.75))/PI*1.06+fur*mix(vec3(1.),sqrt(fur),.4)/PI*irradiance(m)*vec3(1.09,1.,.87)*mix(.50,1.,smoothstep(-.9,.35,m.y+clamp((vP.y-landY(vP.xz))/.24,0.,1.)*.4));
        c=mix(coat,c,bare);if(h>0.)c=sunk(c,vP,h);outColor=vec4(air(c,vP),1.);}`,
  });
  skin.frustumCulled = false; skin.renderOrder = 1; shadows.add(skin, caster('skin', SKIN_V.replace('out vec3 vP,vN,vR;out vec2 vUv;', 'vec3 vP,vN,vR;vec2 vUv;')), true, false);

  // The tail has no flesh in the sculpt beyond its root, so its hair grows from the bones themselves.
  const extras: Extra[] = [], index = (name: string) => skin.skeleton.bones.findIndex(b => b.name === name); let seed = 5; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  const chain = ['tail1', 'tail2', 'tail3', 'tail4', 'tail5'], tip = new T.Vector3(0, .338, -.146), curve = new T.CatmullRomCurve3([...chain.map(b => rest[b]!), tip]);
  for (let i = 0; i < 3500; i++) {
    const t = rnd() ** .62, p = curve.getPointAt(t), d = curve.getTangentAt(t), a = rnd() * Math.PI * 2, u = new T.Vector3(1, 0, 0), v = new T.Vector3().crossVectors(d, u).normalize(), n = u.multiplyScalar(Math.cos(a)).addScaledVector(v, Math.sin(a)), k = Math.min(4.999, t * 5), at = Math.floor(k);
    extras.push({ p: p.addScaledVector(n, .007 * (1 - t * .5)), n: n.multiplyScalar(1 - .45 * t ** 4 * rnd()).addScaledVector(d, .30 + .9 * t ** 5 * rnd()).normalize(), bones: [index(chain[at]!), index(chain[Math.min(4, at + 1)]!)], blend: Math.max(0, k - at - .5) });
  }
  const tailGroom: Groom = (g, r) => { if (!extras.includes(g as unknown as Extra) && g.p.y > .238 && g.p.z < -.13 && Math.abs(g.p.x) < .012) { const along = curve.getTangentAt(Math.min(1, Math.max(0, (g.p.y - .222) / .10))); g.flow.copy(along).multiplyScalar(.55).add(tmp.set(Math.sign(g.p.x) * .35, -.55, -.10)).add(tmp.copy(g.n).multiplyScalar(.3)); g.length = .080 - .036 * smooth(.290, .338, g.p.y) + .018 * r(); g.width = .0098; g.lift = .60; g.fall = .60; g.colour.copy(cream).lerp(white, .8);
    // A soft undercoat stands up between the long hair. Without it the plume has a bare parting down its middle.
    if (r() < .36) { g.length = .022 + .016 * r(); g.width = .0112; g.lift = .92; g.fall = .10; g.flow.set(r() - .5, r() - .5, r() - .5).addScaledVector(along, .5); } else g.flow.x += (r() - .5) * .9;
    return true; } return groom(g, r); };
  const materials = coatMaterials(), geometry = growCoat(skin.geometry, noise, 23500, tailGroom, extras, p => 1 + 1.7 * opens(p)), coatMesh = new T.SkinnedMesh(geometry, materials.look);
  coatMesh.bind(skin.skeleton, skin.bindMatrix); coatMesh.frustumCulled = false; coatMesh.renderOrder = 2; skin.parent!.add(coatMesh); shadows.add(coatMesh, materials.depth, true, false);

  // Eyes: a wet ball with a lid that the shader draws.
  const blink = { value: 0 }, gaze = { value: new T.Vector2() }, ball = new T.SphereGeometry(EYE.r, 28, 20);
  const EYE_V = 'out vec3 vP,vN,vO;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vN=normalize(mat3(modelMatrix)*normal);vO=normal;gl_Position=projectionMatrix*viewMatrix*w;}';
  const eyeLook = matter({
    name: 'eye', vertex: EYE_V, uniforms: { uBlink: blink, uGaze: gaze },
    fragment: /* glsl */`in vec3 vP,vN,vO;uniform float uBlink;uniform vec2 uGaze;void main(){vec3 n=normalize(vN),v=normalize(cameraPosition-vP);vec2 q=vO.xy-uGaze;float r=length(q)/(vO.z>0.?1.:.01);
      vec3 iris=mix(vec3(.020,.009,.005),vec3(.008,.004,.003),smoothstep(.40,.66,r))*(.8+.5*texture(uNoise,vec2(atan(q.y,q.x)*.6,r*.3)).g);vec3 alb=mix(vec3(.0022),iris,smoothstep(.40,.46,r));alb=mix(alb,vec3(.004),smoothstep(.62,.74,r));
      float lid=mix(.80,-.95,uBlink)-.30*vO.x*vO.x,shut=smoothstep(lid-.03,lid+.03,vO.y);
      float sun=sunThrough(vP+n*.003,.3,2./2048.,.003,vec3(60.)).g*farShadow(vP);vec3 h=normalize(v+uSunDir),c=alb/PI*(uSunCol*max(0.,dot(n,uSunDir))*sun+irradiance(n));
      float f=.03+.97*pow(1.-max(0.,dot(n,v)),5.);vec3 m=reflect(-v,n);c+=(sky(m,2.5)*smoothstep(-.25,.35,m.y)*1.1+uSunCol*.02)*f+uSunCol*sun*ggx(max(0.,dot(n,h)),.0035)*.012*step(0.,dot(n,uSunDir));
      // A bright window of sky keeps the eye alive even against the sun.
      c+=sky(vec3(0.,.92,.38),4.)*.30*smoothstep(.975,.992,dot(m,normalize(v*.35+vec3(0.,1.,0.)+.25*normalize(cross(v,vec3(0.,1.,0.))))));
      vec3 skin=vec3(.10,.065,.045);vec3 s=shade(skin,n,vP,.6,.03,.6,sun,vec3(0.));outColor=vec4(air(mix(c,s,shut),vP),1.);}`,
  });
  const head = bones['head']!, toHead = head.matrixWorld.clone().invert(), eyeDepth = caster('eye', EYE_V.replace('out vec3 vP,vN,vO;', 'vec3 vP,vN,vO;'));
  for (const s of [-1, 1]) { const eye = new T.Mesh(ball, eyeLook); eye.position.set(s * EYE.x, EYE.y, EYE.z); eye.rotation.y = s * .30; eye.updateMatrix(); eye.matrix.premultiply(toHead); eye.matrix.decompose(eye.position, eye.quaternion, eye.scale); head.add(eye); eye.renderOrder = 1; shadows.add(eye, eyeDepth, true, false); }

  // A leather collar that follows the real cross-section of the neck.
  const plain = new T.Mesh(skin.geometry, new T.MeshBasicMaterial({ side: T.DoubleSide })), ray = new T.Raycaster(), centre = new T.Vector3(0, .270, .078), axis = new T.Vector3(0, .80, .60).normalize(), across = new T.Vector3(1, 0, 0), front = new T.Vector3().crossVectors(across, axis), radii: number[] = [], N = 48;
  for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2, d = across.clone().multiplyScalar(Math.cos(a)).addScaledVector(front, Math.sin(a)); ray.set(centre, d); radii.push(Math.min(.075, ray.intersectObject(plain)[0]?.distance ?? .05)); }
  for (let k = 0; k < 6; k++) { const old = [...radii]; radii.forEach((_, i) => { radii[i] = Math.max(old[i]!, (old[(i + N - 1) % N]! + old[i]! * 2 + old[(i + 1) % N]!) / 4) * .3 + (old[(i + N - 1) % N]! + old[i]! * 2 + old[(i + 1) % N]!) / 4 * .7; }); }
  const cp: number[] = [], ci: number[] = [], section = [[-.0058, .0], [-.0058, .0026], [-.0030, .0034], [.0030, .0034], [.0058, .0026], [.0058, .0]] as const;
  for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2, d = across.clone().multiplyScalar(Math.cos(a)).addScaledVector(front, Math.sin(a)); for (const [h, o] of section) { const q = centre.clone().addScaledVector(d, radii[i % N]! + .0130 + o).addScaledVector(axis, h); cp.push(q.x, q.y, q.z); } }
  for (let i = 0; i < N; i++) for (let j = 0; j < section.length - 1; j++) { const a = i * section.length + j, b = a + section.length; ci.push(a, a + 1, b, a + 1, b + 1, b); }
  const collar = new T.BufferGeometry(); collar.setAttribute('position', new T.Float32BufferAttribute(cp, 3)); collar.setIndex(ci); collar.computeVertexNormals();
  const plainV = 'out vec3 vP,vN;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vN=normalize(mat3(modelMatrix)*normal);gl_Position=clip(vP);}', object = (name: string, body: string) => matter({ name, side: T.DoubleSide, vertex: plainV, fragment: `in vec3 vP,vN;void main(){vec3 n=normalize(vN),v=normalize(cameraPosition-vP);if(dot(n,v)<0.)n=-n;float sun=sunThrough(vP+n*.003,.4,2.5/2048.,.004,vec3(70.)).g*farShadow(vP);${body}outColor=vec4(air(c,vP),1.);}` });
  const plainDepth = caster('plain', plainV.replace('out vec3 vP,vN;', 'vec3 vP,vN;')), neck = bones['neck']!, toNeck = neck.matrixWorld.clone().invert();
  const put = (geometry: T.BufferGeometry, material: T.Material, matrix = new T.Matrix4()) => { const m = new T.Mesh(geometry, material); m.applyMatrix4(matrix.premultiply(toNeck)); neck.add(m); m.renderOrder = 1; shadows.add(m, plainDepth, true, false); };
  put(collar, object('leather', 'vec3 c=shade(vec3(.045,.018,.012)*(.8+.5*texture(uNoise,vP.xy*9.).a),n,vP,.42,.045,.75,sun,vec3(0.));'));
  const low = centre.clone().addScaledVector(front, radii[N / 4]! + .015), brass = object('brass', 'vec3 c=shade(vec3(.060,.032,.010),n,vP,.46,.40,.7,sun,vec3(0.))*vec3(1.,.70,.32);');
  put(new T.CylinderGeometry(.0072, .0072, .0014, 24).rotateX(Math.PI / 2 - .3), brass, new T.Matrix4().makeTranslation(low.x, low.y - .0125, low.z + .001)); put(new T.TorusGeometry(.0036, .0007, 8, 18).rotateY(Math.PI / 2), brass, new T.Matrix4().makeTranslation(low.x, low.y - .0035, low.z));
  return { root, bones, coat: materials, coatMesh, blink, gaze, rest };
}
